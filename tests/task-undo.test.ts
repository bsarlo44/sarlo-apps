import { describe, it, expect } from 'vitest';
import { testRepo } from './helpers';
import { base, type Routine } from '../src/storage/models';
import { newTask, TaskService, isUpcomingTask } from '../src/tasks/service';
import { reconcileSuggestions } from '../src/recommendations/service';
const at = new Date('2026-11-15T12:00:00');
const rule = (): Routine => ({
  ...base(),
  title: 'Fictional maintenance',
  categoryId: null,
  frequency: 'monthly',
  interval: 1,
  basis: 'completion',
  anchorDate: '2026-11-15',
  nextDate: '2026-11-15',
  vehicleId: null,
  mileageInterval: null,
  nextMileage: null,
  active: 1,
});
describe('undo task completion', () => {
  it('reopens a standalone completion idempotently and retains a tombstoned audit record', async () => {
    const r = await testRepo();
    const t = newTask('Fictional task');
    await r.save('tasks', t);
    const svc = new TaskService(r);
    await svc.resolve(t, 'completed', {}, at);
    await svc.reopen(t);
    await svc.reopen(t);
    expect((await r.list('tasks'))[0].status).toBe('open');
    expect((await r.list('tasks'))[0].completedAt).toBeNull();
    expect(await r.list('task_completions')).toHaveLength(0);
    expect(await r.list('task_completions', true)).toHaveLength(1);
  });
  it('retires an untouched next routine occurrence and supports complete/undo/complete', async () => {
    const r = await testRepo();
    const svc = new TaskService(r);
    const routine = rule();
    await svc.addRoutine(routine);
    const [t] = await r.list('tasks');
    await svc.resolve(t, 'completed', {}, at);
    await svc.reopen(t);
    expect((await r.list('tasks')).filter((t) => t.status === 'open')).toHaveLength(1);
    expect((await r.list('recurrence_rules'))[0].nextDate).toBe('2026-11-15');
    await svc.resolve(t, 'completed', {}, at);
    expect((await r.list('tasks')).filter((t) => t.status === 'open')).toHaveLength(1);
    expect((await r.list('tasks')).find((t) => t.status === 'open')?.dueDate).toBe('2026-12-15');
    expect(await r.list('task_completions')).toHaveLength(1);
  });
  it('will not silently discard edits to the next occurrence', async () => {
    const r = await testRepo();
    const svc = new TaskService(r);
    await svc.addRoutine(rule());
    const [t] = await r.list('tasks');
    await svc.resolve(t, 'completed', {}, at);
    const next = (await r.list('tasks')).find((t) => t.status === 'open')!;
    await r.save('tasks', {
      ...next,
      title: 'Fictional edited next task',
      revision: next.revision + 1,
    });
    await expect(svc.reopen(t)).rejects.toThrow('changed');
    expect((await r.list('tasks')).find((x) => x.id === t.id)?.status).toBe('completed');
    expect((await r.list('tasks')).find((x) => x.id === next.id)?.title).toContain('edited');
  });
  it('does not undo earlier routine activity after a later occurrence was resolved', async () => {
    const r = await testRepo();
    const svc = new TaskService(r);
    await svc.addRoutine(rule());
    const [t] = await r.list('tasks');
    await svc.resolve(t, 'completed', {}, at);
    const next = (await r.list('tasks')).find((t) => t.status === 'open')!;
    await svc.resolve(next, 'completed', {}, new Date('2026-12-15T12:00:00'));
    await expect(svc.reopen(t)).rejects.toThrow('Later routine activity');
  });
  it('restores the mileage threshold while retaining the factual odometer reading', async () => {
    const r = await testRepo();
    const vehicle = {
      ...base(),
      name: 'Test car',
      make: 'Fictional',
      model: 'Example',
      year: 2020,
      vin: '',
      mileage: 12000,
      lastMileageAt: at.toISOString(),
    };
    await r.save('vehicles', vehicle);
    const svc = new TaskService(r);
    await svc.addRoutine({
      ...rule(),
      frequency: 'mileage',
      vehicleId: vehicle.id,
      mileageInterval: 5000,
      nextMileage: 12000,
      nextDate: null,
    });
    const [t] = await r.list('tasks');
    await svc.resolve(t, 'completed', { mileage: 12500 }, at);
    await svc.reopen(t);
    expect((await r.list('recurrence_rules'))[0].nextMileage).toBe(12000);
    expect((await r.list('vehicles'))[0].mileage).toBe(12500);
    expect(await r.list('mileage_readings')).toHaveLength(1);
  });
  it('undoes a generated monthly suggestion without breaking subsequent generation', async () => {
    const r = await testRepo();
    await r.save('care_profiles', {
      ...base(),
      kind: 'home',
      name: 'Test home',
      detail: 'House',
      nextDate: null,
      repeatDays: null,
    });
    await reconcileSuggestions(r);
    const t = (await r.list('tasks')).find((t) =>
      t.generationKey?.startsWith('suggestion:smoke:'),
    )!;
    const svc = new TaskService(r);
    await svc.resolve(t, 'completed', {}, at);
    await reconcileSuggestions(r);
    await svc.reopen(t);
    await reconcileSuggestions(r);
    expect(
      (await r.list('tasks')).filter(
        (t) => t.generationKey?.startsWith('suggestion:smoke:') && t.status === 'open',
      ),
    ).toHaveLength(1);
    await svc.resolve(t, 'completed', {}, at);
    await reconcileSuggestions(r);
    expect(
      (await r.list('tasks')).filter(
        (t) => t.generationKey?.startsWith('suggestion:smoke:') && t.status === 'open',
      ),
    ).toHaveLength(1);
  });
  it('classifies future date and mileage work as upcoming, without hiding current tasks', async () => {
    const r = await testRepo();
    const data = await r.snapshot();
    expect(isUpcomingTask(newTask('Future', { dueDate: '2026-12-15' }), data, '2026-11-15')).toBe(
      true,
    );
    expect(isUpcomingTask(newTask('Current', { dueDate: '2026-11-15' }), data, '2026-11-15')).toBe(
      false,
    );
    const routine = {
      ...rule(),
      frequency: 'mileage' as const,
      vehicleId: 'v',
      nextMileage: 15000,
    };
    data.recurrence_rules.push(routine);
    data.vehicles.push({
      ...base(),
      id: 'v',
      name: 'Test car',
      make: '',
      model: '',
      year: null,
      vin: '',
      mileage: 12000,
      lastMileageAt: at.toISOString(),
    });
    expect(isUpcomingTask(newTask('Mileage', { routineId: routine.id }), data)).toBe(true);
  });
});
