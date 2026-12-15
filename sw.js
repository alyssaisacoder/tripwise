// Keeps Trip Wise opening without signal. Plan data itself is kept on each phone by Firebase.
const CACHE = 'tripwise-v10';
const TILES = 'tripwise-tiles';
const SHELL = ['./', './index.html', './style.css', './app.js', './core.js', './config.js', './manifest.webmanifest', './icons/icon-192.png', './icons/apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // Only clear Trip Wise's own old caches (Splitwiser lives on the same site and keeps its own).
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('tripwise-') && k !== CACHE && k !== TILES).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const own = url.origin === location.origin && url.pathname.startsWith(new URL('./', location).pathname);
  const lib = ['www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'].includes(url.host);
  // Map pictures already seen are kept (up to about 800), so the map still shows them without signal.
  if (url.host === 'tile.openstreetmap.org') {
    e.respondWith(caches.open(TILES).then(c => c.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') { c.put(req, res.clone()); c.keys().then(ks => { if (ks.length > 800) for (const k of ks.slice(0, ks.length - 800)) c.delete(k); }); }
      return res;
    }))));
    return;
  }
  if ((!own && !lib) || url.pathname.includes('/google.firestore')) return;
  if (own) {
    // Network first so updates arrive; fall back to the saved copy offline.
    e.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res; })
      .catch(() => caches.match(req).then(r => r || caches.match('./index.html'))));
  } else {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; })));
  }
});
