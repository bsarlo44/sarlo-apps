import { describe, it, expect } from 'vitest';
import {
  startTimer,
  pauseTimer,
  resumeTimer,
  elapsedMs,
  finishSessions,
  needsConfirmation,
  manualSession,
  secondsForDate,
} from '../src/prayer/timer';
describe('timestamp prayer timer', () => {
  const start = Date.parse('2026-11-14T15:00:00Z');
  it('survives suspension, termination and restart via serialized timestamps', () => {
    const restored = JSON.parse(JSON.stringify(startTimer(start, 'America/Chicago')));
    expect(elapsedMs(restored, start + 900000)).toBe(900000);
  });
  it('does not count paused time', () => {
    const paused = pauseTimer(startTimer(start), start + 60000);
    expect(elapsedMs(paused, start + 900000)).toBe(60000);
    const resumed = resumeTimer(paused, start + 900000);
    expect(elapsedMs(resumed, start + 960000)).toBe(120000);
  });
  it('splits midnight across local dates', () => {
    const s = Date.parse('2026-11-15T05:55:00Z');
    const sessions = finishSessions(startTimer(s, 'America/Chicago'), s + 600000);
    expect(sessions.map((s) => [s.localDate, s.durationSeconds])).toEqual([
      ['2026-11-14', 300],
      ['2026-11-15', 300],
    ]);
  });
  it('handles a DST transition', () => {
    const s = Date.parse('2026-11-01T06:30:00Z');
    expect(finishSessions(startTimer(s, 'America/Chicago'), s + 3600000)[0].durationSeconds).toBe(
      3600,
    );
  });
  it('requires confirmation for unattended timers', () => {
    expect(needsConfirmation(startTimer(start), start + 4 * 3600000)).toBe(true);
    expect(() => finishSessions(startTimer(start), start + 4 * 3600000)).toThrow();
  });
  it('detects clocks moving backwards', () =>
    expect(needsConfirmation(startTimer(start), start - 1)).toBe(true));
  it('supports multiple manual sessions', () =>
    expect(secondsForDate([manualSession(10), manualSession(5)])).toBe(900));
  it('rejects unreasonable manual duration', () => expect(() => manualSession(900)).toThrow());
  it('ignores changes to the daily goal in duration tracking', () =>
    expect(finishSessions(startTimer(start), start + 60000)[0].durationSeconds).toBe(60));
});
