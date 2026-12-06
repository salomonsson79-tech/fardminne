// Färdminne service worker – gör att appen startar även utan täckning.
const CACHE = 'fardminne-v9';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];
const LIBS = ['https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'})));
    // Kartbiblioteket cachas om det går, men får inte stoppa installationen
    await Promise.all(LIBS.map(u => c.add(new Request(u, {mode: 'no-cors'})).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Kartbilder och adressuppslag går alltid direkt mot nätet
  if (url.hostname.endsWith('openstreetmap.org')) return;
  const isShell = url.origin === location.origin;
  const isLib = LIBS.includes(req.url);
  if (!isShell && !isLib) return;
  // Snabbt från cache, uppdatera i bakgrunden (ny version syns nästa start)
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const cached = await c.match(req, {ignoreSearch: true}) || (req.mode === 'navigate' ? await c.match('./index.html') : null);
    const fresh = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }).catch(() => null);
    if (cached) { e.waitUntil(fresh); return cached; }
    return (await fresh) || new Response('Offline', {status: 503});
  })());
});
