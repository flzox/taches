// Garde l'appli sur le téléphone pour qu'elle s'ouvre vite, même sans réseau.
const FILES = ["./","app-FIQ4GTUL.js","chunk-Y7EZIJST.js","icone-192.png","icone-512.png","manifest.webmanifest","outfit.woff2","store-KEIRIT4S.js","style-IJEI7XHW.css"];
const CACHE = 'maison-' + "45768f0549de";
self.addEventListener('install', (ev) => ev.waitUntil(
  caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (ev) => ev.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('maison-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim())));
self.addEventListener('fetch', (ev) => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== 'GET' || url.origin !== location.origin) return;
  const key = ev.request.mode === 'navigate' ? './' : ev.request;
  ev.respondWith(caches.open(CACHE).then((c) => c.match(key)).then((hit) => hit || fetch(ev.request)));
});
