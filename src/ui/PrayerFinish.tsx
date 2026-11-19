import { useState } from 'react';
import type { TimerState } from '../storage/models';
import { elapsedMs, needsConfirmation } from '../prayer/timer';
import { saveReviewedPrayer } from '../prayer/review';
import { localDate } from '../tasks/dates';
import { Field, Modal } from './components';
import { useSteward } from './context';
export function PrayerFinish({ timer, onClose }: { timer: TimerState; onClose: () => void }) {
  const { run, busy } = useSteward();
  const requiresAdjustment = needsConfirmation(timer);
  const [adjust, setAdjust] = useState(requiresAdjustment);
  const [minutes, setMinutes] = useState(
    requiresAdjustment ? '' : String(Math.max(1, Math.round(elapsedMs(timer) / 60000))),
  );
  const [date, setDate] = useState(localDate());
  const seconds = Math.floor(elapsedMs(timer) / 1000);
  return (
    <Modal title="Finish prayer" onClose={onClose}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await run(
              (r) =>
                saveReviewedPrayer(
                  r,
                  timer,
                  adjust ? { minutes: Number(minutes), date } : undefined,
                ),
              'Prayer time saved.',
            )
          )
            onClose();
        }}
      >
        <p>
          Your timer is paused at {Math.floor(seconds / 60)} minutes {seconds % 60} seconds.
        </p>
        <p className="small muted">
          Save the measured time, or adjust it to reflect the time you actually spent in prayer.
        </p>
        {requiresAdjustment && (
          <p>
            The timer ran for a long time or the clock changed. Please enter the time you actually
            prayed.
          </p>
        )}
        <label className="check-label">
          <input
            type="checkbox"
            checked={adjust}
            disabled={requiresAdjustment}
            onChange={(e) => setAdjust(e.target.checked)}
          />
          Adjust prayer time
        </label>
        {adjust && (
          <>
            <Field label="Minutes actually prayed">
              <input
                autoFocus
                type="number"
                min="1"
                max="720"
                step="1"
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                required
              />
            </Field>
            <Field label="Log adjusted time on">
              <input
                type="date"
                value={date}
                max={localDate()}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </Field>
            <small className="muted">
              Adjusted time is logged manually on this date. The timer’s measured time is replaced,
              not added again.
            </small>
          </>
        )}
        <button className="primary" disabled={busy}>
          Save prayer time
        </button>
        <button className="text-button center" type="button" onClick={onClose}>
          Keep session paused
        </button>
      </form>
    </Modal>
  );
}
