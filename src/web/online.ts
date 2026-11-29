import { Capacitor } from '@capacitor/core';
// Retire an earlier Steward offline shell without changing IndexedDB or other apps.
export async function startOnlineApp() {
  if (!import.meta.env.PROD || Capacitor.isNativePlatform() || !('serviceWorker' in navigator))
    return;
  try {
    const expected = new URL('/sw.js', location.origin).href;
    for (const registration of await navigator.serviceWorker.getRegistrations()) {
      const worker = registration.active ?? registration.waiting ?? registration.installing;
      if (worker?.scriptURL === expected) await registration.unregister();
    }
    for (const name of await caches.keys())
      if (name.startsWith('steward-shell-')) await caches.delete(name);
  } catch {
    /* Online use and local records remain available if cleanup is denied. */
  }
}
