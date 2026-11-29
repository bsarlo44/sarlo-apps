// Migration from the previous offline build. No response caching or fetch interception.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'ACTIVATE_UPDATE') self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith('steward-shell-')) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});
