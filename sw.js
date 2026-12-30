// Service Worker: macht Bitflitzer nach dem ersten Laden offline nutzbar.
// Netz zuerst (damit Updates sofort ankommen), Cache als Rückfall.
const CACHE = 'bitflitzer-v1.0.0';

const PRECACHE = [
  './',
  'index.html',
  'manifest.json',
  'css/style.css',
  'src/main.js',
  'src/ui.js',
  'src/game.js',
  'src/showcase.js',
  'src/config.js',
  'src/texts.js',
  'src/parts.js',
  'src/state.js',
  'src/rng.js',
  'src/chunks.js',
  'src/audio.js',
  'src/three/bricks.js',
  'src/three/funke.js',
  'src/three/pc.js',
  'src/three/world.js',
  'vendor/three.module.js',
  'vendor/RoundedBoxGeometry.js',
  'vendor/RoomEnvironment.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon.png',
  'icons/favicon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const nav = req.mode === 'navigate';
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const kopie = res.clone();
          caches.open(CACHE).then((cache) => cache.put(nav ? 'index.html' : req, kopie)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE);
        if (nav) {
          const seite = (await cache.match('index.html')) || (await cache.match('./'));
          if (seite) return seite;
        }
        const treffer = await cache.match(req, { ignoreSearch: true });
        if (treffer) return treffer;
        return new Response('Bitflitzer ist gerade offline und hat diese Datei nicht im Cache.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      }),
  );
});
