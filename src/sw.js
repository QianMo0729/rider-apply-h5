/* Keeps the app shell available offline. API responses and personal data are never cached. */
const CACHE = 'rider-shell-%VERSION%';
const SHELL = %SHELL%;

async function save() {
  const cache = await caches.open(CACHE);
  if (!(await cache.match('/'))) await cache.addAll(SHELL);
}

self.addEventListener('install', (event) => event.waitUntil(save().then(() => self.skipWaiting())));

// Deleting an application empties the cache, and this worker can outlive that. The page asks again for each application.
self.addEventListener('message', (event) => event.waitUntil(save()));

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('rider-shell-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') event.respondWith(page(request));
  else if (SHELL.includes(url.pathname)) event.respondWith(caches.match(url.pathname).then((hit) => hit || fetch(request)));
});

/** Newest page when the network answers quickly, saved page when it is slow or gone. */
async function page(request) {
  const path = new URL(request.url).pathname;
  const saved = await caches.match(path === '/en' || path.startsWith('/en/') ? '/en/' : '/');
  if (!saved) return fetch(request);
  const timeout = new Promise((resolve) => setTimeout(resolve, 2500, saved));
  const fresh = fetch(request).then(
    (response) => (response.ok ? response : saved),
    () => saved,
  );
  return Promise.race([fresh, timeout]);
}
