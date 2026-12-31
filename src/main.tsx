import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './app.tsx';
import { keepOffline, localStore, purgeBrowser, readConfig, trackTextSize, trackViewport, uuid } from './browser.ts';
import { createApi } from './core/api.ts';
import { RiderApp, STORAGE_KEY } from './core/app.ts';

const app = new RiderApp({ api: createApi, storage: localStore(), uuid, purge: purgeBrowser });
const root = document.getElementById('root')!;
const ui = <App app={app} config={readConfig()} />;

trackViewport();
trackTextSize();
if (app.getState().session || window.location.hash.length > 2) {
  root.textContent = '';
  createRoot(root).render(ui);
} else {
  // First visit: the consent page is already in the HTML, React only takes it over.
  hydrateRoot(root, ui);
}
document.documentElement.classList.remove('resuming');

window.addEventListener('online', () => app.setOnline(true));
window.addEventListener('offline', () => app.setOnline(false));
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && app.resume());
window.addEventListener('storage', (e) => (e.key === STORAGE_KEY || e.key === null) && app.syncFromStorage());
window.addEventListener('pageshow', (e) => e.persisted && app.syncFromStorage());
if (!navigator.onLine) app.setOnline(false);
app.resume();

// Nothing is kept on the phone before consent, so the offline copy comes and goes with the application.
let applying = false;
const follow = () => {
  const now = app.getState().session !== null;
  if (now && !applying) void keepOffline();
  applying = now;
};
app.subscribe(follow);
follow();
