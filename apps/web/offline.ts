// web-build.cjs injects the digest of each shipped asset. Install an entire
// version before activation. Existing clients keep using their version until
// every tab closes, including the dedicated Wasm worker.
declare const self: ServiceWorkerGlobalScope;
declare const BUILD_ID: string;
declare const ASSETS: Record<string, string>;

const prefix = 'geoda-next:' + self.registration.scope + ':';
const version = prefix + BUILD_ID;
const url = (name: string) => new URL(name, self.registration.scope).href;
const files = new Set(Object.keys(ASSETS).map(url));
async function install() {
  // Keep the install event alive until *all* fetches have settled. An
  // early digest failure must not leave orphan requests behind on rollback.
  const downloads = await Promise.allSettled(
    Object.entries(ASSETS).map(async ([path, sha]) => {
      const response = await fetch(url(path), { cache: 'no-store', redirect: 'error' });
      if (!response.ok) throw Error('Missing offline asset ' + path);
      const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
      const actual = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
      if (actual !== sha) throw Error('Inconsistent offline asset ' + path);
      return [url(path), response] as const;
    })
  );
  const verified = downloads.map(result => {
    if (result.status === 'rejected') throw result.reason;
    return result.value;
  });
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
  // Chapter anchors select content inside the document, never a new asset.
  const request = new URL(event.request.url);
  request.hash = '';
  const key = request.href === url('./') ? url('index.html') : request.href;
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
