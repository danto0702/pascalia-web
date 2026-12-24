// PascalPDF: permite instalarla como app, abrir PDF desde el sistema y recibir archivos compartidos (Android).
// La app se carga siempre de la red (cambia seguido); sin conexión se muestra la última copia guardada.
const VERSION = 'pascalpdf-v1';
const COMPARTIDO = 'pascalpdf-compartido';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('pascalpdf-') && k !== VERSION && k !== COMPARTIDO).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // Archivo compartido desde otra app: se guarda un momento y se abre PascalPDF
  if (e.request.method === 'POST' && url.pathname === '/PascalPDF_Studio/compartir') {
    e.respondWith((async () => {
      try {
        const form = await e.request.formData();
        const file = form.get('archivo');
        if (file) {
          const c = await caches.open(COMPARTIDO);
          await c.put('/PascalPDF_Studio/_compartido', new Response(file, {
            headers: { 'Content-Type': file.type || 'application/pdf', 'X-Nombre': encodeURIComponent(file.name || 'Documento.pdf') }
          }));
        }
      } catch (err) { /* sin archivo */ }
      return Response.redirect('/PascalPDF_Studio/?compartido=1', 303);
    })());
    return;
  }
  if (e.request.method !== 'GET' || e.request.mode !== 'navigate' || !url.pathname.startsWith('/PascalPDF_Studio/')) return;
  if (url.pathname !== '/PascalPDF_Studio/' && url.pathname !== '/PascalPDF_Studio/index.html') return;
  e.respondWith(fetch(e.request).then(r => {
    const copia = r.clone();
    caches.open(VERSION).then(c => c.put('/PascalPDF_Studio/', copia));
    return r;
  }).catch(() => caches.match('/PascalPDF_Studio/')));
});
