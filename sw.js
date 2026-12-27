// Gỡ service worker cũ của ExamSmart ở thư mục gốc (bản cũ đã chuyển sang v03/).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('examsmart-v0')) { if (k !== 'examsmart-v0441-archive') await caches.delete(k); }
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url);
})()));
