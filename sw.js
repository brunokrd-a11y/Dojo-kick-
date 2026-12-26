/* DOJO Kick: funciona sem rede. Os registos ficam no localStorage e nunca passam por aqui. */
const CACHE = 'dojo-kick-v1.26';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(new Request(u, {cache: 'reload'})).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('dojo-kick-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms)); }
/* no-cache: o GitHub Pages deixa o navegador guardar a página 10 minutos; sem isto, uma versão nova demorava a aparecer */
async function networkFirst(req) {
  const c = await caches.open(CACHE);
  try {
    const r = await Promise.race([fetch(req.url, {cache: 'no-cache', credentials: 'same-origin'}), timeout(4000)]);
    if (r && r.ok) c.put(req.mode === 'navigate' ? 'index.html' : req, r.clone());
    return r;
  } catch (err) {
    return (await c.match(req.mode === 'navigate' ? 'index.html' : req)) || (await c.match('./')) || Response.error();
  }
}
async function cacheFirst(req) {
  const c = await caches.open(CACHE), hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r && r.ok) c.put(req, r.clone());
  return r;
}
async function staleWhileRevalidate(req) {
  const c = await caches.open(CACHE), hit = await c.match(req);
  const net = fetch(req).then(r => { if (r && r.ok) c.put(req, r.clone()); return r; }).catch(() => hit);
  return hit || net;
}
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/')) e.respondWith(networkFirst(req));
  else if (url.pathname.includes('/mp/')) e.respondWith(cacheFirst(req));
  else e.respondWith(staleWhileRevalidate(req));
});
