import { useEffect, useState, useSyncExternalStore } from 'react';
import { Capacitor } from '@capacitor/core';
import { useSteward } from './context';
import { Section } from './components';
import { applyWebUpdate, webSnapshot, subscribeWeb } from '../web/runtime';
export function WebUpdate() {
  const state = useSyncExternalStore(subscribeWeb, webSnapshot);
  const { busy, notify } = useSteward();
  if (Capacitor.isNativePlatform() || !state.updateReady) return null;
  return (
    <div className="web-update" role="status">
      <span>A Steward update is ready.</span>
      <button
        className="text-button"
        disabled={busy}
        onClick={async () => {
          if (!(await applyWebUpdate(busy)))
            notify('Finish or close the open form before updating.');
        }}
      >
        Update and reopen
      </button>
    </div>
  );
}
export function WebSettings() {
  const state = useSyncExternalStore(subscribeWeb, webSnapshot);
  const [persistent, setPersistent] = useState<boolean>();
  const [error, setError] = useState('');
  useEffect(() => {
    if (!Capacitor.isNativePlatform())
      void navigator.storage
        ?.persisted?.()
        .then(setPersistent)
        .catch(() => {});
  }, []);
  if (Capacitor.isNativePlatform()) return null;
  return (
    <Section title="Steward on your Home Screen">
      <div className="settings-card stack">
        <p>
          On iPhone, open this address in Safari, tap Share, then Add to Home Screen. Turn on Open
          as Web App if offered. Open the new Steward icon before restoring your backup.
        </p>
        <p className="small muted">
          No developer membership or weekly signing. Keep this same web address for future updates.
        </p>
        <p role="status">
          {state.problem ||
            (state.offlineReady
              ? 'Ready to open offline.'
              : import.meta.env.DEV
                ? 'Development mode: offline installation starts with a hosted production build.'
                : 'Downloading offline files. Stay online until this says ready.')}
        </p>
        <p className="small">
          {persistent
            ? 'Persistent storage is enabled. Keep encrypted backups too.'
            : 'Browser storage can be cleared or removed. Save encrypted backups regularly and avoid Private Browsing.'}
        </p>
        {persistent !== true && (
          <button
            className="secondary"
            onClick={async () => {
              try {
                const granted = await navigator.storage?.persist?.();
                setPersistent(granted ?? false);
                setError(
                  granted
                    ? ''
                    : 'The browser did not grant persistent storage. Home Screen installation may help; backups are still essential.',
                );
              } catch {
                setError('Storage protection could not be requested. Keep encrypted backups.');
              }
            }}
          >
            Request storage protection
          </button>
        )}
        {error && (
          <p className="small" role="status">
            {error}
          </p>
        )}
        <p className="small">
          Moving from the iPhone app? Export an encrypted backup there, then use Restore from backup
          here. Records are separate between apps, browsers and devices. Confession list text and an
          active timer do not transfer.
        </p>
      </div>
    </Section>
  );
}
