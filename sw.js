// Incrémenter à chaque déploiement pour renouveler le cache de l'app shell.
const CACHE_VERSION = 'v2';
const CACHE_NAME = `teletravail-meteo-${CACHE_VERSION}`;

const APP_SHELL = [
  './',
  'index.html',
  'css/style.css',
  'js/app.js',
  'js/calendar.js',
  'js/config.js',
  'js/recommend.js',
  'js/scoring.js',
  'js/storage.js',
  'js/ui.js',
  'js/weather.js',
  'manifest.json',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Les prévisions ne sont jamais mises en cache ici (voir storage.js) : réseau direct.
  if (url.hostname === 'api.open-meteo.com') return;
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req)).catch(() =>
      (req.mode === 'navigate' ? caches.match('index.html') : Response.error())),
  );
});
