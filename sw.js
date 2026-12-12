const CACHE = 'pricecheck-v27';
const CORE = ['./', './index.html', './manifest.json', './products1.json', './products2.json', './products3.json', './products4.json'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE).catch(()=>{})));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.map(k => {
      if (k !== CACHE) return caches.delete(k);
    })))
  );
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.url.includes('index.html') || e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
    return;
  }
  if (e.request.url.includes('products') && e.request.url.includes('.json')) {
    e.respondWith(
      caches.match(e.request).then(cached => {
        if (cached) {
          fetch(e.request).then(res => {
            if (res.ok) { let clone = res.clone(); caches.open(CACHE).then(c => c.put(e.request, clone)); }
          }).catch(()=>{});
          return cached;
        }
        return fetch(e.request).then(res => {
          if (res.ok) { let clone = res.clone(); caches.open(CACHE).then(c => c.put(e.request, clone)); }
          return res;
        });
      })
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request).catch(() => cached))
  );
});
