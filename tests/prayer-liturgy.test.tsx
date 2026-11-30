// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { PrayerLiturgy } from '../src/ui/PrayerLiturgy';
afterEach(cleanup);
describe('verified liturgy presentation', () => {
  it('shows the verified feast and season with readings separate', () => {
    render(<PrayerLiturgy date="2026-11-30" />);
    expect(screen.getByText('Advent · Feast')).toBeDefined();
    expect(screen.getByRole('heading', { name: 'Saint Andrew, Apostle' })).toBeDefined();
    expect(screen.getByRole('link', { name: 'Mass readings' }).getAttribute('href')).toContain(
      'usccb.org',
    );
  });
  it('keeps an ordinary weekday quiet without inventing a feast rank', () => {
    render(<PrayerLiturgy date="2026-12-01" />);
    expect(screen.getByText('Advent')).toBeDefined();
    expect(screen.getByRole('heading', { name: 'Advent Weekday' })).toBeDefined();
    expect(screen.queryByText(/Feast/)).toBeNull();
  });
  it('honestly marks dates outside the verified catalog', () => {
    render(<PrayerLiturgy date="2027-01-01" />);
    expect(screen.getByText('Calendar unavailable')).toBeDefined();
    expect(screen.getByRole('heading', { name: 'Observance unavailable' })).toBeDefined();
    expect(screen.getByRole('link', { name: 'Mass readings' })).toBeDefined();
  });
});
