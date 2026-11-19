import { useState } from 'react';
import { Plus, Inbox } from 'lucide-react';
import { Section, Empty } from './components';
import { TaskList } from './Life';
import { useSteward } from './context';
import { taskPlan } from '../tasks/planning';
import { displayDate, localDate } from '../tasks/dates';
import type { Task } from '../storage/models';
function PlanningGroup({
  title,
  tasks,
  inbox = false,
}: {
  title: string;
  tasks: Task[];
  inbox?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const next = tasks.find((t) => t.dueDate)?.dueDate;
  return (
    <details className={`planning-group ${inbox ? 'planning-inbox' : ''}`}>
      <summary>
        <span className="planning-group-name">
          {inbox && <Inbox size={20} />}
          <strong>{title}</strong>
          <span className="planning-count">{tasks.length}</span>
        </span>
        <span className="planning-preview">
          {tasks.length
            ? next
              ? `${next < localDate() ? 'Earlier' : 'Next due'} ${displayDate(next, { month: 'short', day: 'numeric', year: 'numeric' })}`
              : 'No dates yet'
            : 'Nothing waiting'}
        </span>
      </summary>
      {tasks.length ? (
        <>
          <TaskList planning tasks={expanded ? tasks : tasks.slice(0, 20)} />
          {tasks.length > 20 && (
            <button className="expand-button" onClick={() => setExpanded(!expanded)}>
              {expanded ? 'Show fewer' : `Show ${tasks.length - 20} more`}
            </button>
          )}
        </>
      ) : (
        <p className="planning-empty small muted">Tasks without an area will be kept here.</p>
      )}
    </details>
  );
}
export function ToDo({ onAdd }: { onAdd: () => void }) {
  const { data } = useSteward();
  const [expanded, setExpanded] = useState(false);
  const plan = taskPlan(data);
  return (
    <>
      <Section
        title="Today"
        aside={<span className="section-count">{plan.due.length} to care for</span>}
      >
        <div className="today-task-card">
          {plan.due.length ? (
            <TaskList planning tasks={expanded ? plan.due : plan.due.slice(0, 5)} />
          ) : (
            <Empty title="Nothing due today">
              Your other tasks are below, whenever you want to plan ahead.
            </Empty>
          )}
          {plan.due.length > 5 && (
            <button
              className="expand-button"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? 'Show fewer' : `Show ${plan.due.length - 5} more`}
            </button>
          )}
        </div>
      </Section>
      <Section
        title="Plan ahead"
        aside={
          <button className="text-button" onClick={onAdd}>
            <Plus size={17} />
            Add task
          </button>
        }
      >
        <p className="small muted planning-hint">
          Everything else, one area at a time. Add a date when you’re ready.
        </p>
        <PlanningGroup title="Inbox" tasks={plan.inbox} inbox />
        {plan.groups.map((g) => (
          <PlanningGroup key={g.category.id} title={g.category.name} tasks={g.tasks} />
        ))}
      </Section>
      {plan.suggestions.length > 0 && (
        <Section title="Suggestions">
          <p className="small muted planning-hint">
            Optional prompts, separate from your own commitments.
          </p>
          <PlanningGroup title="Suggested tasks" tasks={plan.suggestions} />
        </Section>
      )}
    </>
  );
}
