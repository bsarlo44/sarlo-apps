import { useState } from 'react';
import { useSteward } from './context';
import { Field, Modal } from './components';
import { manualSession } from '../prayer/timer';
import { localDate } from '../tasks/dates';
export function ManualPrayerLog({ onClose }: { onClose: () => void }) {
  const { run, busy } = useSteward();
  const [minutes, setMinutes] = useState('');
  const [date, setDate] = useState(localDate());
  return (
    <Modal title="Log prayer time" onClose={onClose}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await run(async (r) => {
              const s = manualSession(Number(minutes), date);
              await r.db.batch([r.put('prayer_sessions', s)]);
            }, 'Prayer time saved.')
          )
            onClose();
        }}
      >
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
