// Offline support. Network first, so a new version shows up as soon as you are online;
// the cache is only the fallback. Bump VERSION when you publish changed files.
const VERSION = 'rivetgulch-v10';
const CORE = ['./', 'index.html', 'css/style.css', 'manifest.webmanifest', 'models/index.json', 'audio/index.json',
  'js/main.js', 'js/config.js', 'js/ctx.js', 'js/util.js', 'js/build.js', 'js/world.js', 'js/models.js', 'js/entities.js',
  'js/player.js', 'js/fx.js', 'js/hud.js', 'js/input.js', 'js/ui.js', 'js/store.js', 'js/audio.js', 'js/tune.js', 'js/dev.js', 'js/shop.js',
  'vendor/three.module.min.js', 'fonts/rye.woff2', 'fonts/saira-500.woff2', 'fonts/saira-700.woff2', 'fonts/saira-stencil.woff2',
  'icons/icon-192.png', 'icons/icon-512.png',
  // the HUD and menu art
  'ui/icons.webp', 'ui/ring.webp', 'ui/stick.webp', 'ui/plate-round.webp', 'ui/logo.webp', 'ui/grunge.webp', 'ui/bar.webp', 'ui/brush.webp', 'ui/hurt.webp', 'ui/panel.webp',
  'ui/gun-revolver.webp', 'ui/gun-scattergun.webp', 'ui/gun-rattler.webp', 'ui/gun-pistol.webp', 'ui/gun-shotgun.webp', 'ui/gun-smg.webp'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req).then((res) => {
      if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => {}); }
      if (res && res.status >= 500) return caches.match(req, { ignoreSearch: true }).then((hit) => hit || res);        // the host is having a bad moment: use the saved copy if there is one
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error())))        // only a page load falls back to the game's page
  );
});
