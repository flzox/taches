// Garde l'appli sur le téléphone pour qu'elle s'ouvre vite, même sans réseau.
const FILES = ["./","app-BRCSICBW.js","avatar-bear.svg","avatar-cat.svg","avatar-chick.svg","avatar-dog.svg","avatar-fox.svg","avatar-frog.svg","avatar-hedgehog.svg","avatar-koala.svg","avatar-lion.svg","avatar-monkey.svg","avatar-mouse.svg","avatar-octopus.svg","avatar-owl.svg","avatar-panda.svg","avatar-penguin.svg","avatar-rabbit.svg","avatar-raccoon.svg","avatar-tiger.svg","avatar-unicorn.svg","avatar-wolf.svg","avatars-licence.txt","chunk-DHHY4FSF.js","icone-192.png","icone-512.png","manifest-brume.webmanifest","manifest-lavande.webmanifest","manifest-noir.webmanifest","manifest-nuit.webmanifest","manifest-peche.webmanifest","manifest-perle.webmanifest","manifest-sauge.webmanifest","manifest.webmanifest","more-icons-K5R3XRGB.js","outfit.woff2","store-WTTST6UQ.js","style-HRNYTUGR.css"];
const CACHE = 'maison-' + "955176c8d2e4";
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
