// ARCADE AI Service Worker for offline play
const CACHE_NAME = 'arcade-ai-v1';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json',
  './css/base.css',
  './css/home.css',
  './css/snake.css',
  './css/tictactoe.css',
  './css/chess.css',
  './js/storage.js',
  './js/audio.js',
  './js/router.js',
  './js/snake.js',
  './js/tictactoe.js',
  './js/chess.js',
  './js/chess-ai.js',
  './js/main.js',
  './assets/logo.svg',
  './assets/snake-art.svg',
  './assets/tictactoe-art.svg',
  './assets/chess-art.svg',
  './assets/pieces/wP.svg',
  './assets/pieces/wN.svg',
  './assets/pieces/wB.svg',
  './assets/pieces/wR.svg',
  './assets/pieces/wQ.svg',
  './assets/pieces/wK.svg',
  './assets/pieces/bP.svg',
  './assets/pieces/bN.svg',
  './assets/pieces/bB.svg',
  './assets/pieces/bR.svg',
  './assets/pieces/bQ.svg',
  './assets/pieces/bK.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      for (const asset of ASSETS_TO_CACHE) {
        try {
          await cache.add(asset);
        } catch (e) {
          // ignore directory index failure if served via static server
        }
      }
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Offline-first strategy
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request).then((networkResponse) => {
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }
        const responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });
        return networkResponse;
      }).catch(() => {
        // Fallback for navigation
        if (event.request.mode === 'navigate') {
          return caches.match('./index.html');
        }
      });
    })
  );
});
