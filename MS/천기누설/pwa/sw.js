const scope = new URL(self.registration.scope);
const cachePrefix = `sajuon:${scope.pathname}:`;
const cacheName = `${cachePrefix}__CACHE_VERSION__`;
const shell = new URL('index.html', scope);
const assets = [
  shell.href,
  ...['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png']
    .map((asset) => new URL(asset, scope).href),
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(assets.map((asset) => new Request(asset, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith(cachePrefix) && name !== cacheName)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin) return;

  const isAppPage = request.mode === 'navigate' && (url.pathname === scope.pathname || url.pathname === shell.pathname);
  if (isAppPage) {
    event.respondWith((async () => {
      try {
        return await fetch(request);
      } catch {
        const cache = await caches.open(cacheName);
        return (await cache.match(shell.href)) ?? Response.error();
      }
    })());
  } else if (assets.includes(url.href)) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(request)) ?? fetch(request);
    })());
  }
});
