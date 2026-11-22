import {
  base,
  defaultSettings,
  type TableName,
  type Tables,
  type Snapshot,
  type Settings,
} from './models';
import { migrate, type Database, type Statement } from './schema';
export const tableNames: TableName[] = [
  'prayer_events',
  'confession_items',
  'care_profiles',
  'categories',
  'vehicles',
  'people',
  'recurrence_rules',
  'occasions',
  'ideas',
  'tasks',
  'task_completions',
  'mileage_readings',
  'prayer_sessions',
  'prayer_intentions',
  'imported_records',
];
export class Repository {
  constructor(readonly db: Database) {}
  async init() {
    const check = await this.db.query<Record<string, string>>('PRAGMA quick_check');
    if (!check.length || Object.values(check[0])[0] !== 'ok')
      throw new Error('The local database failed its integrity check. It was not reset.');
    await migrate(this.db);
    const cats = await this.db.query('SELECT id FROM categories');
    if (!cats.length) {
      const names = [
        ['Marriage', 'heart'],
        ['Family / Fatherhood', 'users'],
        ['Home', 'home'],
        ['Vehicles', 'car'],
        ['Pets', 'paw'],
        ['Personal', 'sun'],
        ['Prayer / Spiritual Life', 'cross'],
      ];
      await this.db.batch(
        names.map(([name, icon], position) =>
          this.put('categories', {
            ...base(name === 'Home' || name === 'Vehicles' ? 'household' : 'private'),
            id: `10000000-0000-4000-8000-${String(position + 1).padStart(12, '0')}`,
            name,
            icon,
            position,
            hidden: 0,
          }),
        ),
      );
    }
  }
  async list<K extends TableName>(table: K, includeDeleted = false): Promise<Tables[K][]> {
    return this.db.query<Tables[K]>(
      `SELECT * FROM ${table}${includeDeleted ? '' : ' WHERE deletedAt IS NULL'}`,
    );
  }
  put<K extends TableName>(table: K, record: Tables[K]): Statement {
    const keys = Object.keys(record);
    if (!tableNames.includes(table) || keys.some((k) => !/^\w+$/.test(k)))
      throw new Error('Invalid record.');
    return {
      sql: `INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')}) ON CONFLICT(id) DO UPDATE SET ${keys
        .filter((k) => k !== 'id')
        .map((k) => `${k}=excluded.${k}`)
        .join(',')}`,
      values: keys.map((k) => (record as unknown as Record<string, string | number | null>)[k]),
    };
  }
  async save<K extends TableName>(table: K, record: Tables[K]) {
    await this.db.batch([this.put(table, { ...record, updatedAt: new Date().toISOString() })]);
  }
  async remove<K extends TableName>(table: K, record: Tables[K]) {
    await this.save(table, {
      ...record,
      deletedAt: new Date().toISOString(),
      revision: record.revision + 1,
    });
  }
  async getSettings(): Promise<Settings> {
    const rows = await this.db.query<{ value: string }>(
      "SELECT value FROM settings WHERE key='preferences'",
    );
    const saved = rows[0] ? JSON.parse(rows[0].value) : {};
    return {
      ...defaultSettings,
      ...saved,
      suggestionCadence: { ...defaultSettings.suggestionCadence, ...saved.suggestionCadence },
      notificationCategories: {
        ...defaultSettings.notificationCategories,
        ...saved.notificationCategories,
      },
      prepTemplates: { ...defaultSettings.prepTemplates, ...saved.prepTemplates },
    };
  }
  settingsStatement(settings: Settings): Statement {
    return {
      sql: "INSERT INTO settings(key,value) VALUES('preferences',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
      values: [JSON.stringify(settings)],
    };
  }
  async setSettings(settings: Settings) {
    await this.db.batch([this.settingsStatement(settings)]);
  }
  async snapshot(includeDeleted = false): Promise<Snapshot> {
    const data = Object.fromEntries(
      await Promise.all(tableNames.map(async (t) => [t, await this.list(t, includeDeleted)])),
    ) as Omit<Snapshot, 'settings'>;
    return { ...data, settings: await this.getSettings() };
  }
  async household<K extends TableName>(table: K) {
    return this.db.query<Tables[K]>(
      `SELECT * FROM ${table} WHERE visibility='household' AND deletedAt IS NULL`,
    );
  }
}
