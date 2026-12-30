import { mount } from './app.tsx';
mount().catch((error) => (document.getElementById('app')!.textContent = error.message));
