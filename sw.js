const CACHE_NAME = 'yekola-shell-v2';
const DATA_CACHE_NAME = 'yekola-data-v2';

const CORE_ASSETS = [
  '/',
  '/index.html',
  '/app.html',
  '/manifest.webmanifest',
  '/assets/fonts/fredoka-latin-wght-normal.woff2',
  '/assets/images/logo.png',
  '/assets/images/mokili-na-poche.png',
  '/css/base.css',
  '/css/landing.css',
  '/css/auth.css',
  '/css/game.css',
  '/css/motion.css',
  '/js/core/firebase-init.js',
  '/js/core/security.js',
  '/js/core/auth.js',
  '/js/core/guard.js',
  '/js/core/store.js',
  '/js/core/install.js',
  '/js/core/audio.js',
  '/js/core/motion.js',
  '/js/core/boot.js',
  '/js/core/i18n/index.js',
  '/js/core/i18n/fr.js',
  '/js/pages/landing.js',
  '/js/pages/app.js',
  '/js/engine/engine.js',
  '/js/engine/rewards.js',
  '/js/levels/index.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        CORE_ASSETS.map((url) =>
          fetch(url, { cache: 'no-cache' }).then((res) => {
            if (res.ok) return cache.put(url, res);
            return null;
          })
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME && key !== DATA_CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

function isExcludedRequest(url) {
  if (url.origin !== self.location.origin) return true;
  if (url.pathname.startsWith('/admin')) return true;
  if (url.pathname.includes('/pages/admin')) return true;
  if (url.pathname.includes('/scripts/')) return true;
  return false;
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (isExcludedRequest(url)) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match(event.request).then((cached) => cached || caches.match('/index.html')))
    );
    return;
  }

  if (url.pathname.startsWith('/js/levels/') || url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.open(DATA_CACHE_NAME).then((cache) =>
        cache.match(event.request).then((cached) => {
          const networkFetch = fetch(event.request)
            .then((response) => {
              if (response && response.ok && response.type === 'basic') {
                cache.put(event.request, response.clone());
              }
              return response;
            })
            .catch(() => cached);
          return cached || networkFetch;
        })
      )
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      });
    })
  );
});
