import { z } from 'zod';
import { backupRows } from './validation';
import { SCHEMA_VERSION, type Statement } from '../storage/schema';
import { Repository, tableNames } from '../storage/repository';
import { defaultSettings, LOCAL_HOME, LOCAL_USER } from '../storage/models';
export const BACKUP_TABLES = [
  'households',
  'users',
  ...tableNames.filter((table) => table !== 'confession_items'),
  'occasion_preparation_templates',
  'generated_preparation_tasks',
  'maintenance_records',
  'calendar_event_links',
  'settings',
] as const;
const value = z.union([z.string().max(100000), z.number().finite(), z.null()]);
const payloadSchema = z
  .object({
    format: z.literal('steward-backup'),
    schemaVersion: z.number().int().min(1).max(SCHEMA_VERSION),
    createdAt: z.iso.datetime(),
    tables: z.record(z.string(), z.array(z.record(z.string(), value)).max(50000)),
  })
  .strict();
export type BackupPayload = z.infer<typeof payloadSchema>;
const envelopeSchema = z
  .object({
    format: z.literal('steward-encrypted'),
    version: z.literal(1),
    kdf: z.literal('PBKDF2-SHA256'),
    iterations: z.literal(600000),
    salt: z.string().max(40),
    iv: z.string().max(30),
    ciphertext: z.string().max(34000000),
  })
  .strict();
