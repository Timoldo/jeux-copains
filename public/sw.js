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
// notification touchée : on revient sur la page de la partie, ou on ouvre l'invitation
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = e.notification.data?.url || self.registration.scope, page = u => u.split('#')[0];
  e.waitUntil((async () => {
    const l = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }), c = l.find(x => page(x.url) === page(url)) || l[0];
    if (!c) return self.clients.openWindow(url);
    try { await c.focus(); if (url.includes('#') || page(c.url) !== page(url)) await c.navigate(url); } catch { await self.clients.openWindow(url); }
  })());
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // fichiers lourds qui ne changent jamais : la copie du téléphone suffit
  if (/\/echecs\/moteur\/.*(wasm|tflite)$/.test(e.request.url)) return e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); } return r; })));
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
