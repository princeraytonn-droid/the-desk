// The Desk app: shows notifications, opens the right story, and says so when there is no internet.
const CACHE = "desk-offline-1";
self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.add("/app/offline.html")));
});
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(() => caches.match("/app/offline.html")));
});

self.addEventListener("push", (e) => {
  let m = {};
  try { m = e.data.json(); } catch {}
  const jobs = [
    self.registration.showNotification(m.title || "The Desk", {
      body: m.body || "", tag: m.tag, renotify: Boolean(m.tag) && !m.quiet, silent: Boolean(m.quiet),
      icon: "/app/icon-192.png", badge: "/app/badge.png", data: { url: m.url || "/admin" },
    }),
  ];
  if (typeof m.waiting === "number" && self.navigator.setAppBadge) jobs.push(self.navigator.setAppBadge(m.waiting).catch(() => {}));
  e.waitUntil(Promise.all(jobs));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  let url = new URL(e.notification.data?.url || "/admin", self.location.origin);
  if (url.origin !== self.location.origin) url = new URL("/admin", self.location.origin);
  // Always a fresh window, so a half-written story in an open one is never replaced
  e.waitUntil(self.clients.openWindow(url.href));
});
