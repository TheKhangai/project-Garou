// Network first, so updates arrive by themselves. After 2 s without an answer the cached copy opens instead (weak signal in the gym).
const CACHE = 'garou-v24', WAIT = 2000;
const FILES = ['./', 'index.html', 'style.css', 'ui.js', 'engine.js', 'records.js', 'store.js', 'coach.js', 'rise.js', 'passkey.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png', 'chevron.svg', 'art/howl.webp', 'art/alpha.webp', 'art/calm.webp', 'fonts/fira-xcond-800.woff2'];
let slowUntil = 0; // once one file was too slow, the next ones do not wait 2 s each

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE)
  .then(c => Promise.allSettled(FILES.map(f => c.add(new Request(f, { cache: 'reload' }))))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('garou') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const cached = caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }));
  const network = fetch(e.request).then(async r => {
    if (r.ok) { const copy = r.clone(); await caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {}); }
    return r;
  });
  e.waitUntil(network.catch(() => {}));
  e.respondWith((async () => {
    const copy = await cached;
    if (!copy) return network;
    const late = new Promise(done => setTimeout(done, Date.now() < slowUntil ? 0 : WAIT, null));
    const r = await Promise.race([network.catch(() => null), late]);
    if (!r) slowUntil = Date.now() + 10000;
    return r?.ok ? r : copy;
  })());
});

self.addEventListener('push', e => { // iOS cancels a subscription that stays silent, so something is always shown
  let m = {}; try { m = e.data.json(); } catch { /* unreadable */ }
  e.waitUntil(self.registration.showNotification(m.title || 'FF2FF', { body: m.body || '', tag: m.tag || 'ff2ff', icon: 'icon-180.png' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l[0] ? l[0].focus() : self.clients.openWindow('./')));
});
