import React, {useSyncExternalStore} from 'react';

// One download per workspace, even when a project opens or the File menu closes.
type Status = 'idle' | 'downloading' | 'ready' | 'failed' | 'unavailable';
let snapshot: {status: Status; progress: string} = {status:'idle', progress:''};
const listeners = new Set<() => void>();
function publish(status: Status, progress = '') {
  snapshot = {status, progress};
  for (const listener of listeners) listener();
}

let initialized = false;
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!initialized) {
    initialized = true;
    void checkRegistration();
  }
  return () => { listeners.delete(listener); };
}

function observe(registration: ServiceWorkerRegistration) {
  const worker = registration.installing ?? registration.waiting ?? registration.active;
  if (!worker || worker.scriptURL !== new URL('./offline.js', location.href).href) {
    publish('failed');
    return;
  }
  function progress(event: MessageEvent) {
    const data = event.data;
    if (event.source === worker && data?.type === 'offline-progress')
      publish('downloading', data.done + ' / ' + data.total);
  }
  const update = () => {
    if (worker.state === 'activated' || worker.state === 'redundant') {
      navigator.serviceWorker.removeEventListener('message', progress);
      worker.removeEventListener('statechange', update);
      publish(worker.state === 'activated' || registration.active?.state === 'activated' ? 'ready' : 'failed');
    } else {
      publish('downloading', snapshot.progress);
    }
  };
  navigator.serviceWorker.addEventListener('message', progress);
  worker.addEventListener('statechange', update);
  update();
}

async function checkRegistration() {
  try {
    if (!navigator.serviceWorker || !window.caches) return publish('unavailable');
    // Looking up an existing registration never starts a new installation.
    const reg = await navigator.serviceWorker.getRegistration('./');
    if (snapshot.status !== 'idle' || reg?.scope !== new URL('./', location.href).href) return;
    if (reg.active?.state === 'activated' && reg.active.scriptURL === new URL('./offline.js', location.href).href)
      publish('ready');
    else if (reg.installing || reg.waiting) observe(reg);
  } catch {
    publish('unavailable');
  }
}

async function download() {
  if (snapshot.status !== 'idle' && snapshot.status !== 'failed') return;
  publish('downloading');
  try {
    observe(await navigator.serviceWorker.register('./offline.js', {updateViaCache:'none'}));
  } catch {
    publish('failed');
  }
}

export function OfflineDownload({t}: {t: (label: string) => string}) {
  const {status, progress} = useSyncExternalStore(subscribe, () => snapshot);
  const labels = {
    idle:'Download for offline use',
    downloading:'Downloading for offline use…',
    ready:'Ready for offline use',
    failed:'Offline download failed. Retry',
    unavailable:'Offline storage unavailable',
  };
  const size = document.querySelector<HTMLMetaElement>('meta[name="offline-mib"]')?.content;
  return <button type="button" data-command="file-offline" data-offline={status}
    disabled={status !== 'idle' && status !== 'failed'} onClick={download}
    title={status === 'failed' ? t('Check your connection and available browser storage.') : undefined}>
    <span aria-live="polite">{t(labels[status])}</span>
    {status === 'idle' && Number(size) > 0 && <small>{size} MiB</small>}
    {progress && <small>{progress}</small>}
  </button>;
}
