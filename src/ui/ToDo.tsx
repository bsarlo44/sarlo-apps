import { useState } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import { Section, Empty } from './components';
import { TaskList } from './Life';
import { useSteward } from './context';
import { isUpcomingTask, mileageDue, relevantTasks } from '../tasks/service';
import { localDate } from '../tasks/dates';
import { suggestionKey } from '../recommendations/service';

type Scope = 'today' | 'upcoming' | 'all';
const scopes = [
  ['today', 'Today'],
  ['upcoming', 'Upcoming'],
  ['all', 'All'],
] as const;

export function ToDo({ onAdd }: { onAdd: () => void }) {
  const { data } = useSteward();
  const [scope, setScope] = useState<Scope>('today');
  const [expanded, setExpanded] = useState(false);
  const [overdue, setOverdue] = useState(false);
  const today = localDate();
  const open = data.tasks.filter((t) => t.status === 'open' && !t.deletedAt);
  const suggested = open.filter((t) => suggestionKey(t) && (!t.dueDate || t.dueDate <= today));
  const due = [
    ...new Map(
      [...relevantTasks(open, today), ...mileageDue(data), ...suggested]
        .filter((t) => !t.deletedAt)
        .map((t) => [t.id, t]),
    ).values(),
  ];
  const earlier = due.filter((t) => t.dueDate && t.dueDate < today);
  const current = due
    .filter((t) => !t.dueDate || t.dueDate >= today)
    .sort(
      (a, b) => Number(!!suggestionKey(a)) - Number(!!suggestionKey(b)) || b.priority - a.priority,
    );
  // Undated mileage tasks retain their real odometer threshold; no estimated date is invented.
  const ahead = open.filter((t) => isUpcomingTask(t, data, today));
  const byDate = (a: (typeof open)[number], b: (typeof open)[number]) =>
    (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31') ||
    b.priority - a.priority ||
    a.createdAt.localeCompare(b.createdAt) ||
    a.id.localeCompare(b.id);
  const visible = scope === 'today' ? current : (scope === 'upcoming' ? ahead : open).sort(byDate);
  const limit = scope === 'today' ? 5 : 20;
  const emptyTitle = {
    today: 'No tasks for today',
    upcoming: 'No upcoming tasks',
    all: 'No open tasks',
  }[scope];

  return (
    <Section
      title="Things to do"
      aside={
        <span className="section-count">
          {visible.length}{' '}
          {scope === 'today' ? 'today' : scope === 'upcoming' ? 'upcoming' : 'open'}
        </span>
      }
    >
      <div className="segmented todo-scopes" role="group" aria-label="Task view">
        {scopes.map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={scope === value ? 'selected' : ''}
            aria-pressed={scope === value}
            onClick={() => {
              setScope(value);
              setExpanded(false);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="todo-scope-hint small muted">
        {scope === 'today'
          ? 'For today. Browse Upcoming or All to get ahead.'
          : scope === 'upcoming'
            ? 'Future dates and mileage maintenance. Complete them early whenever it makes sense.'
            : 'All open tasks, including earlier, future and undated items.'}
      </p>
      <div className="today-task-card">
        {visible.length ? (
          <TaskList tasks={expanded ? visible : visible.slice(0, limit)} />
        ) : (
          <Empty title={emptyTitle}>
            {scope === 'upcoming' && 'Undated tasks are available in All.'}
            <button className="text-button center" onClick={onAdd}>
              <Plus size={16} /> Add task
            </button>
          </Empty>
        )}
        {visible.length > limit && (
          <button
            className="expand-button"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Show fewer' : `Show ${visible.length - limit} more`}
            <ChevronRight size={15} />
          </button>
        )}
        {scope === 'today' && earlier.length > 0 && (
          <>
            <button
              className="earlier-toggle"
              aria-expanded={overdue}
              onClick={() => setOverdue(!overdue)}
            >
              <span>
                Earlier <small>{earlier.length}</small>
              </span>
              <span>
                {overdue ? 'Hide' : 'Show'}
                <ChevronRight size={14} />
              </span>
            </button>
            {overdue && <TaskList tasks={earlier} />}
          </>
        )}
      </div>
    </Section>
  );
}
