import { describe, it, expect } from 'vitest';
import { testRepo } from './helpers';
import { taskPlan, scheduleTask } from '../src/tasks/planning';
import { newTask } from '../src/tasks/service';
import { base, type Task } from '../src/storage/models';
import { pauseTimer, startTimer } from '../src/prayer/timer';
import { saveReviewedPrayer } from '../src/prayer/review';
import { localDate } from '../src/tasks/dates';
describe('planning integrity', () => {
  it('puts every open task in exactly one visible group, keeping suggestions separate', async () => {
    const repo = await testRepo();
    const area = (await repo.list('categories'))[0];
    await repo.save('categories', { ...area, hidden: 1 });
    const tasks = [
      newTask('Today', { dueDate: '2026-11-19' }),
      newTask('Future', { categoryId: area.id, dueDate: '2026-12-01' }),
      newTask('Undated'),
      newTask('Optional', { dueDate: '2026-11-19', generationKey: 'suggestion:smoke:test:0' }),
      newTask('Done', { status: 'completed' }),
    ];
    for (const t of tasks) await repo.save('tasks', t);
    const p = taskPlan(await repo.snapshot(), '2026-11-19');
    expect(p.due.map((t) => t.title)).toEqual(['Today']);
    expect(p.inbox.map((t) => t.title)).toEqual(['Undated']);
    expect(p.groups[0].tasks[0].title).toBe('Future');
    expect(p.suggestions.map((t) => t.title)).toEqual(['Optional']);
    const ids = [...p.due, ...p.inbox, ...p.groups.flatMap((g) => g.tasks), ...p.suggestions].map(
      (t) => t.id,
    );
    expect(new Set(ids).size).toBe(4);
    expect(ids).toHaveLength(4);
  });
  it('schedules and categorizes the existing record while preserving independent reminders', async () => {
    const repo = await testRepo();
    const t = newTask('Gate', { reminderAt: '2026-11-20T08:00:00Z' });
    await repo.save('tasks', t);
    const cat = (await repo.list('categories'))[0];
    await scheduleTask(repo, t.id, '2026-11-25', cat.id);
    const [saved] = await repo.list('tasks');
    expect(saved.dueDate).toBe('2026-11-25');
    expect(saved.categoryId).toBe(cat.id);
    expect(saved.reminderAt).toBe(t.reminderAt);
    expect(saved.revision).toBe(2);
    await scheduleTask(repo, t.id, null, null);
    expect((await repo.list('tasks'))[0].dueDate).toBeNull();
  });
  it('does not resurrect a completed task from an old planning sheet', async () => {
    const repo = await testRepo();
    const t = newTask('Already done', { status: 'completed' });
    await repo.save('tasks', t);
    await expect(scheduleTask(repo, t.id, '2026-12-01', null)).rejects.toThrow('no longer open');
    expect((await repo.list('tasks'))[0].status).toBe('completed');
  });
  it('rejects invalid dates without changing the task', async () => {
    const repo = await testRepo();
    const t = newTask('Task');
    await repo.save('tasks', t);
    await expect(scheduleTask(repo, t.id, '2026-02-30', null)).rejects.toThrow('valid date');
    expect((await repo.list('tasks'))[0].revision).toBe(1);
  });
});
describe('reviewed prayer sessions', () => {
  async function setup(start: number, end: number) {
    const repo = await testRepo();
    const timer = pauseTimer(startTimer(start, 'America/Chicago'), end);
    await repo.setSettings({ ...(await repo.getSettings()), timer });
    return { repo, timer };
  }
  it('preserves measured seconds and midnight allocation when saved unchanged', async () => {
    const start = Date.parse('2026-11-18T05:55:00Z');
    const { repo, timer } = await setup(start, start + 600000);
    await saveReviewedPrayer(repo, timer);
    const sessions = await repo.list('prayer_sessions');
    expect(sessions.map((s) => s.durationSeconds)).toEqual([300, 300]);
    expect(sessions.map((s) => s.localDate)).toEqual(['2026-11-17', '2026-11-18']);
    expect((await repo.getSettings()).timer).toBeNull();
  });
  it('saves only the adjusted minutes and marks them as manually logged', async () => {
    const start = Date.now() - 900000;
    const { repo, timer } = await setup(start, start + 900000);
    await saveReviewedPrayer(repo, timer, { minutes: 8, date: localDate() });
    const sessions = await repo.list('prayer_sessions');
    expect(sessions).toHaveLength(1);
    expect(sessions[0].durationSeconds).toBe(480);
    expect(sessions[0].manual).toBe(1);
    await expect(saveReviewedPrayer(repo, timer)).rejects.toThrow('changed');
    expect(await repo.list('prayer_sessions')).toHaveLength(1);
  });
  it('does not save invalid adjustments or lose the paused timer', async () => {
    const start = Date.now() - 900000;
    const { repo, timer } = await setup(start, start + 900000);
    await expect(
      saveReviewedPrayer(repo, timer, { minutes: 0, date: localDate() }),
    ).rejects.toThrow();
    expect(await repo.list('prayer_sessions')).toHaveLength(0);
    expect((await repo.getSettings()).timer).toEqual(timer);
  });
  it('requires an explicit adjustment for unattended sessions', async () => {
    const start = Date.now() - 14400000;
    const { repo, timer } = await setup(start, start + 14400000);
    await expect(saveReviewedPrayer(repo, timer)).rejects.toThrow('confirm');
    await saveReviewedPrayer(repo, timer, { minutes: 10, date: localDate() });
    expect((await repo.list('prayer_sessions'))[0].durationSeconds).toBe(600);
  });
});
