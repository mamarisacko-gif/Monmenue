import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/plus-jakarta-sans';
import './index.css';
import App from './App';

// Anciennes adresses en « #/… » (liens déjà partagés) : on les convertit en adresses propres.
if (window.location.hash.startsWith('#/')) {
  const target = import.meta.env.BASE_URL + window.location.hash.slice(2);
  window.history.replaceState(null, '', target);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Service worker : mise en cache pour un usage hors connexion et sur réseau lent (production uniquement).
if ('serviceWorker' in navigator && import.meta.env.PROD && location.protocol === 'https:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
      .then(() => navigator.serviceWorker.ready)
      .then(() => {
        const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 3000));
        idle(() => import('./App').then((m) => m.prefetchDailyPages()));
      })
      .catch(() => { /* l'application reste utilisable sans cache */ });
  });
}
