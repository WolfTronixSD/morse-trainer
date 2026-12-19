// Dit Dah Dojo service worker: works fully offline once opened.
const CACHE = "ditdahdojo-1.22.0";
const FILES = ["./", "index.html", "style.css?v=1.22.0", "morse.js?v=1.22.0", "dsp.js?v=1.22.0", "decoder.js?v=1.22.0", "lingo.js?v=1.22.0", "app.js?v=1.22.0", "copy.js?v=1.22.0", "qso.js?v=1.22.0", "games.js?v=1.22.0", "me.js?v=1.22.0", "viz.js?v=1.22.0", "sleep.js?v=1.22.0", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/logo-96.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("ditdahdojo-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  if (req.mode === "navigate") {
    // network first, but give up after 4 s on a weak signal; only a good page replaces the cached one
    const net = fetch(req).then((res) => {
      if (res.ok && !res.redirected && res.type === "basic") { const c = res.clone(); caches.open(CACHE).then((x) => x.put("./", c)); }
      return res;
    });
    const slow = new Promise((ok) => setTimeout(ok, 4000)).then(() => caches.match("./")).then((hit) => hit || net);
    e.respondWith(Promise.race([net.catch(() => caches.match("./")), slow]));
    return;
  }
  // cache first; refill on a miss (the hub's own worker may clear other caches on this site)
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok) { const c = res.clone(); caches.open(CACHE).then((x) => x.put(req, c)); }
    return res;
  })));
});
