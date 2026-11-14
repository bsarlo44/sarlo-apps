import { beforeEach, describe, it, expect } from 'vitest';
import initSqlJs, { type Database as SQLDatabase } from 'sql.js';
import { migrate, SCHEMA_VERSION, type Database, type Statement } from '../src/storage/schema';
import { Repository } from '../src/storage/repository';
import { base } from '../src/storage/models';
import { testRepo, TestDatabase } from './helpers';
describe('local SQLite foundation', () => {
  let repo: Repository;
  beforeEach(async () => {
    repo = await testRepo();
  });
  it('migrates transactionally and is idempotent', async () => {
    await migrate(repo.db);
    expect(
      (await repo.db.query<{ user_version: number }>('PRAGMA user_version'))[0].user_version,
    ).toBe(SCHEMA_VERSION);
    expect(await repo.list('categories')).toHaveLength(7);
  });
  it('preserves local data on an independently reopened database', async () => {
    const SQL = await initSqlJs();
    await repo.save('ideas', {
      ...base(),
      title: 'A quiet dinner',
      notes: '',
      personId: null,
      occasionId: null,
    });
    const copy = new Repository(
      new TestDatabase(new SQL.Database((repo.db as TestDatabase).raw.export())),
    );
    expect((await copy.list('ideas'))[0].title).toBe('A quiet dinner');
  });
  it('rolls back interrupted transactions', async () => {
    await expect(
      repo.db.batch([
        { sql: "INSERT INTO settings VALUES('test','ok')" },
        { sql: 'INSERT INTO table_that_does_not_exist VALUES(1)' },
      ]),
    ).rejects.toThrow();
    expect(await repo.db.query("SELECT * FROM settings WHERE key='test'")).toHaveLength(0);
  });
  it('enforces foreign keys', async () => {
    await expect(
      repo.save('ideas', {
        ...base(),
        title: 'x',
        notes: '',
        personId: 'missing',
        occasionId: null,
      }),
    ).rejects.toThrow();
  });
  it('excludes private items from household queries', async () => {
    await repo.save('ideas', {
      ...base(),
      title: 'Surprise',
      notes: '',
      personId: null,
      occasionId: null,
    });
    expect(await repo.household('ideas')).toHaveLength(0);
  });
  it('preserves tombstones', async () => {
    const r = { ...base(), title: 'Note', notes: '', personId: null, occasionId: null };
    await repo.save('ideas', r);
    await repo.remove('ideas', r);
    expect(await repo.list('ideas')).toHaveLength(0);
    expect((await repo.list('ideas', true))[0].revision).toBe(2);
  });
});
