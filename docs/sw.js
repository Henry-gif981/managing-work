// Service worker: lưu toàn bộ game để chơi offline.
// Khi cập nhật game, tăng số phiên bản VERSION để người chơi nhận bản mới.
const VERSION = 'quanmay-v1';
const FILES = [
  './', './index.html', './manifest.webmanifest', './css/style.css',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
  './js/main.js', './js/state.js', './js/game.js', './js/registry.js', './js/ui.js', './js/audio.js',
  './js/data/chains.js', './js/data/generators.js', './js/data/recipes.js', './js/data/locations.js', './js/data/story.js', './js/data/events.js',
  './js/screens/board.js', './js/screens/orders.js', './js/screens/station.js', './js/screens/inventory.js', './js/screens/restaurant.js',
  './js/screens/pet.js', './js/screens/event.js', './js/screens/map.js', './js/screens/codex.js', './js/screens/settings.js',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Mạng trước (để luôn có bản mới khi online), rớt mạng thì dùng bộ nhớ đệm.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      if (res.ok && new URL(e.request.url).origin === location.origin) caches.open(VERSION).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
