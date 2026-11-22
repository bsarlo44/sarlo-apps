import { ImportedRecords } from './ImportedRecords';
import { useState, type FormEvent } from 'react';
import {
  Inbox,
  CalendarDays,
  Users,
  Lightbulb,
  Repeat,
  History,
  CheckCheck,
  Plus,
  ChevronRight,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  Check,
  MoreHorizontal,
} from 'lucide-react';
import { useSteward } from './context';
import { Section, Empty, Modal, Field, LifeIcon } from './components';
import { QuickAdd, type AddType } from './QuickAdd';
import { QuickSchedule } from './QuickSchedule';
import {
  base,
  type Task,
  type Person,
  type Vehicle,
  type Category,
  type Completion,
} from '../storage/models';
import { TaskService, isUpcomingTask } from '../tasks/service';
import { displayDate, localDate, daysBetween } from '../tasks/dates';
import { nextOccasion, anniversaryNumber } from '../occasions/service';
import { ignoreSuggestion, suggestionKey, suggestionForTask } from '../recommendations/service';
import { External } from './components';
export function TaskList({
  tasks,
  empty = 'No tasks',
  planning = false,
}: {
  tasks: Task[];
  empty?: string;
  planning?: boolean;
}) {
  const { data, run, busy } = useSteward();
  const [edit, setEdit] = useState<Task>();
  const [scheduling, setScheduling] = useState<Task>();
  const [menu, setMenu] = useState<Task>();
  const [details, setDetails] = useState<Task>();
  const [source, setSource] = useState<Task>();
  return (
    <>
      {!tasks.length ? (
        <Empty title={empty}>Add a task to get started.</Empty>
      ) : (
        <div className="task-list">
          {tasks.map((t) => (
            <div className={`task-row ${t.status === 'completed' ? 'completed' : ''}`} key={t.id}>
              <button
                className="task-check"
                aria-label={
                  t.status === 'completed' ? `Undo completion of ${t.title}` : `Complete ${t.title}`
                }
                disabled={busy || !['open', 'completed'].includes(t.status)}
                onClick={() =>
                  t.status === 'completed'
                    ? void run((r) => new TaskService(r).reopen(t), 'Task reopened.')
                    : void run(
                        (r) => new TaskService(r).resolve(t, 'completed'),
                        'Task completed.',
                        { label: 'Undo', work: (r) => new TaskService(r).reopen(t) },
                      )
                }
              >
                <Check size={16} />
              </button>
              <button className="task-content" onClick={() => setEdit(t)}>
                <span>
                  {t.title}
                  {t.priority > 0 && <span className="importance-dot" aria-label="Important" />}
                </span>
                <small>
                  {suggestionKey(t) && <span className="suggested-label">Suggested</span>}
                  {data.categories.find((c) => c.id === t.categoryId)?.name ?? 'Inbox'}
                  {t.dueDate && (
                    <>
                      {' '}
                      <span>·</span> {t.dueDate > localDate() ? 'Next due ' : ''}
                      {displayDate(t.dueDate, { month: 'short', day: 'numeric', year: 'numeric' })}
                      {t.dueDate < localDate() ? ' · Earlier' : ''}
                    </>
                  )}
                  {!t.dueDate &&
                    !data.recurrence_rules.some(
                      (r) => r.id === t.routineId && r.frequency === 'mileage',
                    ) &&
                    ' · No date'}
                  {t.visibility === 'household' ? ' · Household' : ''}
                  {data.recurrence_rules
                    .filter(
                      (r) =>
                        r.id === t.routineId && r.frequency === 'mileage' && r.nextMileage !== null,
                    )
                    .map((r) => (
                      <span key={r.id}>
                        {' '}
                        · {isUpcomingTask(t, data) ? 'Next at' : 'Due at'}{' '}
                        {r.nextMileage!.toLocaleString()} mi
                      </span>
                    ))}
                </small>
              </button>
              {planning && t.status === 'open' && (
                <button
                  className="icon-button"
                  aria-label={`Schedule ${t.title}`}
                  onClick={() => setScheduling(t)}
                >
                  <CalendarDays size={18} />
                </button>
              )}
              {t.status === 'completed' && (
                <button
                  className="text-button small"
                  disabled={busy}
                  aria-label={`Reopen ${t.title}`}
                  onClick={() => void run((r) => new TaskService(r).reopen(t), 'Task reopened.')}
                >
                  Undo
                </button>
              )}
              {suggestionKey(t) && t.status === 'open' && (
                <button
                  className="suggestion-ignore"
                  disabled={busy}
                  aria-label={`Ignore ${t.title}`}
                  onClick={() => void run((r) => ignoreSuggestion(r, t), 'Suggestion ignored.')}
                >
                  Ignore
                </button>
              )}
              <button
                className="icon-button more"
                aria-label={`More options for ${t.title}`}
                onClick={() => setMenu(t)}
              >
                <MoreHorizontal size={19} />
              </button>
            </div>
          ))}
        </div>
      )}
      {scheduling && <QuickSchedule task={scheduling} onClose={() => setScheduling(undefined)} />}
      {edit && <QuickAdd edit={edit} onClose={() => setEdit(undefined)} />}{' '}
      {menu && (
        <Modal title={menu.title} onClose={() => setMenu(undefined)}>
          <div className="stack">
            {menu.status === 'completed' && (
              <button
                className="primary"
                disabled={busy}
                onClick={async () => {
                  if (await run((r) => new TaskService(r).reopen(menu), 'Task reopened.'))
                    setMenu(undefined);
                }}
              >
                Undo completion
              </button>
            )}
            {suggestionKey(menu) && (
              <button
                className="secondary"
                onClick={() => {
                  setSource(menu);
                  setMenu(undefined);
                }}
              >
                Why this is suggested
              </button>
            )}
            {menu.description && <p className="small">{menu.description}</p>}
            {menu.notes && <p>{menu.notes}</p>}
            <button
              className="primary"
              disabled={busy || menu.status !== 'open'}
              onClick={() => {
                setDetails(menu);
                setMenu(undefined);
              }}
            >
              Complete with service details
            </button>
            {menu.status === 'open' && (
              <>
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={async () => {
                    if (
                      await run(
                        (r) => new TaskService(r).resolve(menu, 'skipped'),
                        'Skipped this occurrence.',
                      )
                    )
                      setMenu(undefined);
                  }}
                >
                  Skip this occurrence
                </button>
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={async () => {
                    if (await run((r) => new TaskService(r).resolve(menu, 'canceled'), 'Canceled.'))
                      setMenu(undefined);
                  }}
                >
                  Cancel {menu.routineId ? 'routine' : 'task'}
                </button>
              </>
            )}
            <button
              className="danger-link"
              onClick={async () => {
                if (
                  await run(async (r) => {
                    const rule = data.recurrence_rules.find((rule) => rule.id === menu.routineId);
                    if (rule) await new TaskService(r).deleteRoutine(rule);
                    else await r.remove('tasks', menu);
                  }, 'Removed.')
                )
                  setMenu(undefined);
              }}
            >
              Delete task
            </button>
          </div>
        </Modal>
      )}
      {details && <ServiceDetails task={details} onClose={() => setDetails(undefined)} />}
      {source && (
        <Modal title="Suggested task" onClose={() => setSource(undefined)}>
          <div className="stack">
            <h3>{source.title}</h3>
            <p>{suggestionForTask(source)?.reason}</p>
            <p>{suggestionForTask(source)?.conditions}</p>
            <p className="small">Source: {suggestionForTask(source)?.source}</p>
            {suggestionForTask(source)?.url && (
              <External href={suggestionForTask(source)!.url}>Read source</External>
            )}
            <p className="small muted">
              Created locally from your profile. Edit its date to reschedule, or Ignore to dismiss
              future suggestions of this type for this profile.
            </p>
          </div>
        </Modal>
      )}
    </>
  );
}
function ServiceDetails({
  task,
  completion,
  onClose,
}: {
  task?: Task;
  completion?: Completion;
  onClose: () => void;
}) {
  const { run, busy } = useSteward();
  const [mileage, setMileage] = useState(completion?.mileage?.toString() ?? '');
  const [cost, setCost] = useState(completion?.cost?.toString() ?? '');
  const [provider, setProvider] = useState(completion?.provider ?? '');
  const [notes, setNotes] = useState(completion?.notes ?? '');
  return (
    <Modal title="Service details" onClose={onClose}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const d = {
            mileage: mileage ? Number(mileage) : null,
            cost: cost ? Number(cost) : null,
            provider,
            notes,
          };
          if (
            await run(
              (r) =>
                completion
                  ? r.save('task_completions', {
                      ...completion,
                      ...d,
                      revision: completion.revision + 1,
                    })
                  : new TaskService(r).resolve(task!, 'completed', d),
              'Service recorded.',
            )
          )
            onClose();
        }}
      >
        <Field label="Mileage (optional)">
          <input
            type="number"
            min="0"
            value={mileage}
            onChange={(e) => setMileage(e.target.value)}
          />
        </Field>
        <Field label="Cost (optional)">
          <input
            type="number"
            min="0"
            step="0.01"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
          />
        </Field>
        <Field label="Service provider">
          <input value={provider} onChange={(e) => setProvider(e.target.value)} />
        </Field>
        <Field label="Notes">
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <button className="primary" disabled={busy}>
          Save {completion ? 'details' : 'completion'}
        </button>
      </form>
    </Modal>
  );
}
const views = [
  ['Inbox', Inbox],
  ['Important Dates', CalendarDays],
  ['People', Users],
  ['Ideas', Lightbulb],
  ['Recurring Routines', Repeat],
  ['Maintenance History', History],
  ['Completed Tasks', CheckCheck],
  ['Vehicles', History],
] as const;
export function Life({
  initialView = '',
  onProfiles,
}: {
  initialView?: string;
  onProfiles?: () => void;
}) {
  const { data, run, calendar, notify } = useSteward();
  const [view, setView] = useState(initialView);
  const [household, setHousehold] = useState(false);
  const [query, setQuery] = useState('');
  const [add, setAdd] = useState<{ type: AddType; category?: string }>();
  const [editItem, setEditItem] = useState<{ kind: string; id: string }>();
  const [person, setPerson] = useState<Person | null | undefined>();
  const [vehicle, setVehicle] = useState<Vehicle | null | undefined>();
  const [categories, setCategories] = useState(false);
  const [completion, setCompletion] = useState<Completion>();
  const [searching, setSearching] = useState(false);
  const matches = (r: { visibility: string; title?: string; name?: string }) =>
    (!household || r.visibility === 'household') &&
    (!query || (r.title ?? r.name ?? '').toLowerCase().includes(query.toLowerCase()));
  const selectedCategory = data.categories.find((c) => c.id === view);
  const openTasks = data.tasks.filter((t) => t.status === 'open' && matches(t));
  return (
    <>
      <div className="page-title">
        <div>
          <h1>My Life</h1>
        </div>
        <button
          className="icon-button"
          onClick={() => setCategories(true)}
          aria-label="Manage areas of life"
        >
          <SlidersHorizontal size={22} />
        </button>
      </div>
      <div className="view-tools">
        <div className="segmented">
          <button className={!household ? 'selected' : ''} onClick={() => setHousehold(false)}>
            Everything
          </button>
          <button className={household ? 'selected' : ''} onClick={() => setHousehold(true)}>
            Household
          </button>
        </div>
        <input
          className="search"
          type="search"
          aria-label="Search My Life"
          placeholder="Find something…"
          enterKeyHint="done"
          onFocus={() => setSearching(true)}
          onBlur={() => setSearching(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
          }}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {searching && (
          <button
            type="button"
            className="text-button search-done"
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => {
              if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
            }}
          >
            Done
          </button>
        )}
      </div>
      {household && (
        <p className="small muted">
          Household labels are local to this device. Private records are excluded.
        </p>
      )}
      {!view ? (
        <>
          {onProfiles && (
            <button className="profiles-shortcut" onClick={onProfiles}>
              <SlidersHorizontal size={22} />
              <span>
                <strong>Profiles & suggestions</strong>
                <small>Manage what feeds your task list</small>
              </span>
              <ChevronRight size={18} />
            </button>
          )}
          <Section title="Your areas of life">
            <div className="areas-grid">
              {data.categories
                .filter((c) => !c.hidden)
                .sort((a, b) => a.position - b.position)
                .map((c) => (
                  <button className="area-card" key={c.id} onClick={() => setView(c.id)}>
                    <div className={`area-symbol ${c.icon}`}>
                      <LifeIcon name={c.icon} />
                    </div>
                    <span>
                      <strong>{c.name}</strong>
                      <small>
                        {
                          openTasks.filter((t) => t.categoryId === c.id && !isUpcomingTask(t, data))
                            .length
                        }{' '}
                        now ·{' '}
                        {
                          openTasks.filter((t) => t.categoryId === c.id && isUpcomingTask(t, data))
                            .length
                        }{' '}
                        upcoming
                      </small>
                    </span>
                    <ChevronRight size={17} />
                  </button>
                ))}
            </div>
          </Section>
          <Section title="Lists & records">
            <div className="collections">
              {views.map(([name, Icon]) => (
                <button key={name} onClick={() => setView(name)}>
                  <Icon size={20} strokeWidth={1.5} />
                  <span>{name}</span>
                  {name === 'Inbox' && (
                    <small>
                      {
                        data.tasks.filter((t) => t.status === 'open' && !t.categoryId && !t.dueDate)
                          .length
                      }
                    </small>
                  )}
                  <ChevronRight size={17} />
                </button>
              ))}
            </div>
          </Section>
        </>
      ) : (
        <>
          <button
            className="back-link"
            onClick={() => {
              setView('');
              setQuery('');
            }}
          >
            ← All of My Life
          </button>
          <Section
            title={selectedCategory?.name ?? view}
            aside={
              <button
                className="text-button"
                onClick={() =>
                  view === 'People'
                    ? setPerson(null)
                    : view === 'Vehicles'
                      ? setVehicle(null)
                      : setAdd({
                          type:
                            view === 'Important Dates'
                              ? 'Important Date'
                              : view === 'Ideas'
                                ? 'Idea'
                                : view === 'Recurring Routines'
                                  ? 'Recurring Routine'
                                  : 'Task',
                          category: selectedCategory?.id,
                        })
                }
              >
                <Plus size={17} /> Add
              </button>
            }
          >
            {(selectedCategory || view === 'Inbox') && (
              <>
                <TaskList
                  tasks={openTasks.filter(
                    (t) =>
                      !isUpcomingTask(t, data) &&
                      (selectedCategory
                        ? t.categoryId === selectedCategory.id
                        : !t.categoryId && !t.dueDate),
                  )}
                  empty={
                    view === 'Inbox' ? 'A place to set a thought down' : 'Nothing due here now'
                  }
                />
                {selectedCategory &&
                  openTasks.some(
                    (t) => t.categoryId === selectedCategory.id && isUpcomingTask(t, data),
                  ) && (
                    <details className="upcoming-tasks" key={`upcoming:${selectedCategory.id}`}>
                      <summary>
                        Upcoming (
                        {
                          openTasks.filter(
                            (t) => t.categoryId === selectedCategory.id && isUpcomingTask(t, data),
                          ).length
                        }
                        )
                      </summary>
                      <TaskList
                        tasks={openTasks.filter(
                          (t) => t.categoryId === selectedCategory.id && isUpcomingTask(t, data),
                        )}
                      />
                    </details>
                  )}
                {selectedCategory && (
                  <details className="completed-area" key={`completed:${selectedCategory.id}`}>
                    <summary>Completed in this area</summary>
                    <TaskList
                      tasks={data.tasks
                        .filter(
                          (t) =>
                            t.status === 'completed' &&
                            t.categoryId === selectedCategory.id &&
                            matches(t),
                        )
                        .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))}
                      empty="No completed tasks in this area"
                    />
                  </details>
                )}
              </>
            )}
            {view === 'Important Dates' && (
              <div className="stack">
                {data.occasions
                  .filter(matches)
                  .sort((a, b) =>
                    (nextOccasion(a) ?? '9999').localeCompare(nextOccasion(b) ?? '9999'),
                  )
                  .map((o) => {
                    const next = nextOccasion(o);
                    const number = next ? anniversaryNumber(o, next) : null;
                    const ideas = data.ideas
                      .filter(
                        (i) => i.occasionId === o.id || (o.personId && i.personId === o.personId),
                      )
                      .filter(matches);
                    return (
                      <article className="occasion-card" key={o.id}>
                        <button
                          className="plain item-title"
                          onClick={() => setEditItem({ kind: 'occasion', id: o.id })}
                        >
                          <div className="date-tile">
                            <strong>{next ? displayDate(next, { day: 'numeric' }) : '—'}</strong>
                            <small>{next ? displayDate(next, { month: 'short' }) : 'Past'}</small>
                          </div>
                          <span>
                            <h3>{o.title}</h3>
                            <p>
                              {number !== null && number > 0 ? `${number} years · ` : ''}
                              {o.preparation} preparation
                              {next
                                ? ` · ${daysBetween(localDate(), next) === 0 ? 'Today' : `in ${daysBetween(localDate(), next)} days`}`
                                : ' · Past occasion'}
                            </p>
                          </span>
                        </button>
                        {ideas.length > 0 && (
                          <div className="linked-ideas">
                            <Lightbulb size={15} />
                            <span>{ideas.map((i) => i.title).join(' · ')}</span>
                          </div>
                        )}
                        {calendar.supported && (
                          <button
                            className="text-button"
                            onClick={() =>
                              void run(async (r) => {
                                await calendar.export(r, { ...o, date: next ?? o.date });
                                notify('Calendar preview closed.');
                              })
                            }
                          >
                            Add to Apple Calendar
                          </button>
                        )}
                      </article>
                    );
                  })}
                {!data.occasions.filter(matches).length && (
                  <Empty title="Remember what matters">
                    Birthdays, anniversaries, and the days worth preparing for.
                  </Empty>
                )}
              </div>
            )}
            {view === 'Ideas' && (
              <div className="stack">
                {data.ideas.filter(matches).map((i) => (
                  <button
                    className="list-card"
                    key={i.id}
                    onClick={() => setEditItem({ kind: 'idea', id: i.id })}
                  >
                    <Lightbulb size={22} />
                    <span>
                      <h3>{i.title}</h3>
                      <p>
                        {i.notes ||
                          data.people.find((p) => p.id === i.personId)?.name ||
                          'A thought for another day'}{' '}
                        · {i.visibility}
                      </p>
                    </span>
                    <ChevronRight size={17} />
                  </button>
                ))}
                {!data.ideas.filter(matches).length && (
                  <Empty title="Good ideas can wait here">
                    Save a gift, a restaurant, or something you’d love to do together.
                  </Empty>
                )}
              </div>
            )}
            {view === 'People' && (
              <div className="stack">
                {data.people.filter(matches).map((p) => (
                  <button className="list-card" key={p.id} onClick={() => setPerson(p)}>
                    <div className="avatar">{p.name.slice(0, 1)}</div>
                    <span>
                      <h3>{p.name}</h3>
                      <p>
                        {p.relationship} {p.birthday ? `· ${displayDate(p.birthday)}` : ''}
                      </p>
                    </span>
                    <ChevronRight size={17} />
                  </button>
                ))}
                {!data.people.filter(matches).length && (
                  <Empty title="No people added">Add people to link their dates and ideas.</Empty>
                )}
              </div>
            )}
            {view === 'Vehicles' && (
              <div className="stack">
                {data.vehicles.filter(matches).map((v) => (
                  <div className="list-card" key={v.id}>
                    <LifeIcon name="car" />
                    <button className="plain grow" onClick={() => setVehicle(v)}>
                      <h3>{v.name}</h3>
                      <p>
                        {[v.year, v.make, v.model].filter(Boolean).join(' ')} ·{' '}
                        {v.mileage.toLocaleString()} mi
                      </p>
                    </button>
                    <button className="text-button" onClick={() => setVehicle(v)}>
                      Update
                    </button>
                  </div>
                ))}
                {!data.vehicles.filter(matches).length && (
                  <Empty title="Care for the miles ahead">
                    Add a vehicle to track real mileage and maintenance.
                  </Empty>
                )}
              </div>
            )}
            {view === 'Recurring Routines' && (
              <div className="stack">
                {data.recurrence_rules.filter(matches).map((r) => (
                  <article className="routine-card" key={r.id}>
                    <button
                      className="plain grow"
                      onClick={() => setEditItem({ kind: 'routine', id: r.id })}
                    >
                      <h3>{r.title}</h3>
                      <p>
                        {!r.active
                          ? 'Paused'
                          : r.frequency === 'mileage'
                            ? `Due at ${r.nextMileage?.toLocaleString()} miles`
                            : `Every ${r.interval} ${r.frequency === 'days' ? 'days' : r.frequency.replace(/ly$/, '')} · ${r.nextDate ? displayDate(r.nextDate) : ''}`}
                      </p>
                      <small>
                        {r.basis === 'completion' ? 'From completion' : 'Calendar anchored'}
                      </small>
                    </button>
                    <button
                      className="text-button"
                      onClick={() =>
                        void run(
                          (repo) =>
                            new TaskService(repo).editRoutine({ ...r, active: r.active ? 0 : 1 }),
                          r.active ? 'Routine paused.' : 'Routine resumed.',
                        )
                      }
                    >
                      {r.active ? 'Pause' : 'Resume'}
                    </button>
                    <button
                      className="danger-link small"
                      onClick={() =>
                        void run(
                          (repo) => new TaskService(repo).deleteRoutine(r),
                          'Routine removed. History kept.',
                        )
                      }
                    >
                      Delete
                    </button>
                  </article>
                ))}
                {!data.recurrence_rules.filter(matches).length && (
                  <Empty title="No routines yet">Add a recurring routine.</Empty>
                )}
              </div>
            )}
            {view === 'Completed Tasks' && (
              <TaskList
                tasks={data.tasks
                  .filter((t) => t.status === 'completed' && matches(t))
                  .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))}
                empty="Your completed tasks will be here"
              />
            )}
            {view === 'Maintenance History' && (
              <div className="stack">
                {!household && <ImportedRecords vehiclesOnly />}
                {data.task_completions
                  .filter((c) => c.routineId && matches(c))
                  .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
                  .map((c) => (
                    <button className="list-card" key={c.id} onClick={() => setCompletion(c)}>
                      <History size={21} />
                      <span>
                        <h3>{c.title}</h3>
                        <p>
                          {displayDate(localDate(new Date(c.occurredAt)))} · {c.status}
                          {c.mileage !== null ? ` · ${c.mileage.toLocaleString()} mi` : ''}
                          {c.cost !== null ? ` · ${c.cost.toFixed(2)}` : ''}
                        </p>
                        <small>
                          {c.provider} {c.notes}
                        </small>
                      </span>
                    </button>
                  ))}
                {(!data.imported_records.some((r) => r.vehicleId) || household) &&
                  !data.task_completions.filter((c) => c.routineId && matches(c)).length && (
                    <Empty title="No maintenance history">
                      Routine completions and skipped services stay here, even when a schedule
                      changes.
                    </Empty>
                  )}
              </div>
            )}
          </Section>
        </>
      )}
      {add && (
        <QuickAdd
          initialType={add.type}
          initialCategory={add.category}
          onClose={() => setAdd(undefined)}
        />
      )}{' '}
      {editItem && (
        <QuickAdd
          initialType={
            editItem.kind === 'occasion'
              ? 'Important Date'
              : editItem.kind === 'routine'
                ? 'Recurring Routine'
                : 'Idea'
          }
          occasionEdit={data.occasions.find((o) => o.id === editItem.id)}
          routineEdit={data.recurrence_rules.find((o) => o.id === editItem.id)}
          ideaEdit={data.ideas.find((o) => o.id === editItem.id)}
          onClose={() => setEditItem(undefined)}
        />
      )}{' '}
      {person !== undefined && <PersonForm person={person} onClose={() => setPerson(undefined)} />}{' '}
      {vehicle !== undefined && (
        <VehicleForm vehicle={vehicle} onClose={() => setVehicle(undefined)} />
      )}{' '}
      {categories && <Areas onClose={() => setCategories(false)} />}{' '}
      {completion && (
        <ServiceDetails completion={completion} onClose={() => setCompletion(undefined)} />
      )}
    </>
  );
}
export function Areas({ onClose }: { onClose: () => void }) {
  const { data, run, busy } = useSteward();
  const [name, setName] = useState('');
  const cats = data.categories.slice().sort((a, b) => a.position - b.position);
  const [renaming, setRenaming] = useState<Category>();
  const [newName, setNewName] = useState('');
  return (
    <Modal title="Your areas of life" onClose={onClose}>
      <div className="stack">
        <p className="muted">Make this space fit your life.</p>
        {cats.map((c, i) => (
          <div className="category-row" key={c.id}>
            <LifeIcon name={c.icon} />
            <button
              className="plain grow"
              onClick={() => {
                setRenaming(c);
                setNewName(c.name);
              }}
            >
              {c.name}
            </button>
            <button
              className="icon-button"
              aria-label={`Move ${c.name} up`}
              disabled={busy || i === 0}
              onClick={() =>
                void run((r) =>
                  r.db.batch([
                    r.put('categories', {
                      ...c,
                      position: cats[i - 1].position,
                      revision: c.revision + 1,
                    }),
                    r.put('categories', {
                      ...cats[i - 1],
                      position: c.position,
                      revision: cats[i - 1].revision + 1,
                    }),
                  ]),
                )
              }
            >
              <ArrowUp size={16} />
            </button>
            <button
              className="icon-button"
              aria-label={`Move ${c.name} down`}
              disabled={busy || i === cats.length - 1}
              onClick={() =>
                void run((r) =>
                  r.db.batch([
                    r.put('categories', {
                      ...c,
                      position: cats[i + 1].position,
                      revision: c.revision + 1,
                    }),
                    r.put('categories', {
                      ...cats[i + 1],
                      position: c.position,
                      revision: cats[i + 1].revision + 1,
                    }),
                  ]),
                )
              }
            >
              <ArrowDown size={16} />
            </button>
            <label className="check-label">
              <input
                type="checkbox"
                checked={!c.hidden}
                onChange={() =>
                  void run((r) =>
                    r.save('categories', {
                      ...c,
                      hidden: c.hidden ? 0 : 1,
                      revision: c.revision + 1,
                    }),
                  )
                }
              />
              <span className="sr-only">Show {c.name}</span>
            </label>
          </div>
        ))}
        {renaming && (
          <form
            className="inline-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                newName.trim() &&
                (await run((r) =>
                  r.save('categories', {
                    ...renaming,
                    name: newName.trim(),
                    revision: renaming.revision + 1,
                  }),
                ))
              )
                setRenaming(undefined);
            }}
          >
            <input
              aria-label="New area name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              required
            />
            <button className="secondary">Rename</button>
          </form>
        )}
        <form
          className="inline-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              name.trim() &&
              (await run((r) =>
                r.save('categories', {
                  ...base(),
                  name: name.trim(),
                  icon: 'sun',
                  position: Math.max(...cats.map((c) => c.position)) + 1,
                  hidden: 0,
                }),
              ))
            )
              setName('');
          }}
        >
          <input
            aria-label="New area"
            placeholder="A new area of life"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button className="secondary" disabled={busy || !name.trim()}>
            Add
          </button>
        </form>
      </div>
    </Modal>
  );
}
function PersonForm({ person, onClose }: { person: Person | null; onClose: () => void }) {
  const { data, run, busy } = useSteward();
  const [name, setName] = useState(person?.name ?? '');
  const [relationship, setRelationship] = useState(person?.relationship ?? '');
  const [birthday, setBirthday] = useState(person?.birthday ?? '');
  const [notes, setNotes] = useState(person?.notes ?? '');
  return (
    <Modal title={person ? 'Someone you care for' : 'Add a person'} onClose={onClose}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await run(
              (r) =>
                r.save('people', {
                  ...(person ?? base()),
                  name: name.trim(),
                  relationship,
                  birthday: birthday || null,
                  notes,
                  revision: person ? person.revision + 1 : 1,
                }),
              'Person saved.',
            )
          )
            onClose();
        }}
      >
        <Field label="Name">
          <input autoFocus required value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Relationship">
          <input
            value={relationship}
            onChange={(e) => setRelationship(e.target.value)}
            placeholder="Spouse, child, parent, friend…"
          />
        </Field>
        <Field
          label="Birthday (optional)"
          hint="To create preparation tasks, also add an Important Date linked to this person."
        >
          <input type="date" value={birthday} onChange={(e) => setBirthday(e.target.value)} />
        </Field>
        <Field label="Private notes">
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        {person &&
          data.ideas
            .filter((i) => i.personId === person.id)
            .map((i) => (
              <p className="small" key={i.id}>
                Idea: {i.title}
              </p>
            ))}
        <button className="primary" disabled={busy || !name.trim()}>
          Save person
        </button>
      </form>
    </Modal>
  );
}
function VehicleForm({ vehicle, onClose }: { vehicle: Vehicle | null; onClose: () => void }) {
  const { run, busy } = useSteward();
  const [name, setName] = useState(vehicle?.name ?? '');
  const [make, setMake] = useState(vehicle?.make ?? '');
  const [model, setModel] = useState(vehicle?.model ?? '');
  const [year, setYear] = useState(vehicle?.year?.toString() ?? '');
  const [vin, setVin] = useState(vehicle?.vin ?? '');
  const [mileage, setMileage] = useState(vehicle?.mileage.toString() ?? '');
  const [error, setError] = useState('');
  return (
    <Modal title={vehicle ? 'Vehicle & mileage' : 'Add a vehicle'} onClose={onClose}>
      <form
        className="stack"
        onSubmit={async (e: FormEvent) => {
          e.preventDefault();
          if (vehicle && Number(mileage) < vehicle.mileage) {
            setError('Mileage must be at least the last entered reading.');
            return;
          }
          const v = {
            ...(vehicle ?? base('household')),
            name: name.trim(),
            make,
            model,
            year: year ? Number(year) : null,
            vin,
            mileage: Number(mileage),
            lastMileageAt: new Date().toISOString(),
            revision: vehicle ? vehicle.revision + 1 : 1,
          };
          if (
            await run(
              (r) =>
                r.db.batch([
                  r.put('vehicles', v),
                  r.put('mileage_readings', {
                    ...base('household'),
                    vehicleId: v.id,
                    mileage: v.mileage,
                    readAt: v.lastMileageAt,
                  }),
                ]),
              'Vehicle saved.',
            )
          )
            onClose();
        }}
      >
        <Field label="Name">
          <input
            autoFocus
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Family car"
          />
        </Field>
        <div className="field-pair">
          <Field label="Make">
            <input value={make} onChange={(e) => setMake(e.target.value)} />
          </Field>
          <Field label="Model">
            <input value={model} onChange={(e) => setModel(e.target.value)} />
          </Field>
        </div>
        <Field label="Year">
          <input
            type="number"
            min="1900"
            max="2100"
            value={year}
            onChange={(e) => setYear(e.target.value)}
          />
        </Field>
        <Field label="VIN (optional)">
          <input value={vin} onChange={(e) => setVin(e.target.value)} maxLength={17} />
        </Field>
        <Field label="Actual odometer reading (miles)">
          <input
            required
            type="number"
            min="0"
            step="1"
            value={mileage}
            onChange={(e) => setMileage(e.target.value)}
          />
        </Field>
        <small>Steward uses entered readings; it never estimates mileage.</small>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy || !name.trim()}>
          Save vehicle
        </button>
      </form>
    </Modal>
  );
}
