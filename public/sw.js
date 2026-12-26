// Keeps the site's own scripts, fonts and screenshots for repeat visits, because GitHub Pages only lets
// the browser hold them for ten minutes. The page itself (HTML) is never touched, so a new version of
// the site shows as soon as it is published.
//  - assets/: file names carry a hash of their content, so a kept copy can never be out of date
//  - shots/: served from the copy at once; a copy older than a day is refreshed in the background
const CACHE = 'my-portfolio-v1', DAY = 864e5, MOST = 160;
const base = new URL('./', self.location).pathname;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // other sites share this address, so only this site's older caches are cleared
  for (const k of await caches.keys()) if (k.startsWith('my-portfolio-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

async function put(cache, req, res) {
  if (res.status !== 200) return;
  await cache.put(req, res);
  const keys = await cache.keys(); // oldest first: files of long gone versions make room
  for (const k of keys.slice(0, Math.max(0, keys.length - MOST))) await cache.delete(k);
}

self.addEventListener('message', ({ data }) => {
  if (!Array.isArray(data?.keep)) return;
  caches.open(CACHE).then(async (cache) => { for (const u of data.keep) if (!(await cache.match(u))) await fetch(u).then((r) => put(cache, u, r)).catch(() => {}); });
});

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || req.headers.has('range')) return;
  const kind = url.pathname.startsWith(`${base}assets/`) ? 'asset' : url.pathname.startsWith(`${base}shots/`) ? 'shot' : '';
  if (!kind) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE).catch(() => null);
    if (!cache) return fetch(req);
    const hit = await cache.match(req, { ignoreVary: true });
    const load = () => fetch(req).then((res) => { e.waitUntil(put(cache, req, res.clone()).catch(() => {})); return res; });
    if (!hit) return load();
    if (kind === 'shot' && !(Date.now() - Date.parse(hit.headers.get('date') || '') < DAY)) e.waitUntil(load().catch(() => {}));
    return hit;
  })());
});
