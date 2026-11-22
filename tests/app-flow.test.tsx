// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react';
import { testRepo } from './helpers';
import { App } from '../src/ui/App';
import type { Repository } from '../src/storage/repository';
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
describe('application workflow with real SQLite', () => {
  it('skips setup, captures a task, finds Inbox and completes it', async () => {
    repository = await testRepo();
    render(<App />);
    await screen.findByRole('button', { name: 'Set up later' }, { timeout: 5000 });
    fireEvent.click(screen.getByRole('button', { name: 'Restore existing backup' }));
    expect(screen.getByRole('dialog', { name: 'Restore your Steward records' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('dialog', { name: 'Welcome to Steward' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Set up later' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const main = screen.getByRole('main');
    const banner = within(main).getByRole('button', { name: /Prayer.*minutes logged today/ });
    const date = main.querySelector('.date-label')!;
    expect(banner.compareDocumentPosition(date) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const schedule = within(main).getByRole('heading', { name: 'Schedule' });
    const tasks = within(main).getByRole('heading', { name: 'Things to do' });
    expect(schedule.compareDocumentPosition(tasks) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Quick Add' }));
    fireEvent.change(screen.getByLabelText('Task title'), {
      target: { value: 'Fix backyard gate' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save task' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect((await repository.list('tasks')).some((t) => t.title === 'Fix backyard gate')).toBe(
      true,
    );
    fireEvent.click(screen.getAllByRole('button', { name: 'My Life' })[0]);
    fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: /Inbox/ }));
    expect(screen.getByRole('button', { name: 'Complete Fix backyard gate' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Complete Fix backyard gate' }));
    await waitFor(async () =>
      expect(
        (await repository.list('tasks')).find((t) => t.title === 'Fix backyard gate')?.status,
      ).toBe('completed'),
    );
    expect(await repository.list('task_completions')).toHaveLength(1);
    cleanup();
  });
});
