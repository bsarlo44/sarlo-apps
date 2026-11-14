import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { Snapshot } from '../storage/models';
import { localDate, addDays } from '../tasks/dates';
import { secondsForDate } from '../prayer/timer';
import type { Repository } from '../storage/repository';
export interface PlannedNotification {
  id: number;
  sourceId: string;
  at: Date;
  title: string;
  body: string;
}
export function stableId(value: string) {
  let hash = 2166136261;
  for (const c of value) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  return ((hash >>> 0) % 2147483646) + 1;
}
export function applyQuietHours(at: Date, start: string, end: string) {
  const time = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
  const quiet = start > end ? time >= start || time < end : time >= start && time < end;
  if (!quiet || start === end) return at;
  const out = new Date(at);
  if (start > end && time >= start) out.setDate(out.getDate() + 1);
  const [h, m] = end.split(':').map(Number);
  out.setHours(h, m, 0, 0);
  return out;
}
export function planNotifications(data: Snapshot, now = new Date()): PlannedNotification[] {
  const s = data.settings,
    plans: PlannedNotification[] = [];
  const ids = new Set<number>();
  const add = (sourceId: string, at: Date, title: string) => {
    at = applyQuietHours(at, s.quietStart, s.quietEnd);
    if (at <= now || at.getTime() > now.getTime() + 30 * 86400000) return;
    let id = stableId(sourceId);
    while (ids.has(id)) id = (id % 2147483646) + 1;
    ids.add(id);
    plans.push({
      id,
      sourceId,
      at,
      title: s.genericNotifications ? 'A moment for what matters' : title,
      body: s.genericNotifications
        ? 'Open Steward when you have a moment.'
        : 'A gentle reminder from Steward.',
    });
  };
  for (const task of data.tasks) {
    if (task.status !== 'open' || task.deletedAt) continue;
    const allowed = task.occasionId
      ? s.notificationCategories.occasions
      : task.routineId
        ? s.notificationCategories.maintenance
        : s.notificationCategories.tasks;
    if (!allowed) continue;
    if (task.reminderAt) add(`task:${task.id}`, new Date(task.reminderAt), task.title);
    else if ((task.occasionId || task.routineId) && task.dueDate)
      add(`task:${task.id}`, new Date(`${task.dueDate}T09:00:00`), task.title);
  }
  if (s.notificationCategories.prayer) {
    for (let day = 0; day < 7; day++)
      add(
        `prayer:${addDays(localDate(now), day)}`,
        new Date(`${addDays(localDate(now), day)}T${s.prayerReminder}:00`),
        'A little time for prayer',
      );
    if (
      s.eveningReminder &&
      secondsForDate(data.prayer_sessions, localDate(now)) < s.prayerGoal * 60
    )
      add(
        `evening:${localDate(now)}`,
        new Date(`${localDate(now)}T20:00:00`),
        'Make a little room for prayer',
      );
  }
  return plans.sort((a, b) => +a.at - +b.at || a.sourceId.localeCompare(b.sourceId)).slice(0, 60);
}
export async function notificationPermission(request = false) {
  if (Capacitor.getPlatform() !== 'ios') return 'unavailable';
  const result = request
    ? await LocalNotifications.requestPermissions()
    : await LocalNotifications.checkPermissions();
  return result.display;
}
async function scheduleNotifications(repo: Repository, data: Snapshot) {
  if (Capacitor.getPlatform() !== 'ios') return;
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length)
    await LocalNotifications.cancel({
      notifications: pending.notifications.map((n) => ({ id: n.id })),
    });
  if ((await notificationPermission()) !== 'granted') {
    await repo.db.batch([{ sql: 'DELETE FROM notification_schedule' }]);
    return;
  }
  const plan = planNotifications(data);
  if (plan.length)
    await LocalNotifications.schedule({
      notifications: plan.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        schedule: { at: n.at },
        sound: 'default',
      })),
    });
  await repo.db.batch([
    { sql: 'DELETE FROM notification_schedule' },
    ...plan.map((n) => ({
      sql: 'INSERT INTO notification_schedule(id,sourceId,fireAt) VALUES(?,?,?)',
      values: [n.id, n.sourceId, n.at.toISOString()],
    })),
  ]);
}

let scheduleQueue: Promise<unknown> = Promise.resolve();
export function reconcileNotifications(repo: Repository, data: Snapshot) {
  const result = scheduleQueue.then(() => scheduleNotifications(repo, data));
  scheduleQueue = result.catch(() => {});
  return result;
}
