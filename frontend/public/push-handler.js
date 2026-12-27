// Phone notification bar support. This file is loaded by service-worker.js
// (one line: importScripts("/push-handler.js");)

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: "IFMG", body: event.data ? event.data.text() : "" };
  }

  const title = data.title || "IFMG";
  const options = {
    body:     data.body || "",
    icon:     "/logo192.png",
    badge:    "/logo192.png",
    tag:      data.tag || "ifmg",
    renotify: true,
    vibrate:  [120, 60, 120],
    data:     { url: data.url || "/" },
  };

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      // If the app is open and on screen, the app shows its own pop-up instead
      if (list.some((c) => c.visibilityState === "visible")) return undefined;
      return self.registration.showNotification(title, options);
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ("focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
      return undefined;
    })
  );
});