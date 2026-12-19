// Hält die App-Dateien offline bereit. Immer zuerst aus dem Netz laden, damit Updates sofort ankommen.
const C = "core-vertrag-v2";
const FILES = ["./", "index.html", "style.css", "app.js", "config.js", "agb.html", "logo.jpg", "vertrag-vorlage.pdf",
  "vendor/pdf-lib.min.js", "vendor/msal-browser.min.js", "icon-192.png", "icon-512.png", "manifest.webmanifest"];
self.addEventListener("install", e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
