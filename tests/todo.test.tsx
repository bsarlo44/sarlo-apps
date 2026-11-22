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
describe('approved area-tab planning', () => {
  it('shows all personal tasks by default and filters Today or Inbox without accordions', async () => {
    await setup();
    const view = render(<ToDo onAdd={() => {}} />);
    expect(screen.getByRole('button', { name: /^All,/ }).getAttribute('aria-pressed')).toBe('true');
    for (const title of ['Due today', 'Prepare next week', 'Undated idea to do', 'Earlier task'])
      expect(screen.getByRole('button', { name: `Complete ${title}` })).toBeDefined();
    expect(view.container.querySelector('details')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Today,/ }));
    expect(screen.getByRole('button', { name: 'Complete Due today' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Complete Prepare next week' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Inbox,/ }));
    expect(screen.getByRole('button', { name: 'Complete Undated idea to do' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Complete Prepare next week' })).toBeDefined();
    expect(screen.queryByText('Already finished')).toBeNull();
    expect(screen.queryByText('Removed task')).toBeNull();
  });
  it('completes future tasks directly from the list', async () => {
    await setup();
    const view = render(<ToDo onAdd={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Complete Prepare next week' }));
    await waitFor(() =>
      expect(data.tasks.find((t) => t.title === 'Prepare next week')?.status).toBe('completed'),
    );
    view.rerender(<ToDo onAdd={() => {}} />);
    expect(screen.queryByText('Prepare next week')).toBeNull();
    expect(await repo.list('task_completions')).toHaveLength(1);
  });
  it('keeps quick scheduling available in Inbox', async () => {
    await setup();
    render(<ToDo onAdd={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /^Inbox,/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Schedule Undated idea to do' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tomorrow' }));
    await waitFor(() =>
      expect(data.tasks.find((t) => t.title === 'Undated idea to do')?.dueDate).toBe(
        addDays(localDate(), 1),
      ),
    );
    expect(data.tasks.filter((t) => t.title === 'Undated idea to do')).toHaveLength(1);
  });
  it('keeps Today tasks in their area too and separates optional suggestions', async () => {
    await setup();
    const category = (await repo.list('categories')).find((c) => c.icon === 'home')!;
    const due = data.tasks.find((t) => t.title === 'Due today')!;
    await repo.save('tasks', { ...due, categoryId: category.id });
    await repo.save(
      'tasks',
      newTask('Optional suggestion', { generationKey: 'suggestion:smoke:preview:0' }),
    );
    data = await repo.snapshot();
    const view = render(<ToDo onAdd={() => {}} />);
    expect(screen.queryByText('Optional suggestion')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Home,/ }));
    expect(screen.getByRole('button', { name: 'Complete Due today' })).toBeDefined();
    expect(screen.queryByText('Prepare next week')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Suggestions,/ }));
    expect(screen.getByText('Optional suggestion')).toBeDefined();
    expect(screen.queryByText('Due today')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Home,/ }));
    await repo.save('tasks', { ...due, categoryId: category.id, status: 'completed' });
    data = await repo.snapshot();
    view.rerender(<ToDo onAdd={() => {}} />);
    expect(screen.getByRole('button', { name: /^Home,/ }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(screen.getByText('No open tasks here')).toBeDefined();
  });
});
