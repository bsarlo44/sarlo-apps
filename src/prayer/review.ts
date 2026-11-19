import type { TimerState } from '../storage/models';
import type { Repository } from '../storage/repository';
import { finishSessions, manualSession } from './timer';
import { localDate } from '../tasks/dates';
export async function saveReviewedPrayer(
  repo: Repository,
  timer: TimerState,
  adjustment?: { minutes: number; date: string },
) {
  const settings = await repo.getSettings();
  if (timer.startedAt !== null || JSON.stringify(settings.timer) !== JSON.stringify(timer))
    throw new Error('This timer has changed. Reopen the current session before saving.');
  if (adjustment && adjustment.date > localDate())
    throw new Error('Choose today or an earlier date.');
  const sessions = adjustment
    ? [manualSession(adjustment.minutes, adjustment.date)]
    : finishSessions(timer);
  if (!sessions.length)
    throw new Error('There is no prayer time to save. Adjust the minutes or discard this session.');
  await repo.db.batch([
    ...sessions.map((s) => repo.put('prayer_sessions', s)),
    repo.settingsStatement({ ...settings, timer: null }),
  ]);
}
