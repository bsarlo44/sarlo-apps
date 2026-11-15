import {
  base,
  LOCAL_USER,
  type Task,
  type Routine,
  type Completion,
  type Status,
  type Snapshot,
} from '../storage/models';
import { Repository } from '../storage/repository';
import type { Statement } from '../storage/schema';
import { addDays, addMonths, daysBetween, localDate, validDate } from './dates';
export function newTask(title: string, overrides: Partial<Task> = {}): Task {
  if (!title.trim()) throw new Error('Please enter a title.');
  return {
    ...base(),
    title: title.trim(),
    description: '',
    categoryId: null,
    dueDate: null,
    reminderAt: null,
    status: 'open',
    priority: 0,
    completedAt: null,
    notes: '',
    routineId: null,
    occasionId: null,
    generationKey: null,
    ...overrides,
  };
}
export function nextOccurrence(
  r: Routine,
  completion: string,
  currentDue = r.nextDate ?? r.anchorDate,
) {
  if (r.frequency === 'mileage') return null;
  const amount = r.interval;
  const advance = (date: string, n: number) =>
    r.frequency === 'monthly'
      ? addMonths(date, n * amount)
      : r.frequency === 'yearly'
        ? addMonths(date, n * 12 * amount)
        : addDays(date, n * amount * (r.frequency === 'weekly' ? 7 : 1));
  if (r.basis === 'completion') return advance(completion, 1);
  let n = 0;
  let next = r.anchorDate;
  const floor = completion > currentDue ? completion : currentDue;
  if (r.frequency === 'daily' || r.frequency === 'days' || r.frequency === 'weekly') {
    n = Math.max(
      1,
      Math.floor(daysBetween(r.anchorDate, floor) / (amount * (r.frequency === 'weekly' ? 7 : 1))) +
        1,
    );
    return advance(r.anchorDate, n);
  }
  while (next <= floor && n < 12000) {
    n++;
    next = advance(r.anchorDate, n);
  }
  if (next <= floor) throw new Error('Recurrence exceeds supported date range.');
  return next;
}
export function routineTask(r: Routine): Task {
  return newTask(r.title, {
    visibility: r.visibility,
    assignedTo: r.assignedTo,
    categoryId: r.categoryId,
    dueDate: r.nextDate,
    routineId: r.id,
    generationKey: `routine:${r.id}:${r.frequency === 'mileage' ? r.nextMileage : r.nextDate}`,
  });
}
export function relevantTasks(tasks: Task[], today = localDate()) {
  return tasks
    .filter((t) => !t.deletedAt && t.status === 'open' && t.dueDate !== null && t.dueDate <= today)
    .sort((a, b) => b.priority - a.priority || a.dueDate!.localeCompare(b.dueDate!));
}
export class TaskService {
  constructor(private repo: Repository) {}
  async reopen(task: Task) {
    const [current] = await this.repo.db.query<Task>(
      'SELECT * FROM tasks WHERE id=? AND deletedAt IS NULL',
      [task.id],
    );
    if (!current || current.status === 'open') return;
    if (current.status !== 'completed') throw new Error('Only a completed task can be reopened.');
    const now = new Date().toISOString();
    const tasks = await this.repo.list('tasks', true);
    const completions = await this.repo.list('task_completions');
    const statements: Statement[] = [];
    let following: Task[] = [];
    if (current.routineId) {
      const [routine] = await this.repo.db.query<Routine>(
        'SELECT * FROM recurrence_rules WHERE id=?',
        [current.routineId],
      );
      const latest = completions
        .filter((c) => c.routineId === current.routineId)
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))[0];
      if (!routine || !routine.active || routine.deletedAt || latest?.taskId !== current.id)
        throw new Error(
          'Later routine activity or edits exist. Undo the most recent completion first, or review the routine.',
        );
      following = tasks.filter(
        (t) =>
          !t.deletedAt &&
          t.id !== current.id &&
          t.routineId === current.routineId &&
          t.status === 'open',
      );
      const expected = `routine:${routine.id}:${routine.frequency === 'mileage' ? routine.nextMileage : routine.nextDate}`;
      if (
        following.length !== 1 ||
        following[0].generationKey !== expected ||
        following[0].revision !== 1
      )
        throw new Error(
          'The next occurrence has changed. Review it before undoing this completion.',
        );
      const threshold = Number(current.generationKey?.split(':')[2]);
      if (routine.frequency === 'mileage' && (!Number.isFinite(threshold) || threshold < 0))
        throw new Error('The previous mileage threshold is unavailable. Review the routine.');
      statements.push(
        this.repo.put('recurrence_rules', {
          ...routine,
          nextDate: current.dueDate,
          nextMileage: routine.frequency === 'mileage' ? threshold : routine.nextMileage,
          updatedAt: now,
          revision: routine.revision + 1,
        }),
      );
    } else if (current.generationKey?.startsWith('suggestion:')) {
      const key = current.generationKey.slice(0, current.generationKey.lastIndexOf(':'));
      const cycle = Number(current.generationKey.split(':').at(-1));
      following = tasks.filter(
        (t) =>
          !t.deletedAt &&
          t.generationKey?.slice(0, t.generationKey.lastIndexOf(':')) === key &&
          Number(t.generationKey.split(':').at(-1)) > cycle,
      );
      if (following.some((t) => t.status !== 'open' || t.revision !== 1))
        throw new Error(
          'A later suggestion has already been changed or completed. Review it before undoing this one.',
        );
    }
    // Retain an audit trail, but free the generation key for a subsequent genuine completion.
    for (const next of following)
      statements.push(
        this.repo.put('tasks', {
          ...next,
          status: 'canceled',
          deletedAt: now,
          updatedAt: now,
          revision: next.revision + 1,
          generationKey: next.generationKey ? `${next.generationKey}:undone:${next.id}` : null,
        }),
      );
    for (const history of completions.filter(
      (c) => c.taskId === current.id && c.status === 'completed',
    ))
      statements.push(
        this.repo.put('task_completions', {
          ...history,
          deletedAt: now,
          updatedAt: now,
          revision: history.revision + 1,
        }),
      );
    statements.push(
      this.repo.put('tasks', {
        ...current,
        status: 'open',
        completedAt: null,
        completedBy: null,
        updatedAt: now,
        revision: current.revision + 1,
      }),
    );
    // Actual odometer readings are factual and remain recorded when a completion is undone.
    await this.repo.db.batch(statements);
  }
  async addRoutine(r: Routine) {
    if (!Number.isInteger(r.interval) || r.interval < 1)
      throw new Error('Interval must be a positive whole number.');
    if (!validDate(r.anchorDate)) throw new Error('Choose a valid start date.');
    if (r.frequency === 'mileage' && (!r.vehicleId || !r.mileageInterval || !r.nextMileage))
      throw new Error('Choose a vehicle and mileage threshold.');
    await this.repo.db.batch([
      this.repo.put('recurrence_rules', r),
      this.repo.put('tasks', routineTask(r)),
    ]);
  }
  async resolve(
    task: Task,
    status: Exclude<Status, 'open'>,
    details: Partial<Pick<Completion, 'mileage' | 'cost' | 'provider' | 'notes'>> = {},
    at = new Date(),
  ) {
    if (
      (details.mileage !== undefined &&
        details.mileage !== null &&
        (!Number.isInteger(details.mileage) || details.mileage < 0)) ||
      (details.cost !== undefined &&
        details.cost !== null &&
        (!Number.isFinite(details.cost) || details.cost < 0))
    )
      throw new Error('Mileage and cost must be valid nonnegative values.');
    const [current] = await this.repo.db.query<Task>(
      'SELECT * FROM tasks WHERE id=? AND deletedAt IS NULL',
      [task.id],
    );
    if (!current || current.status !== 'open') return;
    const now = at.toISOString();
    const done = {
      ...current,
      status,
      completedAt: status === 'completed' ? now : null,
      completedBy: status === 'completed' ? LOCAL_USER : null,
      updatedAt: now,
      revision: current.revision + 1,
    };
    const history: Completion = {
      ...base(task.visibility),
      taskId: task.id,
      routineId: task.routineId,
      title: task.title,
      status,
      occurredAt: now,
      mileage: null,
      cost: null,
      provider: '',
      notes: '',
      ...details,
    };
    const statements: Statement[] = [
      this.repo.put('tasks', done),
      this.repo.put('task_completions', history),
    ];
    if (task.routineId) {
      const [routine] = await this.repo.db.query<Routine>(
        'SELECT * FROM recurrence_rules WHERE id=?',
        [task.routineId],
      );
      if (routine && routine.active && !routine.deletedAt) {
        if (status === 'canceled') {
          statements.push(
            this.repo.put('recurrence_rules', {
              ...routine,
              active: 0,
              revision: routine.revision + 1,
            }),
          );
        } else {
          const next = {
            ...routine,
            revision: routine.revision + 1,
            nextDate: nextOccurrence(routine, localDate(at), task.dueDate ?? undefined),
          };
          if (routine.frequency === 'mileage') {
            const [vehicle] = await this.repo.db.query<import('../storage/models').Vehicle>(
              'SELECT * FROM vehicles WHERE id=?',
              [routine.vehicleId],
            );
            const reading = details.mileage ?? vehicle?.mileage ?? 0;
            if (vehicle && details.mileage !== null && details.mileage !== undefined) {
              if (details.mileage < vehicle.mileage)
                throw new Error('Mileage cannot be lower than the last vehicle reading.');
              statements.push(
                this.repo.put('vehicles', {
                  ...vehicle,
                  mileage: reading,
                  lastMileageAt: now,
                  revision: vehicle.revision + 1,
                }),
                this.repo.put('mileage_readings', {
                  ...base('household'),
                  vehicleId: vehicle.id,
                  mileage: reading,
                  readAt: now,
                }),
              );
            }
            next.nextMileage =
              Math.max(reading, routine.nextMileage ?? 0) + (routine.mileageInterval ?? 0);
          }
          statements.push(
            this.repo.put('recurrence_rules', next),
            this.repo.put('tasks', routineTask(next)),
          );
          if (status === 'completed')
            statements.push({
              sql: 'INSERT INTO maintenance_records(id,completionId,vehicleId) VALUES(?,?,?)',
              values: [crypto.randomUUID(), history.id, routine.vehicleId],
            });
        }
      }
    }
    await this.repo.db.batch(statements);
  }
  async editRoutine(r: Routine) {
    const tasks = await this.repo.list('tasks');
    const statements = [
      this.repo.put('recurrence_rules', { ...r, revision: r.revision + 1 }),
      ...tasks
        .filter((t) => t.routineId === r.id && t.status === 'open')
        .map((t) =>
          this.repo.put('tasks', { ...t, status: 'canceled', revision: t.revision + 1 } as Task),
        ),
    ];
    if (r.active) {
      const replacement = routineTask(r);
      replacement.generationKey += `:revision:${r.revision + 1}`;
      statements.push(this.repo.put('tasks', replacement));
    }
    await this.repo.db.batch(statements);
  }
  async deleteRoutine(r: Routine) {
    const tasks = await this.repo.list('tasks');
    const now = new Date().toISOString();
    await this.repo.db.batch([
      this.repo.put('recurrence_rules', {
        ...r,
        active: 0,
        deletedAt: now,
        revision: r.revision + 1,
      }),
      ...tasks
        .filter((t) => t.routineId === r.id && t.status === 'open')
        .map((t) =>
          this.repo.put('tasks', {
            ...t,
            status: 'canceled',
            deletedAt: now,
            revision: t.revision + 1,
          } as Task),
        ),
    ]);
  }
}
export function isUpcomingTask(task: Task, data: Snapshot, today = localDate()) {
  if (task.dueDate && task.dueDate > today) return true;
  const rule = data.recurrence_rules.find(
    (r) => r.id === task.routineId && r.frequency === 'mileage',
  );
  if (!rule) return false;
  const vehicle = data.vehicles.find((v) => v.id === rule.vehicleId);
  return !!vehicle && vehicle.mileage < (rule.nextMileage ?? Infinity);
}
export function mileageDue(data: Snapshot) {
  const vehicles = new Map(data.vehicles.map((v) => [v.id, v]));
  const dueRules = new Set(
    data.recurrence_rules
      .filter(
        (r) =>
          r.active &&
          r.frequency === 'mileage' &&
          vehicles.has(r.vehicleId!) &&
          vehicles.get(r.vehicleId!)!.mileage >= (r.nextMileage ?? Infinity),
      )
      .map((r) => r.id),
  );
  return data.tasks.filter((t) => t.status === 'open' && t.routineId && dueRules.has(t.routineId));
}
