// Splidger service worker: lets the app open offline and shows reminder notifications when clicked.
// Bills are never stored here; they stay in the page's localStorage.
const CACHE = "splidger-v1";
const SHELL = ["/", "/workspace/", "/security/", "/icon-192.png"];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).catch(() => {}));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  // Only handle this site's own files; analytics and anything else goes straight to the network.
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  const immutable = url.pathname.startsWith("/_next/static/");
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      if (immutable) {
        const hit = await cache.match(request);
        if (hit) return hit;
      }
      try {
        const response = await fetch(request);
        if (response.ok) cache.put(request, response.clone());
        return response;
      } catch (error) {
        const hit = await cache.match(request);
        if (hit) return hit;
        if (request.mode === "navigate") {
          const page = await cache.match("/workspace/");
          if (page) return page;
        }
        throw error;
      }
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => new URL(client.url).pathname.startsWith("/workspace"));
      if (open) return open.focus();
      return self.clients.openWindow("/workspace/");
    }),
  );
});
