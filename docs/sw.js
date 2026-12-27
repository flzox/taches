// Garde l'appli sur le téléphone pour qu'elle s'ouvre vite, même sans réseau.
const FILES = ["./","app-5JFHWYEH.js","chunk-M2LAKZSQ.js","icone-192.png","icone-512.png","manifest-brume.webmanifest","manifest-peche.webmanifest","manifest-sauge.webmanifest","manifest.webmanifest","outfit.woff2","store-NO5MKQPC.js","style-D5AN4LFI.css"];
const CACHE = 'maison-' + "78c530ecfd60";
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
