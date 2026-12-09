/* Tallaby seller dashboard service worker (ROADMAP.md F-06): push alerts, plus
 * an offline page for page loads (installable app / Android TWA). Only page
 * navigations are handled, and only when the network fails; nothing else is
 * cached, so online pages, API calls, JS and images load exactly as before.
 * Registered on every page by components/sw-register.client.tsx. */

const OFFLINE_CACHE = "offline-v1";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(OFFLINE_CACHE);
      await cache.add(new Request(OFFLINE_URL, { cache: "reload" }));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key.startsWith("offline-") && key !== OFFLINE_CACHE).map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    (async () => {
      try {
        return await fetch(event.request);
      } catch {
        const cached = await caches.match(OFFLINE_URL, { cacheName: OFFLINE_CACHE });
        return cached || Response.error();
      }
    })(),
  );
});

function text(value, max) {
  return typeof value === "string" ? value.slice(0, max) : "";
}

/** Same-origin dashboard URL only; anything else opens the home page. */
function safeUrl(value) {
  try {
    const url = new URL(typeof value === "string" ? value : "/", self.location.origin);
    return url.origin === self.location.origin ? url.href : new URL("/", self.location.origin).href;
  } catch {
    return new URL("/", self.location.origin).href;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The bell row id (seller_notifications uuid), or "" for anything else (the test push). */
function notificationId(value) {
  return typeof value === "string" && UUID.test(value) ? value : "";
}

/** The installed app's icon badge (unread count). Feature-detected; errors are ignored. */
async function setBadge(count) {
  if (typeof count !== "number" || !Number.isFinite(count)) return;
  const nav = self.navigator;
  try {
    if (count > 0 && nav && "setAppBadge" in nav) await nav.setAppBadge(Math.floor(count));
    else if (count <= 0 && nav && "clearAppBadge" in nav) await nav.clearAppBadge();
  } catch {
    // Not supported here, or the app isn't installed.
  }
}

/** Tells every open dashboard tab to refetch its bell (notification-bell.client.tsx). */
async function refreshBells() {
  try {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).origin === self.location.origin) client.postMessage({ type: "tallaby:bell-refresh" });
    }
  } catch {
    // No tabs to tell.
  }
}

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const lang = data.lang === "en" ? "en" : "ar";
  const title = text(data.title, 120) || (lang === "ar" ? "طلبي" : "Tallaby");
  const id = text(data.id, 64);
  // One system notification per bell row: the same event again replaces it, silently.
  const tag = text(data.tag, 64) || id;
  event.waitUntil(
    (async () => {
      await self.registration.showNotification(title, {
        body: text(data.body, 300),
        icon: "/icons/icon-192.png",
        // Android draws the badge from its alpha only: the app icon's own white "t" on transparent, never the full-colour icon (a white square).
        badge: "/icons/badge-t-96.png",
        tag: tag || undefined,
        renotify: false,
        lang,
        dir: data.dir === "ltr" ? "ltr" : "rtl",
        data: { url: safeUrl(data.url), id },
      });
      await Promise.all([refreshBells(), setBadge(data.unread)]);
    })(),
  );
});

/** Marks the clicked bell row read (cookie session). The page also reads ?n=, so failures are ignored. */
async function markClickedRead(id) {
  if (!id) return;
  try {
    const response = await fetch("/api/notifications/read", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ids: [id] }),
    });
    if (!response.ok) return;
    const result = await response.json();
    await setBadge(result && result.unreadCount);
  } catch {
    // Offline or signed out.
  }
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const target = safeUrl(data.url);
  const id = notificationId(data.id);
  const open = async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).origin !== self.location.origin) continue;
      await client.focus();
      if ("navigate" in client) {
        try {
          await client.navigate(target);
        } catch {
          // An uncontrolled tab can't be navigated; open a new one instead.
          await self.clients.openWindow(target);
        }
      }
      return;
    }
    await self.clients.openWindow(target);
  };
  event.waitUntil(
    (async () => {
      // Focus right away (inside the click's activation window); the read call runs alongside.
      await Promise.all([open().catch(() => undefined), markClickedRead(id)]);
      await refreshBells();
    })(),
  );
});

/** From dashboard tabs: close notifications already read in the bell, and keep the icon badge in step. */
self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;
  if (data.type === "tallaby:close-notifications") {
    const ids = Array.isArray(data.ids) ? data.ids.filter((value) => typeof value === "string") : null;
    event.waitUntil(
      (async () => {
        try {
          const shown = await self.registration.getNotifications();
          for (const notification of shown) {
            const id = (notification.data && notification.data.id) || notification.tag;
            if (!ids || ids.includes(id)) notification.close();
          }
        } catch {
          // Nothing shown.
        }
      })(),
    );
  } else if (data.type === "tallaby:badge") {
    event.waitUntil(setBadge(data.count));
  }
});
