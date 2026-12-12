/* Benzina personale — service worker prudente.
   App shell: cache-first con aggiornamento in background.
   Dati prezzi (data/*.json): network-first, fallback cache marcato con
   header X-Benzina-Cache, cosi' il sito dichiara che sta mostrando
   l'ultima copia salvata e la sua data prezzi resta visibile. */
const VERSION = 'benzina-personale-v3-2026-12-12';
const SHELL_CACHE = VERSION + '-shell';
const DATA_CACHE = VERSION + '-data';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => !k.startsWith(VERSION)).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function withCacheHeader(response) {
  const headers = new Headers(response.headers);
  headers.set('X-Benzina-Cache', 'fallback');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  const isRawData = url.hostname === 'raw.githubusercontent.com' && url.pathname.endsWith('.json');
  if (url.origin !== self.location.origin && !isRawData) return;

  const isData = isRawData || (url.pathname.includes('/data/') && url.pathname.endsWith('.json'));
  if (isData) {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(DATA_CACHE).then(cache => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(event.request);
          if (cached) return withCacheHeader(cached);
          return new Response(JSON.stringify({ error: 'offline, nessun dato salvato' }), {
            status: 503,
            headers: { 'Content-Type': 'application/json', 'X-Benzina-Cache': 'miss' }
          });
        })
    );
    return;
  }

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then(cache => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached => {
      const network = fetch(event.request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(SHELL_CACHE).then(cache => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
