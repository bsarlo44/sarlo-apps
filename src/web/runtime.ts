import { Capacitor } from '@capacitor/core';
export interface WebState {
  offlineReady: boolean;
  updateReady: boolean;
  problem: string;
}
let state: WebState = { offlineReady: false, updateReady: false, problem: '' };
let registration: ServiceWorkerRegistration | undefined;
let applying = false;
const listeners = new Set<() => void>();
export const webSnapshot = () => state;
export const subscribeWeb = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const change = (patch: Partial<WebState>) => {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
};
export function mayApplyUpdate(busy: boolean, modalOpen: boolean) {
  return !busy && !modalOpen;
}
export async function applyWebUpdate(busy: boolean) {
  if (!mayApplyUpdate(busy, !!document.querySelector('dialog[open]')) || !registration?.waiting)
    return false;
  applying = true;
  registration.waiting.postMessage({ type: 'ACTIVATE_UPDATE' });
  return true;
}
export async function startWebApp() {
  if (!import.meta.env.PROD || import.meta.env.MODE === 'native' || Capacitor.isNativePlatform())
    return;
  if (!('serviceWorker' in navigator)) {
    change({ problem: 'Offline installation is unavailable in this browser.' });
    return;
  }
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (applying) location.reload();
  });
  try {
    registration = await navigator.serviceWorker.register(new URL('sw.js', document.baseURI).href, {
      updateViaCache: 'none',
    });
    const sync = () =>
      change({
        offlineReady: !!registration?.active,
        updateReady: !!registration?.waiting,
        problem: '',
      });
    sync();
    const watch = (worker: ServiceWorker | null) => {
      worker?.addEventListener('statechange', () => {
        sync();
        if (worker.state === 'redundant')
          change({
            problem: 'Offline files could not finish downloading. Reopen online to try again.',
          });
      });
    };
    watch(registration.installing);
    registration.addEventListener('updatefound', () => watch(registration!.installing));
    void navigator.serviceWorker.ready.then(sync);
    let lastCheck = Date.now();
    const check = () => {
      if (
        document.visibilityState !== 'visible' ||
        !navigator.onLine ||
        Date.now() - lastCheck < 60000
      )
        return;
      lastCheck = Date.now();
      void registration?.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
  } catch {
    change({ problem: 'Offline files could not be installed. Reopen online to try again.' });
  }
}
