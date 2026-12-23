self.__V = "1798039673804";
self.__FILES = ["./assets/barlow-condensed-latin-600-normal-DepVgxBB.woff2","./assets/barlow-condensed-latin-700-normal-v1xN8_Wq.woff2","./assets/barlow-condensed-latin-ext-600-normal-18ESti3H.woff2","./assets/barlow-condensed-latin-ext-700-normal-CwuXbfVR.woff2","./assets/barlow-condensed-vietnamese-600-normal-A5AYRdjN.woff2","./assets/barlow-condensed-vietnamese-700-normal-DYeBwlKR.woff2","./assets/barlow-latin-400-normal-qiz4-Cze.woff2","./assets/barlow-latin-600-normal-DILqtrty.woff2","./assets/barlow-latin-ext-400-normal-HxX4XjxC.woff2","./assets/barlow-latin-ext-600-normal-B8NK_A3D.woff2","./assets/barlow-vietnamese-400-normal-Dpl4UHAZ.woff2","./assets/barlow-vietnamese-600-normal-DcjprdFV.woff2","./assets/esm-BAnKDppz.js","./assets/esm-dVilENF4.js","./assets/index-CxtE_vQH.js","./assets/index-don-DQrd.css","./assets/saveApp-5ZtrvwBh.js","./assets/saveWeb-jXtmkZI7.js","./assets/transformers.web-DwukhYTm.js","./assets/web-BwcixxtQ.js","./assets/web-CyPfXElJ.js","./assets/web-DILKRqTT.js","./manifest.webmanifest","./icon.svg"];
// Keeps the app working without internet. Built files have unique names, so saved copies never go stale.
const C = "gym-guide-" + self.__V;
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(C).then((c) => c.addAll(["./", ...self.__FILES]))); });
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("gym-guide-") && k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const r = e.request; if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  const keep = (x) => { if (x.ok) { const y = x.clone(); caches.open(C).then((c) => c.put(r, y)); } return x; };
  e.respondWith(r.mode === "navigate" ? fetch(r).then(keep).catch(() => caches.match("./", { ignoreVary: true })) : caches.match(r, { ignoreVary: true }).then((h) => h || fetch(r).then(keep)));
});
