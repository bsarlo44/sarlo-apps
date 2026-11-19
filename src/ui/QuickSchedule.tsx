import { useState } from 'react';
import { Field, Modal } from './components';
import { useSteward } from './context';
import type { Task } from '../storage/models';
import { addDays, localDate } from '../tasks/dates';
import { scheduleTask } from '../tasks/planning';
export function QuickSchedule({ task, onClose }: { task: Task; onClose: () => void }) {
  const { data, run, busy } = useSteward();
  const [date, setDate] = useState(task.dueDate ?? '');
  const [area, setArea] = useState(task.categoryId ?? '');
  const save = async (value: string) => {
    if (await run((r) => scheduleTask(r, task.id, value || null, area || null), 'Task planned.'))
      onClose();
  };
  return (
    <Modal title="Plan this task" onClose={onClose}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void save(date);
        }}
      >
        <h3>{task.title}</h3>
        <div className="inline-actions">
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={() => void save(localDate())}
          >
            Today
          </button>
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={() => void save(addDays(localDate(), 1))}
          >
            Tomorrow
          </button>
        </div>
        <Field label="Due date">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <button className="text-button" type="button" onClick={() => setDate('')}>
          No date · decide later
        </button>
        <Field label="Area of life">
          <select value={area} onChange={(e) => setArea(e.target.value)}>
            <option value="">Inbox</option>
            {data.categories.map((c) => (
              <option value={c.id} key={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        {task.routineId && (
          <p className="small muted">
            This plans the current occurrence. The routine’s anchor stays the same.
          </p>
        )}
        {task.reminderAt && (
          <p className="small muted">
            Existing reminder: {new Date(task.reminderAt).toLocaleString()}. To change the reminder,
            open the task’s full details.
          </p>
        )}
        <button className="primary" disabled={busy}>
          Save plan
        </button>
      </form>
    </Modal>
  );
}
