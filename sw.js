/* Range service worker — precaches the app shell so everything works offline.
 * Bump CACHE when you change index.html so installed copies update. */
const CACHE = 'range-v3';
const ASSETS = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png',
  'img/ankle_cars-0.jpg','img/ankle_cars-1.jpg','img/butterfly-0.jpg','img/butterfly-1.jpg','img/calf_wall-0.jpg','img/calf_wall-1.jpg','img/cat_cow-0.jpg','img/cat_cow-1.jpg','img/childs_pose-0.jpg','img/childs_pose-1.jpg','img/cross_body-0.jpg','img/cross_body-1.jpg','img/dead_bug-0.jpg','img/dead_bug-1.jpg','img/doorway_chest-0.jpg','img/doorway_chest-1.jpg','img/fig4_supine-0.jpg','img/fig4_supine-1.jpg','img/foam_calf-0.jpg','img/foam_calf-1.jpg','img/foam_foot-0.jpg','img/foam_foot-1.jpg','img/foam_glute-0.jpg','img/foam_glute-1.jpg','img/foam_hams-0.jpg','img/foam_hams-1.jpg','img/foam_lat-0.jpg','img/foam_lat-1.jpg','img/foam_quad-0.jpg','img/foam_quad-1.jpg','img/glute_bridge-0.jpg','img/glute_bridge-1.jpg','img/ham_supine-0.jpg','img/ham_supine-1.jpg','img/hipflex_hk-0.jpg','img/hipflex_hk-1.jpg','img/inchworm-0.jpg','img/inchworm-1.jpg','img/knees_chest-0.jpg','img/knees_chest-1.jpg','img/leg_swing_f-0.jpg','img/leg_swing_f-1.jpg','img/neck_side-0.jpg','img/neck_side-1.jpg','img/pelvic_tilt-0.jpg','img/pelvic_tilt-1.jpg','img/quad_stand-0.jpg','img/quad_stand-1.jpg','img/side_abd-0.jpg','img/side_abd-1.jpg','img/soleus_wall-0.jpg','img/soleus_wall-1.jpg','img/wgs-0.jpg','img/wgs-1.jpg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// Network-first so updates reach installed copies; cache is the offline fallback.
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  e.respondWith(fetch(req).then(res => { if (res.ok && new URL(req.url).origin === location.origin) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); } return res; })
    .catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
