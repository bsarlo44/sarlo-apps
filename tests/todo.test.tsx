// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ToDo } from '../src/ui/ToDo';
import { testRepo } from './helpers';
import { newTask, TaskService } from '../src/tasks/service';
import { addDays, localDate } from '../src/tasks/dates';
import { base, type Routine, type Snapshot } from '../src/storage/models';
import type { Repository } from '../src/storage/repository';
let repo: Repository;
let data: Snapshot;
vi.mock('../src/ui/context', () => ({
  useSteward: () => ({
    repo,
    data,
    busy: false,
    run: async (work: (r: Repository) => Promise<unknown>) => {
      await work(repo);
      data = await repo.snapshot();
      return true;
    },
  }),
}));
HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute('open', '');
};
HTMLDialogElement.prototype.close = function () {
  this.removeAttribute('open');
};
afterEach(cleanup);
async function setup() {
  repo = await testRepo();
  for (const task of [
    newTask('Due today', { dueDate: localDate() }),
    newTask('Prepare next week', { dueDate: addDays(localDate(), 7) }),
    newTask('Undated idea to do'),
    newTask('Earlier task', { dueDate: addDays(localDate(), -1) }),
    newTask('Already finished', { status: 'completed', dueDate: addDays(localDate(), 1) }),
    newTask('Removed task', {
      deletedAt: new Date().toISOString(),
      dueDate: addDays(localDate(), 1),
    }),
  ])
    await repo.save('tasks', task);
  data = await repo.snapshot();
}
describe('unified To Do planning', () => {
  it('shows a focused Today list and a visible expandable Inbox without another mode', async () => {
    await setup();
    render(<ToDo onAdd={() => {}} />);
    expect(screen.getByRole('button', { name: 'Complete Due today' })).toBeDefined();
    expect(
      within(
        screen
          .getByRole('heading', { name: 'Today', exact: true })
          .closest<HTMLElement>('section')!,
      ).queryByRole('button', { name: 'Complete Earlier task' }),
    ).toBeNull();
    const group = screen.getByText('Inbox').closest('details')!;
    expect(group.open).toBe(false);
    fireEvent.click(group.querySelector('summary')!);
    expect(group.open).toBe(true);
    expect(screen.getByRole('button', { name: 'Complete Prepare next week' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Complete Undated idea to do' })).toBeDefined();
    expect(screen.queryByText('Already finished')).toBeNull();
    expect(screen.queryByText('Removed task')).toBeNull();
    expect(screen.getAllByText('Earlier task')).toHaveLength(1);
  });
  it('completes future tasks directly from the expanded list', async () => {
    await setup();
    const view = render(<ToDo onAdd={() => {}} />);
    fireEvent.click(screen.getByText('Inbox').closest('summary')!);
    fireEvent.click(screen.getByRole('button', { name: 'Complete Prepare next week' }));
    await waitFor(() =>
      expect(data.tasks.find((t) => t.title === 'Prepare next week')?.status).toBe('completed'),
    );
    view.rerender(<ToDo onAdd={() => {}} />);
    expect(screen.queryByText('Prepare next week')).toBeNull();
    expect(await repo.list('task_completions')).toHaveLength(1);
  });
  it('lets an Inbox item be scheduled for tomorrow without opening My Life', async () => {
    await setup();
    render(<ToDo onAdd={() => {}} />);
    fireEvent.click(screen.getByText('Inbox').closest('summary')!);
    fireEvent.click(screen.getByRole('button', { name: 'Schedule Undated idea to do' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tomorrow' }));
    await waitFor(() =>
      expect(data.tasks.find((t) => t.title === 'Undated idea to do')?.dueDate).toBe(
        addDays(localDate(), 1),
      ),
    );
    expect(data.tasks.filter((t) => t.title === 'Undated idea to do')).toHaveLength(1);
  });
});
