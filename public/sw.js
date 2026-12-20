// Offline support: pages and assets are cached as they are visited, and the whole question
// bank is cached on install, so students can practise with no data connection.
const VERSION = 'qb-v5';
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    try {
      const list = await (await fetch('/offline-pages.json')).json();
      await cache.addAll(list);
    } catch { /* precache is best-effort */ }
    self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch {
      return (await cache.match(req, { ignoreSearch: req.mode === 'navigate' })) || (await cache.match('/')) || Response.error();
    }
  })());
});
