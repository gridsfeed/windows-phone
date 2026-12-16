/* Windows Phone - service worker de la PWA (RAIZ, junto a index.html).
   Este archivo TIENE que vivir en la raiz, al lado de index.html:
   un service worker solo controla las paginas de su propia carpeta
   y las de abajo. Cuando vivia en assets/sw.js su alcance era
   assets/, nunca controlaba index.html y Chrome en Android no
   ofrecia instalar la app (ni desde el boton ni desde el menu).
   Con el SW en la raiz el alcance es ./ y Chrome si ofrece
   "Instalar app" / beforeinstallprompt.

   Estrategia segura: la pagina va primero a la red (siempre la
   version nueva) y solo cae a la copia guardada si no hay
   conexion. Los iconos de la interfaz van embebidos en el HTML
   como data URI, asi que este SW no los toca nunca. */
const CACHE = 'windows-phone-v4';
const CORE = [
  './index.html',
  './manifest.webmanifest',
  './assets/pwa-icon-192.png',
  './assets/pwa-icon-512.png',
  './assets/pwa-icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.allSettled(CORE.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  /* Navegacion (abrir la app): red primero, copia guardada si no hay red. */
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put('./index.html', copy));
        }
        return res;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }

  /* Solo los archivos de la PWA se sirven de la copia guardada;
     todo lo demas (iconos, fondos) va directo a la red. */
  const name = url.pathname.split('/').pop();
  const cacheable = CORE.some((u) => u.split('/').pop() === name);
  if (!cacheable) return;
  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(req, copy));
      }
      return res;
    }))
  );
});
