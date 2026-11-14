import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { BrowserDatabase } from '../src/storage/database';
import { Repository } from '../src/storage/repository';
import { base } from '../src/storage/models';
const wasm = new URL('../node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url).pathname;
describe('persistent development SQLite adapter', () => {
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
});
