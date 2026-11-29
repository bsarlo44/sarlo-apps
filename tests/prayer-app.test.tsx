// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { PrayerApp } from '../src/ui/PrayerApp';
import { testRepo } from './helpers';
import type { Repository } from '../src/storage/repository';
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
    await screen.findByRole('heading', { name: 'Prayer' }, { timeout: 5000 });
    expect(screen.queryByRole('button', { name: 'To Do' })).toBeNull();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText('Preserved outside prayer')).toBeNull();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Prayed a Rosary today' }));
    await waitFor(async () => expect(await repository.list('prayer_events')).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: 'Log prayer time' }));
    fireEvent.change(screen.getByLabelText('Minutes'), { target: { value: '8' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save prayer time' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect((await repository.list('prayer_sessions'))[0].durationSeconds).toBe(480);
    fireEvent.click(screen.getByRole('button', { name: 'Intention' }));
    expect(screen.queryByLabelText('For someone')).toBeNull();
    fireEvent.change(screen.getByLabelText('Intention'), { target: { value: 'For a friend' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save intention' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Prayer settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Restore prayer from backup' }));
    expect(screen.getByText(/Only prayer history, intentions, Rosary/)).toBeDefined();
    expect(await repository.list('tasks')).toHaveLength(1);
    expect((await repository.list('tasks'))[0].id).toBe(task.id);
    cleanup();
    await repository.db.close();
  });
});
