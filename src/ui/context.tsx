import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { openDatabase, StewardNative } from '../storage/database';
import { Repository } from '../storage/repository';
import type { Snapshot, Settings } from '../storage/models';
import { reconcilePreparations } from '../occasions/service';
import { reconcileSuggestions } from '../recommendations/service';
import { reconcileNotifications } from '../notifications/service';
import { CalendarService } from '../calendar/service';
import { Capacitor } from '@capacitor/core';
import { App as NativeApp } from '@capacitor/app';
let databasePromise: Promise<Repository> | undefined;
function repository(prayerOnly: boolean) {
  return (databasePromise ??= (async () => {
    const repo = new Repository(await openDatabase());
    await repo.init();
    if (!prayerOnly) {
      await reconcilePreparations(repo);
      await reconcileSuggestions(repo);
    }
    return repo;
  })());
}
interface Context {
  prayerOnly?: boolean;
  repo: Repository;
  data: Snapshot;
  run: (
    work: (repo: Repository) => Promise<unknown>,
    message?: string,
    action?: MessageAction,
  ) => Promise<boolean>;
  saveSettings: (s: Settings) => Promise<boolean>;
  busy: boolean;
  notify: (message: string) => void;
  calendar: CalendarService;
  refreshCalendar: () => Promise<void>;
  calendarRevision: number;
}
interface MessageAction {
  label: string;
  work: (repo: Repository) => Promise<unknown>;
}
const C = createContext<Context | null>(null);
export function useSteward() {
  const c = useContext(C);
  if (!c) throw new Error('Steward is not ready.');
  return c;
}
export function Provider({
  children,
  prayerOnly = false,
}: {
  children: ReactNode;
  prayerOnly?: boolean;
}) {
  const [repo, setRepo] = useState<Repository>();
  const [data, setData] = useState<Snapshot>();
  const [fatal, setFatal] = useState('');
  const [message, setMessage] = useState('');
  const [messageAction, setMessageAction] = useState<MessageAction>();
  const [busy, setBusy] = useState(false);
  const [calendarRevision, setRevision] = useState(0);
  const queue = useRef(Promise.resolve());
  const calendar = useRef(new CalendarService()).current;
  const latest = useRef<Snapshot | undefined>(undefined);
  latest.current = data;
  useEffect(() => {
    if (Capacitor.getPlatform() !== 'ios') return;
    let listener: { remove: () => Promise<void> } | undefined;
    const apply = ({ scale }: { scale: number }) =>
      document.documentElement.style.setProperty('--text-scale', String(scale));
    void StewardNative.accessibility().then(apply);
    void StewardNative.addListener('textSizeChanged', apply).then((l) => {
      listener = l;
    });
    return () => {
      void listener?.remove();
    };
  }, []);
  useEffect(() => {
    let active = true;
    void repository(prayerOnly)
      .then(async (r) => {
        const d = await r.snapshot();
        if (active) {
          setRepo(r);
          setData(d);
          if (!prayerOnly)
            void reconcileNotifications(r, d).catch(() =>
              setMessage('Reminders could not refresh. Your records are saved.'),
            );
        }
      })
      .catch((error: unknown) => {
        if (active)
          setFatal(
            Capacitor.isNativePlatform()
              ? 'Steward could not open your local database. Unlock your iPhone and reopen the app. Existing data has not been reset.'
              : error instanceof Error
                ? error.message
                : 'Steward could not open local storage. Existing data has not been reset.',
          );
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!repo) return;
    if (prayerOnly) {
      const refreshPrayer = () => {
        if (document.visibilityState === 'visible')
          void repo
            .snapshot()
            .then(setData)
            .catch(() => setMessage('Prayer records could not refresh.'));
      };
      document.addEventListener('visibilitychange', refreshPrayer);
      return () => document.removeEventListener('visibilitychange', refreshPrayer);
    }
    const refresh = () => {
      if (latest.current?.settings.calendarEnabled)
        void calendar.refresh(latest.current.settings.calendarIds, () => setRevision((n) => n + 1));
    };
    refresh();
    void calendar.observe(
      () => (latest.current?.settings.calendarEnabled ? latest.current.settings.calendarIds : []),
      () => setRevision((n) => n + 1),
    );
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void reconcilePreparations(repo)
          .then(() => reconcileSuggestions(repo))
          .then(() => repo.snapshot())
          .then(async (d) => {
            setData(d);
            if (!prayerOnly) await reconcileNotifications(repo, d);
          })
          .catch(() => setMessage('Local schedules could not refresh.'));
        refresh();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    const interval = setInterval(onVisible, 60000);
    let appListener: { remove: () => Promise<void> } | undefined;
    if (Capacitor.isNativePlatform())
      void NativeApp.addListener('appStateChange', (s) => {
        if (s.isActive) onVisible();
      }).then((l) => {
        appListener = l;
      });
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(interval);
      void appListener?.remove();
      void calendar.stop();
    };
  }, [repo, calendar]);
  useEffect(() => {
    if (!data) return;
    document.documentElement.dataset.theme = data.settings.theme;
    if (Capacitor.getPlatform() === 'ios')
      void StewardNative.appearance({ theme: data.settings.theme }).catch(() => {});
  }, [data?.settings.theme]);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(
      () => {
        setMessage('');
        setMessageAction(undefined);
      },
      messageAction ? 10000 : 6500,
    );
    return () => clearTimeout(t);
  }, [message, messageAction]);
  if (fatal)
    return (
      <main className="loading">
        <h1>Steward</h1>
        <p role="alert">{fatal}</p>
        <button onClick={() => location.reload()}>Try opening again</button>
      </main>
    );
  if (!repo || !data)
    return (
      <main className="loading">
        <img src={`${import.meta.env.BASE_URL}brand/fold.png`} className="onboard-logo" alt="" />
        <h1>Steward</h1>
        <p>Opening your private space…</p>
      </main>
    );
  const run = (
    work: (r: Repository) => Promise<unknown>,
    success?: string,
    action?: MessageAction,
  ) => {
    let result = false;
    const next = queue.current.then(async () => {
      setBusy(true);
      setMessageAction(undefined);
      try {
        await work(repo);
        if (!prayerOnly) await reconcileSuggestions(repo);
        const d = await repo.snapshot();
        setData(d);
        result = true;
        if (success) {
          setMessage(success);
          setMessageAction(action);
        }
        try {
          if (!prayerOnly) await reconcileNotifications(repo, d);
        } catch {
          setMessageAction(undefined);
          setMessage('Saved. Reminders could not refresh; check notification settings.');
        }
      } catch (error) {
        setMessage(
          error instanceof Error
            ? error.message
            : 'The change could not be saved. Please try again.',
        );
      } finally {
        setBusy(false);
      }
    });
    queue.current = next.catch(() => {});
    return next.then(() => result);
  };
  return (
    <C.Provider
      value={{
        repo,
        prayerOnly,
        data,
        run,
        saveSettings: (s) => run((r) => r.setSettings(s)),
        busy,
        notify: (text) => {
          setMessageAction(undefined);
          setMessage(text);
        },
        calendar,
        refreshCalendar: async () => {
          await calendar.refresh(latest.current?.settings.calendarIds ?? [], () =>
            setRevision((n) => n + 1),
          );
        },
        calendarRevision,
      }}
    >
      {children}
      {message && (
        <div className="toast" role="status">
          <span>{message}</span>
          {messageAction && (
            <button
              className="toast-action"
              disabled={busy}
              onClick={() => void run(messageAction.work, 'Task reopened.')}
            >
              {messageAction.label}
            </button>
          )}
          <button aria-label="Dismiss message" onClick={() => setMessage('')}>
            ×
          </button>
        </div>
      )}
    </C.Provider>
  );
}
