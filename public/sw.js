// Réseau d'abord (toujours la dernière version), copie locale si hors connexion.
// Tout est gardé dès la première visite ; la liste change quand un jeu s'ajoute, ce qui relance l'installation.
try { importScripts('fichiers.js'); } catch { self.FICHIERS = []; }
const CACHE = 'jeux-1';
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(self.FICHIERS.map(f => c.add(new Request(f, { cache: 'no-cache' }))))));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k === 'bataille-1') await caches.delete(k); // ancien nom
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
