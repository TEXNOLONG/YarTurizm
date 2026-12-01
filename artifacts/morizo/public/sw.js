const STATIC_CACHE = "yarturizm-static-v3";
const API_CACHE = "yarturizm-api-v3";

const PRECACHE_ASSETS = [
  "/",
  "/offline.html",
  "/favicon.svg",
  "/yaroslavl-coat.png",
];

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE_ASSETS).catch(() => {}))
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== STATIC_CACHE && k !== API_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const { request } = e;
  const url = new URL(request.url);

  if (request.method !== "GET") return;
  if (url.origin !== self.location.origin) return;

  // API: network-first, stale fallback
  if (url.pathname.startsWith("/api/")) {
    e.respondWith(
      fetch(request)
        .then((resp) => {
          if (resp.ok) {
            const clone = resp.clone();
            caches.open(API_CACHE).then((cache) => cache.put(request, clone));
          }
          return resp;
        })
        .catch(() =>
          caches.match(request).then(
            (cached) =>
              cached ||
              new Response(
                JSON.stringify({ error: "OFFLINE", message: "Нет соединения с сервером" }),
                { status: 503, headers: { "Content-Type": "application/json" } }
              )
          )
        )
    );
    return;
  }

  // Static assets: cache-first
  if (url.pathname.match(/\.(js|css|woff2?|ttf|otf|png|jpg|jpeg|svg|webp|ico|gif)$/)) {
    e.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((resp) => {
            if (resp.ok) {
              const clone = resp.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
            }
            return resp;
          })
      )
    );
    return;
  }

  // HTML navigation: network-first, offline fallback
  e.respondWith(
    fetch(request)
      .then((resp) => {
        if (resp.ok) {
          const clone = resp.clone();
          caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
        }
        return resp;
      })
      .catch(() =>
        caches
          .match(request)
          .then((c) => c || caches.match("/"))
          .then((c) => c || caches.match("/offline.html"))
          .then((c) => c || new Response("Офлайн", { status: 503 }))
      )
  );
});

self.addEventListener("push", (e) => {
  if (!e.data) return;
  let payload;
  try {
    payload = e.data.json();
  } catch {
    payload = { title: "ЯрТуризм", body: e.data.text() };
  }
  e.waitUntil(
    self.registration.showNotification(payload.title || "ЯрТуризм", {
      body: payload.body || "",
      icon: "/favicon.svg",
      badge: "/favicon.svg",
      tag: payload.tag || "yarturizm-notification",
      data: payload.url ? { url: payload.url } : undefined,
      vibrate: [100, 50, 100],
    })
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = e.notification.data?.url || "/";
  e.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      for (const win of wins) {
        if (win.url.includes(self.location.origin) && "focus" in win) {
          win.focus();
          win.navigate?.(url);
          return;
        }
      }
      clients.openWindow(url);
    })
  );
});

self.addEventListener("message", (e) => {
  if (e.data?.type === "SHOW_NOTIFICATION") {
    const { title, body, url, tag } = e.data;
    self.registration.showNotification(title || "ЯрТуризм", {
      body: body || "",
      icon: "/favicon.svg",
      tag: tag || "yarturizm",
      data: url ? { url } : undefined,
      vibrate: [100, 50, 100],
    });
  }
  if (e.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
