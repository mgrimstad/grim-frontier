// Offline support. Network-first for the game's own files so updates show up on the next open;
// falls back to the cache when offline. Bump CACHE whenever files change.
const CACHE = 'grim-frontier-v189';
const ASSETS = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'js/keys.js', 'js/main.js', 'js/app.js', 'js/audio.js', 'js/data.js', 'js/orbit.js', 'js/vessel.js', 'js/state.js', 'js/render.js', 'js/art.js', 'js/launchers.js', 'js/ui.js', 'js/report.js', 'js/playlog.js', 'js/runs.js', 'js/art2.js', 'js/depot.js', 'dev/kit.js', 'dev/designs/buildings.js', 'dev/designs/buildings3.js', 'dev/designs/power9.js', 'dev/designs/craft.js', 'dev/designs/ark3.js', 'dev/designs/colony7.js', 'dev/designs/colonylvl.js', 'dev/designs/orbitlvl.js', 'dev/designs/colony.js', 'dev/designs/orbital3.js',
  'js/crossing.js', 'js/systems.js', 'js/vesper/trip.js',
  'js/vesper/art/lib.js', 'js/vesper/art/geo.js', 'js/vesper/art/core.js', 'js/vesper/art/worlds.js', 'js/vesper/art/space.js', 'js/vesper/art/city.js', 'js/vesper/art/perp.js', 'js/vesper/art/rail.js', 'js/vesper/art/colony.js', 'js/vesper/art/orbital.js', 'js/vesper/art/hall.js', 'js/vesper/art/ranks.js', 'js/vesper/art/colony2.js', 'js/vesper/art/skydock.js',
  'icons/terminus-192.png', 'icons/terminus-512.png', 'icons/terminus-maskable-512.png',
  'fonts/barlow-condensed-latin-500-normal.woff2', 'fonts/barlow-condensed-latin-600-normal.woff2', 'fonts/barlow-latin-400-normal.woff2', 'fonts/barlow-latin-500-normal.woff2', 'fonts/ibm-plex-mono-latin-400-normal.woff2', 'fonts/ibm-plex-mono-latin-500-normal.woff2',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    // (no-cache: always ask GitHub whether a file changed, instead of using the browser's 10-minute copy, so a new
    // version really shows up the next time the game opens)
    fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })
      .then(hit => hit || (req.mode === 'navigate' ? caches.match('./') : undefined))
      .then(hit => hit || new Response('Offline', { status: 503 })))
  );
});
