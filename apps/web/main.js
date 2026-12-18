import { mount } from './app.jsx';
mount().catch((error) => (document.getElementById('app').textContent = error.message));
