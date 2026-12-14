// Offline režim: aplikace se uloží do mezipaměti a funguje bez internetu.
// Stránka: nejdřív síť (kvůli novým verzím), bez sítě z mezipaměti.
// Ostatní soubory: z mezipaměti a na pozadí se obnoví.
const VERZE = 'kubis-den-__VERZE__';
const ZAKLAD = ['./', './index.html', './manifest.webmanifest', './ikona.svg', './ikona-180.png', './ikona-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERZE).then((c) => c.addAll(ZAKLAD)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((k) => Promise.all(k.filter((x) => x !== VERZE).map((x) => caches.delete(x)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('/verze.json')) return; // vždy ze sítě, kvůli aktualizacím
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request)
        .then((r) => {
          const kopie = r.clone();
          caches.open(VERZE).then((c) => c.put('./index.html', kopie));
          return r;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }
  e.respondWith(
    caches.open(VERZE).then(async (c) => {
      const ulozene = await c.match(e.request);
      const sit = fetch(e.request)
        .then((r) => {
          if (r.ok) c.put(e.request, r.clone());
          return r;
        })
        .catch(() => ulozene);
      return ulozene || sit;
    })
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const cil = e.notification.data?.url || './';
  e.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((okna) => {
      if (okna[0]) return okna[0].focus().then((o) => o.navigate(cil));
      return self.clients.openWindow(cil);
    })
  );
});
