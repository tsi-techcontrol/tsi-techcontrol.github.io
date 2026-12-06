/* Modo sin conexión. Primero intenta la red (para recibir cambios); sin red usa la copia.
   Al cambiar la lista de archivos, subir CACHE_NAME. */
const CACHE_NAME = 'tsi-techcontrol-v24';
const ASSETS = [
  './', 'index.html', 'manifest.json', 'css/estilos.css', 'css/futuro.css',
  'js/logica.js', 'js/catalogo.js', 'js/excel.js', 'js/qr.js', 'js/solicitudes.js', 'js/cifrado.js', 'js/db.js', 'js/datos.js', 'js/respaldo.js', 'js/ui.js', 'js/pdf.js', 'js/app.js',
  'js/sync.js', 'js/drive.js', 'js/seguridad.js', 'js/nube.js', 'js/vistas/seguridad.js',
  'js/vistas/inicio.js', 'js/vistas/recepcion.js', 'js/vistas/orden.js', 'js/vistas/otras.js',
  'vendor/jspdf.umd.min.js', 'vendor/jspdf.plugin.autotable.min.js',
  'img/icon-192.png', 'img/icon-512.png', 'img/logo-tsi.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((l) => Promise.all(l.filter((k) => /^tsi-(taller|techcontrol)-/.test(k) && k !== CACHE_NAME).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => {
    if (r.ok) { const copia = r.clone(); caches.open(CACHE_NAME).then((c) => c.put(e.request, copia)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
