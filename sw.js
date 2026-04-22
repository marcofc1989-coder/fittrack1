const CACHE = 'fittrack-v1';
const ASSETS = [
  './', './index.html', './manifest.json',
  './icons/icon-72x72.png',   './icons/icon-96x96.png',
  './icons/icon-128x128.png', './icons/icon-144x144.png',
  './icons/icon-152x152.png', './icons/icon-192x192.png',
  './icons/icon-384x384.png', './icons/icon-512x512.png',
];

// ── Install: cache all assets ──
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

// ── Activate: remove old caches ──
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// ── Fetch: cache-first for assets, network-first for data ──
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (!e.request.url.startsWith(self.location.origin)) return;

  e.respondWith(
    caches.match(e.request).then(cached => {
      const network = fetch(e.request).then(res => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      });
      // Return cached immediately, update in background
      return cached || network;
    })
  );
});

// ── Background Sync for watch data ──
self.addEventListener('sync', e => {
  if (e.tag === 'watch-sync') {
    e.waitUntil(
      self.clients.matchAll().then(clients =>
        clients.forEach(c => c.postMessage({ type: 'BG_SYNC_WATCH' }))
      )
    );
  }
});

// ── Push notifications (workout reminders) ──
self.addEventListener('push', e => {
  if (!e.data) return;
  const d = e.data.json();
  e.waitUntil(
    self.registration.showNotification(d.title || 'FitTrack Pro', {
      body:  d.body  || 'Tienes un entrenamiento pendiente',
      icon:  './icons/icon-192x192.png',
      badge: './icons/icon-72x72.png',
      tag:   d.tag   || 'fittrack',
      renotify: true,
      data:  d.data  || {},
      actions: [
        { action: 'open',    title: 'Abrir app' },
        { action: 'dismiss', title: 'Ignorar'   }
      ]
    })
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  if (e.action === 'open' || !e.action) {
    e.waitUntil(
      self.clients.matchAll({ type: 'window' }).then(clients => {
        if (clients.length) return clients[0].focus();
        return self.clients.openWindow('./index.html');
      })
    );
  }
});
