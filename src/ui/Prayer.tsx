import { useEffect, useState } from 'react';
import { Play, Pause, Check, Plus, BookOpen, ArrowLeft, Cross, Archive } from 'lucide-react';
import { useSteward } from './context';
import { Section, Modal, Field, Empty, External } from './components';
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
import { observance, provenance, readingsUrl } from '../liturgy/service';
import { localDate, displayDate } from '../tasks/dates';
export function Prayer({ onBack }: { onBack: () => void }) {
  const { data, run, busy } = useSteward();
  const [now, setNow] = useState(Date.now());
  const [logging, setLogging] = useState(false);
  const [recover, setRecover] = useState(false);
  const [intention, setIntention] = useState<Intention | null | undefined>();
  const [archive, setArchive] = useState(false);
  const timer = data.settings.timer;
  const elapsed = timer ? Math.floor(elapsedMs(timer, now) / 1000) : 0;
  const seconds = secondsForDate(data.prayer_sessions);
  const today = localDate();
  const day = observance(today);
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
          <span className="eyebrow">BE STILL FOR A MOMENT</span>
          <h1>A little room for prayer.</h1>
          <p>No hurry. No measure of your worth. Just time with God.</p>
        </div>
        <Cross size={27} strokeWidth={1} />
      </div>
      <div className="prayer-layout">
        <section className="timer-panel">
          <div className="timer-ring">
            <span className="eyebrow">{timer ? 'YOUR QUIET TIME' : 'DAILY PRAYER'}</span>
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
                  ? 'Paused · come back when you’re ready'
                  : 'A moment in His presence'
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
                <Play size={17} /> Begin prayer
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
            Log time I’ve already prayed
          </button>
          {timer && (
            <button
              className="text-button center small"
              onClick={() => void update({ ...data.settings, timer: null })}
            >
              Discard this session
            </button>
          )}
          <p className="timer-footnote">
            Your timer is saved on this device. It keeps time when your phone rests.
          </p>
        </section>
        <div>
          <Section title="In the life of the Church">
            <div className="liturgy-card">
              <span className="season">
                <span />
                {day?.season ?? 'U.S. liturgical calendar'}
              </span>
              <h3>{day ? day.title : 'Observance unavailable'}</h3>
              {day?.rank && <span className="badge">{day.rank}</span>}
              {day?.optionalMemorials.length ? (
                <p className="small">
                  Optional / permitted observances: {day.optionalMemorials.join('; ')}
                </p>
              ) : null}
              {day?.variants?.map((v) => (
                <p className="small" key={v.title}>
                  Diocesan alternative: {v.title} {v.rank ? `(${v.rank})` : ''}
                </p>
              ))}
              <p className="small muted">
                {day?.qualification ??
                  'Verified data for this date is not bundled. Prayer and your intentions are still available offline.'}
              </p>
              {day?.holyDayOfObligation && (
                <p className="small">
                  Holy day of obligation where applicable. Confirm local requirements.
                </p>
              )}
              <External href={readingsUrl}>
                <BookOpen size={17} /> Today’s Mass readings
              </External>
              <p className="tiny muted">Opens the official USCCB website. Internet required.</p>
              <details>
                <summary>Calendar source & version</summary>
                <p className="tiny">
                  {provenance.jurisdiction} · {provenance.version} · source checked{' '}
                  {provenance.verifiedAt}. Independent editorial review is pending.
                </p>
                <External href={provenance.source}>Official annual calendar</External>
              </details>
            </div>
          </Section>
        </div>
      </div>
      <Section
        title={archive ? 'Archived intentions' : 'Carried in prayer'}
        aside={
          <div className="inline-actions">
            <button className="text-button" onClick={() => setArchive(!archive)}>
              <Archive size={16} />
              {archive ? 'Active' : 'Archive'}
            </button>
            <button className="text-button" onClick={() => setIntention(null)}>
              <Plus size={17} /> Intention
            </button>
          </div>
        }
      >
        <div className="intentions-grid">
          {data.prayer_intentions
            .filter((i) => i.status === (archive ? 'archived' : 'active'))
            .map((i) => (
              <article className="intention-card" key={i.id}>
                <button className="plain grow" onClick={() => setIntention(i)}>
                  <span className="eyebrow">PRIVATE INTENTION</span>
                  <h3>{i.title}</h3>
                  {i.notes && <p>{i.notes}</p>}
                  {i.answeredAt && (
                    <small>Answered {displayDate(localDate(new Date(i.answeredAt)))}</small>
                  )}
                </button>
                <button
                  className="text-button small"
                  disabled={busy}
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
                  {archive ? 'Make active' : 'Archive as answered'}
                </button>
              </article>
            ))}
        </div>
        {!data.prayer_intentions.some((i) => i.status === (archive ? 'archived' : 'active')) && (
          <Empty
            icon={<Cross size={25} />}
            title={archive ? 'A place for answered prayers' : 'Who is on your heart?'}
          >
            Your intentions stay private, here on this device.
          </Empty>
        )}
      </Section>
      <Section title="Recent quiet moments">
        <div className="session-list">
          {data.prayer_sessions
            .slice()
            .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
            .slice(0, 10)
            .map((s) => (
              <div key={s.id}>
                <span>{displayDate(s.localDate)}</span>
                <strong>{Math.round(s.durationSeconds / 60)} min</strong>
                <small>{s.manual ? 'Manually logged' : 'Prayer session'}</small>
              </div>
            ))}
          {!data.prayer_sessions.length && (
            <p className="muted">Your prayer sessions will be remembered here.</p>
          )}
        </div>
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
      title={recovery ? 'How long did you actually pray?' : 'A little time with God'}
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
  const [title, setTitle] = useState(intention?.title ?? '');
  const [notes, setNotes] = useState(intention?.notes ?? '');
  const [person, setPerson] = useState(intention?.personId ?? '');
  return (
    <Modal title={intention ? 'Your prayer intention' : 'An intention to carry'} onClose={onClose}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await run((r) =>
              r.save('prayer_intentions', {
                ...(intention ?? base()),
                title: title.trim(),
                notes,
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
            placeholder="For someone I love…"
          />
        </Field>
        <Field label="Notes (optional)">
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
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
