// Service worker: appka funguje offline. Verzi doplní build (nová verze = nová mezipaměť).
const VERZE = '2.2.0+a5b6ac4';
const CACHE = 'tiktak-' + VERZE;
const SOUBORY = ['./', 'index.html', 'styl.css', 'kostky.css', 'app.js', 'logika.js', 'data.js', 'uloziste.js', 'zvuk.js', 'maskot.js', 'motivace.js', 'kontrola.js', 'textury.js',
  'pismo/jersey-10-latin-400-normal.woff2', 'pismo/jersey-10-latin-ext-400-normal.woff2',
  'manifest.webmanifest', 'ikony/ikona.svg', 'ikony/ikona-192.png', 'ikony/ikona-512.png', 'ikony/ikona-maskable-512.png', 'ikony/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SOUBORY)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('tiktak-') && x !== CACHE).map((x) => caches.delete(x))))
    .then(() => self.clients.claim()));
});
// Síť napřed (aktuální verze), bez sítě mezipaměť.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then((r) => {
      if (r.ok) { const kopie = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, kopie)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
  );
});
