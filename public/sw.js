const CACHE = 'camp-checklist-v1';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './data.js',
  './app.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './icons/maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload', credentials: 'same-origin' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('camp-checklist-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const known = ASSETS.some((asset) => new URL(asset, self.registration.scope).pathname === url.pathname);
  if (!known && request.mode !== 'navigate') return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request, { ignoreSearch: true });

    const network = (async () => {
      const response = await fetch(request, { cache: 'no-cache' });
      if (response.ok && response.type === 'basic' && !response.redirected && known) {
        await cache.put(request, response.clone());
      }
      if (!response.ok && cached) return cached;
      return response;
    })();

    if (!cached) {
      try {
        return await network;
      } catch (error) {
        if (request.mode === 'navigate') {
          const fallback = await cache.match('./');
          if (fallback) return fallback;
        }
        throw error;
      }
    }

    // Use the saved copy when the connection is unavailable or very slow.
    let timer;
    const timeout = new Promise((resolve) => {
      timer = setTimeout(() => resolve(cached), 2500);
    });
    event.waitUntil(network.catch(() => {}));
    try {
      return await Promise.race([network.catch(() => cached), timeout]);
    } finally {
      clearTimeout(timer);
    }
  })());
});
