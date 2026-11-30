// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react';
import { PrayerApp } from '../src/ui/PrayerApp';
import { testRepo } from './helpers';
import type { Repository } from '../src/storage/repository';
import { localDate } from '../src/tasks/dates';
import { newTask } from '../src/tasks/service';
let repository: Repository;
vi.mock('../src/storage/database', () => ({
  openDatabase: async () => repository.db,
  StewardNative: {},
}));
HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute('open', '');
};
HTMLDialogElement.prototype.close = function () {
  this.removeAttribute('open');
};
vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
describe('online prayer app', () => {
  it('opens directly to prayer, saves entries and keeps task data intact without generating suggestions', async () => {
    repository = await testRepo();
    const task = newTask('Preserved outside prayer');
    await repository.save('tasks', task);
    render(<PrayerApp />);
    await screen.findByRole('region', { name: 'Daily Prayer' }, { timeout: 5000 });
    expect(screen.queryByRole('heading', { name: 'Prayer' })).toBeNull();
    expect(document.querySelector('time')?.getAttribute('datetime')).toBe(localDate());
    expect(screen.queryByRole('button', { name: 'To Do' })).toBeNull();
    const navigation = screen.getByRole('navigation', { name: 'Prayer navigation' });
    expect(
      within(navigation)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Prayer', 'Confession', 'Trends']);
    const daily = screen.getByRole('region', { name: 'Daily Prayer' });
    expect(within(daily).getByRole('button', { name: 'Start timer' })).toBeDefined();
    expect(within(daily).getByRole('button', { name: 'Log prayer' })).toBeDefined();
    expect(within(daily).getByRole('checkbox', { name: 'Prayed a Rosary today' })).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'Confession' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Prayer log' })).toBeNull();
    const liturgy = screen.getByRole('heading', { name: 'Liturgy' });
    expect(daily.compareDocumentPosition(liturgy) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText('Preserved outside prayer')).toBeNull();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Prayed a Rosary today' }));
    await waitFor(async () => expect(await repository.list('prayer_events')).toHaveLength(1));
    fireEvent.change(screen.getByLabelText('Minutes prayed'), { target: { value: '8' } });
    fireEvent.click(screen.getByRole('button', { name: 'Log prayer' }));
    await waitFor(async () => expect(await repository.list('prayer_sessions')).toHaveLength(1));
    await waitFor(() =>
      expect((screen.getByLabelText('Minutes prayed') as HTMLInputElement).value).toBe(''),
    );
    expect((await repository.list('prayer_sessions'))[0].durationSeconds).toBe(480);
    fireEvent.click(screen.getByRole('button', { name: 'Add intention' }));
    expect(screen.queryByLabelText('For someone')).toBeNull();
    fireEvent.change(screen.getByLabelText('Intention'), { target: { value: 'For a friend' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save intention' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Start timer' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Pause' })).toBeDefined());
    const running = (await repository.getSettings()).timer;
    fireEvent.click(within(navigation).getByRole('button', { name: 'Confession' }));
    expect(screen.getAllByRole('heading', { name: 'Confession' })).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Confession', level: 1 })).toBeDefined();
    expect(screen.getByRole('button', { name: /^View confession list/ })).toBeDefined();
    expect(screen.queryByRole('checkbox', { name: 'Prayed a Rosary today' })).toBeNull();
    fireEvent.change(screen.getByLabelText('Add to confession list'), {
      target: { value: 'Fictional private item' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add confession item' }));
    await waitFor(async () => expect(await repository.list('confession_items')).toHaveLength(1));
    fireEvent.click(within(navigation).getByRole('button', { name: 'Trends' }));
    expect(screen.getByRole('heading', { name: 'Trends' })).toBeDefined();
    expect(screen.getByRole('heading', { name: 'Prayer log' })).toBeDefined();
    const stats = screen.getByRole('region', { name: 'Prayer consistency' });
    expect(within(stats).getByLabelText('Current streak 1 day')).toBeDefined();
    expect(screen.getByRole('button', { name: '30 days' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(
      screen.getByRole('list', { name: 'Prayer days in the last 30 days' }).children,
    ).toHaveLength(30);
    expect(stats.textContent).toContain('1 day prayed');
    expect(within(stats).getByText('Rosaries').nextElementSibling?.textContent).toBe('1');
    expect(within(stats).getByText('Prayer time').nextElementSibling?.textContent).toBe('8 min');
    expect(screen.queryByText(/A day counts/)).toBeNull();
    expect(screen.queryByText(/Each checked/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '7 days' }));
    expect(
      screen.getByRole('list', { name: 'Prayer days in the last 7 days' }).children,
    ).toHaveLength(7);
    expect(screen.getByRole('button', { name: '7 days' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(document.querySelector('.prayer-journal')?.textContent).toContain('8 min');
    expect(screen.getByText('Rosary prayed')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Log prayer time' }));
    fireEvent.change(screen.getByLabelText('Minutes'), { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-01-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save prayer time' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(
      (await repository.list('prayer_sessions')).some(
        (s) => s.localDate === '2026-01-01' && s.durationSeconds === 300,
      ),
    ).toBe(true);
    expect(screen.queryByText('Fictional private item')).toBeNull();
    fireEvent.click(within(navigation).getByRole('button', { name: 'Prayer' }));
    expect(screen.getByRole('button', { name: 'Pause' })).toBeDefined();
    fireEvent.click(within(navigation).getByRole('button', { name: 'Trends' }));
    expect(screen.getByRole('button', { name: '30 days' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    fireEvent.click(within(navigation).getByRole('button', { name: 'Prayer' }));
    expect((await repository.getSettings()).timer).toEqual(running);
    expect(
      (screen.getByRole('checkbox', { name: 'Prayed a Rosary today' }) as HTMLInputElement).checked,
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Prayer settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Restore prayer from backup' }));
    expect(screen.getByText(/Only prayer history, intentions, Rosary/)).toBeDefined();
    expect(await repository.list('tasks')).toHaveLength(1);
    expect((await repository.list('tasks'))[0].id).toBe(task.id);
    cleanup();
    await repository.db.close();
  });
});
