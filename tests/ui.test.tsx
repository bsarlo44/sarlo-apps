// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { QuickAdd } from '../src/ui/QuickAdd';
import { Profiles } from '../src/ui/Profiles';
import { reconcileSuggestions } from '../src/recommendations/service';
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
      await reconcileSuggestions(repo);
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
  for (const c of await repo.list('categories'))
    if (['heart', 'cross', 'users'].includes(c.icon))
      await repo.save('categories', { ...c, hidden: 1 });
  data = await repo.snapshot();
}
describe('core interaction flows', () => {
  it('saves a title-only task directly to Inbox', async () => {
    await setup();
    const closed = vi.fn();
    render(<QuickAdd onClose={closed} />);
    fireEvent.change(screen.getByLabelText('Task title'), {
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
    fireEvent.change(screen.getByLabelText('Task title'), {
      target: { value: 'Fix gate tomorrow' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply suggestion' }));
    expect((screen.getByLabelText('Due date') as HTMLInputElement).value).not.toBe('');
    expect((screen.getByLabelText('Task title') as HTMLInputElement).value).toBe('Fix gate');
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
    expect((screen.getByLabelText('Preparation level') as HTMLSelectElement).value).toBe(
      'thoughtful',
    );
  });
  it('adds a home profile and feeds a relevant task into the list', async () => {
    await setup();
    render(<Profiles onBack={() => {}} onVehicles={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add a home, pet or family profile' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Fictional home' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    await waitFor(async () => expect(await repo.list('care_profiles')).toHaveLength(1));
    await waitFor(async () => expect(await repo.list('tasks')).toHaveLength(1));
    expect((await repo.list('tasks'))[0].title).toContain('Fictional home');
  });
});
