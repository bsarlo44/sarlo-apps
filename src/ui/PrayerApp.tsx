import { useEffect, useState } from 'react';
import { ArrowLeft, Settings, Download, Upload, ShieldCheck } from 'lucide-react';
import { Provider, useSteward } from './context';
import { Confession } from './Confession';
import { PrayerLogs } from './PrayerLogs';
import { Prayer } from './Prayer';
import { BackupDialog } from './BackupDialog';
import { Section, Field } from './components';
export function PrayerApp() {
  return (
    <Provider prayerOnly>
      <PrayerShell />
    </Provider>
  );
}
function PrayerShell() {
  const [settings, setSettings] = useState(false);
  const [tab, setTab] = useState<'Prayer' | 'Confession' | 'Logs'>('Prayer');
  const navigate = (next: typeof tab) => {
    setTab(next);
    setSettings(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const changed = () => setOnline(navigator.onLine);
    window.addEventListener('online', changed);
    window.addEventListener('offline', changed);
    return () => {
      window.removeEventListener('online', changed);
      window.removeEventListener('offline', changed);
    };
  }, []);
  return (
    <div className="app-shell refined prayer-web">
      <div className="workspace">
        <header className="topbar">
          <button
            className="prayer-brand"
            aria-label="Steward prayer home"
            onClick={() => navigate('Prayer')}
          >
            <img src="/brand/fold.png" className="fold-logo" alt="" />
            <span>Steward</span>
          </button>
          <button
            className="icon-button"
            aria-label="Prayer settings"
            onClick={() => setSettings(!settings)}
          >
            <Settings size={22} />
          </button>
        </header>
        {!online && (
          <p className="prayer-connection" role="status">
            You’re offline. Open this app online for the latest version and Mass readings. Changes
            in this open session still save on this device.
          </p>
        )}
        <main className="main-content">
          <div className="page-content">
            {settings ? (
              <PrayerSettings onBack={() => setSettings(false)} />
            ) : (
              <>
                {tab === 'Prayer' && <Prayer focused />}
                {tab === 'Confession' && (
                  <>
                    <div className="page-title">
                      <h1>Confession</h1>
                    </div>
                    <Confession />
                  </>
                )}
                {tab === 'Logs' && <PrayerLogs />}
              </>
            )}
          </div>
        </main>
        <nav className="prayer-tabs" aria-label="Prayer navigation">
          {(['Prayer', 'Confession', 'Logs'] as const).map((name) => (
            <button
              key={name}
              aria-current={!settings && tab === name ? 'page' : undefined}
              onClick={() => navigate(name)}
            >
              {name}
            </button>
          ))}
        </nav>
        <footer className="prayer-footer">Prayer records stay on this device.</footer>
      </div>
    </div>
  );
}
function PrayerSettings({ onBack }: { onBack: () => void }) {
  const { data, saveSettings, busy } = useSteward();
  const [backup, setBackup] = useState<'export' | 'restore'>();
  const [persistent, setPersistent] = useState<boolean>();
  const [storageMessage, setStorageMessage] = useState('');
  useEffect(() => {
    void navigator.storage
      ?.persisted?.()
      .then(setPersistent)
      .catch(() => {});
  }, []);
  return (
    <>
      <button className="back-link" onClick={onBack}>
        <ArrowLeft size={16} /> Prayer
      </button>
      <div className="page-title">
        <h1>Prayer settings</h1>
        <ShieldCheck size={27} />
      </div>
      <Section title="Make it yours">
        <div className="settings-card stack">
          <Field label="Appearance">
            <select
              value={data.settings.theme}
              disabled={busy}
              onChange={(e) =>
                void saveSettings({
                  ...data.settings,
                  theme: e.target.value as 'dark' | 'light' | 'system',
                })
              }
            >
              <option value="dark">Dark</option>
              <option value="light">Light</option>
              <option value="system">Match my device</option>
            </select>
          </Field>
          <Field
            label="Daily prayer goal (minutes)"
            hint="A personal preference. Streaks count days with logged prayer or a Rosary, regardless of minutes."
          >
            <input
              type="number"
              min="1"
              max="240"
              value={data.settings.prayerGoal}
              onChange={(e) => {
                const goal = Number(e.target.value);
                if (Number.isInteger(goal) && goal >= 1 && goal <= 240)
                  void saveSettings({ ...data.settings, prayerGoal: goal });
              }}
            />
          </Field>
        </div>
      </Section>
      <Section title="On your Home Screen">
        <div className="settings-card stack">
          <p>
            Open this link in Safari, tap Share, then Add to Home Screen. Enable Open as Web App if
            offered. Open the new Steward icon before restoring a backup.
          </p>
          <p className="small muted">
            This is the online prayer app. Reopen online for updates. No Xcode, developer membership
            or weekly signing is needed. Scheduled notifications are unavailable.
          </p>
        </div>
      </Section>
      <Section title="Your prayer records">
        <div className="settings-card stack">
          <p>
            Prayer time, intentions, Rosary and confession dates stay in this browser on this
            device. There is no cloud synchronization. Clearing website data or losing browser
            storage can remove them; keep encrypted backups.
          </p>
          <button className="settings-link" onClick={() => setBackup('export')}>
            <span>
              <Download size={17} /> Export encrypted prayer backup
            </span>
          </button>
          <button className="settings-link" onClick={() => setBackup('restore')}>
            <span>
              <Upload size={17} /> Restore prayer from backup
            </span>
          </button>
          <p className="small muted">
            An older Steward backup imports prayer records only. Confession list text and active
            timers do not transfer. Keep your original app and backup until you’ve checked the
            transfer.
          </p>
          {persistent ? (
            <p className="small">Persistent storage is enabled. Keep backups too.</p>
          ) : (
            <button
              className="secondary"
              onClick={async () => {
                try {
                  const granted = await navigator.storage?.persist?.();
                  setPersistent(granted ?? false);
                  setStorageMessage(
                    granted
                      ? ''
                      : 'The browser did not grant persistent storage. Keep encrypted backups.',
                  );
                } catch {
                  setStorageMessage('Storage protection is unavailable. Keep encrypted backups.');
                }
              }}
            >
              Request storage protection
            </button>
          )}
          {storageMessage && (
            <p role="status" className="small">
              {storageMessage}
            </p>
          )}
        </div>
      </Section>
      {backup && <BackupDialog mode={backup} onClose={() => setBackup(undefined)} />}
    </>
  );
}
