// Service worker: guarda los archivos propios para que la app del conductor abra sin conexión.
// No intercepta Supabase ni ningún otro origen.
var VERSION = "sgsst-v18";
var ARCHIVOS = [
  "./", "./index.html", "./app.css", "./config.js", "./dos-pasos.js", "./iconos.svg", "./icono.svg", "./icono-192.png", "./icono-512.png", "./manifest.webmanifest", "./vendor/supabase.js",
  "./conductor/", "./conductor/index.html", "./conductor/conductor.js", "./conductor/conductor.css"
];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return Promise.all(ARCHIVOS.map(function (u) { return c.add(u).catch(function () {}); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
// Archivos propios: primero la red (para tener siempre la versión nueva) y, si no hay red, la copia guardada.
self.addEventListener("fetch", function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(r).then(function (res) {
    if (res.ok) { var copia = res.clone(); caches.open(VERSION).then(function (c) { c.put(r, copia); }); }
    return res;
  }).catch(function () { return caches.match(r, { ignoreSearch: true }).then(function (m) { return m || (r.mode === "navigate" ? caches.match("./conductor/") : Response.error()); }); }));
});
