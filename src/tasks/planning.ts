import type { Snapshot, Task } from '../storage/models';
import type { Repository } from '../storage/repository';
import { localDate, validDate } from './dates';
import { mileageDue } from './service';
import { suggestionKey } from '../recommendations/service';
export function taskPlan(data: Snapshot, today = localDate()) {
  const open = data.tasks.filter((t) => t.status === 'open' && !t.deletedAt);
  const suggestions = open.filter((t) => !!suggestionKey(t));
  const personal = open.filter((t) => !suggestionKey(t));
  const mileage = new Set(mileageDue(data).map((t) => t.id));
  const sort = (a: Task, b: Task) =>
    (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31') ||
    b.priority - a.priority ||
    a.createdAt.localeCompare(b.createdAt) ||
    a.id.localeCompare(b.id);
  const due = personal
    .filter((t) => t.dueDate === today || mileage.has(t.id))
    .sort((a, b) => b.priority - a.priority || sort(a, b));
  const dueIds = new Set(due.map((t) => t.id));
  const remaining = personal.filter((t) => !dueIds.has(t.id)).sort(sort);
  const areas = data.categories.filter((c) => !c.deletedAt).sort((a, b) => a.position - b.position);
  const areaIds = new Set(areas.map((c) => c.id));
  const inbox = remaining.filter((t) => !t.categoryId || !areaIds.has(t.categoryId));
  const groups = areas
    .map((c) => ({ category: c, tasks: remaining.filter((t) => t.categoryId === c.id) }))
    .filter((g) => g.tasks.length);
  return {
    due,
    inbox,
    groups,
    suggestions: suggestions.sort(sort),
    remainingCount: remaining.length,
  };
}
export async function scheduleTask(
  repo: Repository,
  id: string,
  dueDate: string | null,
  categoryId: string | null,
) {
  if (dueDate !== null && !validDate(dueDate)) throw new Error('Choose a valid date.');
  const [task] = await repo.db.query<Task>('SELECT * FROM tasks WHERE id=? AND deletedAt IS NULL', [
    id,
  ]);
  if (!task || task.status !== 'open') throw new Error('This task is no longer open.');
  await repo.save('tasks', { ...task, dueDate, categoryId, revision: task.revision + 1 });
}
