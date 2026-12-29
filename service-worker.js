const CACHE = 'hawary-accounting-shell-v109';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js',
  'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js',
  './icons/icon-192.png?v=72',
  './icons/icon-512.png?v=71',
  './icons/icon-512-maskable.png?v=71'
];
const CDN_HOSTS = new Set([
  'www.gstatic.com',
  'apis.google.com',
  'cdnjs.cloudflare.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'cdn.jsdelivr.net'
]);

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => Promise.all(CORE.map(url => cache.add(url).catch(error => {
        console.warn('Accounting app precache failed:', url, error);
        return false;
      }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      // Delete only older accounting-shell caches. Do not touch the daily ledger cache.
      .then(keys => Promise.all(keys.filter(key =>
        key.startsWith('hawary-accounting-shell-') && key !== CACHE
      ).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    if (req.mode === 'navigate' || url.pathname.endsWith('/index.html')) {
      event.respondWith(
        fetch(req, { cache: 'no-store' }).then(response => {
          if (response && response.ok) {
            caches.open(CACHE).then(cache => cache.put(req, response.clone()));
          }
          return response;
        }).catch(() =>
          caches.match(req).then(cached => cached || caches.match('./index.html'))
        )
      );
      return;
    }

    event.respondWith(
      caches.match(req).then(cached => cached || fetch(req).then(response => {
        if (response && response.ok) {
          caches.open(CACHE).then(cache => cache.put(req, response.clone()));
        }
        return response;
      }))
    );
    return;
  }

  // Keep Firebase SDK modules available offline after a successful online visit.
  // Authentication and database API requests are deliberately not cached.
  if (CDN_HOSTS.has(url.hostname)) {
    event.respondWith(
      caches.match(req).then(cached => {
        const network = fetch(req).then(response => {
          if (response && (response.ok || response.type === 'opaque')) {
            caches.open(CACHE).then(cache => cache.put(req, response.clone()));
          }
          return response;
        });
        return cached || network;
      })
    );
  }
});
