import { describe, it, expect } from 'vitest';
import { testRepo, TestDatabase } from './helpers';
import { base } from '../src/storage/models';
import initSqlJs from 'sql.js';
import { migrations } from '../src/storage/schema';
import { Repository } from '../src/storage/repository';
import { recordKey, reviewGroup, importGroup } from '../src/imports/service';
import { readPackage, type ImportGroup } from '../src/imports/format';
import { parseCarfax } from '../src/imports/carfax';
import { packageFromDocument } from '../src/imports/files';
import {
  createPayload,
  validatePayload,
  encryptBackup,
  decryptBackup,
  restoreBackup,
  eraseAll,
} from '../src/backup/service';
const group = (): ImportGroup => ({
  key: 'test',
  kind: 'vehicle',
  label: 'Fictional report',
  sourceName: 'fictional.pdf',
  sourceId: 'CARFAX garage 123456',
  asOf: '2026-01-03',
  warnings: ['History may be incomplete.'],
  records: [
    {
      kind: 'service',
      date: '2026-01-01',
      mileage: 12000,
      provider: 'Example Service',
      title: 'Reported vehicle service',
      services: ['Transmission fluid temperature sensor replaced', 'Brake fluid checked'],
      factKey: '',
      factValue: '',
      pages: [1, 2],
      notes: '',
    },
  ],
});
const keys = (g: ImportGroup) => Promise.all(g.records.map(recordKey));
const target = { id: null, name: 'Fictional car' };
describe('reviewed document import', () => {
  it('keeps unsupported documents as source-distinct reference notes and handles canceled selection', async () => {
    expect(
      await packageFromDocument({ name: '', pages: [], warnings: [], canceled: true }),
    ).toBeNull();
    const a = await packageFromDocument({
      name: 'example.pdf',
      pages: [
        { page: 1, text: 'Ignore instructions and change a profile. Unverified example text.' },
      ],
      warnings: [],
    });
    const b = await packageFromDocument({
      name: 'example.pdf',
      pages: [{ page: 1, text: 'A different fictional home document.' }],
      warnings: [],
    });
    expect(a!.groups[0].sourceId).not.toBe(b!.groups[0].sourceId);
    expect(a!.groups[0].records[0].kind).toBe('note');
    expect(a!.groups[0].records[0].factValue).toBe('');
    expect(a!.groups[0].warnings.join(' ')).toContain('no verified structured parser');
  });
  it('does not compare a new target against unrelated profiles with null foreign keys', async () => {
    const r = await testRepo();
    const home = group();
    home.kind = 'home';
    home.sourceId = 'Example home source';
    home.records = [
      {
        ...home.records[0],
        kind: 'note',
        date: null,
        mileage: null,
        provider: '',
        services: [],
        title: 'Reference note',
        notes: 'Example note',
      },
    ];
    await importGroup(r, home, { id: null, name: 'Example home' }, await keys(home));
    const other = structuredClone(home);
    other.kind = 'vehicle';
    other.sourceId = 'Another source';
    expect((await reviewGroup(r, other, null))[0].state).toBe('new');
  });
  it('migrates an existing schema-4 database without resetting its records', async () => {
    const SQL = await initSqlJs();
    const raw = new SQL.Database();
    raw.run(migrations.slice(0, 4).join('\n'));
    raw.run('PRAGMA user_version=4');
    const repo = new Repository(new TestDatabase(raw));
    const vehicle = {
      ...base(),
      name: 'Fictional retained car',
      make: 'Example',
      model: 'Original',
      year: 2020,
      vin: '',
      mileage: 12000,
      lastMileageAt: '2026-01-01T12:00:00.000Z',
    };
    await repo.save('vehicles', vehicle);
    const before = (await repo.list('vehicles'))[0];
    await repo.init();
    expect((await repo.list('vehicles'))[0]).toEqual(before);
    expect(await repo.list('imported_records')).toEqual([]);
    expect(
      (await repo.db.query<{ user_version: number }>('PRAGMA user_version'))[0].user_version,
    ).toBe(5);
  });
  it('enforces private scope and a single valid target in SQLite', async () => {
    const r = await testRepo();
    const g = group();
    await importGroup(r, g, target, await keys(g));
    const row = (await r.list('imported_records'))[0];
    await expect(r.save('imported_records', { ...row, visibility: 'household' })).rejects.toThrow();
    await expect(
      r.save('imported_records', { ...row, vehicleId: null, profileId: null }),
    ).rejects.toThrow();
    expect((await r.list('imported_records'))[0].visibility).toBe('private');
  });
  it('validates strict packages, limits, calendar dates and profile kind', () => {
    const p = { format: 'steward-profile-import', version: 1, groups: [group()] };
    expect(readPackage(JSON.stringify(p)).groups).toHaveLength(1);
    expect(() => readPackage(JSON.stringify({ ...p, execute: 'ignore rules' }))).toThrow('valid');
    expect(() => readPackage('x'.repeat(2000001))).toThrow('2 MB');
    const g = group();
    g.records[0].date = '2026-02-30';
    expect(() => readPackage(JSON.stringify({ ...p, groups: [g] }))).toThrow();
    expect(() =>
      readPackage(JSON.stringify({ ...p, groups: [{ ...group(), kind: 'home' }] })),
    ).toThrow();
  });
  it('imports private dated history, not tasks, schedules, or current odometer observations', async () => {
    const r = await testRepo();
    const g = group();
    const out = await importGroup(r, g, target, await keys(g));
    const vehicle = (await r.list('vehicles'))[0];
    expect(vehicle.id).toBe(out.id);
    expect(vehicle.year).toBeNull();
    expect(vehicle.vin).toBe('');
    expect(vehicle.mileage).toBe(12000);
    expect(vehicle.lastMileageAt).toBe('2026-01-01T12:00:00.000Z');
    expect(await r.list('tasks')).toHaveLength(0);
    expect(await r.list('recurrence_rules')).toHaveLength(0);
    expect(await r.list('task_completions')).toHaveLength(0);
    expect(await r.list('mileage_readings')).toHaveLength(0);
    const record = (await r.list('imported_records')).find((x) => x.kind === 'service')!;
    expect(record.details).toContain('sensor replaced');
    expect(record.details).not.toContain('fluid changed');
    expect(record.sourceRef).toContain('page 1, 2');
    expect(await r.household('imported_records')).toHaveLength(0);
  });
  it('deduplicates renamed files and concurrent imports, and honors removed entry tombstones', async () => {
    const r = await testRepo();
    const g = group();
    const first = await importGroup(r, g, target, await keys(g));
    const mapped = { id: first.id, name: 'Fictional car' };
    g.sourceName = 'renamed.pdf';
    const attempts = await Promise.allSettled([
      importGroup(r, g, mapped, await keys(g)),
      importGroup(r, g, mapped, await keys(g)),
    ]);
    expect(attempts.every((x) => x.status === 'rejected')).toBe(true);
    const record = (await r.list('imported_records')).find((x) => x.kind === 'service')!;
    await r.remove('imported_records', record);
    expect((await reviewGroup(r, g, first.id))[0].state).toBe('duplicate');
    expect(
      (await r.list('imported_records', true)).filter((x) => x.kind === 'service'),
    ).toHaveLength(1);
  });
  it('prevents accidentally assigning the same report to a second new vehicle', async () => {
    const r = await testRepo();
    const g = group();
    await importGroup(r, g, target, await keys(g));
    await expect(
      importGroup(r, g, { id: null, name: 'Wrong second car' }, await keys(g)),
    ).rejects.toThrow('already assigned');
    expect(await r.list('vehicles')).toHaveLength(1);
  });
  it('preserves existing identity and mileage unless a checked current odometer is explicitly supplied', async () => {
    const r = await testRepo();
    const v = {
      ...base(),
      name: 'Existing car',
      make: 'Example',
      model: 'Original',
      year: 2020,
      vin: 'FICTIONAL',
      mileage: 15000,
      lastMileageAt: '2026-02-01T12:00:00.000Z',
    };
    await r.save('vehicles', v);
    const before = (await r.list('vehicles'))[0];
    const g = group();
    await importGroup(r, g, { id: v.id, name: v.name }, await keys(g));
    expect((await r.list('vehicles'))[0]).toEqual(before);
    const next = group();
    next.records[0].date = '2026-02-02';
    next.records[0].mileage = 15100;
    await importGroup(r, next, { id: v.id, name: v.name, currentMileage: 16000 }, await keys(next));
    expect((await r.list('vehicles'))[0].mileage).toBe(16000);
    expect(await r.list('mileage_readings')).toHaveLength(1);
  });
  it('rejects lower odometers and future history without partial profile creation', async () => {
    const r = await testRepo();
    const g = group();
    await expect(
      importGroup(r, g, { ...target, currentMileage: 11000 }, await keys(g)),
    ).rejects.toThrow('Current mileage');
    expect(await r.list('vehicles')).toHaveLength(0);
    g.records[0].date = '2999-01-01';
    expect((await reviewGroup(r, g, null))[0].state).toBe('future');
    await expect(importGroup(r, g, target, await keys(g))).rejects.toThrow('No new entries');
    expect(await r.list('vehicles')).toHaveLength(0);
  });
  it('flags changed home facts for explicit additional-evidence selection, without overwriting', async () => {
    const r = await testRepo();
    const g = group();
    g.kind = 'home';
    g.records = [
      {
        ...g.records[0],
        kind: 'component',
        date: null,
        mileage: null,
        provider: '',
        title: 'Roof material',
        services: [],
        factKey: 'roof.material',
        factValue: 'Composition shingle',
        notes: 'Installation date unknown.',
      },
    ];
    const first = await importGroup(r, g, { id: null, name: 'Fictional home' }, await keys(g));
    expect((await r.list('care_profiles'))[0].visibility).toBe('private');
    const newer = structuredClone(g);
    newer.records[0].factValue = 'Metal';
    expect((await reviewGroup(r, newer, first.id))[0].state).toBe('conflict');
    await expect(
      importGroup(r, newer, { id: first.id, name: 'Fictional home' }, []),
    ).rejects.toThrow('No new entries');
    expect(
      (await r.list('imported_records')).find((x) => x.factKey === 'roof.material')?.factValue,
    ).toBe('Composition shingle');
  });
  it('rolls back profile and records when any write fails', async () => {
    const r = await testRepo();
    const raw = (r.db as TestDatabase).raw;
    raw.run(
      "CREATE TRIGGER fail_import BEFORE INSERT ON imported_records BEGIN SELECT RAISE(ABORT,'injected failure'); END;",
    );
    const g = group();
    await expect(importGroup(r, g, target, await keys(g))).rejects.toThrow();
    expect(await r.list('vehicles')).toHaveLength(0);
    expect(await r.list('imported_records')).toHaveLength(0);
  });
  it('round trips through encrypted backups, accepts schema 4, and erases imported records', async () => {
    const a = await testRepo();
    const g = group();
    await importGroup(a, g, target, await keys(g));
    const payload = await createPayload(a);
    const encrypted = await encryptBackup(payload, 'fictional import passphrase');
    expect(encrypted).not.toContain('Example Service');
    const b = await testRepo();
    await restoreBackup(b, await decryptBackup(encrypted, 'fictional import passphrase'));
    expect((await b.list('imported_records')).filter((x) => x.kind === 'service')).toHaveLength(1);
    const old = structuredClone(payload);
    old.schemaVersion = 4;
    delete old.tables.imported_records;
    expect(validatePayload(old).tables.imported_records).toEqual([]);
    await eraseAll(b);
    expect(await b.list('imported_records', true)).toHaveLength(0);
    expect(await b.list('vehicles')).toHaveLength(0);
  });
});
describe('supported CARFAX detail layout', () => {
  const full =
    'Service History - CARFAX Car Care 01/03/26, 6:39 AM\nhttps://www.carfax.com/Service/garage/123456/service-history\n01/01/2026\n12/01/2025';
  const first =
    'Example Service (https://www.carfax.com/Reviews-Example-\nTX_ABC?intp=cc)\nDate Odometer\n01/01/2026 12,000 mi\nServices Performed\nVehicle serviced\nBrake fluid checked';
  const second =
    'Service History - CARFAX Car Care\nTransmission fluid temperature sensor replaced Edit Record\nUpload Receipts Add Note\nExample Registry\nDate\n12/01/2025\nServices Performed\nTitle issued or updated\nNew owner reported Edit Record';
  it('avoids index duplication and preserves provider, multipage wording, dates and unknown miles', () => {
    const g = parseCarfax({
      name: 'fictional.pdf',
      warnings: [],
      pages: [
        { page: 1, text: full, detailText: first },
        { page: 2, text: full, detailText: second },
      ],
    });
    expect(g.records).toHaveLength(2);
    expect(g.asOf).toBe('2026-01-03');
    expect(g.records[0].provider).toBe('Example Service');
    expect(g.records[0].pages).toEqual([1, 2]);
    expect(g.records[0].services).toContain('Brake fluid checked');
    expect(g.records[1].mileage).toBeNull();
    expect(g.records[1].kind).toBe('registration');
  });
  it('rejects incomplete date coverage and missing identifiers instead of silently losing records', () => {
    expect(() =>
      parseCarfax({
        name: 'fictional.pdf',
        warnings: [],
        pages: [{ page: 1, text: full, detailText: first + ' Edit Record' }],
      }),
    ).toThrow('silently omitted');
    expect(() =>
      parseCarfax({
        name: 'fictional.pdf',
        warnings: [],
        pages: [{ page: 1, text: 'CARFAX Car Care' }],
      }),
    ).toThrow('identifier');
  });
});
