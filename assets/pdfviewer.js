/* ============================================================
   عارض PDF داخل الصفحة (PDF.js legacy build — عشان تشتغل في الـ WebView)
   - بيرسم صفحة صفحة على canvas، وبس الصفحات القريبة من الشاشة (lazy)
   - بيحمّل الملف بطلبات Range، فالصفحة الأولى بتظهر من غير ما الملف كله يتحمّل
   - تكبير بالأزرار وبالقرص (pinch) على الموبايل
   الاستخدام: QViewer.mount(element, { url, size, title, downloadHref, dlId })
   ============================================================ */
(function () {
  'use strict';
  /* رقم الإصدار جزء من الرابط: كده أي نسخة قديمة متخزّنة في كاش المتصفح أو الـ Service Worker
     مش بتستخدم تاني، ومستحيل يحصل تعارض بين نسخة المكتبة ونسخة الـ worker */
  var PDFJS_VER = '6.5.438';
  var PDFJS_SRC = 'vendor/pdfjs/pdf.min.mjs?v=' + PDFJS_VER;
  var WORKER_SRC = 'vendor/pdfjs/pdf.worker.min.mjs?v=' + PDFJS_VER;
  var libPromise = null;
  var USE_RANGE = false;

  /* ---------- إعادة المحاولة عند 429 ----------
     raw.githubusercontent بيرد 429 لما طلبات الملفات تتزاحم. بنعيد المحاولة على نفس المرآة
     بتأخير متزايد قبل ما ننتقل لمرآة تانية، عشان الزائر ما يشوفش فشل من أول محاولة. */
  var RETRY_DELAYS = [700, 1600, 3200, 6000];
  var RETRY_TRIES = 2;
  function waitMs(i) { return RETRY_DELAYS[Math.min(i, RETRY_DELAYS.length - 1)]; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function isRetryable(err) {
    var m = String((err && (err.message || err.name)) || err || '');
    return /429|too many|rate.?limit|Failed to fetch|NetworkError|network|stalled|timeout|Load failed/i.test(m);
  }

  /* ---------- توافق مع المحركات الأقدم ----------
     PDF.js 6 (حتى نسخة legacy) بيستخدم واجهات جافاسكريبت حديثة:
     Promise.withResolvers (كروم 119+) و structuredClone (كروم 98+) و Object.hasOwn و findLast.
     على موبايل قديم أو WebView قديم الواجهات دي مش موجودة، و getDocument بيرمي خطأ فورًا،
     فيطلع للمستخدم «تعذّر عرض الملف هنا» مهما كان الملف. بنعرّفها هنا قبل تحميل المكتبة. */
  function compat() {
    var g = window;
    try {
      if (typeof Promise.withResolvers !== 'function') {
        Promise.withResolvers = function () {
          var res, rej, p = new Promise(function (a, b) { res = a; rej = b; });
          return { promise: p, resolve: res, reject: rej };
        };
      }
    } catch (e) {}
    try {
      if (typeof Object.hasOwn !== 'function') {
        Object.hasOwn = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
      }
    } catch (e) {}
    try {
      if (typeof Array.prototype.findLast !== 'function') {
        Array.prototype.findLast = function (fn, t) {
          for (var i = this.length - 1; i >= 0; i--) { if (fn.call(t, this[i], i, this)) return this[i]; }
          return undefined;
        };
      }
    } catch (e) {}
    try {
      if (typeof String.prototype.replaceAll !== 'function') {
        String.prototype.replaceAll = function (a, b) { return this.split(a).join(b); };
      }
    } catch (e) {}
    try {
      if (typeof g.WeakRef !== 'function') {
        g.WeakRef = function (o) { this._o = o; };
        g.WeakRef.prototype.deref = function () { return this._o; };
      }
    } catch (e) {}
    try {
      if (typeof g.structuredClone !== 'function') {
        g.structuredClone = function clone(v) {
          if (v === null || typeof v !== 'object') return v;
          if (v instanceof Date) return new Date(v.getTime());
          if (v instanceof ArrayBuffer) return v.slice(0);
          if (ArrayBuffer.isView(v)) return new v.constructor(v.buffer.slice(0));
          if (v instanceof Map) { var m = new Map(); v.forEach(function (x, k) { m.set(clone(k), clone(x)); }); return m; }
          if (v instanceof Set) { var st = new Set(); v.forEach(function (x) { st.add(clone(x)); }); return st; }
          if (Array.isArray(v)) return v.map(clone);
          var o = {};
          for (var k in v) { if (Object.prototype.hasOwnProperty.call(v, k)) o[k] = clone(v[k]); }
          return o;
        };
      }
    } catch (e) {}
  }
  compat();

  /* PDF.js 4+ بيتوزّع كـ ES module بس (نسخة legacy للمتصفحات القديمة): بنحمّله بـ import() ديناميكي.
     new Function عشان السكربت ده يفضل يتحمّل حتى لو المتصفح مبيفهمش import() (وساعتها بنعرض زر التحميل). */
  function loadLib() {
    if (window.pdfjsLib && window.pdfjsLib.getDocument) return Promise.resolve(window.pdfjsLib);
    if (libPromise) return libPromise;
    libPromise = new Promise(function (res, rej) {
      var load;
      try { load = new Function('u', 'return import(u)'); } catch (e) { return rej(e); }
      load(new URL(PDFJS_SRC, document.baseURI).href).then(function (m) {
        var lib = (m && m.getDocument) ? m : window.pdfjsLib;
        if (!lib) return rej(new Error('pdfjs missing'));
        lib.GlobalWorkerOptions.workerSrc = new URL(WORKER_SRC, document.baseURI).href;
        window.pdfjsLib = lib;
        res(lib);
      }, function (e) { libPromise = null; rej(e); });
    });
    return libPromise;
  }

  var AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  function ar(n) { return String(n).replace(/\d/g, function (d) { return AR_DIGITS[d]; }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var ICON = {
    up: '<svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    minus: '<svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
    fit: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    dl: '<svg viewBox="0 0 24 24"><path d="M12 3v12m0 0 4.5-4.5M12 15l-4.5-4.5M4 20h16"/></svg>',
    full: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>'
  };

  function mount(root, opt) {
    /* الملف ممكن يبقى متاح على أكتر من مرآة: بنجرّب بالترتيب وأول واحدة تفشل (شبكة أو رد غلط)
       بننتقل للي بعدها، ولما واحدة تنجح بنبلّغ app.js عشان زراير التحميل تتوجّه لنفس المرآة */
    var MIRRORS = (opt.mirrors && opt.mirrors.length) ? opt.mirrors.slice() : [{ id: 'default', url: opt.url }];
    var S = {
      url: MIRRORS[0].url, mi: 0,
      loaded: 0, wins: [[0, 128 * 1024]], pdf: null, n: 0, zoom: 1, cur: 1, pages: [], base: null, destroyed: false,
      cw: 0, io: null, rendering: 0, queue: [], dpr: Math.min(window.devicePixelRatio || 1, 2)
    };
    root.classList.add('pv');
    root.innerHTML =
      '<div class="pv-bar" dir="ltr">' +
        '<button type="button" class="pv-b" data-a="prev" aria-label="الصفحة السابقة">' + ICON.up + '</button>' +
        '<span class="pv-count"><input class="pv-input" inputmode="numeric" aria-label="رقم الصفحة" value="1"><span class="pv-sep">/</span><span class="pv-total">…</span></span>' +
        '<button type="button" class="pv-b" data-a="next" aria-label="الصفحة التالية">' + ICON.down + '</button>' +
        '<span class="pv-gap"></span>' +
        '<button type="button" class="pv-b" data-a="out" aria-label="تصغير">' + ICON.minus + '</button>' +
        '<button type="button" class="pv-b pv-zoom" data-a="fit" aria-label="ملاءمة العرض">100%</button>' +
        '<button type="button" class="pv-b" data-a="in" aria-label="تكبير">' + ICON.plus + '</button>' +
        '<span class="pv-gap"></span>' +
        '<a class="pv-b pv-dl" data-a="dl" href="' + esc(opt.downloadHref || MIRRORS[0].url) + '" download' + (opt.dlId ? ' data-dl="' + esc(opt.dlId) + '"' : '') + ' aria-label="تحميل الملف">' + ICON.dl + '</a>' +
        '<button type="button" class="pv-b" data-a="full" aria-label="ملء الشاشة">' + ICON.full + '</button>' +
      '</div>' +
      '<div class="pv-scroll" tabindex="0">' +
        '<div class="pv-status"><div class="pv-spin"></div><div class="pv-msg">جاري تحميل الملف…</div></div>' +
        '<div class="pv-pages"></div>' +
      '</div>';
    var bar = root.querySelector('.pv-bar');
    var scroller = root.querySelector('.pv-scroll');
    var pagesEl = root.querySelector('.pv-pages');
    var statusEl = root.querySelector('.pv-status');
    var inputEl = root.querySelector('.pv-input');
    var totalEl = root.querySelector('.pv-total');
    var zoomBtn = root.querySelector('.pv-zoom');

    function setStatus(msg, isErr) {
      if (!msg) { statusEl.style.display = 'none'; return; }
      statusEl.style.display = '';
      statusEl.classList.toggle('pv-err', !!isErr);
      statusEl.querySelector('.pv-msg').innerHTML = msg;
      statusEl.querySelector('.pv-spin').style.display = isErr ? 'none' : '';
    }
    function showProgress() {
      if (!S.waiting) return;
      var mb = (S.loaded / 1048576).toFixed(1);
      statusEl.querySelector('.pv-msg').textContent = 'جاري تحميل الملف… ' + mb + ' م.ب' + (opt.size ? ' من ' + (opt.size / 1048576).toFixed(0) : '');
    }
    function fail(e) {
      if (S.destroyed) return;
      // سبب مختصر (من غير روابط) — بيظهر تحت الأزرار عشان لو المشكلة اتكررت على جهاز معين يبان سببها من أول نظرة
      var why = '';
      try {
        var raw = (e && (e.message || e.name || String(e))) || '';
        why = String(raw).replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim().slice(0, 110);
      } catch (x) {}
      setStatus('تعذّر عرض الملف هنا.<br>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-a="retry">إعادة المحاولة</button> ' +
        '<a class="btn btn-primary btn-sm" href="' + esc(opt.downloadHref || MIRRORS[0].url) + '" download>تحميل الملف</a> ' +
        '<a class="btn btn-ghost btn-sm" href="' + esc(opt.downloadHref || MIRRORS[0].url) + '" target="_blank" rel="noopener">فتح في نافذة</a>' +
        (why ? '<span class="pv-why" dir="ltr" style="display:block;margin-top:8px;font-size:11px;line-height:1.5;opacity:.55;word-break:break-word">' + esc(why) + '</span>' : ''), true);
      try { console.warn('pdf viewer failed', e, '| ua=' + navigator.userAgent + ' | pdfjs=' + PDFJS_VER); } catch (x) {}
      var rb = statusEl.querySelector('[data-a="retry"]');
      if (rb) rb.addEventListener('click', function () { restart(); });
    }
    /* إعادة التحميل من غير ما الزائر يعمل ريفريش للصفحة */
    function restart() {
      if (S.destroyed) return;
      try { if (S.task) { S.task.destroy(); S.task = null; } } catch (e) {}
      try { if (S.pdf) { S.pdf.destroy(); S.pdf = null; } } catch (e) {}
      S.loaded = 0; S.wins = [[0, 128 * 1024]]; S.rendering = 0; S.queue = []; S.mi = 0;
      S.url = MIRRORS[0].url;
      S.pages.forEach(function (p) { unrender(p); });
      S.pages = []; pagesEl.innerHTML = ''; S.waiting = true;
      setStatus('جاري إعادة المحاولة…');
      start();
    }

    /* ---------- التحميل بطلبات Range ---------- */
    function rangeFetch(begin, endExcl, tries) {
      tries = tries || 0;
      return fetch(S.url, { headers: { Range: 'bytes=' + begin + '-' + (endExcl - 1) } }).then(function (r) {
        if (r.status === 429 && tries < RETRY_TRIES) {
          /* لو السيرفر بعت Retry-After بنحترمه (بحد أقصى 8 ثواني) بدل التأخير الثابت */
          var ra = Number(r.headers.get('retry-after'));
          var d = ra > 0 ? Math.min(ra * 1000, 8000) : waitMs(tries);
          return sleep(d).then(function () { return rangeFetch(begin, endExcl, tries + 1); });
        }
        if (r.status !== 206 && !(r.status === 200 && begin === 0)) throw new Error('range ' + r.status);
        return r.arrayBuffer();
      }, function (err) {
        if (tries < RETRY_TRIES) return sleep(waitMs(tries)).then(function () { return rangeFetch(begin, endExcl, tries + 1); });
        throw err;
      });
    }
    function makeSource(lib, headP) {
      var size = Number(opt.size) || 0;
      /* disableRange: طلب بـ Range على نطاق مختلف بيحتاج preflight، و raw.githubusercontent
         وبعض المرايا بترفض الـ preflight (403) فالطلب كله يفشل بـ Failed to fetch.
         من غير Range الطلب بيبقى GET بسيط وبيشتغل على كل المرايا. */
      var base = { cMapPacked: true, isEvalSupported: false, useSystemFonts: true, disableRange: true };
      // PDF.js 6 مع نقل Range بتاعنا كان بيكرّر الطلبات على الملفات الكبيرة (اتحمّل أكتر من حجم الملف)، فبنستخدم التحميل المتدفّق العادي (طلب واحد) مع عدّاد تقدّم
      if (!USE_RANGE || !size || size <= 6 * 1048576) { base.url = S.url; return Promise.resolve(base); }
      var first = Math.min(size, 128 * 1024);
      return (headP || rangeFetch(0, first)).then(function (buf) {
        if (!buf || buf.byteLength !== first) throw new Error('no range support');
        var t = new lib.PDFDataRangeTransport(size, new Uint8Array(buf));
        // بنطلب نافذة أكبر من اللي PDF.js طلبه (768KB) عشان نقلّل عدد الرحلات للسيرفر — ده اللي بيبطّأ على النت الضعيف
        t.requestDataRange = function (b, e) {
          // لو الجزء ده داخل نافذة اتطلبت قبل كده (لسه بتتحمّل أو وصلت) منطلبوش تاني
          for (var i = 0; i < S.wins.length; i++) { if (b >= S.wins[i][0] && e <= S.wins[i][1]) return; }
          var end = Math.min(size, Math.max(e, b + 768 * 1024));
          S.wins.push([b, end]);
          rangeFetch(b, end).then(function (ab) {
            S.loaded += ab.byteLength; showProgress();
            t.onDataRange(b, new Uint8Array(ab));
          }).catch(function (err) { fail(err); });
        };
        base.range = t; base.length = size;
        base.disableAutoFetch = true; base.disableStream = true;
        return base;
      }).catch(function () { return { url: S.url, cMapPacked: true, isEvalSupported: false, useSystemFonts: true, disableRange: true }; });
    }

    /* ---------- التخطيط ---------- */
    function contentWidth() { return Math.max(200, scroller.clientWidth - 16); }
    function pageCssWidth() { return Math.round(S.cw * S.zoom); }
    function layout() {
      var w = pageCssWidth();
      S.pages.forEach(function (p) {
        p.el.style.width = w + 'px';
        p.el.style.height = Math.round(w * p.ratio) + 'px';
        if (p.rendered && p.renderedW !== w) unrender(p);
      });
      zoomBtn.textContent = Math.round(S.zoom * 100) + '%';
      pagesEl.style.width = (w + 16) > scroller.clientWidth ? (w + 16) + 'px' : '';
      observeAll(true);
    }
    function unrender(p) {
      if (p.task) { try { p.task.cancel(); } catch (e) {} p.task = null; }
      if (p.canvas) { p.canvas.width = 0; p.canvas.height = 0; if (p.canvas.parentNode) p.canvas.parentNode.removeChild(p.canvas); p.canvas = null; }
      p.rendered = false; p.loading = false;
    }

    /* ---------- الرسم (lazy) ---------- */
    function pump() {
      while (S.rendering < 2 && S.queue.length) {
        var p = S.queue.shift();
        if (p.rendered || !p.visible) { p.loading = false; continue; }
        doRender(p);
      }
    }
    function want(p) {
      if (p.rendered || p.loading) return;
      p.loading = true;
      // الأقرب للصفحة الحالية الأول
      S.queue.push(p);
      S.queue.sort(function (a, b) { return Math.abs(a.i - S.cur) - Math.abs(b.i - S.cur); });
      pump();
    }
    function doRender(p) {
      S.rendering++;
      var w = pageCssWidth();
      S.pdf.getPage(p.i).then(function (page) {
        if (S.destroyed || !p.visible || pageCssWidth() !== w) { S.rendering--; p.loading = false; pump(); return; }
        var v1 = page.getViewport({ scale: 1 });
        var ratio = v1.height / v1.width;
        if (Math.abs(ratio - p.ratio) > 0.005) { p.ratio = ratio; p.el.style.height = Math.round(w * ratio) + 'px'; }
        var scale = (w / v1.width) * S.dpr;
        var maxPx = 5e6; // سقف حجم الـ canvas عشان الذاكرة على الموبايل
        if (v1.width * scale * v1.height * scale > maxPx) scale = Math.sqrt(maxPx / (v1.width * v1.height));
        var vp = page.getViewport({ scale: scale });
        var c = document.createElement('canvas');
        c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
        c.style.width = '100%'; c.style.height = '100%';
        var ctx = c.getContext('2d', { alpha: false });
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
        p.task = page.render({ canvasContext: ctx, viewport: vp });
        p.task.promise.then(function () {
          p.task = null; S.rendering--; p.loading = false;
          if (S.destroyed) return;
          if (!p.visible && p.near === false) { c.width = 0; c.height = 0; pump(); return; }
          p.canvas = c; p.rendered = true; p.renderedW = w;
          p.el.classList.add('pv-done');
          p.el.insertBefore(c, p.el.firstChild);
          page.cleanup();
          pump();
        }, function () { S.rendering--; p.loading = false; p.task = null; pump(); });
      }, function (e) { S.rendering--; p.loading = false; if (!S.destroyed) fail(e); });
    }
    function observeAll(reset) {
      if (S.io) S.io.disconnect();
      if (!('IntersectionObserver' in window)) { S.pages.forEach(function (p) { p.visible = true; want(p); }); return; }
      S.io = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) {
          var p = en.target._p;
          p.visible = en.isIntersecting;
          if (en.isIntersecting) { want(p); }
          else if (p.rendered) {
            // نفضّي الصفحات البعيدة جدًا بس
            if (Math.abs(p.i - S.cur) > 6) unrender(p);
          }
        });
      }, { root: scroller, rootMargin: '120% 0px 120% 0px' });
      S.pages.forEach(function (p) { S.io.observe(p.el); });
    }

    /* ---------- التنقل وعدّاد الصفحات ---------- */
    function goTo(n, smooth) {
      n = Math.max(1, Math.min(S.n, n));
      var p = S.pages[n - 1]; if (!p) return;
      scroller.scrollTo ? scroller.scrollTo({ top: p.el.offsetTop - 8, behavior: smooth ? 'smooth' : 'auto' }) : (scroller.scrollTop = p.el.offsetTop - 8);
      setCur(n);
    }
    function setCur(n) {
      if (n === S.cur && inputEl.value == n) return;
      S.cur = n;
      if (document.activeElement !== inputEl) inputEl.value = n;
    }
    var scrollT = 0;
    function onScroll() {
      if (scrollT) return;
      scrollT = setTimeout(function () {
        scrollT = 0;
        var mid = scroller.scrollTop + scroller.clientHeight * 0.35;
        var lo = 0, hi = S.pages.length - 1, ans = 0;
        while (lo <= hi) { var m = (lo + hi) >> 1; if (S.pages[m].el.offsetTop <= mid) { ans = m; lo = m + 1; } else hi = m - 1; }
        if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4) ans = S.pages.length - 1;
        setCur(ans + 1);
      }, 60);
    }
    scroller.addEventListener('scroll', onScroll, { passive: true });

    /* ---------- التكبير ---------- */
    function setZoom(z, keepCenter) {
      z = Math.max(0.5, Math.min(4, z));
      if (Math.abs(z - S.zoom) < 0.001) return;
      var cur = S.cur, p = S.pages[cur - 1];
      var rel = p ? (scroller.scrollTop - p.el.offsetTop) / Math.max(1, p.el.offsetHeight) : 0;
      var cx = scroller.scrollLeft + scroller.clientWidth / 2, oldW = scroller.scrollWidth;
      S.zoom = z;
      layout();
      if (p) scroller.scrollTop = p.el.offsetTop + rel * p.el.offsetHeight;
      if (keepCenter !== false) scroller.scrollLeft = Math.max(0, cx * (scroller.scrollWidth / Math.max(1, oldW)) - scroller.clientWidth / 2);
    }
    // قرص بإصبعين على الموبايل
    var pinch = null;
    function dist(t) { var dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY; return Math.sqrt(dx * dx + dy * dy); }
    scroller.addEventListener('touchstart', function (e) {
      if (e.touches.length === 2) { pinch = { d: dist(e.touches), z: S.zoom, f: 1 }; }
    }, { passive: true });
    scroller.addEventListener('touchmove', function (e) {
      if (pinch && e.touches.length === 2) {
        e.preventDefault();
        pinch.f = dist(e.touches) / pinch.d;
        var f = Math.max(0.5 / pinch.z, Math.min(4 / pinch.z, pinch.f));
        pagesEl.style.transformOrigin = 'top center';
        pagesEl.style.transform = 'scale(' + f + ')';
      }
    }, { passive: false });
    function endPinch() {
      if (!pinch) return;
      var f = pinch.f, z = pinch.z; pinch = null;
      pagesEl.style.transform = ''; pagesEl.style.transformOrigin = '';
      setZoom(z * f);
    }
    scroller.addEventListener('touchend', function (e) { if (e.touches.length < 2) endPinch(); }, { passive: true });
    scroller.addEventListener('touchcancel', endPinch, { passive: true });
    // ضغطتين = تبديل بين الملاءمة والتكبير
    var lastTap = 0;
    scroller.addEventListener('touchend', function (e) {
      if (e.touches.length || e.changedTouches.length !== 1 || pinch) return;
      var t = Date.now();
      if (t - lastTap < 280) { setZoom(S.zoom > 1.05 ? 1 : 2); lastTap = 0; } else lastTap = t;
    }, { passive: true });
    scroller.addEventListener('wheel', function (e) {
      if (e.ctrlKey) { e.preventDefault(); setZoom(S.zoom * (e.deltaY < 0 ? 1.1 : 0.9)); }
    }, { passive: false });

    /* ---------- الأزرار والكيبورد ---------- */
    var fullEl = null;
    function toggleFull(on) {
      var isOn = root.classList.contains('pv-full');
      if (on === undefined) on = !isOn;
      // main عنده stacking context تحت الهيدر، فبننقل العارض لـ body وقت ملء الشاشة
      if (on && !S.ph) { S.ph = document.createComment('pv'); root.parentNode.insertBefore(S.ph, root); document.body.appendChild(root); }
      else if (!on && S.ph) { S.ph.parentNode.insertBefore(root, S.ph); S.ph.parentNode.removeChild(S.ph); S.ph = null; }
      root.classList.toggle('pv-full', on);
      document.documentElement.classList.toggle('pv-lock', on);
      var b = bar.querySelector('[data-a=full]');
      b.innerHTML = on ? ICON.close : ICON.full;
      b.setAttribute('aria-label', on ? 'إغلاق ملء الشاشة' : 'ملء الشاشة');
      setTimeout(function () { var c = S.cw; S.cw = contentWidth(); if (S.cw !== c) { layout(); goTo(S.cur); } }, 60);
    }
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return;
      var a = b.getAttribute('data-a');
      if (a === 'dl') return; // رابط تحميل عادي (والعدّاد بيتسجّل من app.js)
      e.preventDefault();
      if (a === 'prev') goTo(S.cur - 1, true);
      else if (a === 'next') goTo(S.cur + 1, true);
      else if (a === 'in') setZoom(S.zoom * 1.25);
      else if (a === 'out') setZoom(S.zoom / 1.25);
      else if (a === 'fit') setZoom(1);
      else if (a === 'full') toggleFull();
    });
    inputEl.addEventListener('focus', function () { inputEl.select(); });
    inputEl.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var n = parseInt(inputEl.value, 10); if (n) goTo(n); inputEl.blur(); } });
    inputEl.addEventListener('change', function () { var n = parseInt(inputEl.value, 10); if (n) goTo(n); });
    root.addEventListener('keydown', function (e) {
      if (e.target === inputEl) return;
      if (e.key === 'PageDown' || (e.key === 'ArrowRight' && e.altKey)) { e.preventDefault(); goTo(S.cur + 1, true); }
      else if (e.key === 'PageUp') { e.preventDefault(); goTo(S.cur - 1, true); }
      else if (e.key === 'Escape' && root.classList.contains('pv-full')) toggleFull(false);
      else if (e.key === '+' || e.key === '=') setZoom(S.zoom * 1.25);
      else if (e.key === '-') setZoom(S.zoom / 1.25);
    });
    var rz = 0;
    function onResize() {
      clearTimeout(rz);
      rz = setTimeout(function () {
        var w = contentWidth();
        if (w !== S.cw && S.pdf) { var c = S.cur; S.cw = w; layout(); goTo(c); }
      }, 150);
    }
    window.addEventListener('resize', onResize);

    /* ---------- التشغيل ---------- */
    var t0 = performance.now();
    var openTimes = {};
    S.waiting = true;
    // نبدأ تحميل المكتبة وأول جزء من الملف في نفس الوقت
    function openOne(touch) {
      return loadLib().then(function (lib) {
        openTimes.lib = openTimes.lib || Math.round(performance.now() - t0);
        return makeSource(lib).then(function (src) {
          openTimes.src = Math.round(performance.now() - t0);
          S.mode = src.range ? 'range' : 'stream';
          var task = lib.getDocument(src);
          S.task = task;
          task.onProgress = function (pr) { touch(); if (pr && pr.loaded) { S.loaded = pr.loaded; showProgress(); } };
          return task.promise;
        });
      });
    }
    /* لو مرآة علّقت (دومين محجوب بيردش ولا بيفضل معلّق) بننتقل للي بعدها بعد 12 ثانية من غير أي تقدّم */
    function openNext(i, tries) {
      tries = tries || 0;
      S.mi = Math.min(i, MIRRORS.length - 1);
      S.url = MIRRORS[S.mi].url;
      var last = Date.now(), wd = null;
      var touch = function () { last = Date.now(); };
      var stall = new Promise(function (res, rej) {
        wd = setInterval(function () {
          if (Date.now() - last > 12000) { clearInterval(wd); rej(new Error('mirror stalled')); }
        }, 2000);
      });
      var done = function () { if (wd) { clearInterval(wd); wd = null; } };
      return Promise.race([openOne(touch), stall]).then(function (pdf) { done(); return pdf; }, function (err) {
        done();
        try { if (S.task) { S.task.destroy(); S.task = null; } } catch (e) {}
        try { if (S.pdf) { S.pdf.destroy(); S.pdf = null; } } catch (e) {}
        if (isRetryable(err) && tries < RETRY_TRIES) {
          try { console.warn('pdf mirror busy, retrying:', MIRRORS[S.mi].id, tries + 1, (err && err.message) || err); } catch (e) {}
          setStatus('السيرفر مشغول… بنعيد المحاولة (' + (tries + 1) + ' من ' + RETRY_TRIES + ')');
          return sleep(waitMs(tries)).then(function () { return openNext(i, tries + 1); });
        }
        if (i + 1 < MIRRORS.length) {
          try { console.warn('pdf mirror failed:', MIRRORS[S.mi].id, (err && err.message) || err); } catch (e) {}
          return openNext(i + 1, 0);
        }
        throw err;
      });
    }
    function start() { return openNext(0, 0).then(function (pdf) {
      if (S.destroyed) { try { pdf.destroy(); } catch (e) {} return; }
      S.pdf = pdf; S.n = pdf.numPages; openTimes.doc = Math.round(performance.now() - t0);
      var dlA = root.querySelector('.pv-dl');
      if (dlA) dlA.href = S.url;
      if (opt.onMirror) { try { opt.onMirror(MIRRORS[S.mi].id, S.url); } catch (e) {} }
      totalEl.textContent = S.n;
      return pdf.getPage(1).then(function (p1) {
        var v = p1.getViewport({ scale: 1 });
        S.cw = contentWidth();
        var ratio = v.height / v.width;
        for (var i = 1; i <= S.n; i++) {
          var el = document.createElement('div');
          el.className = 'pv-page'; el.setAttribute('data-p', i);
          el.innerHTML = '<span class="pv-num">' + i + '</span>';
          var p = { i: i, el: el, ratio: ratio, rendered: false, loading: false, visible: false };
          el._p = p; S.pages.push(p); pagesEl.appendChild(el);
        }
        setStatus('جاري تجهيز الصفحة الأولى…');
        layout();
        root._pv = { stats: function () { return { n: S.n, cur: S.cur, zoom: S.zoom, mode: S.mode, times: openTimes, rendered: S.pages.filter(function (p) { return p.rendered; }).length }; }, goTo: goTo, setZoom: setZoom };
        // أول صفحة ظهرت
        var chk = setInterval(function () {
          if (S.destroyed) return clearInterval(chk);
          if (S.pages[0].rendered) { S.waiting = false; setStatus(''); openTimes.firstPage = Math.round(performance.now() - t0); clearInterval(chk); }
        }, 50);
      });
    }).catch(fail);
    }
    start();

    return {
      destroy: function () {
        S.destroyed = true;
        window.removeEventListener('resize', onResize);
        if (S.io) S.io.disconnect();
        S.pages.forEach(unrender);
        document.documentElement.classList.remove('pv-lock');
        if (S.ph && S.ph.parentNode) { S.ph.parentNode.removeChild(S.ph); } if (root.parentNode === document.body) document.body.removeChild(root);
        try { if (S.pdf) S.pdf.destroy(); } catch (e) {}
      }
    };
  }

  window.QViewer = { mount: mount, loadLib: loadLib };
})();
