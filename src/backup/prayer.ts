import { BACKUP_TABLES, validatePayload, type BackupPayload } from './service';
import type { Repository } from '../storage/repository';
import { defaultSettings } from '../storage/models';
import { SCHEMA_VERSION } from '../storage/schema';
const prayerTables = [
  'households',
  'users',
  'prayer_sessions',
  'prayer_intentions',
  'prayer_events',
  'settings',
] as const;
// Keep the portable envelope compatible with Steward while omitting other areas of life.
export function prayerPayload(input: BackupPayload): BackupPayload {
  const source = validatePayload(input);
  const tables = Object.fromEntries(
    BACKUP_TABLES.map((table) => [table, []]),
  ) as BackupPayload['tables'];
  for (const table of prayerTables) tables[table] = source.tables[table].map((row) => ({ ...row }));
  tables.prayer_intentions = tables.prayer_intentions.map((row) => ({ ...row, personId: null }));
  tables.settings = tables.settings
    .filter((row) => row.key === 'preferences')
    .map((row) => {
      const settings = JSON.parse(String(row.value));
      return {
        ...row,
        value: JSON.stringify({
          ...defaultSettings,
          onboarded: true,
          automaticSuggestions: false,
          theme: settings.theme ?? defaultSettings.theme,
          prayerGoal: settings.prayerGoal ?? defaultSettings.prayerGoal,
        }),
      };
    });
  return validatePayload({ ...source, tables });
}
export async function createPrayerPayload(repo: Repository) {
  const tables = Object.fromEntries(
    BACKUP_TABLES.map((table) => [table, []]),
  ) as BackupPayload['tables'];
  for (const table of prayerTables) tables[table] = await repo.db.query(`SELECT * FROM ${table}`);
  return prayerPayload({
    format: 'steward-backup',
    schemaVersion: SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    tables,
  });
}
