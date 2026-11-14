import type { TimerState, PrayerSession } from '../storage/models';
import { base } from '../storage/models';
import { localDate, validDate } from '../tasks/dates';
export function startTimer(
  now = Date.now(),
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
): TimerState {
  return { startedAt: now, accumulatedMs: 0, sessionStartedAt: now, segments: [], timeZone };
}
export function elapsedMs(timer: TimerState, now = Date.now()) {
  return timer.accumulatedMs + (timer.startedAt === null ? 0 : Math.max(0, now - timer.startedAt));
}
export function pauseTimer(timer: TimerState, now = Date.now()): TimerState {
  if (timer.startedAt === null) return timer;
  return {
    ...timer,
    startedAt: null,
    accumulatedMs: elapsedMs(timer, now),
    segments: [...timer.segments, { start: timer.startedAt, end: Math.max(now, timer.startedAt) }],
  };
}
export function resumeTimer(timer: TimerState, now = Date.now()): TimerState {
  return timer.startedAt === null ? { ...timer, startedAt: now } : timer;
}
export function needsConfirmation(timer: TimerState, now = Date.now()) {
  return (
    elapsedMs(timer, now) > 2 * 60 * 60 * 1000 ||
    now < timer.sessionStartedAt ||
    (timer.startedAt !== null && now < timer.startedAt)
  );
}
export function finishSessions(timer: TimerState, now = Date.now()): PrayerSession[] {
  if (needsConfirmation(timer, now))
    throw new Error('Please confirm how many minutes you actually prayed.');
  const paused = pauseTimer(timer, now);
  const byDate = new Map<string, { ms: number; start: number; end: number }>();
  for (const segment of paused.segments) {
    let cursor = segment.start;
    while (cursor < segment.end) {
      const date = localDate(new Date(cursor), timer.timeZone);
      let end = Math.min(segment.end, cursor + 86400000);
      if (localDate(new Date(end - 1), timer.timeZone) !== date) {
        let low = cursor,
          high = end;
        while (high - low > 1) {
          const mid = Math.floor((low + high) / 2);
          if (localDate(new Date(mid), timer.timeZone) === date) low = mid;
          else high = mid;
        }
        end = high;
      }
      const entry = byDate.get(date) ?? { ms: 0, start: cursor, end };
      entry.ms += end - cursor;
      entry.end = end;
      byDate.set(date, entry);
      cursor = end;
    }
  }
  return [...byDate]
    .filter(([, v]) => v.ms >= 1000)
    .map(([date, v]) => ({
      ...base(),
      startedAt: new Date(v.start).toISOString(),
      endedAt: new Date(v.end).toISOString(),
      durationSeconds: Math.floor(v.ms / 1000),
      localDate: date,
      timeZone: timer.timeZone,
      manual: 0,
    }));
}
export function manualSession(minutes: number, date = localDate()): PrayerSession {
  if (!validDate(date)) throw new Error('Choose a valid local date.');
  if (!Number.isFinite(minutes) || minutes <= 0 || minutes > 720)
    throw new Error('Enter a duration between 1 and 720 minutes.');
  const now = new Date().toISOString();
  return {
    ...base(),
    startedAt: now,
    endedAt: now,
    durationSeconds: Math.round(minutes * 60),
    localDate: date,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    manual: 1,
  };
}
export function secondsForDate(sessions: PrayerSession[], date = localDate()) {
  return sessions
    .filter((s) => !s.deletedAt && s.localDate === date)
    .reduce((sum, s) => sum + s.durationSeconds, 0);
}
