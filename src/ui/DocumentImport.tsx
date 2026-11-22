import { useEffect, useState } from 'react';
import { FileUp } from 'lucide-react';
import { useSteward } from './context';
import { Modal, Field } from './components';
import { readPackage, type ImportPackage } from '../imports/format';
import { nativeDocumentImport, pickNativeDocument, cancelNativeDocument } from '../imports/files';
import { importGroup, reviewGroup, type ReviewRow } from '../imports/service';

export function DocumentImport({ onClose }: { onClose: () => void }) {
  const { repo, data, run, busy } = useSteward();
  const [pack, setPack] = useState<ImportPackage>();
  const [index, setIndex] = useState(0);
  const [target, setTarget] = useState('');
  const [name, setName] = useState('');
  const [mileage, setMileage] = useState('');
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [ack, setAck] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saved, setSaved] = useState<Record<number, string>>({});
  const group = pack?.groups[index];
  const choices =
    group?.kind === 'vehicle' ? data.vehicles : data.care_profiles.filter((p) => p.kind === 'home');
  useEffect(() => {
    setAck(false);
    setError('');
    setRows([]);
    setSelected([]);
    if (!group) return;
    let active = true;
    setLoading(true);
    void reviewGroup(repo, group, target || null)
      .then((next) => {
        if (active) {
          setRows(next);
          setSelected(next.filter((r) => r.state === 'new').map((r) => r.key));
        }
      })
      .catch(() => {
        if (active) setError('Could not review this import.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [repo, group, target, data.imported_records]);
  const load = (value: ImportPackage) => {
    setPack(value);
    setIndex(0);
    setTarget('');
    setName('');
    setMileage('');
    setSaved({});
    setMessage('');
  };
  const changeGroup = (value: number) => {
    setIndex(value);
    setTarget(saved[value] ?? '');
    setName('');
    setMileage('');
    setMessage('');
  };
  const validSelection = rows.filter(
    (r) => selected.includes(r.key) && !['duplicate', 'future'].includes(r.state),
  );
  return (
    <Modal
      title="Import documents"
      onClose={() => {
        if (!loading && !busy) onClose();
      }}
      wide
    >
      <div className="stack document-import">
        <p>
          Import service history or reviewed home facts. Everything is processed locally. Original
          files are not retained by Steward.
        </p>
        <p className="small muted">
          Existing profiles, completed tasks and routines are preserved. Make an encrypted backup in
          Settings before your first import.
        </p>
        {nativeDocumentImport() && (
          <button
            className="primary"
            disabled={loading || busy}
            onClick={async () => {
              setLoading(true);
              setError('');
              try {
                const value = await pickNativeDocument();
                if (value) load(value);
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Document could not be read.');
              } finally {
                setLoading(false);
              }
            }}
          >
            <FileUp size={18} />
            Choose PDF, image or setup JSON
          </button>
        )}
        <Field
          label="Reviewed setup file (.json)"
          hint="Use the cleaned setup file provided for these reports. The web app supports JSON; PDF/image extraction requires the native iPhone app."
        >
          <input
            type="file"
            accept="application/json,.json"
            disabled={loading || busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              setError('');
              try {
                if (file.size > 2000000) throw new Error('Import exceeds 2 MB.');
                load(readPackage(await file.text()));
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Import could not be read.');
              }
            }}
          />
        </Field>
        {loading && <p role="status">Reading and reviewing locally…</p>}
        {loading && nativeDocumentImport() && (
          <button className="text-button" onClick={() => void cancelNativeDocument()}>
            Cancel reading
          </button>
        )}
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        {pack && group && (
          <>
            <Field label="Report / profile group">
              <select
                value={index}
                disabled={loading || busy}
                onChange={(e) => changeGroup(Number(e.target.value))}
              >
                {pack.groups.map((g, i) => (
                  <option key={g.key} value={i}>
                    {i + 1}. {g.label}
                    {saved[i] ? ' · imported' : ''}
                  </option>
                ))}
              </select>
            </Field>
            <p className="small">
              {group.sourceName} · {group.sourceId}
              {group.asOf ? ` · ${group.asOf}` : ''}
            </p>
            <div className="import-warnings">
              <strong>Review before importing</strong>
              <ul>
                {group.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
            <Field label={group.kind === 'vehicle' ? 'Assign to vehicle' : 'Assign to home'}>
              <select
                value={target}
                disabled={loading || busy}
                onChange={(e) => {
                  setTarget(e.target.value);
                  setMileage('');
                }}
              >
                <option value="">
                  Create a new {group.kind === 'vehicle' ? 'vehicle' : 'home'}…
                </option>
                {choices?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            {!target && (
              <Field
                label="New profile name"
                hint="Use a name you recognize. A CARFAX garage number is not a VIN or proof of make/model."
              >
                <input value={name} maxLength={200} onChange={(e) => setName(e.target.value)} />
              </Field>
            )}
            {group.kind === 'vehicle' && (
              <Field
                label="Current odometer (optional, miles)"
                hint={
                  target
                    ? 'Leave blank to preserve your existing reading. Enter a current reading only if you have checked the car.'
                    : 'Leave blank to start with the highest selected historical mileage as a dated baseline. Update the actual odometer in Vehicles before relying on mileage routines.'
                }
              >
                <input
                  inputMode="numeric"
                  type="number"
                  min="0"
                  step="1"
                  value={mileage}
                  onChange={(e) => setMileage(e.target.value)}
                />
              </Field>
            )}
            <p className="small">
              {validSelection.length} selected ·{' '}
              {rows.filter((r) => r.state === 'duplicate').length} duplicates skipped. Uncertain or
              conflicting records require explicit selection. Nothing creates or resets a
              maintenance routine.
            </p>
            <button
              className="text-button"
              disabled={loading || busy}
              onClick={() =>
                setSelected(
                  selected.length ? [] : rows.filter((r) => r.state === 'new').map((r) => r.key),
                )
              }
            >
              {selected.length ? 'Deselect all' : 'Select new entries'}
            </button>
            <div className="import-records">
              {rows.map((row, i) => (
                <article className="import-record" key={`${row.key}:${i}`}>
                  <label className="toggle-row">
                    <span>
                      <strong>
                        {row.record.date ? `${row.record.date} · ` : ''}
                        {row.record.title}
                      </strong>
                      <small>
                        {row.record.provider}
                        {row.record.mileage !== null
                          ? ` · ${row.record.mileage.toLocaleString()} mi`
                          : ''}{' '}
                        · page {row.record.pages.join(', ')}
                      </small>
                    </span>
                    <input
                      type="checkbox"
                      aria-label={`Import entry ${i + 1}`}
                      disabled={busy || loading || ['duplicate', 'future'].includes(row.state)}
                      checked={
                        selected.includes(row.key) && !['duplicate', 'future'].includes(row.state)
                      }
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? [...selected, row.key]
                            : selected.filter((k) => k !== row.key),
                        )
                      }
                    />
                  </label>
                  {row.record.factValue && <p>{row.record.factValue}</p>}
                  {row.record.services.length > 0 && (
                    <ul>
                      {row.record.services.map((s, j) => (
                        <li key={j}>{s}</li>
                      ))}
                    </ul>
                  )}
                  {row.record.notes && <p className="import-text">{row.record.notes}</p>}
                  {row.reason && <p className="small">{row.reason}</p>}
                </article>
              ))}
            </div>
            <label className="toggle-row">
              <span>
                I reviewed this group and assigned the correct profile.
                <small>Imported records are private. History is not a manufacturer schedule.</small>
              </span>
              <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
            </label>
            <button
              className="primary"
              disabled={
                busy || loading || !ack || !validSelection.length || (!target && !name.trim())
              }
              onClick={async () => {
                setError('');
                const profileName = target
                  ? (choices?.find((c) => c.id === target)?.name ?? '')
                  : name;
                let result: { id: string; imported: number } | undefined;
                let issue = '';
                const ok = await run(async (r) => {
                  try {
                    result = await importGroup(
                      r,
                      group,
                      {
                        id: target || null,
                        name: profileName,
                        ...(mileage !== '' ? { currentMileage: Number(mileage) } : {}),
                      },
                      selected,
                    );
                  } catch (e) {
                    issue = e instanceof Error ? e.message : 'Import could not be saved.';
                    throw e;
                  }
                }, 'Document records imported.');
                if (!ok) setError(issue || 'Import could not be saved.');
                if (ok && result) {
                  setSaved((s) => ({ ...s, [index]: result!.id }));
                  setTarget(result.id);
                  setMileage('');
                  setAck(false);
                  setMessage(
                    `${result.imported} entries saved. ${index < pack.groups.length - 1 ? 'Choose the next report group above.' : 'View them under Profiles & suggestions or Maintenance History.'}`,
                  );
                }
              }}
            >
              Import {validSelection.length} selected entries
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}
