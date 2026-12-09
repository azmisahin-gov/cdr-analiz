/* CDR Analiz service worker — uygulama kabuğunu önbelleğe alır, çevrimdışı çalışır.
   Not: Yalnızca aynı kaynak (self) varlıkları önbelleğe alır; veri ağı yoktur. */
const CACHE = "cdr-analiz-v32";

const ASSETS = [
  "./",
  "./index.html",
  "./version.js",
  "./version.json",
  "./styles.css",
  "./app.js",
  "./cdr-core.js",
  "./udf-export.js",
  "./pdf-export.js",
  "./cdr-worker.js",
  "./vendor/xlsx.full.min.js",
  "./vendor/exceljs.min.js",
  "./vendor/officecrypto.browser.js",
  "./vendor/pdf.min.js",
  "./vendor/pdf.worker.min.js",
  "./vendor/jspdf.umd.min.js",
  "./vendor/jspdf.plugin.autotable.min.js",
  "./vendor/pdf-fonts.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-180.png",
];

// Kurulumda HTTP önbelleğini atlayarak en güncel dosyaları çek.
const ASSETS_REQ = ASSETS.map((u) => new Request(u, { cache: "reload" }));

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS_REQ)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ includeUncontrolled: true }))
      .then((clients) => clients.forEach((c) => c.postMessage({ type: "SW_UPDATED", version: CACHE })))
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first: çevrimiçiyken her zaman güncel sürüm; çevrimdışıyken önbellek.
  event.respondWith(
    fetch(req, { cache: "no-cache" })
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        return res;
      })
      .catch(() =>
        caches.match(req).then((hit) => hit || (req.mode === "navigate" ? caches.match("./index.html") : undefined))
      )
  );
});
