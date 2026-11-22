import { useState, useEffect } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import {
  ArrowLeft,
  ShieldCheck,
  Lock,
  Download,
  Upload,
  RefreshCw,
  CalendarDays,
  ExternalLink,
} from 'lucide-react';
import { useSteward } from './context';
import { Section, Field, Modal, External, Empty } from './components';
import {
  createPayload,
  encryptBackup,
  decryptBackup,
  restorePreview,
  restoreBackup,
  eraseAll,
  type BackupPayload,
} from '../backup/service';
import { notificationPermission } from '../notifications/service';
import { StewardNative } from '../storage/database';
import { importEvent, type CalendarEvent } from '../calendar/service';
import { displayDate, localDate } from '../tasks/dates';
import { reconcilePreparations } from '../occasions/service';
import { WebSettings } from './WebApp';
import { Areas } from './Life';
import { LOCAL_HOME } from '../storage/models';
const Files = registerPlugin<{ saveBackup(o: { data: string }): Promise<{ canceled: boolean }> }>(
  'StewardFiles',
);
export function SettingsView({
  onBack,
  onOnboard,
  onProfiles,
}: {
  onBack: () => void;
  onOnboard: () => void;
  onProfiles?: () => void;
}) {
  const { data, run, saveSettings, busy, notify } = useSteward();
  const [backup, setBackup] = useState<'export' | 'restore'>();
  const [deleting, setDeleting] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [areas, setAreas] = useState(false);
  const [permission, setPermission] = useState('checking');
  const [members, setMembers] = useState(false);
  const [prep, setPrep] = useState<{ key: 'simple' | 'thoughtful' | 'major'; value: string }>();
  const s = data.settings;
  useEffect(() => {
    void notificationPermission()
      .then(setPermission)
      .catch(() => setPermission('unavailable'));
  }, []);
  return (
    <>
      <button className="back-link" onClick={onBack}>
        <ArrowLeft size={16} /> Back
      </button>
      <div className="page-title">
        <div>
          <h1>Settings</h1>
        </div>
        <ShieldCheck size={29} strokeWidth={1} />
      </div>
      <WebSettings />
      <div className="settings-grid">
        <div>
          <Section title="General">
            <div className="settings-card stack">
              <Field label="Appearance">
                <select
                  value={s.theme}
                  onChange={(e) =>
                    void saveSettings({ ...s, theme: e.target.value as typeof s.theme })
                  }
                >
                  <option value="system">Match my device</option>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </Field>
              <button className="settings-link" onClick={() => setAreas(true)}>
                Areas of life <span>Customize →</span>
              </button>
              <button className="settings-link" onClick={() => setMembers(true)}>
                Local household members <span>Manage →</span>
              </button>
              <button className="settings-link" onClick={onOnboard}>
                Welcome & setup <span>Revisit →</span>
              </button>
              {onProfiles && (
                <button className="settings-link" onClick={onProfiles}>
                  Profiles & suggestions<span>Manage →</span>
                </button>
              )}
            </div>
          </Section>
          <Section title="Prayer">
            <div className="settings-card stack">
              <Field label="Daily prayer goal (minutes)">
                <input
                  type="number"
                  min="1"
                  max="240"
                  value={s.prayerGoal}
                  onChange={(e) => {
                    const value = Number(e.target.value);
                    if (value >= 1 && value <= 240) void saveSettings({ ...s, prayerGoal: value });
                  }}
                />
              </Field>
              <Field
                label="Daily reminder"
                hint={
                  Capacitor.isNativePlatform()
                    ? undefined
                    : 'Scheduled notifications require the native iPhone app.'
                }
              >
                <input
                  type="time"
                  disabled={!Capacitor.isNativePlatform()}
                  value={s.prayerReminder}
                  onChange={(e) => void saveSettings({ ...s, prayerReminder: e.target.value })}
                />
              </Field>
              <label className="toggle-row">
                <span>
                  Evening reminder if today’s goal is incomplete
                  <small>One evening notification.</small>
                </span>
                <input
                  type="checkbox"
                  disabled={!Capacitor.isNativePlatform()}
                  checked={s.eveningReminder}
                  onChange={(e) => void saveSettings({ ...s, eveningReminder: e.target.checked })}
                />
              </label>
            </div>
          </Section>
          <Section title="Preparing for important dates">
            <div className="settings-card stack">
              <p className="small muted">Days before an occasion. Zero means on the day.</p>
              {(['simple', 'thoughtful', 'major'] as const).map((key) => (
                <button
                  className="settings-link"
                  key={key}
                  onClick={() => setPrep({ key, value: s.prepTemplates[key].join(', ') })}
                >
                  <span className="capitalize">{key}</span>
                  <span>{s.prepTemplates[key].join(', ')} →</span>
                </button>
              ))}
            </div>
          </Section>
        </div>
        <div>
          <Section title="Notifications">
            <div className="settings-card stack">
              <p className="small">
                {permission === 'granted'
                  ? 'Local notifications are allowed.'
                  : permission === 'unavailable'
                    ? 'Scheduled notifications are unavailable in the web app. Due dates still appear in To Do.'
                    : 'Notifications are currently off or not yet authorized.'}
              </p>
              {permission !== 'granted' && permission !== 'unavailable' && (
                <button
                  className="secondary"
                  onClick={() =>
                    void notificationPermission(true).then(async (permission) => {
                      setPermission(permission);
                      if (permission === 'granted') await run(async () => {});
                    })
                  }
                >
                  Allow local notifications
                </button>
              )}
              {(['prayer', 'occasions', 'maintenance', 'tasks'] as const).map((category) => (
                <label className="toggle-row" key={category}>
                  <span className="capitalize">
                    {category === 'occasions' ? 'Important dates' : category}
                  </span>
                  <input
                    type="checkbox"
                    disabled={!Capacitor.isNativePlatform()}
                    checked={s.notificationCategories[category]}
                    onChange={(e) =>
                      void saveSettings({
                        ...s,
                        notificationCategories: {
                          ...s.notificationCategories,
                          [category]: e.target.checked,
                        },
                      })
                    }
                  />
                </label>
              ))}
              <div className="field-pair">
                <Field label="Quiet from">
                  <input
                    type="time"
                    disabled={!Capacitor.isNativePlatform()}
                    value={s.quietStart}
                    onChange={(e) => void saveSettings({ ...s, quietStart: e.target.value })}
                  />
                </Field>
                <Field label="Until">
                  <input
                    type="time"
                    disabled={!Capacitor.isNativePlatform()}
                    value={s.quietEnd}
                    onChange={(e) => void saveSettings({ ...s, quietEnd: e.target.value })}
                  />
                </Field>
              </div>
              <label className="toggle-row">
                <span>
                  Keep lock-screen text private<small>Show a generic reminder.</small>
                </span>
                <input
                  type="checkbox"
                  disabled={!Capacitor.isNativePlatform()}
                  checked={s.genericNotifications}
                  onChange={(e) =>
                    void saveSettings({ ...s, genericNotifications: e.target.checked })
                  }
                />
              </label>
              {Capacitor.isNativePlatform() && (
                <p className="tiny muted">
                  Steward schedules up to 60 upcoming reminders. iOS delivery depends on system
                  settings. Open the app periodically to refresh the horizon.
                </p>
              )}
            </div>
          </Section>
          <Section title="Only on your device">
            <div className="settings-card stack">
              <div className="privacy-callout">
                <Lock size={21} />
                <p>No account. No analytics. No cloud database. Your Steward records stay here.</p>
              </div>
              <button className="settings-link" onClick={() => setBackup('export')}>
                <span>
                  <Download size={17} /> Export encrypted backup
                </span>
                <span>→</span>
              </button>
              <button className="settings-link" onClick={() => setBackup('restore')}>
                <span>
                  <Upload size={17} /> Restore from backup
                </span>
                <span>→</span>
              </button>
              <label className="toggle-row">
                <span>
                  Include Steward in iOS system backups
                  <small>
                    Off by default. Your device backup provider’s protection applies if enabled.
                  </small>
                </span>
                <input
                  type="checkbox"
                  disabled={Capacitor.getPlatform() !== 'ios'}
                  checked={s.allowSystemBackup}
                  onChange={(e) => {
                    const allow = e.target.checked;
                    void run(async (r) => {
                      await StewardNative.configureProtection({ allowBackup: allow });
                      try {
                        await r.setSettings({ ...s, allowSystemBackup: allow });
                      } catch (error) {
                        await StewardNative.configureProtection({
                          allowBackup: s.allowSystemBackup,
                        });
                        throw error;
                      }
                    });
                  }}
                />
              </label>
              <button className="danger-link" onClick={() => setDeleting(true)}>
                Permanently delete local Steward data
              </button>
              <p className="tiny muted">
                Version 0.1.0 · {Capacitor.isNativePlatform() ? 'iOS 17+' : 'Web app'} · No
                multi-device synchronization
              </p>
            </div>
          </Section>
        </div>
      </div>
      {members && <Members onClose={() => setMembers(false)} />}{' '}
      {areas && <Areas onClose={() => setAreas(false)} />}{' '}
      {backup && <BackupDialog mode={backup} onClose={() => setBackup(undefined)} />}{' '}
      {deleting && (
        <Modal title="Delete your local Steward data?" onClose={() => setDeleting(false)}>
          <div className="stack">
            <p>
              This removes your tasks, occasions, intentions, prayer history, preferences, and other
              Steward records from this device. Apple Calendar events and exported backup files are
              unaffected.
            </p>
            <Field label="Type DELETE to confirm">
              <input autoFocus value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </Field>
            <button
              className="danger-button"
              disabled={confirm !== 'DELETE' || busy}
              onClick={async () => {
                if (
                  await run(async (r) => {
                    if (Capacitor.getPlatform() === 'ios') {
                      const pending = await LocalNotifications.getPending();
                      await LocalNotifications.cancel({
                        notifications: pending.notifications.map((n) => ({ id: n.id })),
                      });
                      await StewardNative.deleteAll();
                      await r.init();
                    } else await eraseAll(r);
                  }, 'Local data deleted.')
                ) {
                  setDeleting(false);
                  onBack();
                }
              }}
            >
              Delete local data permanently
            </button>
          </div>
        </Modal>
      )}{' '}
      {prep && (
        <Modal title={`${prep.key} preparation`} onClose={() => setPrep(undefined)}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const values = [...new Set(prep.value.split(',').map((v) => Number(v.trim())))].sort(
                (a, b) => b - a,
              );
              if (
                !values.length ||
                values.length > 8 ||
                values.some((v) => !Number.isInteger(v) || v < 0 || v > 365)
              ) {
                notify('Use up to 8 whole numbers from 0 to 365.');
                return;
              }
              if (
                await run(async (r) => {
                  await r.setSettings({
                    ...s,
                    prepTemplates: { ...s.prepTemplates, [prep.key]: values },
                  });
                  for (const occasion of data.occasions.filter((o) => o.preparation === prep.key))
                    await reconcilePreparations(r, localDate(), occasion.id);
                }, 'Preparation template saved.')
              )
                setPrep(undefined);
            }}
          >
            <Field label="Days before the occasion, separated by commas">
              <input
                autoFocus
                value={prep.value}
                onChange={(e) => setPrep({ ...prep, value: e.target.value })}
              />
            </Field>
            <p className="small">
              Existing completed preparation is kept. Future open milestones are reconciled.
            </p>
            <button className="primary" disabled={busy}>
              Save template
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
export function BackupDialog({
  mode,
  onClose,
}: {
  mode: 'export' | 'restore';
  onClose: () => void;
}) {
  const { run, repo, busy, notify } = useSteward();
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
        const encrypted = await encryptBackup(await createPayload(repo), pass);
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
        const p = await decryptBackup(await file.text(), pass);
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
            ? 'Your Steward records, encrypted with a passphrase only you know. Confession list entries are excluded. The passphrase is never saved.'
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
                    await reconcilePreparations(r);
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
export function CalendarView({ onBack }: { onBack: () => void }) {
  const { data, calendar, saveSettings, refreshCalendar, run, busy } = useSteward();
  const [selected, setSelected] = useState<CalendarEvent>();
  const [working, setWorking] = useState(false);
  const [similar, setSimilar] = useState(false);
  const [revision, setRevision] = useState(0);
  const s = data.settings;
  const refresh = async () => {
    setWorking(true);
    try {
      await refreshCalendar();
      setRevision((n) => n + 1);
    } finally {
      setWorking(false);
    }
  };
  useEffect(() => {
    if (s.calendarEnabled) {
      void calendar.refresh(s.calendarIds).then(() => setRevision((n) => n + 1));
    }
  }, [s.calendarEnabled, s.calendarIds.join(',')]);
  return (
    <>
      <button className="back-link" onClick={onBack}>
        <ArrowLeft size={16} /> To Do
      </button>
      <div className="page-title">
        <div>
          <h1>Apple Calendar</h1>
          <p>Choose calendars to display and occasions to import.</p>
        </div>
        <CalendarDays size={28} strokeWidth={1} />
      </div>
      {!calendar.supported ? (
        <Empty icon={<CalendarDays size={29} />} title="Native iPhone app only">
          The web app cannot read Apple Calendar. Use Apple Calendar separately; your Steward tasks
          and important dates remain available here.
        </Empty>
      ) : (
        <>
          <div className="settings-card stack">
            <label className="toggle-row">
              <span>
                Show selected calendars
                <small>Read events available in your iPhone’s EventKit store.</small>
              </span>
              <input
                type="checkbox"
                checked={s.calendarEnabled}
                onChange={async (e) => {
                  if (e.target.checked) {
                    setWorking(true);
                    try {
                      if ((await calendar.enable()) === 'granted')
                        await saveSettings({ ...s, calendarEnabled: true });
                      else await saveSettings({ ...s, calendarEnabled: false });
                      setRevision((n) => n + 1);
                    } finally {
                      setWorking(false);
                    }
                  } else {
                    calendar.events = [];
                    calendar.calendars = [];
                    await saveSettings({ ...s, calendarEnabled: false });
                  }
                }}
              />
            </label>
            {s.calendarEnabled && (
              <>
                <h3>Calendars to display</h3>
                {calendar.calendars.map((c) => (
                  <label className="toggle-row" key={c.id}>
                    <span>
                      {c.title}
                      {c.readOnly ? ' · Read only' : ''}
                    </span>
                    <input
                      type="checkbox"
                      checked={s.calendarIds.includes(c.id)}
                      onChange={(e) =>
                        void saveSettings({
                          ...s,
                          calendarIds: e.target.checked
                            ? [...s.calendarIds, c.id]
                            : s.calendarIds.filter((id) => id !== c.id),
                        })
                      }
                    />
                  </label>
                ))}
                <button className="secondary" disabled={working} onClick={() => void refresh()}>
                  <RefreshCw size={16} />
                  {working ? 'Refreshing…' : 'Refresh calendars'}
                </button>
                {calendar.lastRefreshed && (
                  <small>
                    Last refreshed{' '}
                    {new Date(calendar.lastRefreshed).toLocaleTimeString([], {
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                    . Upstream iCloud sync is managed by Apple.
                  </small>
                )}
              </>
            )}
            {calendar.error && (
              <p className="small error" role="status">
                {calendar.error}
              </p>
            )}
            <p className="small muted">
              No background polling. Steward refreshes when it opens, returns to foreground, or
              EventKit reports a change. Calendar contents are held only in memory.
            </p>
          </div>
          {s.calendarEnabled && (
            <Section title="Coming up · next 30 days">
              <div className="stack">
                {calendar.events.map((e) => (
                  <button
                    className="list-card"
                    key={`${e.id}:${e.start}`}
                    onClick={() => {
                      setSelected(e);
                      setSimilar(false);
                    }}
                  >
                    <CalendarDays size={21} />
                    <span>
                      <h3>{e.title}</h3>
                      <p>
                        {displayDate(e.localDate)} ·{' '}
                        {e.allDay
                          ? 'All day'
                          : new Date(e.start).toLocaleTimeString([], {
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                        {e.location ? ` · ${e.location}` : ''}
                      </p>
                    </span>
                    <span className="small">Import →</span>
                  </button>
                ))}
                {!calendar.events.length && (
                  <Empty title="Nothing here for now">Select a calendar above, then refresh.</Empty>
                )}
              </div>
            </Section>
          )}
        </>
      )}
      {selected && (
        <Modal title="Import this occasion?" onClose={() => setSelected(undefined)}>
          <div className="stack">
            <h3>{selected.title}</h3>
            <p>
              {displayDate(selected.localDate)} · {selected.allDay ? 'All day' : 'Timed event'}
            </p>
            <p>
              A private, one-time occasion will be created in Steward. The Apple event stays
              unchanged. Editing it in Apple later does not update this imported record.
            </p>
            <label className="check-label">
              <input
                type="checkbox"
                checked={similar}
                onChange={(e) => setSimilar(e.target.checked)}
              />{' '}
              I’ve reviewed similar dates and want a separate record.
            </label>
            <button
              className="primary"
              disabled={busy}
              onClick={async () => {
                if (
                  await run(async (r) => {
                    await importEvent(r, selected, similar);
                    await reconcilePreparations(r);
                  }, 'Occasion imported.')
                )
                  setSelected(undefined);
              }}
            >
              Confirm import
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

function Members({ onClose }: { onClose: () => void }) {
  const { repo, run, busy } = useSteward();
  const [members, setMembers] = useState<{ id: string; name: string }[]>([]);
  const [name, setName] = useState('');
  const refresh = () =>
    repo.db.query<{ id: string; name: string }>('SELECT id,name FROM users').then(setMembers);
  useEffect(() => {
    void refresh();
  }, []);
  return (
    <Modal title="Local household members" onClose={onClose}>
      <div className="stack">
        <p>
          Names for assigning responsibilities on this device. No accounts, invitations, or
          synchronization.
        </p>
        {members.map((m) => (
          <div className="settings-link" key={m.id}>
            {m.name}
          </div>
        ))}
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              name.trim() &&
              (await run((r) =>
                r.db.batch([
                  {
                    sql: 'INSERT INTO users(id,name,householdId) VALUES(?,?,?)',
                    values: [crypto.randomUUID(), name.trim(), LOCAL_HOME],
                  },
                ]),
              ))
            ) {
              setName('');
              await refresh();
            }
          }}
        >
          <Field label="Name">
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </Field>
          <button className="primary" disabled={busy || !name.trim()}>
            Add local member
          </button>
        </form>
      </div>
    </Modal>
  );
}
