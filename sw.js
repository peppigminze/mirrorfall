// MIRRORFALL Service Worker – App-Shell offline. Same-Origin: Netzwerk zuerst, Cache als Rückfall.
const CACHE = 'mirrorfall-v1';
const ASSETS = [
  "./",
  "./audio/engine.js",
  "./audio/music.js",
  "./audio/sfx.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/icon.svg",
  "./index.html",
  "./levels/botsolutions.js",
  "./levels/campaign.js",
  "./levels/daily.js",
  "./main.js",
  "./manifest.webmanifest",
  "./pm-kit.js",
  "./render/gl.js",
  "./render/palette.js",
  "./render/particles.js",
  "./render/quality.js",
  "./render/renderer-2d.js",
  "./render/renderer-gl.js",
  "./render/sdf.js",
  "./render/shaders.js",
  "./render/view.js",
  "./sim/constants.js",
  "./sim/dirtable.js",
  "./sim/input.js",
  "./sim/level.js",
  "./sim/replay.js",
  "./sim/rng.js",
  "./sim/timeline.js",
  "./sim/world.js",
  "./ui/app.js",
  "./ui/dom.js",
  "./ui/game.js",
  "./ui/hud.js",
  "./ui/input.js",
  "./ui/menus.js",
  "./ui/pmbar.js",
  "./ui/screens-extra.js",
  "./ui/settings.js",
  "./ui/share.js",
  "./ui/storage.js",
  "./ui/style.css",
  "./ui/touch.js"
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(ASSETS.map((a) => c.add(a).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('mirrorfall-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined))));
});
