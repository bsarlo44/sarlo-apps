import { base, LOCAL_USER, type Snapshot, type Task, type Completion } from '../storage/models';
import { Repository } from '../storage/repository';
import { recommendations, type Recommendation } from './library';
import { newTask } from '../tasks/service';
import { addDays, addMonths, localDate } from '../tasks/dates';
import type { Statement } from '../storage/schema';

export interface Suggestion {
  key: string;
  recommendation: Recommendation;
  profileName: string;
  categoryId: string;
  visibility: 'private' | 'household';
  firstDate: string | null;
  repeatDays: number | null;
  calendarMonthly: boolean;
}
export function suggestionKey(task: Task): string | null {
  const key = task.generationKey;
  return key?.startsWith('suggestion:') ? key.slice(0, key.lastIndexOf(':')) : null;
}
export function suggestionForTask(task: Task) {
  return recommendations.find((r) => r.id === task.generationKey?.split(':')[1]);
}
export function suggestionCandidates(data: Snapshot): Suggestion[] {
  const out: Suggestion[] = [];
  const add = (
    id: string,
    kind: string,
    profile: {
      id: string;
      name: string;
      visibility: 'private' | 'household';
      nextDate?: string | null;
      repeatDays?: number | null;
    },
  ) => {
    const recommendation = recommendations.find((r) => r.id === id)!;
    const icons: Record<string, string> = {
      Home: 'home',
      Vehicles: 'car',
      Pets: 'paw',
      Family: 'users',
      Marriage: 'heart',
      Prayer: 'cross',
    };
    const category =
      data.categories.find((c) => c.icon === icons[recommendation.category]) ??
      data.categories.find((c) => c.name.startsWith(recommendation.category));
    if (!category || category.hidden) return;
    out.push({
      key: `suggestion:${id}:${kind}:${profile.id}`,
      recommendation,
      profileName: profile.name,
      categoryId: category.id,
      visibility: profile.visibility,
      firstDate: profile.nextDate ?? null,
      repeatDays: profile.repeatDays ?? recommendation.days,
      calendarMonthly: profile.repeatDays == null && recommendation.days === 30,
    });
  };
  data.vehicles
    .filter((v) => !v.deletedAt)
    .forEach((v) => {
      add('tires', 'vehicle', v);
      add('recall', 'vehicle', v);
    });
  data.care_profiles
    .filter((p) => !p.deletedAt)
    .forEach((p) => {
      if (p.kind === 'home') add('smoke', 'home', p);
      if (p.kind === 'pet') add('vet', 'pet', p);
      if (p.kind === 'family') {
        const family = { ...p, repeatDays: p.repeatDays ?? data.settings.suggestionCadence.family };
        add('family-walk', 'family', family);
        add('family-time', 'family', family);
      }
    });
  if (!data.care_profiles.some((p) => !p.deletedAt && p.kind === 'family')) {
    const family = {
      id: 'people',
      name: 'Family',
      visibility: 'private' as const,
      repeatDays: data.settings.suggestionCadence.family,
    };
    add('family-walk', 'family', family);
    add('family-time', 'family', family);
  }
  for (const person of data.people.filter(
    (p) =>
      !p.deletedAt &&
      /\b(child|children|son|daughter|kid|stepchild|stepson|stepdaughter)\b/i.test(p.relationship),
  ))
    add('child-time', 'person', {
      ...person,
      visibility: 'private',
      repeatDays: data.settings.suggestionCadence.family,
    });
  const marriage = data.categories.find((c) => c.icon === 'heart');
  if (marriage)
    add('date-night', 'area', {
      id: marriage.id,
      name: marriage.name,
      visibility: 'private',
      repeatDays: data.settings.suggestionCadence.marriage,
    });
  const spiritual = data.categories.find((c) => c.icon === 'cross');
  if (spiritual)
    add('prayer', 'area', {
      id: spiritual.id,
      name: spiritual.name,
      visibility: 'private',
      repeatDays: data.settings.suggestionCadence.spiritual,
    });
  return out;
}
const queues = new WeakMap<Repository, Promise<void>>();
export function reconcileSuggestions(repo: Repository): Promise<void> {
  const task = (queues.get(repo) ?? Promise.resolve()).then(() => reconcile(repo));
  queues.set(
    repo,
    task.catch(() => {}),
  );
  return task;
}
async function reconcile(repo: Repository) {
  const data = await repo.snapshot();
  const all = await repo.list('tasks', true);
  const candidates = suggestionCandidates(data);
  const active = new Set(candidates.map((c) => c.key));
  const statements: Statement[] = [];
  // Retire pending prompts when their profile/area is removed. Historical records remain.
  for (const task of all) {
    const key = suggestionKey(task);
    if (key && !active.has(key) && task.status === 'open' && !task.deletedAt)
      statements.push(
        repo.put('tasks', {
          ...task,
          status: 'canceled',
          updatedAt: new Date().toISOString(),
          revision: task.revision + 1,
        }),
      );
  }
  if (data.settings.automaticSuggestions)
    for (const c of candidates) {
      if (data.settings.ignoredSuggestions.includes(c.key)) continue;
      const prior = all
        .filter((t) => suggestionKey(t) === c.key)
        .sort(
          (a, b) =>
            Number(b.generationKey!.split(':').at(-1)) - Number(a.generationKey!.split(':').at(-1)),
        )[0];
      if (prior?.deletedAt || prior?.status === 'open' || prior?.status === 'canceled') continue;
      if (prior && !c.repeatDays) continue;
      const cycle = prior ? Number(prior.generationKey!.split(':').at(-1)) + 1 : 0;
      const history = prior
        ? data.task_completions
            .filter((h) => h.taskId === prior.id)
            .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))[0]
        : undefined;
      const completed = prior?.completedAt ?? history?.occurredAt;
      if (prior && !completed) continue;
      const dueDate = prior
        ? c.calendarMonthly
          ? addMonths(localDate(new Date(completed!)), 1)
          : addDays(localDate(new Date(completed!)), c.repeatDays!)
        : c.firstDate;
      const t = newTask(
        c.recommendation.id === 'child-time'
          ? `Spend 20 uninterrupted minutes with ${c.profileName}`
          : `${c.recommendation.title} · ${c.profileName}`,
        {
          categoryId: c.categoryId,
          visibility: c.visibility,
          dueDate,
          generationKey: `${c.key}:${cycle}`,
          description: `${c.recommendation.description}\n\n${c.recommendation.conditions}\n\nSource: ${c.recommendation.source}\n${c.recommendation.url}`,
        },
      );
      statements.push(repo.put('tasks', t));
    }
  if (statements.length) await repo.db.batch(statements);
}
export async function ignoreSuggestion(repo: Repository, task: Task) {
  const key = suggestionKey(task);
  if (!key) return;
  const settings = await repo.getSettings();
  const now = new Date().toISOString();
  const pending = (await repo.list('tasks')).filter(
    (t) => suggestionKey(t) === key && t.status === 'open',
  );
  const statements: Statement[] = [
    repo.settingsStatement({
      ...settings,
      ignoredSuggestions: [...new Set([...settings.ignoredSuggestions, key])],
    }),
  ];
  for (const current of pending) {
    const history: Completion = {
      ...base(current.visibility),
      taskId: current.id,
      routineId: null,
      title: current.title,
      status: 'canceled',
      occurredAt: now,
      mileage: null,
      cost: null,
      provider: '',
      notes: 'Suggestion ignored.',
    };
    statements.push(
      repo.put('tasks', {
        ...current,
        status: 'canceled',
        updatedAt: now,
        revision: current.revision + 1,
      }),
      repo.put('task_completions', history),
    );
  }
  await repo.db.batch(statements);
}
export async function restoreSuggestion(repo: Repository, key: string) {
  const settings = await repo.getSettings();
  const tasks = (await repo.list('tasks'))
    .filter((t) => suggestionKey(t) === key)
    .sort(
      (a, b) =>
        Number(b.generationKey!.split(':').at(-1)) - Number(a.generationKey!.split(':').at(-1)),
    );
  const current = tasks[0];
  const statements = [
    repo.settingsStatement({
      ...settings,
      ignoredSuggestions: settings.ignoredSuggestions.filter((k) => k !== key),
    }),
  ];
  if (current?.status === 'canceled')
    statements.push(
      repo.put('tasks', {
        ...current,
        status: 'open',
        completedAt: null,
        completedBy: null,
        updatedAt: new Date().toISOString(),
        revision: current.revision + 1,
      }),
    );
  await repo.db.batch(statements);
}
