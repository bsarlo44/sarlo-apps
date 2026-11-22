import { Capacitor } from '@capacitor/core';
import { useEffect, useState, type FormEvent } from 'react';
import { ChevronDown, Lock } from 'lucide-react';
import { Modal, Field } from './components';
import { useSteward } from './context';
import {
  base,
  type Task,
  type Routine,
  type Occasion,
  type Idea,
  type Visibility,
} from '../storage/models';
import { localDate, parseQuickInput, validDate, datetimeInput } from '../tasks/dates';
import { newTask, TaskService } from '../tasks/service';
import { newOccasion, reconcilePreparations } from '../occasions/service';
export type AddType = 'Task' | 'Important Date' | 'Recurring Routine' | 'Idea';
export function QuickAdd({
  onClose,
  initialType = 'Task',
  initialTitle = '',
  initialCategory = '',
  edit,
  ideaEdit,
  occasionEdit,
  routineEdit,
}: {
  onClose: () => void;
  initialType?: AddType;
  initialTitle?: string;
  initialCategory?: string;
  edit?: Task;
  ideaEdit?: Idea;
  occasionEdit?: Occasion;
  routineEdit?: Routine;
}) {
  const { data, repo, run, busy } = useSteward();
  const [type, setType] = useState<AddType>(initialType);
  const [title, setTitle] = useState(
    edit?.title ?? ideaEdit?.title ?? occasionEdit?.title ?? routineEdit?.title ?? initialTitle,
  );
  const [details, setDetails] = useState(!!edit || !!ideaEdit || !!occasionEdit || !!routineEdit);
  const [date, setDate] = useState(
    edit?.dueDate ?? occasionEdit?.date ?? routineEdit?.nextDate ?? '',
  );
  const [category, setCategory] = useState(
    edit?.categoryId ?? routineEdit?.categoryId ?? initialCategory,
  );
  const [visibility, setVisibility] = useState<Visibility>(
    edit?.visibility ??
      ideaEdit?.visibility ??
      occasionEdit?.visibility ??
      routineEdit?.visibility ??
      'private',
  );
  const [notes, setNotes] = useState(edit?.notes ?? ideaEdit?.notes ?? '');
  const [priority, setPriority] = useState(edit?.priority ?? 0);
  const [reminder, setReminder] = useState(edit?.reminderAt ? datetimeInput(edit.reminderAt) : '');
  const [person, setPerson] = useState(ideaEdit?.personId ?? occasionEdit?.personId ?? '');
  const [occasion, setOccasion] = useState(ideaEdit?.occasionId ?? '');
  const [year, setYear] = useState(occasionEdit?.originalYear?.toString() ?? '');
  const [preparation, setPreparation] = useState<Occasion['preparation']>(
    occasionEdit?.preparation ?? 'thoughtful',
  );
  const [kind, setKind] = useState<Occasion['kind']>(occasionEdit?.kind ?? 'annual');
  const [leap, setLeap] = useState<Occasion['leapPolicy']>(occasionEdit?.leapPolicy ?? 'feb28');
  const [frequency, setFrequency] = useState<Routine['frequency']>(
    routineEdit?.frequency ?? 'monthly',
  );
  const [interval, setInterval] = useState(routineEdit?.interval ?? 1);
  const [basis, setBasis] = useState<Routine['basis']>(routineEdit?.basis ?? 'completion');
  const [vehicleId, setVehicle] = useState(routineEdit?.vehicleId ?? '');
  const [nextMileage, setNextMileage] = useState(routineEdit?.nextMileage ?? 0);
  const [mileageInterval, setMileageInterval] = useState(routineEdit?.mileageInterval ?? 5000);
  const [error, setError] = useState('');
  const [assignedTo, setAssignedTo] = useState(edit?.assignedTo ?? routineEdit?.assignedTo ?? '');
  const [identities, setIdentities] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    void repo.db
      .query<{ id: string; name: string }>('SELECT id,name FROM users')
      .then(setIdentities);
  }, []);
  const inferred = parseQuickInput(title);
  const isEdit = !!(edit || ideaEdit || occasionEdit || routineEdit);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!title.trim()) return setError('Give this a short title.');
    if (date && !validDate(date)) return setError('Choose a valid date.');
    if (type === 'Important Date' && !date && !['easter', 'thanksgiving'].includes(kind))
      return setError('Choose the occasion date.');
    if (year && (Number(year) > Number((date || localDate()).slice(0, 4)) || Number(year) < 1))
      return setError('Original year must be no later than the occasion year.');
    const okay = await run(
      async (repo) => {
        if (type === 'Task')
          await repo.save(
            'tasks',
            edit
              ? {
                  ...edit,
                  title: title.trim(),
                  dueDate: date || null,
                  categoryId: category || null,
                  visibility,
                  notes,
                  priority,
                  assignedTo: assignedTo || null,
                  reminderAt: reminder ? new Date(reminder).toISOString() : null,
                  revision: edit.revision + 1,
                }
              : newTask(title, {
                  dueDate: date || null,
                  categoryId: category || null,
                  visibility,
                  notes,
                  priority,
                  assignedTo: assignedTo || null,
                  reminderAt: reminder ? new Date(reminder).toISOString() : null,
                }),
          );
        if (type === 'Idea')
          await repo.save('ideas', {
            ...(ideaEdit ?? base()),
            title: title.trim(),
            notes,
            personId: person || null,
            occasionId: occasion || null,
            visibility,
            revision: ideaEdit ? ideaEdit.revision + 1 : 1,
          });
        if (type === 'Important Date') {
          const o = {
            ...(occasionEdit ?? newOccasion(title, date || localDate(), preparation)),
            title: title.trim(),
            date: date || localDate(),
            kind,
            preparation,
            leapPolicy: leap,
            personId: person || null,
            originalYear: year ? Number(year) : null,
            visibility,
            revision: occasionEdit ? occasionEdit.revision + 1 : 1,
          };
          await repo.save('occasions', o);
          await reconcilePreparations(repo, localDate(), o.id);
        }
        if (type === 'Recurring Routine') {
          const r: Routine = {
            ...(routineEdit ?? base(visibility)),
            title: title.trim(),
            categoryId: category || null,
            visibility,
            assignedTo: assignedTo || null,
            frequency,
            interval,
            basis,
            anchorDate: date || localDate(),
            nextDate: frequency === 'mileage' ? null : date || localDate(),
            vehicleId: frequency === 'mileage' ? vehicleId || null : null,
            mileageInterval: frequency === 'mileage' ? mileageInterval : null,
            nextMileage: frequency === 'mileage' ? nextMileage : null,
            active: 1,
          };
          const svc = new TaskService(repo);
          if (routineEdit) await svc.editRoutine(r);
          else await svc.addRoutine(r);
        }
      },
      isEdit
        ? 'Changes saved.'
        : type === 'Task' && !date && !category
          ? 'Saved to Inbox.'
          : 'Saved.',
    );
    if (okay) onClose();
  };
  return (
    <Modal title={isEdit ? 'Edit item' : 'Add item'} onClose={onClose}>
      <form onSubmit={submit} className="stack">
        <p className="muted">Choose an item type and enter its details.</p>
        {!isEdit && (
          <div className="type-picker">
            {(['Task', 'Important Date', 'Recurring Routine', 'Idea'] as AddType[]).map((t) => (
              <button
                type="button"
                key={t}
                className={t === type ? 'selected' : ''}
                onClick={() => setType(t)}
              >
                {t === 'Recurring Routine' ? 'Routine' : t}
              </button>
            ))}
          </div>
        )}
        <Field
          label={
            type === 'Important Date'
              ? 'What would you like to remember?'
              : type === 'Idea'
                ? 'What’s on your mind?'
                : 'Task title'
          }
        >
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              type === 'Task'
                ? 'Fix the backyard gate'
                : type === 'Idea'
                  ? 'A place we’d love to visit'
                  : type === 'Important Date'
                    ? 'Our wedding anniversary'
                    : 'Check the smoke alarms'
            }
            maxLength={300}
            required
          />
        </Field>
        {inferred.inferred && (
          <div className="inference">
            <span>Use “{inferred.inferred}”?</span>
            <button
              type="button"
              onClick={() => {
                setTitle(inferred.title);
                if (inferred.dueDate) setDate(inferred.dueDate);
                if (inferred.recurrence) {
                  setType('Recurring Routine');
                  setFrequency(
                    /every month$/i.test(title)
                      ? 'monthly'
                      : /every year$/i.test(title)
                        ? 'yearly'
                        : /every week$/i.test(title)
                          ? 'weekly'
                          : 'days',
                  );
                  setInterval(/every (month|year|week)$/i.test(title) ? 1 : inferred.recurrence);
                }
                setDetails(true);
              }}
            >
              Apply suggestion
            </button>
          </div>
        )}
        {type === 'Important Date' && (
          <>
            <Field label="Repeats">
              <select value={kind} onChange={(e) => setKind(e.target.value as Occasion['kind'])}>
                <option value="annual">Every year</option>
                <option value="once">One time</option>
                <option value="easter">Easter (Western calendar)</option>
                <option value="thanksgiving">U.S. Thanksgiving</option>
                {kind === 'calendar' && (
                  <option value="calendar">Imported calendar occurrence</option>
                )}
              </select>
            </Field>
            {!['easter', 'thanksgiving'].includes(kind) && (
              <Field label="Date">
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </Field>
            )}
            <Field label="Preparation level">
              <select
                value={preparation}
                onChange={(e) => setPreparation(e.target.value as Occasion['preparation'])}
              >
                <option value="simple">Simple · day before and day of</option>
                <option value="thoughtful">Thoughtful · two weeks ahead</option>
                <option value="major">Major · six weeks ahead</option>
              </select>
            </Field>
            <Field label="Original year (optional)" hint="Used for ages and anniversary numbers.">
              <input
                type="number"
                min="1"
                max="9999"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="e.g. 2015"
              />
            </Field>
            {date.slice(5) === '02-29' && (
              <Field label="In a non-leap year">
                <select
                  value={leap}
                  onChange={(e) => setLeap(e.target.value as Occasion['leapPolicy'])}
                >
                  <option value="feb28">Remember on February 28</option>
                  <option value="mar1">Remember on March 1</option>
                </select>
              </Field>
            )}
          </>
        )}
        {type === 'Recurring Routine' && (
          <>
            <div className="field-pair">
              <Field label="Every">
                <input
                  type="number"
                  min="1"
                  max="3650"
                  value={interval}
                  onChange={(e) => setInterval(Number(e.target.value))}
                  required
                />
              </Field>
              <Field label="Interval">
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as Routine['frequency'])}
                >
                  {['daily', 'weekly', 'monthly', 'yearly', 'days', 'mileage'].map((f) => (
                    <option value={f} key={f}>
                      {
                        {
                          daily: 'day(s)',
                          weekly: 'week(s)',
                          monthly: 'month(s)',
                          yearly: 'year(s)',
                          days: 'custom days',
                          mileage: 'mileage',
                        }[f]
                      }
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {frequency === 'mileage' ? (
              <>
                <Field label="Vehicle">
                  <select required value={vehicleId} onChange={(e) => setVehicle(e.target.value)}>
                    <option value="">Choose a vehicle</option>
                    {data.vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} · {v.mileage.toLocaleString()} mi
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Next due at mileage">
                  <input
                    type="number"
                    min="1"
                    value={nextMileage || ''}
                    onChange={(e) => setNextMileage(Number(e.target.value))}
                    required
                  />
                </Field>
                <Field label="Miles between services">
                  <input
                    type="number"
                    min="1"
                    value={mileageInterval}
                    onChange={(e) => setMileageInterval(Number(e.target.value))}
                    required
                  />
                </Field>
                <small>
                  Uses actual mileage readings. Check your vehicle’s maintenance schedule.
                </small>
              </>
            ) : (
              <>
                <Field label="First / next due">
                  <input
                    type="date"
                    value={date || localDate()}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </Field>
                <Field label="Schedule from">
                  <select
                    value={basis}
                    onChange={(e) => setBasis(e.target.value as Routine['basis'])}
                  >
                    <option value="completion">When I finish it</option>
                    <option value="calendar">The original calendar date</option>
                  </select>
                </Field>
                <small>
                  Missed occurrences stay as one task.{' '}
                  {basis === 'calendar'
                    ? 'The next date stays anchored.'
                    : 'The next interval begins when you finish.'}
                </small>
              </>
            )}
          </>
        )}
        <button
          className="text-button details-toggle"
          type="button"
          onClick={() => setDetails(!details)}
        >
          <ChevronDown size={17} /> {details ? 'Fewer details' : 'Add details (optional)'}
        </button>
        {details && (
          <div className="stack detail-fields">
            {type === 'Task' && (
              <>
                <Field label="Due date">
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </Field>
                <Field label="Importance">
                  <select value={priority} onChange={(e) => setPriority(Number(e.target.value))}>
                    <option value="0">Normal</option>
                    <option value="1">Important</option>
                    <option value="2">Most important</option>
                  </select>
                </Field>
                <Field
                  label="Reminder (optional)"
                  hint={
                    Capacitor.isNativePlatform()
                      ? undefined
                      : 'Saved for the native app; the web app cannot deliver scheduled notifications.'
                  }
                >
                  <input
                    type="datetime-local"
                    value={reminder}
                    onChange={(e) => setReminder(e.target.value)}
                  />
                </Field>
              </>
            )}
            {(type === 'Task' || type === 'Recurring Routine') && (
              <>
                <Field label="Assigned to">
                  <select value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)}>
                    <option value="">No assignment</option>
                    {identities.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Area of life">
                  <select value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="">{type === 'Task' ? 'Inbox · decide later' : 'No area'}</option>
                    {data.categories
                      .filter((c) => !c.hidden || c.id === category)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </Field>
              </>
            )}
            {(type === 'Idea' || type === 'Important Date') && (
              <Field label="For someone">
                <select value={person} onChange={(e) => setPerson(e.target.value)}>
                  <option value="">No person linked</option>
                  {data.people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {type === 'Idea' && (
              <Field label="An occasion">
                <select value={occasion} onChange={(e) => setOccasion(e.target.value)}>
                  <option value="">No occasion linked</option>
                  {data.occasions.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.title}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field
              label="Visibility"
              hint="Household is a label on this device. No synchronization is enabled."
            >
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as Visibility)}
              >
                <option value="private">Private · just for me</option>
                <option value="household">Household</option>
              </select>
            </Field>
            {(type === 'Idea' || type === 'Task') && (
              <Field label="Notes">
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
              </Field>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="privacy-note">
          <Lock size={13} /> Saved only on this device
        </div>
        <button className="primary full" disabled={busy} type="submit">
          {busy
            ? 'Saving…'
            : isEdit
              ? 'Save changes'
              : type === 'Task'
                ? 'Save task'
                : type === 'Idea'
                  ? 'Save idea'
                  : type === 'Important Date'
                    ? 'Remember this date'
                    : 'Save routine'}
        </button>
      </form>
    </Modal>
  );
}
