import { useRef, useState, type ReactNode } from 'react';
import { Play, Pause, Check } from 'lucide-react';
import { useSteward } from './context';
import { manualSession, startTimer, pauseTimer, resumeTimer } from '../prayer/timer';
import { localDate } from '../tasks/dates';
export function QuickPrayer({
  rosary,
  elapsed,
  minutesToday,
  onFinish,
}: {
  rosary: ReactNode;
  elapsed: number;
  minutesToday: number;
  onFinish: () => Promise<void>;
}) {
  const { data, run, busy } = useSteward();
  const [minutes, setMinutes] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const saving = useRef(false);
  const timer = data.settings.timer;
  const start = () =>
    run(async (repo) => {
      const current = await repo.getSettings();
      if (current.timer) throw new Error('A prayer timer is already in progress.');
      await repo.setSettings({ ...current, timer: startTimer() });
    });
  const changeTimer = (action: 'pause' | 'resume' | 'discard') =>
    run(async (repo) => {
      const current = await repo.getSettings();
      if (!current.timer) return;
      await repo.setSettings({
        ...current,
        timer:
          action === 'discard'
            ? null
            : action === 'pause'
              ? pauseTimer(current.timer)
              : resumeTimer(current.timer),
      });
    });
  return (
    <section className="quick-prayer" aria-label="Daily Prayer">
      <div className="quick-prayer-summary">
        <h2>Daily prayer</h2>
        <span>{minutesToday} min today</span>
      </div>
      <form
        className="quick-prayer-form"
        aria-label="Log prayer for today"
        onSubmit={async (event) => {
          event.preventDefault();
          if (saving.current || busy) return;
          const value = Number(minutes);
          if (!minutes.trim() || !Number.isInteger(value) || value < 1 || value > 720) {
            setError('Enter between 1 and 720 whole minutes.');
            return;
          }
          saving.current = true;
          setPending(true);
          setError('');
          try {
            if (
              await run(
                (repo) => repo.save('prayer_sessions', manualSession(value, localDate())),
                'Prayer time saved.',
              )
            ) {
              setMinutes('');
              input.current?.blur();
            }
          } finally {
            saving.current = false;
            setPending(false);
          }
        }}
      >
        <label className="quick-prayer-field">
          <input
            ref={input}
            aria-label="Minutes prayed"
            type="number"
            inputMode="numeric"
            min="1"
            max="720"
            step="1"
            required
            placeholder="0"
            value={minutes}
            disabled={busy || pending}
            onChange={(event) => {
              setMinutes(event.target.value);
              setError('');
            }}
          />
          <span aria-hidden="true">min</span>
        </label>
        <button className="primary" disabled={busy || pending}>
          {pending ? 'Saving…' : 'Log prayer'}
        </button>
      </form>
      {error && (
        <p className="error quick-prayer-error" role="alert">
          {error}
        </p>
      )}
      <div className="quick-prayer-secondary">
        {rosary}
        {!timer && (
          <button
            className="text-button quick-start"
            disabled={busy || pending}
            onClick={() => void start()}
          >
            <Play size={17} />
            Start timer
          </button>
        )}
      </div>
      {timer && (
        <div className="quick-prayer-timer" aria-label="Prayer timer">
          <div className="quick-prayer-clock">
            <span>{timer.startedAt === null ? 'Paused' : 'Timer running'}</span>
            <strong aria-label={`${Math.floor(elapsed / 60)} minutes ${elapsed % 60} seconds`}>
              {String(Math.floor(elapsed / 60)).padStart(2, '0')}:
              {String(elapsed % 60).padStart(2, '0')}
            </strong>
          </div>
          <div className="quick-prayer-timer-actions">
            <button
              className="secondary"
              disabled={busy || pending}
              onClick={() => void changeTimer(timer.startedAt === null ? 'resume' : 'pause')}
            >
              {timer.startedAt === null ? <Play size={17} /> : <Pause size={17} />}
              {timer.startedAt === null ? 'Resume' : 'Pause'}
            </button>
            <button
              className="secondary"
              disabled={busy || pending}
              onClick={() => void onFinish()}
            >
              <Check size={17} />
              Finish
            </button>
          </div>
          <button
            className="text-button quick-discard"
            disabled={busy || pending}
            onClick={() => void changeTimer('discard')}
          >
            Discard this session
          </button>
        </div>
      )}
    </section>
  );
}
