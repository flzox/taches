// Garde l'appli sur le téléphone pour qu'elle s'ouvre vite, même sans réseau.
const FILES = ["./","app-MKYWGM2A.js","chunk-65UREL3K.js","icone-192.png","icone-512.png","manifest-brume.webmanifest","manifest-lavande.webmanifest","manifest-noir.webmanifest","manifest-nuit.webmanifest","manifest-peche.webmanifest","manifest-perle.webmanifest","manifest-sauge.webmanifest","manifest.webmanifest","outfit.woff2","store-GBW3L2HL.js","style-YAQMFVPK.css"];
const CACHE = 'maison-' + "2edbb0ad5221";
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
