// Notifications only. Never cache booking pages, API responses or customer data.
self.addEventListener("push", (event) => {
  if (!event.data) return;
  const { title, body, tag, url } = event.data.json();
  event.waitUntil(self.registration.showNotification(title, { body, tag, data: { url } }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = event.notification.data?.url || "/";
  const target = new URL(path, self.location.origin);
  if (target.origin !== self.location.origin) return;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const tab = windows.find((client) => new URL(client.url).pathname === target.pathname);
      if (!tab) return self.clients.openWindow(target.href);
      tab.postMessage({ type: "OPEN_ALERT", path: target.pathname, hash: target.hash });
      return tab.focus();
    })(),
  );
});
