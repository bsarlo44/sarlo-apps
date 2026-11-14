import initSqlJs, { type Database as SQLDatabase } from 'sql.js';
import { type Database, type Statement } from '../src/storage/schema';
import { Repository } from '../src/storage/repository';
export class TestDatabase implements Database {
  constructor(readonly raw: SQLDatabase) {
    raw.run('PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON');
  }
  async query<T>(sql: string, values: Statement['values'] = []) {
    const stmt = this.raw.prepare(sql);
    try {
      stmt.bind(values);
      const rows: T[] = [];
      while (stmt.step()) rows.push(stmt.getAsObject() as T);
      return rows;
    } finally {
      stmt.free();
    }
  }
  async batch(statements: Statement[]) {
    this.raw.run('BEGIN IMMEDIATE');
    try {
      for (const s of statements) {
        if (s.values?.length) this.raw.run(s.sql, s.values);
        else this.raw.exec(s.sql);
      }
      this.raw.run('COMMIT');
    } catch (e) {
      this.raw.run('ROLLBACK');
      throw e;
    }
  }
  async close() {
    this.raw.close();
  }
}
export async function testRepo() {
  const SQL = await initSqlJs();
  const db = new TestDatabase(new SQL.Database());
  const repo = new Repository(db);
  await repo.init();
  return repo;
}
