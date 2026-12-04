// Offline support: the app shell and the OCR engine are cached on first visit; everything else same-origin is cached as it is used.
const CACHE = 'drive-ops-v35';
const PRECACHE = ['/drive-operations-link/', '/drive-operations-link/manifest.webmanifest', '/drive-operations-link/icon-192.png', '/drive-operations-link/icon-512.png', '/drive-operations-link/apple-touch-icon.png',
  '/drive-operations-link/ocr/worker.min.js', '/drive-operations-link/ocr/tesseract-core-lstm.wasm.js', '/drive-operations-link/ocr/tesseract-core-simd-lstm.wasm.js', '/drive-operations-link/ocr/tesseract-core-relaxedsimd-lstm.wasm.js', '/drive-operations-link/ocr/deu.traineddata.gz'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(PRECACHE.map((u) => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return; // routing / geocoding / scan API go to the network
  if (r.mode === 'navigate') { // page: newest version when online, cached copy offline
    e.respondWith(fetch(r).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('/drive-operations-link/', copy)); return res; }).catch(() => caches.match('/drive-operations-link/')));
    return;
  }
  // a file that is gone after a new version must not be cached as an HTML page (the server answers unknown paths with the app page):
  // only real answers of the right kind are kept, so a script is never replaced by HTML
  const wantsScript = /\.(js|mjs|css|wasm|gz)$/.test(new URL(r.url).pathname);
  e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((res) => {
    const ct = res.headers.get('content-type') || '';
    if (res.ok && !(wantsScript && /text\/html/.test(ct))) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); }
    return res;
  })));
});
