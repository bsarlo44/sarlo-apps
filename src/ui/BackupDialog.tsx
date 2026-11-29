import { useState } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { useSteward } from './context';
import { Modal, Field } from './components';
import {
  createPayload,
  encryptBackup,
  decryptBackup,
  restorePreview,
  restoreBackup,
  type BackupPayload,
} from '../backup/service';
import { createPrayerPayload, prayerPayload } from '../backup/prayer';
import { localDate } from '../tasks/dates';
import { reconcilePreparations } from '../occasions/service';
const Files = registerPlugin<{ saveBackup(o: { data: string }): Promise<{ canceled: boolean }> }>(
  'StewardFiles',
);
export function BackupDialog({
  mode,
  onClose,
}: {
  mode: 'export' | 'restore';
  onClose: () => void;
}) {
  const { run, repo, busy, notify, prayerOnly } = useSteward();
  const [pass, setPass] = useState('');
  const [repeat, setRepeat] = useState('');
  const [file, setFile] = useState<File>();
  const [payload, setPayload] = useState<BackupPayload>();
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof restorePreview>>>();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const process = async () => {
    setWorking(true);
    setError('');
    try {
      if (mode === 'export') {
        if (pass !== repeat) throw new Error('The passphrases do not match.');
        const encrypted = await encryptBackup(
          await (prayerOnly ? createPrayerPayload(repo) : createPayload(repo)),
          pass,
        );
        setPass('');
        setRepeat('');
        if (Capacitor.getPlatform() === 'ios') {
          await Files.saveBackup({ data: encrypted });
        } else {
          const url = URL.createObjectURL(
            new Blob([encrypted], { type: 'application/octet-stream' }),
          );
          const a = document.createElement('a');
          a.href = url;
          a.download = `Steward-${localDate()}.steward`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        notify('Encrypted backup prepared. Keep its passphrase somewhere safe.');
        onClose();
      } else {
        if (!file) throw new Error('Choose a Steward backup first.');
        if (file.size > 34001000) throw new Error('Backup is too large.');
        const incoming = await decryptBackup(await file.text(), pass);
        const p = prayerOnly ? prayerPayload(incoming) : incoming;
        setPass('');
        setPreview(await restorePreview(repo, p));
        setPayload(p);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Backup could not complete.');
    } finally {
      setWorking(false);
    }
  };
  return (
    <Modal
      title={mode === 'export' ? 'A backup you control' : 'Restore your Steward records'}
      onClose={() => {
        setPass('');
        setRepeat('');
        onClose();
      }}
    >
      <div className="stack">
        <p>
          {mode === 'export'
            ? prayerOnly
              ? 'Your prayer records, encrypted with your passphrase. Confession list text is excluded; finish an active timer before exporting.'
              : 'Your Steward records, encrypted with a passphrase only you know. Confession list entries are excluded. The passphrase is never saved.'
            : prayerOnly
              ? 'Choose an encrypted Steward backup. Only prayer history, intentions, Rosary and confession dates are imported. Tasks and other areas are left out; confession list text and active timers do not transfer.'
              : 'Choose an encrypted Steward backup. You’ll review its contents before restoring.'}
        </p>
        {payload && preview ? (
          <>
            <p className="small">
              Backup created {new Date(payload.createdAt).toLocaleDateString()} · schema{' '}
              {payload.schemaVersion}
            </p>
            <div className="restore-preview">
              {preview
                .filter((p) => p.incoming > 0)
                .map((p) => (
                  <div key={p.table}>
                    <span>{p.table.replaceAll('_', ' ')}</span>
                    <span>
                      {p.incoming} records · {p.conflicts} existing
                    </span>
                  </div>
                ))}
            </div>
            <p>
              Restore merges new records. Existing records, including deleted records, and your
              current preferences are kept. Nothing is silently overwritten.
            </p>
            <button
              className="primary"
              disabled={busy}
              onClick={async () => {
                if (
                  await run(async (r) => {
                    await restoreBackup(r, payload);
                    if (!prayerOnly) await reconcilePreparations(r);
                  }, 'Backup restored. Existing records kept.')
                )
                  onClose();
              }}
            >
              Confirm merge and restore
            </button>
          </>
        ) : (
          <>
            {mode === 'restore' && (
              <Field label="Encrypted backup file">
                <input
                  type="file"
                  accept=".steward,application/octet-stream,application/json"
                  onChange={(e) => setFile(e.target.files?.[0])}
                />
              </Field>
            )}
            <Field
              label="Backup passphrase"
              hint={
                mode === 'export'
                  ? 'At least 12 characters. Steward cannot recover a forgotten passphrase.'
                  : undefined
              }
            >
              <input
                autoFocus
                type="password"
                autoComplete="off"
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                minLength={mode === 'export' ? 12 : 1}
              />
            </Field>
            {mode === 'export' && (
              <Field label="Repeat passphrase">
                <input
                  type="password"
                  autoComplete="off"
                  value={repeat}
                  onChange={(e) => setRepeat(e.target.value)}
                />
              </Field>
            )}
            <p className="small muted">
              If you select iCloud Drive or another storage provider in Files, that provider
              receives the encrypted backup. Apple Calendar’s event cache is excluded.
            </p>
            <button
              className="primary"
              disabled={working || !pass || (mode === 'restore' && !file)}
              onClick={() => void process()}
            >
              {working
                ? 'Working securely…'
                : mode === 'export'
                  ? 'Encrypt and choose destination'
                  : 'Decrypt and preview'}
            </button>
          </>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
