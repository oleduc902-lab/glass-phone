// Keeps a copy of the app on the phone so it opens without internet.
// The page itself is fetched fresh when online (so updates show up), the saved copy is the fallback;
// the other files have their version in their name, so a saved copy is always right.
const CACHE = "glass-v1";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["./", "manifest.webmanifest", "apple-touch-icon.png"])));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // Only this site's own files: Microsoft sign-in and OneDrive always go to the network.
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (req.mode === "navigate") {
    // The sign-in return carries ?code=…: never answer that from the saved copy's address.
    e.respondWith(
      fetch(req, { cache: "no-cache" }) // ask GitHub every time, so a new upload shows on the next open
        .then((r) => {
          if (r.ok) {
            const copy = r.clone(); // never keep an error page as the offline copy
            caches.open(CACHE).then((c) => c.put("./", copy));
          }
          return r;
        })
        .catch(() => caches.match("./")),
    );
    return;
  }
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((r) => {
          if (r.ok) {
            const copy = r.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return r;
        }),
    ),
  );
});
