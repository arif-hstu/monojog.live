// Monojog service worker: only for the "Still there?" notification. It caches nothing.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    /* ignore */
  }
  if (d.kind !== "check") return;
  e.waitUntil(
    self.registration.showNotification(d.title || "আপনি আছেন তো? 👋", {
      body: d.body || "",
      tag: "mj-check",
      renotify: true,
      requireInteraction: true,
      icon: "/icon-192.png",
      badge: "/badge-72.png",
      vibrate: [200, 100, 200],
      actions: [{ action: "here", title: d.here || "আছি ✋" }],
      data: { room: typeof d.room === "string" && /^[a-z]+$/.test(d.room) ? d.room : "" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const answer = fetch("/api/here", { method: "POST", credentials: "same-origin" }).catch(() => {});
  // The "I'm here" button answers without leaving the app they are reading in.
  if (e.action === "here") {
    e.waitUntil(answer);
    return;
  }
  const room = e.notification.data && e.notification.data.room;
  e.waitUntil(
    Promise.all([
      answer,
      self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
        const open = list.find((c) => new URL(c.url).pathname.startsWith("/room/"));
        if (open) return open.focus();
        return self.clients.openWindow(room ? `/room/${room}` : "/");
      }),
    ]),
  );
});
