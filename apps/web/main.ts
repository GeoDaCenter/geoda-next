import { mount } from './app.tsx';
mount().catch((error) => (document.getElementById('app')!.textContent = error.message));
// Keep the workspace usable on the first visit even without cache storage.
if ('serviceWorker' in navigator)
  navigator.serviceWorker.register('./offline.js', { updateViaCache: 'none' }).catch(error =>
    console.warn('Offline installation unavailable. Keep the current workspace open.', error));
