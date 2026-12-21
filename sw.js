/* Service worker de l'Atelier des Potions.
   Stratégie « réseau d'abord » : à chaque ouverture, l'appli charge la dernière version
   publiée sur le site ; le cache ne sert que hors connexion. */
const CACHE = "atelier-potions";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    // Supprime les anciens caches éventuels
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    try {
      // "no-cache" : redemande toujours au serveur (évite les 10 min de cache de GitHub Pages)
      const res = await fetch(req, { cache: "no-cache" });
      if (res.ok) {
        const cache = await caches.open(CACHE);
        cache.put(req, res.clone());
      }
      return res;
    } catch (e) {
      const hit = await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === "navigate") { const home = await caches.match("./index.html") || await caches.match("./"); if (home) return home; }
      throw e;
    }
  })());
});
