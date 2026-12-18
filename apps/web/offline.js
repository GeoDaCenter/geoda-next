// web-build.cjs injects the digest of each shipped asset. Install an entire
// version before activation. Existing clients keep using their version until
// every tab closes, including the dedicated Wasm worker.
const prefix = 'geoda-next:' + self.registration.scope + ':';
const version = prefix + BUILD_ID;
const url = (name) => new URL(name, self.registration.scope).href;
const files = new Set(Object.keys(ASSETS).map(url));
async function install() {
  const verified = await Promise.all(
    Object.entries(ASSETS).map(async ([path, sha]) => {
      const response = await fetch(url(path), { cache: 'no-store', redirect: 'error' });
      if (!response.ok) throw Error('Missing offline asset ' + path);
      const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
      const actual = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
      if (actual !== sha) throw Error('Inconsistent offline asset ' + path);
      return [url(path), response];
    })
  );
  const cache = await caches.open(version);
  await Promise.all(verified.map(([key, response]) => cache.put(key, response)));
}
self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== version) await caches.delete(key);
    })()
  )
);
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const key = event.request.url === url('./') ? url('index.html') : event.request.url;
  if (!files.has(key)) return;
  // Never fetch a different build's worker or Wasm into a running client.
  event.respondWith(
    caches
      .open(version)
      .then(
        async (cache) => (await cache.match(key)) || new Response('Offline build incomplete', { status: 503 })
      )
  );
});