const enc = new TextEncoder();
const aad = enc.encode('Steward backup | v1 | PBKDF2-SHA256 | 600000 | AES-256-GCM');
function b64(bytes: Uint8Array) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 8192)
    out += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(out);
}
function unb64(s: string) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
async function derive(passphrase: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
export function validatePayload(input: unknown): BackupPayload {
  const payload = payloadSchema.parse(input);
  for (const table of Object.keys(payload.tables))
    if (!BACKUP_TABLES.includes(table as (typeof BACKUP_TABLES)[number]))
      throw new Error('Backup contains an unsupported table.');
  for (const table of BACKUP_TABLES)
    if (!payload.tables[table]) {
      if (table === 'care_profiles' && payload.schemaVersion < 3) payload.tables[table] = [];
      else if (table === 'imported_records' && payload.schemaVersion < 5)
        payload.tables[table] = [];
      else if (table === 'prayer_events' && payload.schemaVersion < 4) payload.tables[table] = [];
      else throw new Error(`Backup is missing ${table}.`);
    }
  if (
    payload.tables.households.length !== 1 ||
    payload.tables.households[0].id !== LOCAL_HOME ||
    !payload.tables.users.some((user) => user.id === LOCAL_USER) ||
    payload.tables.users.some((user) => user.householdId !== LOCAL_HOME)
  )
    throw new Error('Backup identity is not supported by this version.');
  for (const [table, rows] of Object.entries(payload.tables)) {
    for (const row of rows) {
      if (!backupRows[table]?.safeParse(row).success)
        throw new Error('Backup contains invalid ' + table + ' records.');
    }
  }
  const total = Object.values(payload.tables).reduce((n, rows) => n + rows.length, 0);
  if (total > 50000) throw new Error('Backup exceeds the supported record count.');
  return payload;
}
export async function createPayload(repo: Repository): Promise<BackupPayload> {
  const tables: BackupPayload['tables'] = {};
  for (const table of BACKUP_TABLES) tables[table] = await repo.db.query(`SELECT * FROM ${table}`);
  return {
    format: 'steward-backup',
    schemaVersion: SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    tables,
  };
}
export async function encryptBackup(payload: BackupPayload, passphrase: string) {
  if (passphrase.length < 12) throw new Error('Use a passphrase of at least 12 characters.');
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await derive(passphrase, salt);
  const plaintext = enc.encode(JSON.stringify(validatePayload(payload)));
  if (plaintext.byteLength > 25000000) throw new Error('Backup is too large.');
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad },
    key,
    plaintext,
  );
  return JSON.stringify({
    format: 'steward-encrypted',
    version: 1,
    kdf: 'PBKDF2-SHA256',
    iterations: 600000,
    salt: b64(salt),
    iv: b64(iv),
    ciphertext: b64(new Uint8Array(ciphertext)),
  });
}
export async function decryptBackup(text: string, passphrase: string): Promise<BackupPayload> {
  if (text.length > 34001000) throw new Error('Backup is too large.');
  let plain: unknown;
  try {
    const envelope = envelopeSchema.parse(JSON.parse(text));
    const salt = unb64(envelope.salt),
      iv = unb64(envelope.iv);
    if (salt.length !== 16 || iv.length !== 12) throw new Error();
    const key = await derive(passphrase, salt);
    const bytes = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: aad },
      key,
      unb64(envelope.ciphertext),
    );
    plain = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error('The passphrase is incorrect or the backup is damaged.');
  }
  try {
    return validatePayload(plain);
  } catch {
    throw new Error(
      'Backup data or schema is unsupported. Please update Steward if this backup came from a newer version.',
    );
  }
}
export async function restorePreview(repo: Repository, payload: BackupPayload) {
  validatePayload(payload);
  const counts = [];
  for (const table of tableNames) {
    if (table === 'confession_items') continue;
    const current = new Set((await repo.list(table, true)).map((r) => r.id));
    const rows = payload.tables[table] ?? [];
    counts.push({
      table,
      incoming: rows.length,
      conflicts: rows.filter((r) => current.has(String(r.id))).length,
    });
  }
  return counts;
}
// Merge-only restore: existing IDs always win. One transaction protects all references and rows.
export async function restoreBackup(repo: Repository, input: BackupPayload) {
  const payload = validatePayload(input);
  const statements: Statement[] = [];
  for (const table of BACKUP_TABLES) {
    const columns = await repo.db.query<{
      name: string;
      notnull: number;
      dflt_value: unknown;
      pk: number;
    }>(`PRAGMA table_info(${table})`);
    const allowed = new Set(columns.map((c) => c.name));
    for (const row of payload.tables[table] ?? []) {
      const keys = Object.keys(row);
      if (!keys.length || keys.some((k) => !allowed.has(k)))
        throw new Error('Backup has invalid record fields.');
      if (columns.some((c) => (c.notnull || c.pk) && c.dflt_value === null && !(c.name in row)))
        throw new Error('Backup has incomplete records.');
      if (
        row.visibility !== undefined &&
        !['private', 'household'].includes(String(row.visibility))
      )
        throw new Error('Backup has invalid privacy metadata.');
      if (table === 'settings') {
        if (row.key !== 'preferences') continue;
        const prefs = JSON.parse(String(row.value));
        row.value = JSON.stringify({
          ...defaultSettings,
          ...prefs,
          timer: null,
          calendarEnabled: false,
          calendarIds: [],
          allowSystemBackup: false,
        });
      }
      statements.push({
        sql: `INSERT INTO ${table}(${keys.join(',')}) VALUES(${keys.map(() => '?').join(',')}) ON CONFLICT DO NOTHING`,
        values: keys.map((k) => row[k]),
      });
    }
  }
  await repo.db.batch(statements);
}
export async function eraseAll(repo: Repository) {
  const ordered = [
    'imported_records',
    'confession_items',
    'prayer_events',
    'notification_schedule',
    'calendar_event_links',
    'maintenance_records',
    'generated_preparation_tasks',
    'task_completions',
    'tasks',
    'ideas',
    'occasions',
    'mileage_readings',
    'recurrence_rules',
    'vehicles',
    'prayer_sessions',
    'prayer_intentions',
    'people',
    'care_profiles',
    'occasion_preparation_templates',
    'liturgical_calendar_entries',
    'settings',
    'categories',
  ];
  await repo.db.batch(ordered.map((table) => ({ sql: `DELETE FROM ${table}` })));
  await repo.db
    .batch([{ sql: 'PRAGMA wal_checkpoint(TRUNCATE)' }, { sql: 'VACUUM' }])
    .catch(() => {});
  await repo.init();
}
