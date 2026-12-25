/* OIR Data Viewer (web) — service worker: offline shell + encrypted data cache.
   Shell: stale-while-revalidate.  data/meta.json: network-first.  data/*.bin: cache-first
   (file names change on every rebuild, so old entries are simply never requested again). */
const VERSION = 'oir-web-1.0.0';
const SHELL = ['./', 'index.html', 'assets/oir.css?v=1.0.0', 'assets/oir-core.js?v=1.0.0', 'assets/oir-i18n.js?v=1.0.0',
  'assets/oir-chart.js?v=1.0.0', 'assets/oir-app.js?v=1.0.0', 'assets/icon.svg', 'manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('oir-') && k !== VERSION && k !== 'oir-data').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('/data/meta.json')) {
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open('oir-data').then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
  } else if (u.pathname.includes('/data/') && u.pathname.endsWith('.bin')) {
    e.respondWith(caches.open('oir-data').then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
  } else {
    e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: false }).then(hit => {
      const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    })));
  }
});
