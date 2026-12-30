// Registered only on request. Install to a separate version so a failed
// download or upgrade can never replace the last complete workspace.
declare const self: ServiceWorkerGlobalScope;
declare const BUILD_ID: string;
declare const ASSETS: Record<string, string>;

const prefix = 'geoda-next:' + self.registration.scope + ':';
const version = prefix + BUILD_ID;
const url = (name: string) => new URL(name, self.registration.scope).href;
const files = new Set(Object.keys(ASSETS).map(url));

async function install() {
  const cache = await caches.open(version);
  const entries = Object.entries(ASSETS);
  const clients = (await self.clients.matchAll({type:'window', includeUncontrolled:true}))
    .filter(client => client.url.startsWith(self.registration.scope));
  let done = 0;
  // Bound the memory used by the Wasm and dataset downloads. Wait for all
  // outstanding writes before discarding a failed installation.
  async function save([path, sha]: [string, string]) {
    const key = url(path);
    const response = await fetch(key, {cache:'no-cache', redirect:'error'});
    if (!response.ok) throw Error('Missing offline asset ' + path);
    const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
    const actual = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('');
    if (actual !== sha) throw Error('Inconsistent offline asset ' + path);
    await cache.put(key, response);
    done++;
    for (const client of clients) client.postMessage({type:'offline-progress', done, total:entries.length});
  }
  try {
    for (let i = 0; i < entries.length; i += 4) {
      const results = await Promise.allSettled(entries.slice(i, i + 4).map(save));
      for (const result of results) if (result.status === 'rejected') throw result.reason;
    }
  } catch (error) {
    await caches.delete(version);
    throw error;
  }
}

self.addEventListener('install', event => event.waitUntil(install()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys())
    if (key.startsWith(prefix) && key !== version) await caches.delete(key);
  // The tab that requested the download can now use it without reloading.
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const request = new URL(event.request.url);
  request.hash = '';
  // Demo and example links select content in the same static document.
  if (event.request.mode === 'navigate') request.search = '';
  const key = request.href === url('./') ? url('index.html') : request.href;
  if (!files.has(key)) return;
  // Never fetch a different build's worker or Wasm into a running client.
  event.respondWith(caches.open(version).then(async cache =>
    (await cache.match(key)) || new Response('Offline build incomplete', {status:503})));
});
