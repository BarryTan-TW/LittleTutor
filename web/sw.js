/* Offline cache. Change VERSION whenever a cached file other than index.html changes. */
const PREFIX = 'littletutor-';
const VERSION = `${PREFIX}v1`;
const PAGE = './';
const PAGES = ['./', 'index.html'].map((path) => new URL(path, self.location).pathname);
const FILES = [PAGE, 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
const TIMEOUT = 3000;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION)
    .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== VERSION).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

async function page(event) {
  const cache = await caches.open(VERSION);
  const network = fetch(event.request).then(async (response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    // Opening an icon or the manifest is also a navigation, but is not the page.
    if (PAGES.includes(new URL(event.request.url).pathname)) await cache.put(PAGE, response.clone());
    return response;
  });
  event.waitUntil(network.catch(() => {}));
  const timeout = new Promise((resolve, reject) => { setTimeout(reject, TIMEOUT); });
  try {
    return await Promise.race([network, timeout]);
  } catch {
    return (await cache.match(PAGE)) || network;
  }
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') event.respondWith(page(event));
  else event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request)));
});
