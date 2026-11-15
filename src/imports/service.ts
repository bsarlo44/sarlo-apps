import { base, type ImportedRecord } from '../storage/models';
import { Repository } from '../storage/repository';
import type { Statement } from '../storage/schema';
import { localDate } from '../tasks/dates';
import { groupSchema, type ImportGroup, type ImportRecord } from './format';
export interface ImportTarget {
  id: string | null;
  name: string;
  currentMileage?: number;
}
const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
function details(r: ImportRecord) {
  return [...r.services, r.notes].filter(Boolean).join('\n');
}
async function digest(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}
export async function recordKey(r: ImportRecord) {
  // Content identity deliberately excludes filename and page breaks, so re-exported reports dedupe.
  return digest(
    JSON.stringify([
      r.kind,
      r.date,
      r.mileage,
      normalize(r.provider),
      [...r.services].map(normalize).sort(),
      normalize(r.factKey),
      normalize(r.factValue),
      normalize(r.notes),
    ]),
  );
}
async function existingKey(r: ImportedRecord) {
  const services = r.factKey ? [] : r.details.split('\n').filter(Boolean);
  return recordKey({
    kind: r.kind,
    date: r.date,
    mileage: r.mileage,
    provider: r.provider,
    title: r.title,
    services,
    factKey: r.factKey,
    factValue: r.factValue,
    pages: [1],
    notes: '',
  });
}
export interface ReviewRow {
  record: ImportRecord;
  key: string;
  state: 'new' | 'duplicate' | 'conflict' | 'future';
  reason: string;
}
export async function reviewGroup(
  repo: Repository,
  input: ImportGroup,
  targetId: string | null,
): Promise<ReviewRow[]> {
  const group = groupSchema.parse(input);
  const all = (targetId ? await repo.list('imported_records', true) : []).filter((r) =>
    group.kind === 'vehicle' ? r.vehicleId === targetId : r.profileId === targetId,
  );
  const prior = await Promise.all(all.map(async (r) => ({ r, key: await existingKey(r) })));
  const seen = new Set<string>();
  return Promise.all(
    group.records.map(async (record) => {
      const key = await recordKey(record);
      const duplicate =
        seen.has(key) || prior.some((p) => p.key === key || p.r.importKey === `${targetId}:${key}`);
      seen.add(key);
      const conflict = prior.some(
        (p) =>
          !p.r.deletedAt &&
          (record.factKey
            ? p.r.factKey === record.factKey && p.r.factValue !== record.factValue
            : p.r.date === record.date &&
              normalize(p.r.provider) === normalize(record.provider) &&
              p.r.kind === record.kind &&
              p.key !== key),
      );
      return {
        record,
        key,
        state:
          record.date && record.date > localDate()
            ? 'future'
            : duplicate
              ? 'duplicate'
              : conflict
                ? 'conflict'
                : 'new',
        reason:
          record.date && record.date > localDate()
            ? 'Future-dated history cannot be imported.'
            : duplicate
              ? 'Already imported, including previously removed entries.'
              : conflict
                ? 'Existing fact or same-day service differs. Keep the existing entry or explicitly import this as additional evidence.'
                : '',
      };
    }),
  );
}
// Import is serialized independently of the UI. All target/record/reading writes are atomic.
const queues = new WeakMap<Repository, Promise<unknown>>();
export function importGroup(
  repo: Repository,
  input: ImportGroup,
  target: ImportTarget,
  selectedKeys: string[],
) {
  const job = (queues.get(repo) ?? Promise.resolve())
    .catch(() => {})
    .then(() => apply(repo, input, target, selectedKeys));
  queues.set(repo, job);
  return job;
}
async function apply(
  repo: Repository,
  input: ImportGroup,
  target: ImportTarget,
  selectedKeys: string[],
) {
  const group = groupSchema.parse(input);
  if (!target.name.trim() || target.name.length > 200) throw new Error('Choose a profile name.');
  const snapshot = await repo.snapshot();
  const vehicle =
    group.kind === 'vehicle' ? snapshot.vehicles.find((v) => v.id === target.id) : undefined;
  const home =
    group.kind === 'home'
      ? snapshot.care_profiles.find((p) => p.id === target.id && p.kind === 'home')
      : undefined;
  if (target.id && !vehicle && !home)
    throw new Error('That profile no longer exists. Choose another.');
  const assigned = snapshot.imported_records.find(
    (r) =>
      group.sourceId &&
      r.sourceRef.startsWith(group.sourceId + ' · page ') &&
      (group.kind === 'vehicle' ? r.vehicleId : r.profileId) !== target.id,
  );
  if (assigned)
    throw new Error(
      'This report is already assigned to another profile. Select that profile, or remove its incorrect imported records before reassigning.',
    );
  const rows = await reviewGroup(repo, group, target.id);
  const selected = rows.filter(
    (r) => selectedKeys.includes(r.key) && r.state !== 'duplicate' && r.state !== 'future',
  );
  if (!selected.length) throw new Error('No new entries selected.');
  if (selectedKeys.some((k) => !rows.some((r) => r.key === k)))
    throw new Error('The review changed. Review this document again.');
  const now = new Date().toISOString();
  const id = target.id ?? crypto.randomUUID();
  const statements: Statement[] = [];
  const history = selected
    .filter((r) => r.record.date && r.record.mileage !== null)
    .map((r) => r.record);
  const latest = [...history].sort(
    (a, b) => b.mileage! - a.mileage! || b.date!.localeCompare(a.date!),
  )[0];
  const maxMileage = Math.max(0, ...history.map((r) => r.mileage!));
  if (group.kind === 'vehicle') {
    if (!vehicle && !history.length && target.currentMileage === undefined)
      throw new Error(
        'No historical mileage is available. Enter the current odometer to create this vehicle.',
      );
    if (
      target.currentMileage !== undefined &&
      (!Number.isInteger(target.currentMileage) ||
        target.currentMileage < Math.max(vehicle?.mileage ?? 0, maxMileage) ||
        target.currentMileage > 10000000)
    )
      throw new Error(
        'Current mileage must be a whole number at least as high as existing and selected reported mileage.',
      );
    if (!vehicle)
      statements.push(
        repo.put('vehicles', {
          ...base(),
          id,
          name: target.name.trim(),
          make: '',
          model: '',
          year: null,
          vin: '',
          mileage: target.currentMileage ?? maxMileage,
          lastMileageAt:
            target.currentMileage !== undefined
              ? now
              : latest
                ? `${latest.date}T12:00:00.000Z`
                : now,
        }),
      );
    else if (target.currentMileage !== undefined)
      statements.push(
        repo.put('vehicles', {
          ...vehicle,
          mileage: target.currentMileage,
          lastMileageAt: now,
          updatedAt: now,
          revision: vehicle.revision + 1,
        }),
      );
    if (target.currentMileage !== undefined)
      statements.push(
        repo.put('mileage_readings', {
          ...base(),
          vehicleId: id,
          mileage: target.currentMileage,
          readAt: now,
        }),
      );
    // Historical readings remain date-only in imported_records. They are never misrepresented as today's readings.
  } else if (!home)
    statements.push(
      repo.put('care_profiles', {
        ...base(),
        id,
        kind: 'home',
        name: target.name.trim(),
        detail: 'Imported property facts; see document records.',
        nextDate: null,
        repeatDays: null,
      }),
    );
  const unique = new Set<string>();
  for (const row of selected) {
    if (unique.has(row.key)) continue;
    unique.add(row.key);
    const r = row.record;
    statements.push(
      repo.put('imported_records', {
        ...base(),
        vehicleId: group.kind === 'vehicle' ? id : null,
        profileId: group.kind === 'home' ? id : null,
        kind: r.kind,
        date: r.date,
        mileage: r.mileage,
        title: r.title,
        details: details(r),
        factKey: r.factKey,
        factValue: r.factValue,
        provider: r.provider,
        sourceName: group.sourceName,
        sourceRef: `${group.sourceId || 'Document'} · page ${r.pages.join(', ')}${group.asOf ? ` · report ${group.asOf}` : ''}`,
        importKey: `${id}:${row.key}`,
      }),
    );
  }
  // Retain report qualifications locally alongside records, including reviewed ambiguities.
  const qualifications = [
    ...group.warnings,
    ...rows
      .filter(
        (r) => r.state === 'future' || (!selectedKeys.includes(r.key) && r.state !== 'duplicate'),
      )
      .map(
        (r) =>
          `Not imported: ${r.record.date ?? ''} ${r.record.title}${r.record.factValue ? `: ${r.record.factValue}` : ''}. ${r.reason}`,
      ),
  ].join('\n');
  if (qualifications.length > 100000)
    throw new Error('Too many qualification notes. Import a smaller group.');
  if (qualifications) {
    const key = await digest(`${id}:${group.sourceId}:${qualifications}`);
    const exists = (await repo.list('imported_records', true)).some(
      (r) => r.importKey === `qualification:${key}`,
    );
    if (!exists)
      statements.push(
        repo.put('imported_records', {
          ...base(),
          vehicleId: group.kind === 'vehicle' ? id : null,
          profileId: group.kind === 'home' ? id : null,
          kind: 'note',
          date: group.asOf,
          mileage: null,
          title: 'Import qualifications',
          details: qualifications,
          factKey: '',
          factValue: '',
          provider: '',
          sourceName: group.sourceName,
          sourceRef: group.sourceId,
          importKey: `qualification:${key}`,
        }),
      );
  }
  await repo.db.batch(statements);
  return { id, imported: unique.size };
}
