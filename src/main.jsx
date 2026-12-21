import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './styles/tokens.css';
import './styles/global.css';
import './locales/i18n';
import App from './App';

const savedTheme = localStorage.getItem('akuren_pwa_theme');
if (savedTheme === 'dark' || savedTheme === 'light') {
  document.documentElement.setAttribute('data-theme', savedTheme);
}

const hasSW = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
const hadController = hasSW && Boolean(navigator.serviceWorker.controller);
let swReloading = false;

if (hasSW && hadController) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (swReloading) return;
    const now = Date.now();
    const lastReload = Number(sessionStorage.getItem('akuren_sw_last_reload') || 0);
    if (now - lastReload < 5000) return;
    swReloading = true;
    sessionStorage.setItem('akuren_sw_last_reload', String(now));
    window.location.reload();
  });
}

registerSW({
  immediate: true,
  onRegisteredSW(swUrl, registration) {
    if (!registration) return;
    let lastCheck = Date.now();
    const checkForUpdate = () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      const now = Date.now();
      if (now - lastCheck < 15000) return;
      lastCheck = now;
      fetch(swUrl, {
        cache: 'no-store',
        headers: { 'cache-control': 'no-cache' },
      })
        .then((res) => {
          if (res.status === 200) {
            return registration.update();
          }
          return undefined;
        })
        .catch(() => {});
    };

    // Check shortly after launch (throttled), when resuming from background, and periodically
    setTimeout(() => registration.update().catch(() => {}), 1500);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        checkForUpdate();
      }
    });
    window.addEventListener('focus', checkForUpdate);
    window.addEventListener('online', checkForUpdate);
    setInterval(() => {
      if (document.visibilityState === 'visible') {
        checkForUpdate();
      }
    }, 60 * 1000);
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
