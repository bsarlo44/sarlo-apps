import type { PrayerEvent, PrayerSession } from '../storage/models';
import { addDays, localDate, validDate } from '../tasks/dates';
export function prayerAnalytics(
  sessions: PrayerSession[],
  events: PrayerEvent[],
  today = localDate(),
) {
  const days = new Set<string>();
  const rosaryDays = new Set<string>();
  const confessionDays = new Set<string>();
  let seconds30 = 0;
  let seconds7 = 0;
  const start30 = addDays(today, -29);
  for (const session of sessions) {
    if (
      session.deletedAt ||
      session.durationSeconds <= 0 ||
      !validDate(session.localDate) ||
      session.localDate > today
    )
      continue;
    days.add(session.localDate);
    if (session.localDate >= addDays(today, -6)) seconds7 += session.durationSeconds;
    if (session.localDate >= start30) seconds30 += session.durationSeconds;
  }
  for (const event of events) {
    if (event.deletedAt || !validDate(event.localDate) || event.localDate > today) continue;
    if (event.kind === 'rosary') {
      days.add(event.localDate);
      rosaryDays.add(event.localDate);
    } else if (event.kind === 'confession') confessionDays.add(event.localDate);
  }
  const dates = [...days].sort();
  let longest = 0,
    run = 0,
    previous = '';
  for (const date of dates) {
    run = previous && addDays(previous, 1) === date ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = date;
  }
  let current = 0;
  let cursor = days.has(today) ? today : addDays(today, -1);
  while (days.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return {
    rosaries7: [...rosaryDays].filter((date) => date >= addDays(today, -6)).length,
    rosaries30: [...rosaryDays].filter((date) => date >= start30).length,
    rosariesTotal: rosaryDays.size,
    dates,
    confessionDates: [...confessionDays].sort(),
    rosaryDates: [...rosaryDays].sort(),
    minutes7: Math.floor(seconds7 / 60),
    current,
    longest,
    prayedToday: days.has(today),
    days7: dates.filter((date) => date >= addDays(today, -6)).length,
    days30: dates.filter((date) => date >= start30).length,
    minutes30: Math.floor(seconds30 / 60),
  };
}
