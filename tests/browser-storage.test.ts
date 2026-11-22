import 'fake-indexeddb/auto';
import { describe, it, expect, vi } from 'vitest';
import { BrowserDatabase } from '../src/storage/database';
import { Repository } from '../src/storage/repository';
import { testRepo } from './helpers';
import { newTask } from '../src/tasks/service';
import { createPayload, encryptBackup, decryptBackup, restoreBackup } from '../src/backup/service';
import { base } from '../src/storage/models';
const wasm = new URL('../node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url).pathname;
describe('persistent web SQLite adapter', () => {
  it('persists records across actual IndexedDB connection restarts', async () => {
    const name = crypto.randomUUID();
    let db = await new BrowserDatabase(name, wasm).open();
    let repo = new Repository(db);
    await repo.init();
    await repo.save('ideas', {
      ...base(),
      title: 'A durable thought',
      notes: '',
      personId: null,
      occasionId: null,
    });
    await db.close();
    db = await new BrowserDatabase(name, wasm).open();
    repo = new Repository(db);
    expect((await repo.list('ideas'))[0].title).toBe('A durable thought');
    await db.close();
  });
  it('serializes writes and recovers after a failed transaction', async () => {
    const db = await new BrowserDatabase(crypto.randomUUID(), wasm).open();
    const repo = new Repository(db);
    await repo.init();
    await expect(
      db.batch([{ sql: "INSERT INTO settings VALUES('x','value')" }, { sql: 'invalid SQL' }]),
    ).rejects.toThrow();
    expect(await db.query("SELECT * FROM settings WHERE key='x'")).toHaveLength(0);
    await Promise.all([
      db.batch([{ sql: "INSERT INTO settings VALUES('first','1')" }]),
      db.batch([{ sql: "INSERT INTO settings VALUES('second','2')" }]),
    ]);
    expect(await db.query('SELECT * FROM settings')).toHaveLength(2);
    await db.close();
  });
  it('never replaces a corrupted database with a fresh one', async () => {
    const name = crypto.randomUUID();
    const db = await new Promise<IDBDatabase>((resolve) => {
      const req = indexedDB.open(name, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('sqlite');
      req.onsuccess = () => resolve(req.result);
    });
    await new Promise<void>((resolve) => {
      const tx = db.transaction('sqlite', 'readwrite');
      tx.objectStore('sqlite').put(new Uint8Array([1, 2, 3]), 'database');
      tx.oncomplete = () => resolve();
    });
    db.close();
    await expect(new BrowserDatabase(name, wasm).open()).rejects.toThrow();
  });
  it('rolls back a quota failure and allows a later save without losing earlier records', async () => {
    const name = crypto.randomUUID();
    let db = await new BrowserDatabase(name, wasm).open();
    const repo = new Repository(db);
    await repo.init();
    await repo.save('tasks', newTask('Keep this record'));
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    await expect(repo.save('tasks', newTask('Unsaved record'))).rejects.toThrow();
    put.mockRestore();
    expect((await repo.list('tasks')).map((t) => t.title)).toEqual(['Keep this record']);
    await repo.save('tasks', newTask('Saved after recovery'));
    await db.close();
    db = await new BrowserDatabase(name, wasm).open();
    expect((await new Repository(db).list('tasks')).map((t) => t.title)).toEqual([
      'Keep this record',
      'Saved after recovery',
    ]);
    await db.close();
  });
  it('transfers an encrypted portable backup into browser storage and preserves it on restart', async () => {
    const source = await testRepo();
    await source.save('tasks', newTask('Prepare for next month', { dueDate: '2026-12-15' }));
    await source.save('ideas', {
      ...base(),
      title: 'Private idea',
      notes: '',
      personId: null,
      occasionId: null,
    });
    const pass = 'A fictional migration passphrase';
    const encrypted = await encryptBackup(await createPayload(source), pass);
    const name = crypto.randomUUID();
    let db = await new BrowserDatabase(name, wasm).open();
    let destination = new Repository(db);
    await destination.init();
    await expect(decryptBackup(encrypted, 'incorrect')).rejects.toThrow();
    expect(await destination.list('tasks')).toHaveLength(0);
    await restoreBackup(destination, await decryptBackup(encrypted, pass));
    await db.close();
    db = await new BrowserDatabase(name, wasm).open();
    destination = new Repository(db);
    await destination.init();
    expect((await destination.list('tasks'))[0].dueDate).toBe('2026-12-15');
    expect((await destination.list('ideas'))[0].visibility).toBe('private');
    expect(await destination.household('ideas')).toHaveLength(0);
    expect((await destination.getSettings()).calendarEnabled).toBe(false);
    await db.close();
    await source.db.close();
  });
});
