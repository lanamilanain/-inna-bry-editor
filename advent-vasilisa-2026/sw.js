const CACHE_NAME = "vasilisa-advent-2026-12-19-v10";
const APP_ROOT = new URL("./", self.location.href);

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("vasilisa-advent-") && key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.destination === "video" || request.destination === "audio") return;

  event.respondWith((async () => {
    try {
      const fresh = await fetch(request, { cache: "no-store" });
      if (fresh && fresh.ok && (request.mode === "navigate" || request.destination === "script" || request.destination === "style" || request.destination === "document")) {
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, fresh.clone());
      }
      return fresh;
    } catch (error) {
      const cached = await caches.match(request);
      if (cached) return cached;
      if (request.mode === "navigate") {
        const shell = await caches.match(new URL("./", APP_ROOT).href);
        if (shell) return shell;
      }
      throw error;
    }
  })());
});
