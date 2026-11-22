/* Only public application files enter this cache. User records stay in IndexedDB. */
const VERSION = __STEWARD_VERSION__;
const FILES = __STEWARD_FILES__;
const CACHE = `steward-shell-${VERSION}`;
const allowed = new Set(FILES.map((file) => new URL(file, self.registration.scope).href));
self.addEventListener('install', (event) => {
  // A failed/missing asset rejects installation; the previous shell stays usable.
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(
        FILES.map(
          (file) => new Request(new URL(file, self.registration.scope), { cache: 'reload' }),
        ),
      );
    })(),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('steward-shell-') && key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener('message', (event) => {
  if (event.data?.type === 'ACTIVATE_UPDATE') self.skipWaiting();
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  const url = new URL(request.url);
  const root = new URL('./', self.registration.scope).pathname;
  const navigation =
    request.mode === 'navigate' && (url.pathname === root || url.pathname === `${root}index.html`);
  if (!navigation && !allowed.has(url.href)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(
        navigation ? new URL('index.html', self.registration.scope).href : request,
      );
      // Never replace the active version's HTML/assets piecemeal from the network.
      if (cached) return cached;
      return fetch(request);
    })(),
  );
});
