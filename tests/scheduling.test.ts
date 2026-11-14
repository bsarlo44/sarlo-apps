import { describe, it, expect } from 'vitest';
import { base, defaultSettings, type Routine } from '../src/storage/models';
import {
  addDays,
  addMonths,
  localDate,
  parseQuickInput,
  easter,
  thanksgiving,
} from '../src/tasks/dates';
import { newTask, nextOccurrence, relevantTasks, TaskService } from '../src/tasks/service';
import {
  newOccasion,
  nextOccasion,
  preparationTasks,
  reconcilePreparations,
  anniversaryNumber,
} from '../src/occasions/service';
import { testRepo } from './helpers';
const rule = (overrides: Partial<Routine> = {}): Routine => ({
  ...base(),
  title: 'Filter',
  categoryId: null,
  frequency: 'days',
  interval: 90,
  basis: 'completion',
  anchorDate: '2026-01-01',
  nextDate: '2026-04-01',
  vehicleId: null,
  mileageInterval: null,
  nextMileage: null,
  active: 1,
  ...overrides,
});
describe('date-only arithmetic', () => {
  it('handles leap days', () => expect(addDays('2024-02-28', 1)).toBe('2024-02-29'));
  it('handles month ends', () => expect(addMonths('2026-01-31', 1)).toBe('2026-02-28'));
  it('keeps DST dates separate from timestamps', () =>
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08'));
  it('respects time zone travel', () =>
    expect(localDate(new Date('2026-01-01T01:00:00Z'), 'America/Chicago')).toBe('2025-12-31'));
  it('crosses years', () => expect(addDays('2026-12-31', 1)).toBe('2027-01-01'));
  it('calculates movable holidays', () => {
    expect(easter(2026)).toBe('2026-04-05');
    expect(thanksgiving(2026)).toBe('2026-11-26');
  });
  it('parses deterministic phrases', () => {
    expect(parseQuickInput('Fix gate tomorrow', '2026-11-14').dueDate).toBe('2026-11-15');
    expect(parseQuickInput('Call Dad next Friday', '2026-11-14').dueDate).toBe('2026-11-20');
  });
  it('leaves ambiguous dates unchanged', () =>
    expect(parseQuickInput('Dinner 2/3').dueDate).toBe(null));
});
describe('recurrence', () => {
  it('resets completion schedules after late completion', () =>
    expect(nextOccurrence(rule(), '2026-04-10')).toBe('2026-07-09'));
  it('resets after early completion', () =>
    expect(nextOccurrence(rule(), '2026-03-20')).toBe('2026-06-18'));
  it('skips missed anchored occurrences', () =>
    expect(
      nextOccurrence(rule({ frequency: 'monthly', interval: 1, basis: 'calendar' }), '2026-09-20'),
    ).toBe('2026-10-01'));
  it('does not drift after February', () =>
    expect(
      nextOccurrence(
        rule({
          frequency: 'monthly',
          interval: 1,
          basis: 'calendar',
          anchorDate: '2026-01-31',
          nextDate: '2026-02-28',
        }),
        '2026-02-28',
      ),
    ).toBe('2026-03-31'));
  it('does not bring the next anchored occurrence forward on early completion', () =>
    expect(
      nextOccurrence(rule({ frequency: 'monthly', interval: 1, basis: 'calendar' }), '2026-03-20'),
    ).toBe('2026-05-01'));
  it('handles annual leap recurrence', () =>
    expect(
      nextOccurrence(
        rule({
          frequency: 'yearly',
          interval: 1,
          basis: 'calendar',
          anchorDate: '2024-02-29',
          nextDate: '2025-02-28',
        }),
        '2025-03-01',
      ),
    ).toBe('2026-02-28'));
  it('never schedules mileage from time', () =>
    expect(nextOccurrence(rule({ frequency: 'mileage' }), '2026-11-14')).toBe(null));
  it('keeps undated inbox out of Today', () =>
    expect(relevantTasks([newTask('Inbox')])).toHaveLength(0));
  it('records skip separately and creates only one next task', async () => {
    const repo = await testRepo();
    const svc = new TaskService(repo);
    const r = rule();
    await svc.addRoutine(r);
    const [task] = await repo.list('tasks');
    await svc.resolve(task, 'skipped', {}, new Date('2026-04-10T12:00:00Z'));
    await svc.resolve(task, 'completed');
    const tasks = await repo.list('tasks');
    expect(tasks.filter((t) => t.status === 'open')).toHaveLength(1);
    expect((await repo.list('task_completions'))[0].status).toBe('skipped');
  });
  it('cancel stops future occurrences', async () => {
    const repo = await testRepo();
    const svc = new TaskService(repo);
    await svc.addRoutine(rule());
    await svc.resolve((await repo.list('tasks'))[0], 'canceled');
    expect((await repo.list('tasks')).filter((t) => t.status === 'open')).toHaveLength(0);
    expect((await repo.list('recurrence_rules'))[0].active).toBe(0);
  });
  it('preserves history when a routine changes or is deleted', async () => {
    const repo = await testRepo();
    const svc = new TaskService(repo);
    const r = rule();
    await svc.addRoutine(r);
    await svc.resolve((await repo.list('tasks'))[0], 'completed');
    const next = (await repo.list('recurrence_rules'))[0];
    await svc.editRoutine({ ...next, interval: 30, frequency: 'monthly' });
    await svc.deleteRoutine((await repo.list('recurrence_rules'))[0]);
    expect(await repo.list('task_completions')).toHaveLength(1);
    expect((await repo.list('tasks')).filter((t) => t.status === 'open')).toHaveLength(0);
  });
});
describe('occasions', () => {
  it('uses explicit non-leap birthday preference', () => {
    const o = newOccasion('Birthday', '2000-02-29');
    expect(nextOccasion(o, '2026-01-01')).toBe('2026-02-28');
    expect(nextOccasion({ ...o, leapPolicy: 'mar1' }, '2026-01-01')).toBe('2026-03-01');
  });
  it('calculates anniversary only with an original year', () => {
    const o = newOccasion('Anniversary', '2015-06-10');
    expect(anniversaryNumber(o, '2026-06-10')).toBeNull();
    expect(anniversaryNumber({ ...o, originalYear: 2015 }, '2026-06-10')).toBe(11);
  });
  it('rolls annual occasions into next year', () =>
    expect(nextOccasion(newOccasion('Birthday', '2000-01-01'), '2026-11-14')).toBe('2027-01-01'));
  it('does not repeat a one-time occasion', () =>
    expect(
      nextOccasion({ ...newOccasion('Dinner', '2026-01-01'), kind: 'once' }, '2026-11-14'),
    ).toBeNull());
  it('skips expired milestones', () => {
    const tasks = preparationTasks(
      newOccasion('Birthday', '2026-11-16', 'major'),
      '2026-11-14',
      defaultSettings,
    );
    expect(tasks).toHaveLength(2);
    expect(tasks.every((t) => t.dueDate! >= '2026-11-14')).toBe(true);
  });
  it('does not generate distant tasks', () =>
    expect(
      preparationTasks(newOccasion('Birthday', '2027-08-01'), '2026-11-14', defaultSettings),
    ).toHaveLength(0));
  it('prevents duplicates across restarts', async () => {
    const repo = await testRepo();
    await repo.save('occasions', newOccasion('Birthday', '2026-11-16'));
    await reconcilePreparations(repo, '2026-11-14');
    await reconcilePreparations(repo, '2026-11-14');
    expect(await repo.list('tasks')).toHaveLength(1);
  });
  it('preserves completed preparation after edits', async () => {
    const repo = await testRepo();
    const o = newOccasion('Birthday', '2026-11-16');
    await repo.save('occasions', o);
    await reconcilePreparations(repo, '2026-11-14');
    const t = (await repo.list('tasks'))[0];
    await repo.save('tasks', { ...t, status: 'completed' });
    await repo.save('occasions', { ...o, date: '2026-11-17', revision: 2 });
    await reconcilePreparations(repo, '2026-11-14', o.id);
    expect((await repo.list('tasks')).filter((t) => t.status === 'completed')).toHaveLength(1);
  });
});
