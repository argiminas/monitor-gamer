/* monitor-gamer — guarda o app no aparelho para abrir sem internet.
   As listas de jogos ficam no cache "mg-dados", que o próprio app cuida (dados.js). */
const VERSAO = 'mg-v2';
const ARQUIVOS = ['./', 'index.html', 'style.css?v=2', 'dados.js?v=2', 'app.js?v=2', 'manifest.webmanifest', 'icones/icone-180.png', 'icones/icone-192.png', 'icones/icone-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => /^mg-v/.test(k) && k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/dados/')) return; // GitHub e capas: direto
  // rede primeiro (pega atualizações do app); sem internet, usa a cópia guardada
  e.respondWith(
    fetch(e.request.mode === 'navigate' ? e.request.url : e.request, { cache: 'no-cache' })
      .then((r) => { if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(VERSAO).then((c) => c.put(e.request, copia))); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))),
  );
});
