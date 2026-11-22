import { base, type PrayerEvent, type ConfessionItem } from '../storage/models';
import { Repository } from '../storage/repository';
import { localDate, validDate, daysBetween } from '../tasks/dates';

const writes = new WeakMap<Repository, Promise<void>>();
function serialize(repo: Repository, work: () => Promise<void>) {
  const next = (writes.get(repo) ?? Promise.resolve()).then(work);
  writes.set(
    repo,
    next.catch(() => {}),
  );
  return next;
}
export function setRosaryPrayed(
  repo: Repository,
  prayed: boolean,
  date = localDate(),
  at = new Date(),
) {
  return serialize(repo, async () => {
    if (!validDate(date) || date > localDate(at))
      throw new Error('Choose today or an earlier date.');
    const key = `rosary:${date}`;
    const [existing] = await repo.db.query<PrayerEvent>(
      'SELECT * FROM prayer_events WHERE generationKey=?',
      [key],
    );
    if (prayed) {
      if (existing && !existing.deletedAt) return;
      const event: PrayerEvent = {
        ...(existing ?? base()),
        visibility: 'private',
        kind: 'rosary',
        occurredAt: at.toISOString(),
        localDate: date,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        generationKey: key,
        deletedAt: null,
        updatedAt: at.toISOString(),
        revision: existing ? existing.revision + 1 : 1,
      };
      await repo.db.batch([repo.put('prayer_events', event)]);
    } else if (existing && !existing.deletedAt) {
      await repo.db.batch([
        repo.put('prayer_events', {
          ...existing,
          deletedAt: at.toISOString(),
          updatedAt: at.toISOString(),
          revision: existing.revision + 1,
        }),
      ]);
    }
  });
}
export function addConfessionItem(repo: Repository, title: string) {
  return serialize(repo, async () => {
    const clean = title.trim();
    if (!clean || clean.length > 500) throw new Error('Enter an item of 1–500 characters.');
    const item: ConfessionItem = { ...base(), visibility: 'private', title: clean };
    await repo.db.batch([repo.put('confession_items', item)]);
  });
}
export function removeConfessionItem(repo: Repository, id: string) {
  return serialize(repo, () =>
    repo.db.batch([{ sql: 'DELETE FROM confession_items WHERE id=?', values: [id] }]),
  );
}
// The log records only that confession was received. List contents are physically
// deleted in the same transaction and are deliberately excluded from backups.
export function receiveConfession(repo: Repository, requestId: string, at = new Date()) {
  return serialize(repo, async () => {
    if (!requestId.trim() || requestId.length > 100 || !Number.isFinite(at.getTime()))
      throw new Error('Could not record confession. Please try again.');
    const key = `confession:${requestId}`;
    const [existing] = await repo.db.query('SELECT id FROM prayer_events WHERE generationKey=?', [
      key,
    ]);
    if (existing) return;
    const event: PrayerEvent = {
      ...base(),
      visibility: 'private',
      kind: 'confession',
      occurredAt: at.toISOString(),
      localDate: localDate(at),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      generationKey: key,
    };
    await repo.db.batch([
      repo.put('prayer_events', event),
      { sql: 'DELETE FROM confession_items' },
    ]);
  });
}
export function lastConfession(events: PrayerEvent[]) {
  return events
    .filter((e) => !e.deletedAt && e.kind === 'confession')
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))[0];
}
export function confessionElapsed(events: PrayerEvent[], today = localDate()) {
  const last = lastConfession(events);
  if (!last) return 'No confession logged yet';
  const days = Math.max(0, daysBetween(last.localDate, today));
  return days === 0
    ? 'Last confession: today'
    : days === 1
      ? 'Last confession: yesterday'
      : `${days} days since your last confession`;
}
