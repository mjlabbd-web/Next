import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import {captureEarlyInstallPrompt} from './hooks/usePWAInstall';

captureEarlyInstallPrompt();

let refreshingForSwUpdate = false;
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshingForSwUpdate) return;
    refreshingForSwUpdate = true;
    window.location.reload();
  });
}

registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    registration.update().catch(() => {});
  },
});

createRoot(document.getElementById('root')!).render(<App />);
