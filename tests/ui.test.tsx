// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { QuickAdd } from '../src/ui/QuickAdd';
import { Discover } from '../src/ui/Discover';
import { testRepo } from './helpers';
import { defaultSettings, type Snapshot } from '../src/storage/models';
import type { Repository } from '../src/storage/repository';
let repo: Repository;
let data: Snapshot;
vi.mock('../src/ui/context', () => ({
  useSteward: () => ({
    data,
    repo,
    busy: false,
    run: async (work: (r: Repository) => Promise<unknown>) => {
      await work(repo);
      data = await repo.snapshot();
      return true;
    },
    notify: vi.fn(),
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
  data = await repo.snapshot();
}
describe('core interaction flows', () => {
  it('saves a title-only task directly to Inbox', async () => {
    await setup();
    const closed = vi.fn();
    render(<QuickAdd onClose={closed} />);
    fireEvent.change(screen.getByLabelText('What needs a little care?'), {
      target: { value: 'Fix backyard gate' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save task' }));
    await waitFor(() => expect(closed).toHaveBeenCalled());
    const [t] = await repo.list('tasks');
    expect(t.title).toBe('Fix backyard gate');
    expect(t.dueDate).toBeNull();
    expect(t.categoryId).toBeNull();
  });
  it('requires explicit acceptance of inferred dates', async () => {
    await setup();
    render(<QuickAdd onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('What needs a little care?'), {
      target: { value: 'Fix gate tomorrow' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply suggestion' }));
    expect((screen.getByLabelText('Due date') as HTMLInputElement).value).not.toBe('');
    expect((screen.getByLabelText('What needs a little care?') as HTMLInputElement).value).toBe(
      'Fix gate',
    );
  });
  it('creates an idea without scheduling a task', async () => {
    await setup();
    const closed = vi.fn();
    render(<QuickAdd initialType="Idea" onClose={closed} />);
    fireEvent.change(screen.getByLabelText('What’s on your mind?'), {
      target: { value: 'A restaurant to try' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save idea' }));
    await waitFor(() => expect(closed).toHaveBeenCalled());
    expect(await repo.list('ideas')).toHaveLength(1);
    expect(await repo.list('tasks')).toHaveLength(0);
  });
  it('requires an occasion date and displays preparation choices', async () => {
    await setup();
    render(<QuickAdd initialType="Important Date" onClose={() => {}} />);
    expect(screen.getByLabelText('Date').hasAttribute('required')).toBe(true);
    expect((screen.getByLabelText('A little preparation') as HTMLSelectElement).value).toBe(
      'thoughtful',
    );
  });
  it('filters Discover without creating tasks', async () => {
    await setup();
    render(<Discover />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'tire pressure' } });
    expect(screen.getByText('Check tire pressure when cold')).toBeDefined();
    expect(screen.queryByText('Test your smoke alarms')).toBeNull();
    expect(await repo.list('tasks')).toHaveLength(0);
  });
});
