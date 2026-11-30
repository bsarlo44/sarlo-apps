// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PrayerLogs } from '../src/ui/PrayerLogs';
import { base, type PrayerEvent } from '../src/storage/models';
import { addDays, localDate } from '../src/tasks/dates';
const { data } = vi.hoisted(() => ({
  data: { prayer_sessions: [], prayer_events: [] as unknown[] },
}));
vi.mock('../src/ui/context', () => ({ useSteward: () => ({ data }) }));
afterEach(cleanup);
function event(date: string, kind: 'rosary' | 'confession'): PrayerEvent {
  return {
    ...base(),
    kind,
    localDate: date,
    occurredAt: new Date().toISOString(),
    timeZone: 'America/Chicago',
    generationKey: `${kind}:${date}`,
    visibility: 'private',
  };
}
describe('Trends day markers', () => {
  it('shows both rings on a Rosary and confession day and reveals the selected details', () => {
    const today = localDate();
    data.prayer_events = [event(today, 'rosary'), event(today, 'confession')];
    render(<PrayerLogs />);
    expect(screen.getByRole('heading', { name: 'Trends' })).toBeDefined();
    const button = screen.getByRole('button', {
      name: /Prayer logged · Rosary · Confession · Today/,
    });
    expect(button.querySelector('time')?.className).toContain('prayed rosary confession');
    fireEvent.click(button);
    expect(screen.getByRole('status').textContent).toContain('Rosary · Confession');
    expect(
      screen.getByRole('list', { name: 'Prayer days in the last 30 days' }).children,
    ).toHaveLength(30);
  });
  it('keeps confession-only dates unfilled and reveals empty dates by touch or keyboard', () => {
    const today = localDate();
    const yesterday = addDays(today, -1);
    data.prayer_events = [event(yesterday, 'confession')];
    render(<PrayerLogs />);
    const button = screen.getByRole('button', { name: /Confession$/ });
    const dot = button.querySelector('time')!;
    expect(dot.classList.contains('confession')).toBe(true);
    expect(dot.classList.contains('prayed')).toBe(false);
    expect(dot.classList.contains('rosary')).toBe(false);
    fireEvent.click(button);
    expect(screen.getByRole('status').textContent).toContain('Confession');
    expect(screen.getByLabelText('Current streak 0 days')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: '7 days' }));
    fireEvent.click(screen.getByRole('button', { name: /No entries · Today/ }));
    expect(screen.getByRole('status').textContent).toContain('No entries · Today');
  });
});
