const CACHE_NAME = 'habit-tracker-v6';
const CORE_ASSETS = [
  './',
  './index.html',
  './track.html',
  './styles.css?v=6',
  './calendar-math.js?v=6',
  './dotmatrix.js?v=6',
  './wheel.js?v=6',
  './app.js?v=6',
  './track.js?v=6',
  './manifest.webmanifest',
  './assets/icon.jpg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/favicon-32.png',
  './assets/favicon-64.png',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS).catch(() => {}))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for HTML, JS, and CSS so code updates take effect immediately,
  // falling back to cache only when offline.
  event.respondWith(
    fetch(event.request, { cache: 'no-store' })
      .then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(() =>
        caches.match(event.request).then((m) => {
          if (m) return m;
          if (event.request.mode === 'navigate') {
            const fallback = url.pathname.endsWith('/track.html') ? './track.html' : './index.html';
            return caches.match(fallback);
          }
          return undefined;
        })
      )
  );
});
