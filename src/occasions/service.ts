import { base, type Occasion, type Settings, type Task } from '../storage/models';
import { Repository } from '../storage/repository';
import { addDays, daysBetween, easter, thanksgiving, validDate, localDate } from '../tasks/dates';
import { newTask } from '../tasks/service';
export function occurrenceInYear(o: Occasion, year: number) {
  if (o.kind === 'once' || o.kind === 'calendar') return o.date;
  if (o.kind === 'easter') return easter(year);
  if (o.kind === 'thanksgiving') return thanksgiving(year);
  const monthDay = o.date.slice(5);
  const candidate = `${year}-${monthDay}`;
  if (monthDay === '02-29' && !validDate(candidate))
    return `${year}-${o.leapPolicy === 'feb28' ? '02-28' : '03-01'}`;
  return candidate;
}
export function nextOccasion(o: Occasion, today = localDate()) {
  const year = Number(today.slice(0, 4));
  const date = occurrenceInYear(o, year);
  if (o.kind === 'once' || o.kind === 'calendar') return date >= today ? date : null;
  return date >= today ? date : occurrenceInYear(o, year + 1);
}
export function anniversaryNumber(o: Occasion, date: string) {
  return o.originalYear === null ? null : Number(date.slice(0, 4)) - o.originalYear;
}
export function preparationTasks(o: Occasion, today: string, settings: Settings): Task[] {
  const upcoming = nextOccasion(o, today);
  if (
    !upcoming ||
    daysBetween(today, upcoming) > Math.max(...settings.prepTemplates[o.preparation])
  )
    return [];
  return settings.prepTemplates[o.preparation]
    .filter((days) => addDays(upcoming, -days) >= today)
    .map((days) =>
      newTask(
        days === 0
          ? `Remember ${o.title}`
          : days >= 21
            ? `Start making plans for ${o.title}`
            : days >= 10
              ? `Gather ideas for ${o.title}`
              : days >= 3
                ? `Make arrangements for ${o.title}`
                : `Confirm plans for ${o.title}`,
        {
          visibility: o.visibility,
          dueDate: addDays(upcoming, -days),
          occasionId: o.id,
          generationKey: `occasion:${o.id}:${upcoming}:${days}`,
        },
      ),
    );
}
export async function reconcilePreparations(
  repo: Repository,
  today = localDate(),
  editedId?: string,
) {
  const [occasions, tasks, settings] = await Promise.all([
    repo.list('occasions'),
    repo.list('tasks', true),
    repo.getSettings(),
  ]);
  const keys = new Set(tasks.map((t) => t.generationKey));
  const statements = [];
  for (const occasion of occasions) {
    const desired = preparationTasks(occasion, today, settings);
    const desiredKeys = new Set(desired.map((t) => t.generationKey));
    if (editedId === occasion.id) {
      for (const t of tasks.filter(
        (t) =>
          t.occasionId === editedId &&
          t.status === 'open' &&
          !t.deletedAt &&
          t.dueDate! >= today &&
          !desiredKeys.has(t.generationKey),
      ))
        statements.push(repo.put('tasks', { ...t, status: 'canceled', revision: t.revision + 1 }));
    }
    for (const t of desired) {
      if (keys.has(t.generationKey)) continue;
      statements.push(repo.put('tasks', t), {
        sql: 'INSERT INTO generated_preparation_tasks(generationKey,occasionId,taskId,occurrenceDate,daysBefore) VALUES(?,?,?,?,?)',
        values: [
          t.generationKey,
          occasion.id,
          t.id,
          nextOccasion(occasion, today),
          daysBetween(t.dueDate!, nextOccasion(occasion, today)!),
        ],
      });
      keys.add(t.generationKey);
    }
  }
  if (statements.length) await repo.db.batch(statements);
}
export function newOccasion(
  title: string,
  date: string,
  preparation: Occasion['preparation'] = 'thoughtful',
): Occasion {
  if (!title.trim() || !validDate(date)) throw new Error('Enter a title and a valid date.');
  return {
    ...base(),
    title: title.trim(),
    date,
    originalYear: null,
    kind: 'annual',
    preparation,
    leapPolicy: 'feb28',
    personId: null,
    externalId: null,
  };
}
