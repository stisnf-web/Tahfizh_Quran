/* ============================================================
   Hifzhul Qur'an — Service Worker (PWA offline cache + notifikasi)
   Pasang file ini di folder yang SAMA dengan hifzhul-quran-setoran.html
   saat di-hosting (mis. GitHub Pages). Aplikasi akan otomatis
   mendaftarkan sw.js dan fitur notifikasi sistem menjadi aktif.
   PENTING: naikkan CACHE_NAME (v2→v3→v4 …) SETIAP rilis baru,
   agar semua perangkat yang sudah terpasang mengunduh versi terbaru.
   ============================================================ */
const CACHE_NAME = 'hifzh-quran-v5';
const ASSETS = [
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  'https://cdn.tailwindcss.com',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js',
  'https://cdn.jsdelivr.net/npm/html2pdf.js@0.10.1/dist/html2pdf.bundle.min.js',
  'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js',
  'https://fonts.googleapis.com/css2?family=Amiri+Quran&family=Inter:wght@300;400;500;600;700;800&family=Scheherazade+New:wght@400;700&display=swap',
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS).catch(() => {})));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  /* Halaman utama: network-first (data selalu segar), fallback cache saat offline */
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request)
        .then((r) => {
          const c = r.clone();
          caches.open(CACHE_NAME).then((x) => x.put(e.request, c));
          return r;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }
  /* Aset lain: cache-first lalu network + simpan */
  e.respondWith(
    caches.match(e.request).then((cached) => {
      const fetchPromise = fetch(e.request)
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200 && networkRes.type !== 'opaque') {
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((c) => c.put(e.request, clone));
          }
          return networkRes;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});

/* Klik notifikasi → fokuskan / buka aplikasi */
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) return c.focus();
      }
      return self.clients.openWindow('./');
    })
  );
});

/* Push dari server (siap pakai bila kelak ada backend VAPID) */
self.addEventListener('push', (e) => {
  let data = {};
  try {
    data = e.data ? e.data.json() : {};
  } catch (err) {
    data = { title: 'Hifzhul Qur\u2019an', body: e.data ? e.data.text() : '' };
  }
  e.waitUntil(
    self.registration.showNotification(data.title || 'Hifzhul Qur\u2019an', {
      body: data.body || '',
      icon: data.icon || '',
      tag: data.tag || 'push',
      lang: 'id',
    })
  );
});

/* Pesan dari halaman (mis. skipWaiting saat update) */
self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});
