/* Swallow missing audio 404s so the pitch page stays quiet until MP3s land.
   Successful files pass straight through and are never cached. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (!url.pathname.includes('/audio/')) return;
  event.respondWith((async () => {
    try {
      const res = await fetch(event.request);
      if (res && res.ok) return res;
    } catch (e) { /* offline or blocked */ }
    return new Response(null, { status: 204, headers: { 'X-Audio-Missing': '1' } });
  })());
});
