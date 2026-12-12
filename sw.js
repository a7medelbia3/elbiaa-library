const CACHE = 'qaisser-v20';
const SHELL = ['./', './index.html', './assets/style.css', './assets/fonts.css', './assets/fonts/ibm-plex-sans-arabic-400-ar.woff2', './assets/fonts/ibm-plex-sans-arabic-400-lat.woff2', './assets/fonts/ibm-plex-sans-arabic-600-ar.woff2', './assets/fonts/zain-800-ar.woff2', './assets/fonts/zain-900-ar.woff2', './assets/img/teacher.jpg', './assets/img/teacher-avatar.jpg', './assets/subjects.js', './assets/app.js', './manifest.webmanifest', './icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png', './assets/pdfviewer.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // ملفات الـ PDF وطلبات الـ Range ممنوع الـ SW يلمسها خالص: لا كاش ولا اعتراض — بتروح للشبكة مباشرة
  if (/\.pdf($|\?)/i.test(url.pathname) || req.headers.get('range')) return;
  if (url.origin !== location.origin) return;
  // لوحة التحكم دايمًا من الشبكة (من غير كاش) عشان التحديثات تبان فورًا
  if (/admin\.html$|\/assets\/admin\./.test(url.pathname)) return;
  if (/\.pdf$/i.test(url.pathname)) return;
  /* فهرس التحميل السريع وملفات الصفوف: الرابط فيه نسخة (?v=) فالملف ثابت — كاش أول */
  if (/\/data\//.test(url.pathname)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
      if (r.ok) caches.open(CACHE).then(c => c.put(req, r.clone()));
      return r;
    }).catch(() => caches.match(req))));
    return;
  }
  if (/library\.json$/.test(url.pathname) && url.search.indexOf('v=') >= 0) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
      if (r.ok) caches.open(CACHE).then(c => c.put(req, r.clone()));
      return r;
    })).catch(() => fetch(req)));
    return;
  }
  if (/library\.json$/.test(url.pathname)) {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(r => { caches.open(CACHE).then(c => c.put(req, r.clone())); return r; })
      .catch(() => caches.match(req)));
    return;
  }
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(r => {
      // خزّن الصفحة الرئيسية بس — مش أي صفحة تانية (زي admin.html)
      if (/(\/|\.html)$/.test(url.pathname) && !/admin\.html$/.test(url.pathname)) {
        caches.open(CACHE).then(c => c.put('./index.html', r.clone()));
      }
      return r;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  // مكتبة PDF.js ثابتة: من الكاش أول. باقي ملفات الموقع: من الشبكة أول عشان التحديثات تبان، والكاش للأوفلاين
  if (/\/vendor\//.test(url.pathname)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
      if (r.ok) caches.open(CACHE).then(c => c.put(req, r.clone()));
      return r;
    })));
    return;
  }
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(r => {
    if (r.ok) caches.open(CACHE).then(c => c.put(req, r.clone()));
    return r;
  }).catch(() => caches.match(req)));
});
