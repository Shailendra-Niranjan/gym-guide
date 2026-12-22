// Keeps the app working without internet. Built files have unique names, so saved copies never go stale.
const C = "gym-guide-" + self.__V;
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(C).then((c) => c.addAll(["./", ...self.__FILES]))); });
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("gym-guide-") && k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const r = e.request; if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  const keep = (x) => { if (x.ok) { const y = x.clone(); caches.open(C).then((c) => c.put(r, y)); } return x; };
  e.respondWith(r.mode === "navigate" ? fetch(r).then(keep).catch(() => caches.match("./", { ignoreVary: true })) : caches.match(r, { ignoreVary: true }).then((h) => h || fetch(r).then(keep)));
});
