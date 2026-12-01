// Bem Lembrado - Service Worker para Notificações, Ações de Smartwatch e PWA Offline
const CACHE_NAME = 'bemlembrado-cache-v2';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/widget.html',
  '/watch.html',
  '/manifest.json',
  '/favicon.png',
  '/icon-192.png',
  '/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Estratégia Network-First para sempre obter dados e interface mais recentes, com fallback offline
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || event.request.url.includes('/api/')) {
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});

// Manipula o clique na notificação ou nos botões rápidos (Celular e Smartwatch)
self.addEventListener('notificationclick', (event) => {
  const notifData = event.notification.data || {};
  const itemId = notifData.itemId;
  event.notification.close();

  if (event.action === 'confirm_taken' && itemId) {
    event.waitUntil(
      fetch(`/api/items/${itemId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'concluido', confirmado_tomado: true })
      }).then(() =>
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
          for (const client of clientList) {
            client.postMessage({ type: 'REFRESH_ITEMS' });
          }
        })
      ).catch(() => {})
    );
    return;
  }

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('/');
      }
    })
  );
});

// Receptor para exibição direta de notificações via Service Worker
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
    const { title, options } = event.data;
    self.registration.showNotification(title, options);
  }
});
