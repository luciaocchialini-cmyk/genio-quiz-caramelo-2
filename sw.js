// Busca primeiro na internet (para pegar atualizações) e usa a cópia guardada quando está sem conexão.
const CACHE = 'genio-quiz-caramelo-2-v4';
const ARQUIVOS = ['./', 'perguntas.js', 'ingles.js', 'jogo.js', 'caramelo.png', 'caramelo-troll.png', 'desenhos.js', 'fontes/caramelo-paint.woff2', 'manifest.webmanifest', 'icons/caramelo-quiz-2-192.png',
  'fontes/patrick-hand-latin-400-normal.woff2'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const k = r.clone(); caches.open(CACHE).then(c => c.put(e.request, k)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
