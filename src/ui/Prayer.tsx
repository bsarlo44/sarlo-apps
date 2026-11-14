import { useEffect, useState } from 'react';
import { Play, Pause, Check, Plus, BookOpen, ArrowLeft, Archive } from 'lucide-react';
import { useSteward } from './context';
import { Section, Modal, Field, External } from './components';
import { base, type Intention, type Settings } from '../storage/models';
import {
  startTimer,
  pauseTimer,
  resumeTimer,
  elapsedMs,
  finishSessions,
  needsConfirmation,
  manualSession,
  secondsForDate,
} from '../prayer/timer';
import { observance, readingsUrl } from '../liturgy/service';
import { localDate, displayDate } from '../tasks/dates';
import { Monstrance } from './Monstrance';
import { Confession } from './Confession';
import { setRosaryPrayed } from '../prayer/journal';
export function Prayer({ onBack }: { onBack: () => void }) {
  const { data, run, busy } = useSteward();
  const [now, setNow] = useState(Date.now());
  const [logging, setLogging] = useState(false);
  const [recover, setRecover] = useState(false);
  const [intention, setIntention] = useState<Intention | null | undefined>();
  const [archive, setArchive] = useState(false);
  const [allHistory, setAllHistory] = useState(false);
  const [rosaryPending, setRosaryPending] = useState<boolean | null>(null);
  const timer = data.settings.timer;
  const elapsed = timer ? Math.floor(elapsedMs(timer, now) / 1000) : 0;
  const seconds = secondsForDate(data.prayer_sessions);
  const today = localDate();
  const day = observance(today);
  const rosaryPrayed = data.prayer_events.some((e) => e.kind === 'rosary' && e.localDate === today);
  const history = [
    ...data.prayer_sessions.map((s) => ({
      id: s.id,
      date: s.localDate,
      at: s.startedAt,
      title: `${Math.round(s.durationSeconds / 60)} min`,
      detail: s.manual ? 'Manually logged' : 'Prayer session',
    })),
    ...data.prayer_events.map((e) => ({
      id: e.id,
      date: e.localDate,
      at: e.occurredAt,
      title: e.kind === 'rosary' ? 'Rosary prayed' : 'Confession received',
      detail: '',
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const update = (s: Settings) => run((r) => r.setSettings(s));
  const finish = async () => {
    if (!timer) return;
    if (needsConfirmation(timer)) {
      setRecover(true);
      setLogging(true);
      return;
    }
    await run(async (r) => {
      const sessions = finishSessions(timer);
      await r.db.batch([
        ...sessions.map((s) => r.put('prayer_sessions', s)),
        r.settingsStatement({ ...data.settings, timer: null }),
      ]);
    }, 'Prayer time saved.');
  };
  return (
    <>
      <button className="back-link" onClick={onBack}>
        <ArrowLeft size={16} /> Today
      </button>
      <div className="page-title">
        <div>
          <h1>Prayer</h1>
        </div>
        <Monstrance size={29} />
      </div>
      <div className="prayer-layout">
        <section className="timer-panel">
          <div className="timer-ring">
            <span className="eyebrow">DAILY PRAYER</span>
            <div
              className="timer-digits"
              aria-label={`${Math.floor(elapsed / 60)} minutes ${elapsed % 60} seconds`}
            >
              {String(Math.floor(elapsed / 60)).padStart(2, '0')}
              <span>:</span>
              {String(elapsed % 60).padStart(2, '0')}
            </div>
            <p>
              {timer
                ? timer.startedAt === null
                  ? 'Paused'
                  : 'Timer running'
                : `${Math.floor(seconds / 60)} of ${data.settings.prayerGoal} minutes today`}
            </p>
          </div>
          <div className="timer-actions">
            {!timer ? (
              <button
                className="primary"
                disabled={busy}
                onClick={() => void update({ ...data.settings, timer: startTimer() })}
              >
                <Play size={17} /> Start prayer
              </button>
            ) : (
              <>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    void update({
                      ...data.settings,
                      timer: timer.startedAt === null ? resumeTimer(timer) : pauseTimer(timer),
                    })
                  }
                >
                  {timer.startedAt === null ? <Play size={17} /> : <Pause size={17} />}{' '}
                  {timer.startedAt === null ? 'Resume' : 'Pause'}
                </button>
                <button className="secondary" disabled={busy} onClick={() => void finish()}>
                  <Check size={17} /> Finish
                </button>
              </>
            )}
          </div>
          <button
            className="text-button center"
            onClick={() => {
              setRecover(false);
              setLogging(true);
            }}
          >
            Log prayer time
          </button>
          {timer && (
            <button
              className="text-button center small"
              onClick={() => void update({ ...data.settings, timer: null })}
            >
              Discard this session
            </button>
          )}
          <p className="timer-footnote">Timer progress is saved when you lock or leave the app.</p>
        </section>
        <div>
          <Section title="Today’s liturgy">
            <div className="liturgy-card liturgy-compact">
              <span className="season">{day?.season ?? 'Calendar unavailable'}</span>
              <h3>{day?.title ?? 'Observance unavailable'}</h3>
              <div className="mass-readings">
                <External href={readingsUrl}>
                  <BookOpen size={23} />
                  Today’s Mass readings
                </External>
              </div>
            </div>
          </Section>
        </div>
      </div>
      <label className="rosary-check">
        <input
          type="checkbox"
          checked={rosaryPending ?? rosaryPrayed}
          disabled={busy || rosaryPending !== null}
          onChange={async (e) => {
            const checked = e.currentTarget.checked;
            setRosaryPending(checked);
            try {
              await run(
                (r) => setRosaryPrayed(r, checked, today),
                checked ? 'Rosary added to your log.' : 'Rosary removed from your log.',
              );
            } finally {
              setRosaryPending(null);
            }
          }}
        />
        <span>Prayed a Rosary today</span>
      </label>
      <Section
        title={archive ? 'Archived intentions' : 'Intentions'}
        aside={
          <div className="inline-actions">
            <button className="text-button" onClick={() => setArchive(!archive)}>
              <Archive size={16} />
              {archive ? 'Active' : 'Archive'}
            </button>
            <button className="text-button" onClick={() => setIntention(null)}>
              <Plus size={17} />
              Intention
            </button>
          </div>
        }
      >
        <ul className="intention-list">
          {data.prayer_intentions
            .filter((i) => i.status === (archive ? 'archived' : 'active'))
            .map((i) => (
              <li key={i.id}>
                <button className="intention-line" onClick={() => setIntention(i)}>
                  {i.title}
                  {i.notes ? ` — ${i.notes.replace(/\s+/g, ' ').trim()}` : ''}
                </button>
                <button
                  className="icon-button"
                  disabled={busy}
                  aria-label={`${archive ? 'Restore' : 'Archive'} intention ${i.title}`}
                  onClick={() =>
                    void run((r) =>
                      r.save('prayer_intentions', {
                        ...i,
                        status: archive ? 'active' : 'archived',
                        answeredAt: archive ? null : new Date().toISOString(),
                        revision: i.revision + 1,
                      }),
                    )
                  }
                >
                  <Archive size={17} />
                </button>
              </li>
            ))}
        </ul>
        {!data.prayer_intentions.some((i) => i.status === (archive ? 'archived' : 'active')) && (
          <p className="small muted">
            {archive ? 'No archived intentions.' : 'No intentions added.'}
          </p>
        )}
      </Section>
      <Confession />
      <Section title="Prayer log">
        <div className="session-list prayer-journal">
          {(allHistory ? history : history.slice(0, 10)).map((item) => (
            <div key={item.id}>
              <span>{displayDate(item.date)}</span>
              <strong>{item.title}</strong>
              {item.detail && <small>{item.detail}</small>}
            </div>
          ))}
          {!history.length && <p className="muted">No prayer entries logged.</p>}
        </div>
        {history.length > 10 && (
          <button className="text-button" onClick={() => setAllHistory(!allHistory)}>
            {allHistory ? 'Show recent entries' : 'Show full log'}
          </button>
        )}
      </Section>
      {logging && (
        <ManualLog
          recovery={recover}
          onClose={() => {
            setLogging(false);
            setRecover(false);
          }}
        />
      )}
      {intention !== undefined && (
        <IntentionForm intention={intention} onClose={() => setIntention(undefined)} />
      )}
    </>
  );
}
function ManualLog({ onClose, recovery }: { onClose: () => void; recovery: boolean }) {
  const { data, run, busy } = useSteward();
  const [minutes, setMinutes] = useState('15');
  const [date, setDate] = useState(localDate());
  return (
    <Modal
      title={recovery ? 'How long did you actually pray?' : 'Log prayer time'}
      onClose={onClose}
    >
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await run(async (r) => {
              const s = manualSession(Number(minutes), date);
              await r.db.batch([
                r.put('prayer_sessions', s),
                ...(recovery ? [r.settingsStatement({ ...data.settings, timer: null })] : []),
              ]);
            }, 'Prayer time saved.')
          )
            onClose();
        }}
      >
        {recovery && (
          <p>
            Your timer ran for a long time, or the clock changed. Confirm the time you actually
            spent in prayer.
          </p>
        )}
        <Field label="Minutes">
          <input
            autoFocus
            type="number"
            min="1"
            max="720"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            required
          />
        </Field>
        <Field label="Date">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            max={localDate()}
            required
          />
        </Field>
        <button className="primary" disabled={busy}>
          Save prayer time
        </button>
      </form>
    </Modal>
  );
}
function IntentionForm({
  intention,
  onClose,
}: {
  intention: Intention | null;
  onClose: () => void;
}) {
  const { data, run, busy } = useSteward();
  const [title, setTitle] = useState(
    intention ? [intention.title, intention.notes].filter(Boolean).join(' — ') : '',
  );
  const [person, setPerson] = useState(intention?.personId ?? '');
  return (
    <Modal title={intention ? 'Edit intention' : 'Add intention'} onClose={onClose}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await run((r) =>
              r.save('prayer_intentions', {
                ...(intention ?? base()),
                title: title.trim(),
                notes: '',
                personId: person || null,
                status: intention?.status ?? 'active',
                answeredAt: intention?.answeredAt ?? null,
                visibility: 'private',
                revision: intention ? intention.revision + 1 : 1,
              }),
            )
          )
            onClose();
        }}
      >
        <Field label="Intention">
          <input
            autoFocus
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="For my family"
          />
        </Field>
        <Field label="For someone">
          <select value={person} onChange={(e) => setPerson(e.target.value)}>
            <option value="">No person linked</option>
            {data.people.map((p) => (
              <option value={p.id} key={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <p className="privacy-note">Only on this device. Always private.</p>
        <button className="primary" disabled={busy || !title.trim()}>
          Save intention
        </button>
      </form>
    </Modal>
  );
}
