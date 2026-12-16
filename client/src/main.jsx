import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { drainOutbox } from './offline/sync.js';
import { browserOnline } from './offline/networkState.js';
import { initTheme } from './utils/theme.js';
import './styles/tokens.css';
import './styles/index.css';
import './styles/shell.css';
import './styles/overview.css';
import './styles/pages.css';
import './styles/v3.css';
import './styles/mobile.css';
import {captureInstallPrompt} from './utils/shortcuts.js';

initTheme();
window.addEventListener('beforeinstallprompt', captureInstallPrompt);

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', () => {
    const key = 'spendly_chunk_reload';
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, '1');
      window.location.reload();
    }
  });
  window.setTimeout(() => {
    sessionStorage.removeItem('spendly_chunk_reload');
  }, 5000);
}

if (import.meta.env.PROD) {
  registerSW({ immediate: true });
} else if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => Promise.all(regs.map((r) => r.unregister())))
    .catch(() => {});
  if (typeof caches !== 'undefined') {
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .catch(() => {});
  }
}

if (typeof window !== 'undefined' && localStorage.getItem('spendly_token') && browserOnline()) {
  drainOutbox().catch(() => {});
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
