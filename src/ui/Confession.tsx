import { useState } from 'react';
import { Plus, Trash2, ChevronRight } from 'lucide-react';
import { useSteward } from './context';
import { Modal } from './components';
import {
  addConfessionItem,
  removeConfessionItem,
  receiveConfession,
  confessionElapsed,
  lastConfession,
} from '../prayer/journal';
import { displayDate } from '../tasks/dates';

export function Confession({ standalone = false }: { standalone?: boolean }) {
  const { data, run, busy } = useSteward();
  const [entry, setEntry] = useState('');
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [request, setRequest] = useState('');
  const items = data.confession_items
    .slice()
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const last = lastConfession(data.prayer_events);
  const summary = confessionElapsed(data.prayer_events);
  const close = () => {
    setOpen(false);
    setConfirming(false);
    setRequest('');
  };
  const form = (
    <form
      className="confession-add"
      onSubmit={async (e) => {
        e.preventDefault();
        const submitted = entry;
        if (await run((r) => addConfessionItem(r, submitted), 'Item added.'))
          setEntry((current) => (current === submitted ? '' : current));
      }}
    >
      <input
        aria-label="Add to confession list"
        value={entry}
        onChange={(e) => setEntry(e.target.value)}
        maxLength={500}
        placeholder="Add an item for confession"
        required
      />
      <button
        className="secondary"
        type="submit"
        disabled={busy || !entry.trim()}
        aria-label="Add confession item"
      >
        <Plus size={19} />
      </button>
    </form>
  );
  return (
    <section className="section">
      <div className={standalone ? 'page-title' : 'section-head'}>
        {standalone ? <h1>Confession</h1> : <h2>Confession</h2>}
      </div>
      <div className="confession-panel">
        <p className="confession-elapsed">{summary}</p>
        {!open && form}
        <button className="confession-open" onClick={() => setOpen(true)}>
          <span>
            View confession list
            <small>
              {items.length} {items.length === 1 ? 'item' : 'items'}
            </small>
          </span>
          <ChevronRight size={19} />
        </button>
      </div>
      {open && (
        <Modal title={confirming ? 'Record confession?' : 'Confession list'} onClose={close}>
          {confirming ? (
            <div className="stack">
              <p>Record that you received confession and permanently erase the current list?</p>
              <p className="small muted">Only the confession date is kept in your prayer log.</p>
              <button
                className="primary"
                disabled={busy}
                onClick={async () => {
                  if (
                    await run(
                      (r) => receiveConfession(r, request),
                      'Confession logged. Your list has been cleared.',
                    )
                  ) {
                    setEntry('');
                    close();
                  }
                }}
              >
                Yes, I confessed
              </button>
              <button className="secondary" disabled={busy} onClick={() => setConfirming(false)}>
                Not yet
              </button>
            </div>
          ) : (
            <div className="stack">
              <p className="confession-elapsed">
                {summary}
                {last && <small>{displayDate(last.localDate)}</small>}
              </p>
              {items.length ? (
                <ol className="confession-list">
                  {items.map((item) => (
                    <li key={item.id}>
                      <span>{item.title}</span>
                      <button
                        type="button"
                        className="icon-button"
                        disabled={busy}
                        aria-label={`Remove ${item.title}`}
                        onClick={() =>
                          void run((r) => removeConfessionItem(r, item.id), 'Item removed.')
                        }
                      >
                        <Trash2 size={16} />
                      </button>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="small muted">Your confession list is empty.</p>
              )}
              {form}
              <button
                className="primary"
                disabled={busy}
                onClick={() => {
                  setRequest(crypto.randomUUID());
                  setConfirming(true);
                }}
              >
                I confessed
              </button>
            </div>
          )}
        </Modal>
      )}
    </section>
  );
}
