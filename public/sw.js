/* MonMenu — service worker : fonctionnement hors connexion et sur réseau lent.
 * - Pages : réseau d'abord ; chaque page consultée est gardée en cache, avec l'application (404.html) en secours :
 *   hors connexion, aucune page blanche.
 * - Fichiers statiques versionnés (assets/…) et icônes : cache d'abord.
 * - Photos des plats : cache d'abord, gardées au fil des consultations (au plus PHOTO_MAX photos).
 * - Les appels à Supabase (autre origine) et toute requête non GET ne passent jamais par le cache. */
const VERSION = 'v3';
const CACHE = `monmenu-${VERSION}`;
const PAGES = `monmenu-pages-${VERSION}`;
const PHOTOS = 'monmenu-photos';
const PHOTO_MAX = 80;
const SHELL = ['./', './404.html', './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png'];
const KEEP = [CACHE, PAGES, PHOTOS];

self.addEventListener('install', (event) => {
  // Fichier par fichier : un fichier absent (404.html en développement, par exemple) ne bloque pas l'installation.
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => undefined))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

async function trim(cacheName, max) {
  const c = await caches.open(cacheName);
  const keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}

async function page(req) {
  try {
    const res = await fetch(req);
    // Les adresses de l'application sans page pré-rendue arrivent avec le statut 404 (404.html) : elles fonctionnent,
    // mais on ne garde en cache que les vraies réponses.
    if (res.ok) {
      const copy = res.clone();
      caches.open(PAGES).then((c) => c.put(req.url, copy)).then(() => trim(PAGES, 120));
    }
    return res;
  } catch {
    return (await caches.match(req.url, { cacheName: PAGES })) || (await caches.match('./404.html')) || (await caches.match('./')) || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(page(req));
    return;
  }

  const isPhoto = url.pathname.includes('/photos/');
  const cacheName = isPhoto ? PHOTOS : CACHE;
  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && (isPhoto || url.pathname.includes('/assets/') || url.pathname.includes('/icons/') || url.pathname.includes('/og/'))) {
            const copy = res.clone();
            caches.open(cacheName).then((c) => c.put(req, copy)).then(() => (isPhoto ? trim(PHOTOS, PHOTO_MAX) : undefined));
          }
          return res;
        }),
    ),
  );
});
