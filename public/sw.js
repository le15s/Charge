/* Charge service worker: installable app + keeps working on a bad or missing connection.
   - Pages of the app: network first (always fresh when there is a signal). Without a signal, or when the signal is so slow that it hangs,
     the copy from the last visit is used. A page that was never visited shows the offline page.
   - Static files, fonts, exercise photos: cache first.
   - Only GET requests are handled. Saving a workout is not done here: the page keeps changes in its own queue (src/lib/offline-queue.ts)
     and sends them when the connection is back.
   Copies of pages are removed on log out (the page deletes the "pages" cache). */
const VERSION = "charge-v2";
const STATIC = `${VERSION}-static`;
const IMAGES = `${VERSION}-images`;
const PAGES = `${VERSION}-pages`;
const MAX_PAGES = 40;
const SLOW_MS = 5000;
/* the signed-in part of the app: only these pages are kept for offline use (never sign-in, sign-up or share pages) */
const APP_PAGE = /^\/(dashboard|workouts?|history|exercises|food|stock|body|programs|plan|gyms|community|more|settings)(\/|$)/;
const WARM = ["/dashboard", "/workouts", "/history"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(STATIC).then((c) => c.addAll(["/offline.html", "/icons/icon-192.png"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const keyOf = (url) => new Request(url.origin + url.pathname);
const cacheable = (url) => APP_PAGE.test(url.pathname);

async function keep(url, res) {
  if (!res.ok || res.redirected || !cacheable(url)) return;
  const c = await caches.open(PAGES);
  await c.put(keyOf(url), res.clone());
  const keys = await c.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_PAGES))) await c.delete(k);
}
const offlinePage = async () => (await caches.match("/offline.html")) || Response.error();

async function page(e, req) {
  const url = new URL(req.url);
  const cached = cacheable(url) ? await (await caches.open(PAGES)).match(keyOf(url)) : undefined;
  /* the copy is written in the background: the page is never held up by it, and a full storage never breaks the page */
  const net = fetch(req).then((res) => { e.waitUntil(keep(url, res.clone()).catch(() => {})); return res; });
  if (!cached) { try { return await net; } catch { return offlinePage(); } }
  try {
    const res = await Promise.race([net, new Promise((r) => setTimeout(() => r(null), SLOW_MS))]);
    if (res) return res;
    e.waitUntil(net.catch(() => {}));
    return cached;
  } catch { return cached; }
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.hostname === "raw.githubusercontent.com" && url.pathname.includes("/free-exercise-db/")) {
    e.respondWith(caches.open(IMAGES).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      try { const res = await fetch(req); if (res.ok || res.type === "opaque") c.put(req, res.clone()); return res; } catch { return Response.error(); }
    }));
    return;
  }
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (req.mode === "navigate") { e.respondWith(page(e, req)); return; }
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/images/")) {
    e.respondWith(caches.open(STATIC).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req); if (res.ok) c.put(req, res.clone()); return res;
    }));
  }
});

/* The page asks, once per visit while online, to keep the main pages for offline use. */
self.addEventListener("message", (e) => {
  if (!e.data || e.data.type !== "warm") return;
  e.waitUntil(Promise.all([...WARM, ...(Array.isArray(e.data.paths) ? e.data.paths.filter((p) => typeof p === "string" && APP_PAGE.test(p)) : [])].map(async (p) => {
    try {
      const url = new URL(p, self.location.origin);
      const res = await fetch(url, { credentials: "same-origin", headers: { accept: "text/html" } });
      await keep(url, res);
    } catch { /* offline: nothing to warm */ }
  })));
});
