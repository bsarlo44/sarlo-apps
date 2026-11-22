import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Section, Empty } from './components';
import { TaskList } from './Life';
import { useSteward } from './context';
import { taskPlan } from '../tasks/planning';
import type { Task } from '../storage/models';

export function ToDo({ onAdd }: { onAdd: () => void }) {
  const { data } = useSteward();
  const [selected, setSelected] = useState('all');
  const [limit, setLimit] = useState(20);
  const plan = taskPlan(data);
  const sort = (a: Task, b: Task) =>
    (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31') ||
    b.priority - a.priority ||
    a.createdAt.localeCompare(b.createdAt) ||
    a.id.localeCompare(b.id);
  const all = [...plan.due, ...plan.inbox, ...plan.groups.flatMap((g) => g.tasks)].sort(sort);
  const knownAreas = new Set(data.categories.filter((c) => !c.deletedAt).map((c) => c.id));
  const tabs = [
    { id: 'all', name: 'All', tasks: all },
    { id: 'today', name: 'Today', tasks: plan.due },
    {
      id: 'inbox',
      name: 'Inbox',
      tasks: all.filter((t) => !t.categoryId || !knownAreas.has(t.categoryId)),
    },
    ...data.categories
      .filter((c) => !c.deletedAt && (all.some((t) => t.categoryId === c.id) || selected === c.id))
      .sort((a, b) => a.position - b.position)
      .map((c) => ({ id: c.id, name: c.name, tasks: all.filter((t) => t.categoryId === c.id) })),
    ...(plan.suggestions.length
      ? [{ id: 'suggestions', name: 'Suggestions', tasks: plan.suggestions }]
      : []),
  ];
  const active = tabs.find((t) => t.id === selected) ?? tabs[0];
  return (
    <Section
      title="Things to do"
      aside={
        <button className="text-button" onClick={onAdd}>
          <Plus size={17} />
          Add task
        </button>
      }
    >
      <div className="todo-area-tabs" role="group" aria-label="Filter tasks by area">
        {tabs.map((tab) => (
          <button
            type="button"
            key={tab.id}
            className={`todo-area-tab ${tab.id === 'suggestions' ? 'todo-suggestion-tab' : ''}`}
            aria-pressed={active.id === tab.id}
            aria-label={`${tab.name}, ${tab.tasks.length} open ${tab.tasks.length === 1 ? 'task' : 'tasks'}`}
            onClick={() => {
              setSelected(tab.id);
              setLimit(20);
            }}
          >
            {tab.name}
            <span className="todo-tab-count">{tab.tasks.length}</span>
          </button>
        ))}
      </div>
      <div className="todo-list-heading" aria-live="polite">
        <h3>{active.id === 'all' ? 'All your tasks' : active.name}</h3>
        <span className="small muted">{active.tasks.length} open</span>
      </div>
      {active.id === 'suggestions' && (
        <p className="small muted todo-list-note">
          Optional prompts, separate from your own commitments.
        </p>
      )}
      <div className="today-task-card" role="region" aria-label={`${active.name} task list`}>
        {active.tasks.length ? (
          <TaskList planning tasks={active.tasks.slice(0, limit)} />
        ) : (
          <Empty
            title={
              active.id === 'today'
                ? 'Nothing due today'
                : active.id === 'inbox'
                  ? 'Inbox is clear'
                  : 'No open tasks here'
            }
          >
            {active.id === 'today'
              ? 'Choose All or an area to plan ahead.'
              : active.id === 'inbox'
                ? 'Tasks without an area appear here, with or without a date.'
                : 'Add a task whenever something comes to mind.'}
          </Empty>
        )}
        {active.tasks.length > limit && (
          <button className="expand-button" onClick={() => setLimit(limit + 20)}>
            Show {Math.min(20, active.tasks.length - limit)} more tasks
          </button>
        )}
      </div>
    </Section>
  );
}
