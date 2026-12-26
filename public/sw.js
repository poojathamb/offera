const CACHE_NAME = "offera-offline-v1";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(["/offline.html", "/icon.svg"]))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("offera-") && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || request.mode !== "navigate" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  event.respondWith(
    fetch(request).catch(async () => (await caches.match("/offline.html")) || Response.error())
  );
});

self.addEventListener("push", event => {
  if (!event.data) return;
  const { title, body, offerId } = event.data.json();
  if (!Number.isSafeInteger(offerId) || offerId <= 0) return;
  event.waitUntil(self.registration.showNotification(title, {
    body, icon: "/offera-mark.png", tag: "offera-offer-" + offerId, data: { offerId },
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const id = event.notification.data?.offerId;
  if (Number.isSafeInteger(id) && id > 0) event.waitUntil(self.clients.openWindow("/offer/" + id));
});
