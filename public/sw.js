// Offline support: pages and assets are cached as they are visited, and the whole question
// bank is cached on install, so students can practise with no data connection.
const VERSION = 'qb-v7';
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    try {
      const list = await (await fetch('/offline-pages.json')).json();
      await cache.addAll(list);
      // Pages need their scripts and styles too. Questions share one set and chapters another, so read one page of each kind.
      const kinds = new Map(list.filter((u) => !u.startsWith('/book/') && !u.includes('.')).map((u) => [/^\/[qc]\//.test(u) ? u.slice(0, 3) : u, u]));
      const assets = new Set();
      for (const u of kinds.values()) {
        const page = await (await cache.match(u)).text();
        for (const m of page.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)) assets.add(m[1].replace(/&amp;/g, '&'));
      }
      await cache.addAll([...assets]);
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
      // The address after a sign-in holds a one-time code, so that copy is not kept.
      if (res.ok && !req.url.includes('/account?')) cache.put(req, res.clone());
      return res;
    } catch {
      return (await cache.match(req, { ignoreSearch: req.mode === 'navigate' })) || (await cache.match('/')) || Response.error();
    }
  })());
});
