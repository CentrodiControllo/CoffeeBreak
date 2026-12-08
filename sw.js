// CoffeeBreak - service worker
// E' il pezzo che resta attivo in background: tiene l'app disponibile
// e (piu' avanti) riceve le notifiche anche quando l'app e' chiusa.

importScripts("ordini.js");

const CACHE = "coffeebreak-v5";
const FILE = ["./", "index.html", "manifest.json", "ordini.js", "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILE)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((chiavi) =>
      Promise.all(chiavi.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Prima la rete, se manca la rete usa la copia salvata
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        const copia = r.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copia));
        return r;
      })
      .catch(() => caches.match(e.request))
  );
});

// Arriva una notifica dal servizio (la useremo nella tappa 3)
self.addEventListener("push", (e) => {
  let dati = {};
  try {
    const grezzo = e.data ? e.data.json() : {};
    // Firebase mette il testo dentro "data" o "notification"
    dati = grezzo.data || grezzo.notification || grezzo;
  } catch (err) { dati = { body: e.data && e.data.text() }; }
  const titolo = dati.title || "CoffeeBreak";
  const testo = dati.body || "Qualcuno vuole un caffe'!";
  e.waitUntil(
    Promise.all([
      self.registration.showNotification(titolo, {
        body: testo,
        icon: "icons/icon-192.png",
        badge: "icons/icon-192.png",
        tag: "caffe",
        renotify: true,
      }),
      // salva l'ordine e avvisa la pagina, se e' aperta, di aggiornarsi
      Ordini.aggiungi(testo, titolo).then(() => {
        try { new BroadcastChannel("coffeebreak").postMessage("nuovo"); } catch (err) {}
      }).catch(() => {}),
    ])
  );
});

// Tocco sulla notifica: apre l'app
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((lista) => {
      for (const c of lista) { if ("focus" in c) return c.focus(); }
      return clients.openWindow("./");
    })
  );
});
