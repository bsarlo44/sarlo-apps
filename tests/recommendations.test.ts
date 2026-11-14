import { describe, it, expect } from 'vitest';
import initSqlJs from 'sql.js';
import { testRepo, TestDatabase } from './helpers';
import { Repository } from '../src/storage/repository';
import { base, type CareProfile } from '../src/storage/models';
import {
  reconcileSuggestions,
  ignoreSuggestion,
  restoreSuggestion,
  suggestionKey,
} from '../src/recommendations/service';
import { TaskService } from '../src/tasks/service';
import { createPayload, restoreBackup, validatePayload } from '../src/backup/service';
import { migrations, migrate } from '../src/storage/schema';
const profile = (kind: CareProfile['kind'], name = 'Test profile'): CareProfile => ({
  ...base(),
  name,
  kind,
  detail: 'Fictional',
  nextDate: null,
  repeatDays: null,
});
describe('profile-based suggested tasks', () => {
  it('does not create irrelevant tasks without profiles', async () => {
    const r = await testRepo();
    await reconcileSuggestions(r);
    expect(await r.list('tasks')).toHaveLength(0);
  });
  it('creates profile-specific tasks once even across concurrent refreshes', async () => {
    const r = await testRepo();
    for (const kind of ['home', 'pet', 'family'] as const)
      await r.save('care_profiles', profile(kind));
    await r.save('vehicles', {
      ...base(),
      name: 'Test car',
      make: 'Fictional',
      model: 'Example',
      year: 2020,
      vin: '',
      mileage: 12000,
      lastMileageAt: new Date().toISOString(),
    });
    await Promise.all([reconcileSuggestions(r), reconcileSuggestions(r), reconcileSuggestions(r)]);
    const tasks = await r.list('tasks');
    expect(tasks).toHaveLength(5);
    expect(tasks.every((t) => !t.dueDate && !t.reminderAt && t.visibility === 'private')).toBe(
      true,
    );
  });
  it('keeps Ignore and profile data across a database reopen and backup restore', async () => {
    const r = await testRepo();
    await r.save('care_profiles', profile('home'));
    await reconcileSuggestions(r);
    const [task] = await r.list('tasks');
    await ignoreSuggestion(r, task);
    const SQL = await initSqlJs();
    const reopened = new Repository(
      new TestDatabase(new SQL.Database((r.db as TestDatabase).raw.export())),
    );
    await reopened.init();
    await reconcileSuggestions(reopened);
    expect((await reopened.list('tasks')).filter((t) => t.status === 'open')).toHaveLength(0);
    expect((await reopened.getSettings()).ignoredSuggestions).toEqual([suggestionKey(task)]);
    const copy = await testRepo();
    await restoreBackup(copy, await createPayload(reopened));
    await reconcileSuggestions(copy);
    expect(await copy.list('care_profiles')).toHaveLength(1);
    expect((await copy.list('tasks')).filter((t) => t.status === 'open')).toHaveLength(0);
    expect((await reopened.list('task_completions'))[0].status).toBe('canceled');
  });
  it('restores an ignored task without duplicates', async () => {
    const r = await testRepo();
    await r.save('care_profiles', profile('home'));
    await reconcileSuggestions(r);
    const [t] = await r.list('tasks');
    await ignoreSuggestion(r, t);
    await restoreSuggestion(r, suggestionKey(t)!);
    await reconcileSuggestions(r);
    expect((await r.list('tasks')).filter((t) => t.status === 'open')).toHaveLength(1);
    expect((await r.getSettings()).ignoredSuggestions).toEqual([]);
  });
  it('schedules the next monthly occurrence from completion and preserves history', async () => {
    const r = await testRepo();
    await r.save('care_profiles', profile('home'));
    await reconcileSuggestions(r);
    const [t] = await r.list('tasks');
    await new TaskService(r).resolve(t, 'completed', {}, new Date('2026-01-31T12:00:00'));
    await reconcileSuggestions(r);
    await reconcileSuggestions(r);
    const tasks = await r.list('tasks');
    expect(tasks).toHaveLength(2);
    expect(tasks.find((t) => t.status === 'open')?.dueDate).toBe('2026-02-28');
    expect(await r.list('task_completions')).toHaveLength(1);
  });
  it('uses the pet care interval entered by the user, with no inferred veterinary schedule', async () => {
    const r = await testRepo();
    const p = { ...profile('pet'), nextDate: '2026-04-02', repeatDays: 42 };
    await r.save('care_profiles', p);
    await reconcileSuggestions(r);
    const [t] = await r.list('tasks');
    expect(t.dueDate).toBe('2026-04-02');
    await new TaskService(r).resolve(t, 'completed', {}, new Date('2026-04-02T12:00:00'));
    await reconcileSuggestions(r);
    expect((await r.list('tasks')).find((t) => t.status === 'open')?.dueDate).toBe('2026-05-14');
  });
  it('preserves manual rescheduling and never regenerates deleted suggestions', async () => {
    const r = await testRepo();
    await r.save('care_profiles', profile('home'));
    await reconcileSuggestions(r);
    let [t] = await r.list('tasks');
    await r.save('tasks', { ...t, dueDate: '2027-01-01' });
    await reconcileSuggestions(r);
    [t] = await r.list('tasks');
    expect(t.dueDate).toBe('2027-01-01');
    await r.remove('tasks', t);
    await reconcileSuggestions(r);
    expect(await r.list('tasks')).toHaveLength(0);
  });
  it('retires pending tasks when a profile is deleted without deleting history', async () => {
    const r = await testRepo();
    const p = profile('home');
    await r.save('care_profiles', p);
    await reconcileSuggestions(r);
    await r.remove('care_profiles', p);
    await reconcileSuggestions(r);
    expect((await r.list('tasks'))[0].status).toBe('canceled');
  });
  it('respects automatic-add preferences', async () => {
    const r = await testRepo();
    await r.save('care_profiles', profile('home'));
    const s = await r.getSettings();
    await r.setSettings({ ...s, automaticSuggestions: false });
    await reconcileSuggestions(r);
    expect(await r.list('tasks')).toHaveLength(0);
    await r.setSettings({ ...s, automaticSuggestions: true });
    await reconcileSuggestions(r);
    expect(await r.list('tasks')).toHaveLength(1);
  });
  it('migrates an existing v2 database and accepts its older backups', async () => {
    const SQL = await initSqlJs();
    const db = new TestDatabase(new SQL.Database());
    await db.batch([
      { sql: migrations[0] },
      { sql: migrations[1] },
      { sql: 'PRAGMA user_version=2' },
    ]);
    await migrate(db);
    const r = new Repository(db);
    await r.init();
    expect(await r.list('care_profiles')).toEqual([]);
    const backup = await createPayload(r);
    backup.schemaVersion = 2;
    delete backup.tables.care_profiles;
    expect(validatePayload(backup).tables.care_profiles).toEqual([]);
    const copy = await testRepo();
    await restoreBackup(copy, backup);
    expect(await copy.list('categories')).toHaveLength(7);
  });
});
