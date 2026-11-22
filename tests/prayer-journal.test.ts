import { describe, it, expect } from 'vitest';
import initSqlJs from 'sql.js';
import { testRepo, TestDatabase } from './helpers';
import { Repository } from '../src/storage/repository';
import type { Database } from '../src/storage/schema';
import {
  setRosaryPrayed,
  addConfessionItem,
  removeConfessionItem,
  receiveConfession,
  lastConfession,
  confessionElapsed,
} from '../src/prayer/journal';
import { createPayload, restoreBackup, validatePayload } from '../src/backup/service';
import { localDate } from '../src/tasks/dates';
const at = new Date('2026-11-14T12:00:00');
describe('private prayer journal', () => {
  it('logs one Rosary per day across repeated and concurrent checks without adding prayer minutes', async () => {
    const r = await testRepo();
    const date = localDate(at);
    await Promise.all([setRosaryPrayed(r, true, date, at), setRosaryPrayed(r, true, date, at)]);
    expect(await r.list('prayer_events')).toHaveLength(1);
    expect(await r.list('prayer_sessions')).toHaveLength(0);
    expect((await r.list('prayer_events'))[0].visibility).toBe('private');
  });
  it('persists unchecking across reopen and reuses the same event on recheck', async () => {
    const r = await testRepo();
    await setRosaryPrayed(r, true, localDate(at), at);
    const [event] = await r.list('prayer_events');
    await setRosaryPrayed(r, false, localDate(at), at);
    const SQL = await initSqlJs();
    const reopened = new Repository(
      new TestDatabase(new SQL.Database((r.db as TestDatabase).raw.export())),
    );
    await reopened.init();
    expect(await reopened.list('prayer_events')).toEqual([]);
    await setRosaryPrayed(reopened, true, localDate(at), at);
    expect((await reopened.list('prayer_events'))[0].id).toBe(event.id);
    expect(await reopened.list('prayer_events', true)).toHaveLength(1);
  });
  it('rejects future or malformed Rosary dates', async () => {
    const r = await testRepo();
    await expect(setRosaryPrayed(r, true, '2027-01-01', at)).rejects.toThrow();
    await expect(setRosaryPrayed(r, true, 'not-a-date', at)).rejects.toThrow();
    expect(await r.list('prayer_events')).toHaveLength(0);
  });
  it('physically erases the confession list and records only a private dated confession event', async () => {
    const r = await testRepo();
    const title = 'Fictional private entry alpha';
    await addConfessionItem(r, title);
    await addConfessionItem(r, 'Fictional private entry beta');
    await receiveConfession(r, 'confirmed-one', at);
    expect(await r.list('confession_items', true)).toEqual([]);
    expect(await r.db.query('SELECT * FROM confession_items')).toEqual([]);
    const [event] = await r.list('prayer_events');
    expect(event.kind).toBe('confession');
    expect(event.localDate).toBe(localDate(at));
    expect(JSON.stringify(event)).not.toContain(title);
    expect(await r.household('prayer_events')).toHaveLength(0);
    const bytes = (r.db as TestDatabase).raw.export();
    expect(new TextDecoder().decode(bytes)).not.toContain(title);
  });
  it('does not clear newly added entries or duplicate history when a confirmation is replayed', async () => {
    const r = await testRepo();
    await addConfessionItem(r, 'Fictional old entry');
    await receiveConfession(r, 'confirmed-once', at);
    await addConfessionItem(r, 'Fictional new entry');
    await receiveConfession(r, 'confirmed-once', at);
    expect(await r.list('prayer_events')).toHaveLength(1);
    expect((await r.list('confession_items'))[0].title).toBe('Fictional new entry');
  });
  it('rolls back both clearing and recording when the transaction fails', async () => {
    const initial = await testRepo();
    const db = initial.db;
    let fail = false;
    const faulty: Database = {
      query: db.query.bind(db),
      close: db.close.bind(db),
      batch: (statements) =>
        db.batch(
          fail
            ? [...statements, { sql: 'INSERT INTO missing_journal_table VALUES(1)' }]
            : statements,
        ),
    };
    const r = new Repository(faulty);
    await addConfessionItem(r, 'Fictional entry');
    fail = true;
    await expect(receiveConfession(r, 'failed-confirmation', at)).rejects.toThrow();
    expect(await r.list('confession_items')).toHaveLength(1);
    expect(await r.list('prayer_events')).toHaveLength(0);
  });
  it('excludes confession text from backups while restoring Rosary and confession dates', async () => {
    const r = await testRepo();
    await setRosaryPrayed(r, true, localDate(at), at);
    await receiveConfession(r, 'backup-test', at);
    await addConfessionItem(r, 'Fictional text excluded from every backup');
    const payload = await createPayload(r);
    expect(payload.tables.confession_items).toBeUndefined();
    expect(JSON.stringify(payload)).not.toContain('Fictional text excluded');
    const copy = await testRepo();
    await addConfessionItem(copy, 'Fictional destination entry');
    await restoreBackup(copy, payload);
    expect(await copy.list('prayer_events')).toHaveLength(2);
    expect((await copy.list('confession_items'))[0].title).toBe('Fictional destination entry');
    expect(confessionElapsed(await copy.list('prayer_events'), '2026-11-17')).toBe(
      '3 days since your last confession',
    );
  });
  it('handles no prior confession, today, yesterday and the most recent of multiple confessions', async () => {
    const r = await testRepo();
    expect(confessionElapsed([])).toBe('No confession logged yet');
    await receiveConfession(r, 'one', at);
    const events = await r.list('prayer_events');
    expect(confessionElapsed(events, '2026-11-14')).toBe('Last confession: today');
    expect(confessionElapsed(events, '2026-11-15')).toBe('Last confession: yesterday');
    await receiveConfession(r, 'two', new Date('2026-11-16T12:00:00'));
    expect(lastConfession(await r.list('prayer_events'))?.localDate).toBe('2026-11-16');
  });
  it('removes individual entries and rejects household scope at the database boundary', async () => {
    const r = await testRepo();
    await addConfessionItem(r, 'Fictional entry');
    const [item] = await r.list('confession_items');
    await expect(
      r.db.batch([
        { sql: "UPDATE confession_items SET visibility='household' WHERE id=?", values: [item.id] },
      ]),
    ).rejects.toThrow();
    await removeConfessionItem(r, item.id);
    expect(await r.list('confession_items', true)).toEqual([]);
  });
  it('accepts older backups without prayer events and rejects current or nonprivate invalid payloads', async () => {
    const r = await testRepo();
    const payload = await createPayload(r);
    payload.schemaVersion = 3;
    delete payload.tables.prayer_events;
    expect(validatePayload(payload).tables.prayer_events).toEqual([]);
    const current = await createPayload(r);
    delete current.tables.prayer_events;
    expect(() => validatePayload(current)).toThrow('missing prayer_events');
    await setRosaryPrayed(r, true, localDate(at), at);
    const bad = await createPayload(r);
    bad.tables.prayer_events[0].visibility = 'household';
    expect(() => validatePayload(bad)).toThrow();
  });
});
