// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
describe('To Do planning views', () => {
  it('defaults to Today and exposes future and undated work only when requested', async () => {
    await setup();
    render(<ToDo onAdd={() => {}} />);
    expect(screen.getByRole('button', { name: 'Today' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Due today')).toBeDefined();
    expect(screen.queryByText('Prepare next week')).toBeNull();
    expect(screen.queryByText('Undated idea to do')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Upcoming' }));
    expect(screen.getByText('Prepare next week')).toBeDefined();
    expect(screen.queryByText('Due today')).toBeNull();
    expect(screen.queryByText('Undated idea to do')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    for (const title of ['Due today', 'Prepare next week', 'Undated idea to do', 'Earlier task'])
      expect(screen.getByText(title)).toBeDefined();
    expect(screen.queryByText('Already finished')).toBeNull();
    expect(screen.queryByText('Removed task')).toBeNull();
    expect(screen.getAllByText('Earlier task')).toHaveLength(1);
  });
  it('lets an upcoming task be completed immediately and removes it from open views', async () => {
    await setup();
    const view = render(<ToDo onAdd={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Upcoming' }));
    fireEvent.click(screen.getByRole('button', { name: 'Complete Prepare next week' }));
    await waitFor(() =>
      expect(data.tasks.find((t) => t.title === 'Prepare next week')?.status).toBe('completed'),
    );
    view.rerender(<ToDo onAdd={() => {}} />);
    expect(screen.queryByText('Prepare next week')).toBeNull();
    expect(await repo.list('task_completions')).toHaveLength(1);
  });
  it('shows future mileage maintenance without estimating a due date', async () => {
    await setup();
    const vehicle = {
      ...base('household'),
      name: 'Car',
      make: '',
      model: '',
      year: null,
      vin: '',
      mileage: 10000,
      lastMileageAt: new Date().toISOString(),
    };
    await repo.save('vehicles', vehicle);
    const rule: Routine = {
      ...base('household'),
      title: 'Future oil service',
      categoryId: null,
      frequency: 'mileage',
      interval: 1,
      basis: 'completion',
      anchorDate: localDate(),
      nextDate: null,
      vehicleId: vehicle.id,
      mileageInterval: 5000,
      nextMileage: 15000,
      active: 1,
    };
    await new TaskService(repo).addRoutine(rule);
    data = await repo.snapshot();
    render(<ToDo onAdd={() => {}} />);
    expect(screen.queryByText('Future oil service')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Upcoming' }));
    expect(screen.getByText('Future oil service')).toBeDefined();
    expect(screen.getByText(/Next at.*15,000 mi/)).toBeDefined();
    expect(data.tasks.find((t) => t.title === 'Future oil service')?.dueDate).toBeNull();
  });
});
