// Service worker: deixa o app abrir sem internet.
// O Firestore guarda os dados offline sozinho (IndexedDB); aqui só cacheamos o app.
const VERSION = 'mamadas-v2-19';
const SHELL = ['./', 'index.html', 'privacidade.html', 'privacy.html', 'who-growth.json', 'app.css', 'manifest.webmanifest', 'manifest-en.webmanifest', '/__/firebase/init.json',
  'js/main.js', 'js/boot.js', 'js/i18n.js', 'js/lang/pt.js', 'js/lang/en.js', 'js/units.js', 'js/firebase.js', 'js/util.js', 'js/ui.js', 'js/state.js', 'js/online.js', 'js/session.js',
  'js/family.js', 'js/invites.js', 'js/members.js', 'js/feeds.js', 'js/settings.js', 'js/shell.js', 'js/growth.js', 'js/charts.js', 'js/feedback.js', 'js/releases.js', 'js/news.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION)
    .then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const networkFirst = (req, key) => fetch(req).then(r => {
  if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(key || req, copy)); }
  return r;
}).catch(() => caches.match(key || req));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === location.origin;

  if (same && url.pathname.startsWith('/__/auth/')) return;           // login: nunca cachear
  if (same && url.pathname === '/__/firebase/init.json') { e.respondWith(networkFirst(req)); return; }
  // Navegação: a página pedida, ou o app (inclusive com ?convite=); sem internet, a cópia guardada.
  if (req.mode === 'navigate') {
    const page = url.pathname.endsWith('/privacidade.html') ? 'privacidade.html' : url.pathname.endsWith('/privacy.html') ? 'privacy.html' : 'index.html';
    e.respondWith(networkFirst(req, page)); return;
  }

  // Arquivos do próprio app (app.css, js/…): rede primeiro, para a página e os módulos serem sempre
  // da mesma versão; sem internet, a cópia guardada. Ícones e as tabelas da OMS (who-growth.json, trocadas a cada
  // VERSION na instalação) não mudam: cache primeiro.
  if (same && !url.pathname.startsWith('/icons/') && url.pathname !== '/who-growth.json') { e.respondWith(networkFirst(req)); return; }

  // SDK do Firebase (URL com versão fixa), fontes, ícones e tabelas da OMS: cache primeiro.
  const cacheable = same || url.hostname === 'www.gstatic.com' || url.hostname === 'fonts.gstatic.com'
    || url.hostname === 'fonts.googleapis.com';
  if (!cacheable) return;                                               // Firestore/Auth: direto na rede
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return r;
  })));
});
