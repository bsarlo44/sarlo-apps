import { Capacitor, registerPlugin } from '@capacitor/core';
import initSqlJs, { type Database as SQLDatabase } from 'sql.js';
import { acquireBrowserOwnership } from '../web/ownership';
import wasm from 'sql.js/dist/sql-wasm.wasm?url';
import type { Database, Statement } from './schema';
export interface NativeBridge {
  query(options: {
    sql: string;
    values: Statement['values'];
  }): Promise<{ rows: Record<string, unknown>[] }>;
  batch(options: { statements: Statement[] }): Promise<void>;
  accessibility(): Promise<{ scale: number }>;
  appearance(options: { theme: 'dark' | 'light' | 'system' }): Promise<void>;
  addListener(
    event: 'textSizeChanged',
    listener: (data: { scale: number }) => void,
  ): Promise<{ remove: () => Promise<void> }>;
  configureProtection(options: { allowBackup: boolean }): Promise<void>;
  deleteAll(): Promise<void>;
  close(): Promise<void>;
}
export const StewardNative = registerPlugin<NativeBridge>('StewardNative');
export class NativeDatabase implements Database {
  async query<T>(sql: string, values: Statement['values'] = []) {
    return (await StewardNative.query({ sql, values })).rows as T[];
  }
  async batch(statements: Statement[]) {
    await StewardNative.batch({ statements });
  }
  async close() {
    await StewardNative.close();
  }
}
// Production web adapter: local SQLite snapshots in IndexedDB, without native file protection.
// Keep the original database name to preserve existing browser records.
export class BrowserDatabase implements Database {
  private db!: SQLDatabase;
  private idb!: IDBDatabase;
  private queue: Promise<unknown> = Promise.resolve();
  constructor(
    private name = 'steward-development',
    private wasmPath = wasm,
    private releaseOwnership?: () => void,
  ) {}
  async open() {
    const SQL = await initSqlJs({ locateFile: () => this.wasmPath });
    this.idb = await new Promise((resolve, reject) => {
      const request = indexedDB.open(this.name, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('sqlite');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('Cannot open local storage.'));
    });
    const bytes = await new Promise<Uint8Array | undefined>((resolve, reject) => {
      const tx = this.idb.transaction('sqlite', 'readonly');
      const req = tx.objectStore('sqlite').get('database');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(new Error('Cannot read local database.'));
    });
    if (
      bytes &&
      (bytes.length < 100 || new TextDecoder().decode(bytes.slice(0, 16)) !== 'SQLite format 3\0')
    ) {
      this.idb.close();
      throw new Error('The local database is damaged. It has not been replaced.');
    }
    this.db = bytes ? new SQL.Database(bytes) : new SQL.Database();
    this.db.run('PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON');
    return this;
  }
  async query<T>(sql: string, values: Statement['values'] = []) {
    await this.queue;
    const s = this.db.prepare(sql);
    try {
      s.bind(values);
      const out: T[] = [];
      while (s.step()) out.push(s.getAsObject() as T);
      return out;
    } finally {
      s.free();
    }
  }
  batch(statements: Statement[]) {
    const task = this.queue.then(async () => {
      const before = this.db.export();
      this.db.run('PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON');
      this.db.run('BEGIN IMMEDIATE');
      try {
        for (const s of statements) {
          if (s.values?.length) this.db.run(s.sql, s.values);
          else this.db.exec(s.sql);
        }
        this.db.run('COMMIT');
        const bytes = this.db.export();
        await new Promise<void>((resolve, reject) => {
          const tx = this.idb.transaction('sqlite', 'readwrite');
          tx.objectStore('sqlite').put(bytes, 'database');
          tx.oncomplete = () => resolve();
          tx.onerror = () =>
            reject(new Error('Local storage is full or unavailable. No changes were saved.'));
          tx.onabort = () => reject(new Error('Local save was interrupted.'));
        });
      } catch (error) {
        try {
          this.db.run('ROLLBACK');
        } catch {
          /* committed before persistence failed */
        }
        this.db.close();
        const SQL = await initSqlJs({ locateFile: () => this.wasmPath });
        this.db = new SQL.Database(before);
        this.db.run('PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON');
        throw error;
      }
    });
    this.queue = task.catch(() => {});
    return task;
  }
  async close() {
    await this.queue;
    this.db.close();
    this.idb.close();
    this.releaseOwnership?.();
  }
}
export async function openDatabase(): Promise<Database> {
  if (Capacitor.getPlatform() === 'ios') return new NativeDatabase();
  if (Capacitor.isNativePlatform()) throw new Error('Steward currently supports iOS only.');
  const release = await acquireBrowserOwnership(navigator.locks);
  try {
    return await new BrowserDatabase(undefined, undefined, release).open();
  } catch (error) {
    release();
    throw error;
  }
}
