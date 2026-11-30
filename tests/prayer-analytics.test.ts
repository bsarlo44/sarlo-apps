import { describe, it, expect } from 'vitest';
import { prayerAnalytics } from '../src/prayer/analytics';
import { base, type PrayerEvent, type PrayerSession } from '../src/storage/models';
function session(date: string, seconds = 600): PrayerSession {
  return {
    ...base(),
    localDate: date,
    startedAt: '2026-11-30T12:00:00Z',
    endedAt: '2026-11-30T12:10:00Z',
    durationSeconds: seconds,
    manual: 1,
    timeZone: 'America/Chicago',
  };
}
function event(date: string, kind: 'rosary' | 'confession' = 'rosary'): PrayerEvent {
  return {
    ...base(),
    visibility: 'private',
    localDate: date,
    occurredAt: '2026-11-30T12:00:00Z',
    kind,
    timeZone: 'America/Chicago',
    generationKey: `${kind}:${date}`,
  };
}
describe('prayer consistency from persisted local dates', () => {
  it('counts each prayer day once across multiple sessions and Rosary, without requiring the goal', () => {
    const stats = prayerAnalytics(
      [session('2026-11-29', 30), session('2026-11-30', 60), session('2026-11-30', 120)],
      [event('2026-11-30')],
      '2026-11-30',
    );
    expect(stats).toMatchObject({
      current: 2,
      longest: 2,
      days7: 2,
      days30: 2,
      minutes30: 3,
      prayedToday: true,
    });
  });
  it('keeps yesterday current before prayer today, then resets after a fully missed day', () => {
    const rows = [session('2026-11-28'), session('2026-11-29')];
    expect(prayerAnalytics(rows, [], '2026-11-30')).toMatchObject({
      current: 2,
      prayedToday: false,
    });
    expect(prayerAnalytics(rows, [], '2026-12-01')).toMatchObject({ current: 0, longest: 2 });
  });
  it('uses saved date-only values for inclusive 7/30 day windows and ignores future/deleted/zero records', () => {
    const rows = [
      session('2026-10-31'),
      session('2026-11-01'),
      session('2026-11-23'),
      session('2026-11-24'),
      session('2026-11-30'),
      session('2026-12-01'),
      session('2026-11-29', 0),
      { ...session('2026-11-28'), deletedAt: '2026-11-30T13:00:00Z' },
    ];
    const events = [
      event('2026-11-29', 'confession'),
      { ...event('2026-11-27'), deletedAt: '2026-11-30T13:00:00Z' },
      event('2026-12-02'),
    ];
    expect(prayerAnalytics(rows, events, '2026-11-30')).toMatchObject({
      days7: 2,
      days30: 4,
      minutes30: 40,
      current: 1,
      longest: 2,
    });
  });
  it('supports Rosary-only streaks across leap days and calendar transitions', () => {
    expect(
      prayerAnalytics(
        [],
        [event('2028-02-28'), event('2028-02-29'), event('2028-03-01')],
        '2028-03-01',
      ),
    ).toMatchObject({ current: 3, longest: 3, minutes30: 0 });
    expect(
      prayerAnalytics(
        [],
        [event('2026-10-31'), event('2026-11-01'), event('2026-11-02')],
        '2026-11-02',
      ).current,
    ).toBe(3);
  });
  it('starts empty, preserves the longest older run, and recalculates when a Rosary is unchecked', () => {
    expect(prayerAnalytics([], [], '2026-11-30')).toMatchObject({
      current: 0,
      longest: 0,
      days7: 0,
      minutes30: 0,
    });
    const events = [
      event('2026-11-20'),
      event('2026-11-21'),
      event('2026-11-22'),
      event('2026-11-29'),
      event('2026-11-30'),
    ];
    expect(prayerAnalytics([], events, '2026-11-30')).toMatchObject({ current: 2, longest: 3 });
    events[3].deletedAt = '2026-11-30T13:00:00Z';
    expect(prayerAnalytics([], events, '2026-11-30')).toMatchObject({ current: 1, longest: 3 });
  });
  it('counts unique Rosary dates in inclusive windows and removes unchecked dates', () => {
    const events = [
      event('2026-10-31'),
      event('2026-11-01'),
      event('2026-11-23'),
      event('2026-11-24'),
      event('2026-11-30'),
      event('2026-11-30'),
      event('2026-12-01'),
      event('invalid'),
      event('2026-11-29', 'confession'),
      { ...event('2026-11-28'), deletedAt: '2026-11-30T13:00:00Z' },
    ];
    expect(prayerAnalytics([session('2026-11-29')], events, '2026-11-30')).toMatchObject({
      rosaries7: 2,
      rosaries30: 4,
      rosariesTotal: 5,
    });
    events[3].deletedAt = '2026-11-30T13:00:00Z';
    expect(prayerAnalytics([], events, '2026-11-30')).toMatchObject({
      rosaries7: 1,
      rosaries30: 3,
      rosariesTotal: 4,
    });
    expect(prayerAnalytics([], [], '2026-11-30')).toMatchObject({
      rosaries7: 0,
      rosaries30: 0,
      rosariesTotal: 0,
    });
  });
  it('keeps Rhythm dates, minutes and Rosaries aligned across both period windows', () => {
    const stats = prayerAnalytics(
      [
        session('2026-11-01', 600),
        session('2026-11-24', 120),
        session('2026-11-30', 60),
        session('2026-12-01', 600),
      ],
      [event('2026-11-10'), event('2026-11-30'), event('2026-11-30')],
      '2026-11-30',
    );
    expect(stats).toMatchObject({
      minutes7: 3,
      minutes30: 13,
      days7: 2,
      days30: 4,
      rosaries7: 1,
      rosaries30: 2,
    });
    expect(stats.dates).toEqual(['2026-11-01', '2026-11-10', '2026-11-24', '2026-11-30']);
    expect(stats.rosaryDates).toEqual(['2026-11-10', '2026-11-30']);
  });
  it('provides confession dates without turning confession-only events into prayer days', () => {
    const stats = prayerAnalytics(
      [],
      [
        event('2026-11-29', 'confession'),
        event('2026-11-30', 'confession'),
        event('2026-11-30'),
        event('2026-11-30', 'confession'),
        event('2026-12-01', 'confession'),
        event('invalid', 'confession'),
        { ...event('2026-11-28', 'confession'), deletedAt: '2026-11-30T13:00:00Z' },
      ],
      '2026-11-30',
    );
    expect(stats.confessionDates).toEqual(['2026-11-29', '2026-11-30']);
    expect(stats.dates).toEqual(['2026-11-30']);
    expect(stats).toMatchObject({ current: 1, days7: 1, minutes7: 0 });
  });
});
