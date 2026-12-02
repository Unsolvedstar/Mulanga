// Offline support: try the network first so updates arrive, fall back to the saved copy.
const CACHE = 'mulanga-v10';
const FILES = ['./', 'index.html', 'styles.css', 'favicon.png', 'logo.webp', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest', 'icon-maskable-512.png',
  'js/config.js', 'js/cloud.js', 'js/verses.js', 'js/us.js', 'js/together.js', 'js/mascot.js', 'js/install.js', 'js/nav.js', 'js/landing.js', 'js/plus.js',
  'vendor/supabase-2.119.2.js', 'vendor/three-0.170.0.module.js',
  'fonts/CormorantGaramond.woff2', 'fonts/CormorantGaramond-Italic.woff2', 'fonts/Manrope.woff2',
  'js/core.js', 'js/style.js', 'js/cutout.js', 'js/life.js', 'js/games.js', 'js/app.js'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => {
  // Only the app and its libraries are cached. Account data must never be.
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || (url.origin !== location.origin && url.hostname !== 'cdn.jsdelivr.net')) return;
  e.respondWith(fetch(e.request)
    .then(res => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return res;
    })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});

// Notifications from her partner (sent by the "notify" function in Supabase).
self.addEventListener('push', e => {
  let msg = {};
  try { msg = e.data ? e.data.json() : {}; } catch { msg = { body: e.data.text() }; }
  e.waitUntil(self.registration.showNotification(msg.title || 'Mulanga', {
    body: msg.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: msg.tag, data: { url: msg.url || '#us' },
  }));
});

// Tapping one opens the app on the right page.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const hash = e.notification.data?.url || '#us';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windows => {
    const open = windows.find(w => w.url.startsWith(self.registration.scope));
    if (open) { open.postMessage({ go: hash }); return open.focus(); }
    return clients.openWindow(new URL(hash, self.registration.scope).href);
  }));
});

// Remove copies saved by older versions of the app.
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('mulanga-') && k !== CACHE).map(k => caches.delete(k))))));
