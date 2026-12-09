/* BitzScan service worker — offline shell for the yard scanner.
 * Cache-first for same-origin app files; network-only for Gemini API calls
 * (generativelanguage.googleapis.com) so AI traffic never touches the cache.
 * Versioned cache: bump CACHE_NAME on each deploy. */
const CACHE_NAME = 'bitzscan-v6';
const PRECACHE = [
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // AI calls go straight to the network — never cached, never served stale.
  if (url.hostname === 'generativelanguage.googleapis.com') {
    return; // default network behaviour
  }

  // Cache-first for same-origin app files.
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(event.request, { ignoreSearch: true }).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          // Cache a fresh copy of successful GETs for next time offline.
          if (event.request.method === 'GET' && response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        });
      })
    );
  }
  // Cross-origin non-API requests: default network behaviour.
});
