/* ============================================================
   مكتبة القيصر — إعداد مستر أحمد البياع
   موقع ثابت (GitHub Pages): يقرأ library.json + يستكشف مجلد pdfs تلقائيًا
   ============================================================ */
const CONFIG = {
  owner: 'a7medelbia3',
  repo: 'elbiaa-library',
  branch: 'main',
  pdfBranch: 'pdfs-store',       // ملفات الـ PDF بتتخزن على فرع لوحده عشان الموقع يفضل صغير
  /* مرايا ملفات الـ PDF بالترتيب. raw.githubusercontent الأول لأنه بيشتغل على شبكات كتير
     (منها مصر — rawcdn.githack.com مش بيتحل أصلاً على بعض الشبكات)، ولو مرآة فشلت
     العارض بينتقل للي بعدها لوحده. max = أكبر حجم مسموح على المرآة (jsDelivr و statically بيرفضوا الكبير). */
  pdfMirrors: [
    { id: 'raw',        base: 'https://raw.githubusercontent.com/a7medelbia3/elbiaa-library/', max: 0 },
    { id: 'jsdelivr',   base: 'https://cdn.jsdelivr.net/gh/a7medelbia3/elbiaa-library@', max: 20 * 1048576 },
    { id: 'githack',    base: 'https://rawcdn.githack.com/a7medelbia3/elbiaa-library/', max: 0 },
    { id: 'statically', base: 'https://cdn.statically.io/gh/a7medelbia3/elbiaa-library@', max: 20 * 1048576 }
  ],
  whatsapp: 'https://wa.me/201025238488',
  autoDiscover: true,          // استكشاف ملفات PDF المرفوعة في مجلد pdfs
  treeCacheMs: 10 * 60 * 1000, // مدة كاش قائمة الملفات
  /* فهرس التحميل السريع: عدّادات + أحدث ٣٠ ملف (صغير)، وملف لكل صف.
     بيتولّد من library.json بـ node scripts/build-index.mjs */
  indexUrl: 'data/index.json',
  stageUrl: (s) => 'data/s/' + encodeURIComponent(s) + '.json',
  /* معاينة: ملفات الصف مقسومة على الأقسام — data/s/<stage>/_index.json + <section>.json */
  stageIndexUrl: (s) => 'data/s/' + encodeURIComponent(s) + '/_index.json',
  sectionUrl: (s, sec) => 'data/s/' + encodeURIComponent(s) + '/' + encodeURIComponent(sec) + '.json'
};
/* ---------- مرايا ملفات الـ PDF ----------
   بنرجّع كل المرايا المتاحة للملف بالترتيب، والمرآة اللي نجحت قبل كده بتتقدم الأول
   (محفوظة في localStorage) عشان مش نعيد التجربة على كل فتح. */
const MIRROR_KEY = 'q_pdf_mirror';
function pdfMirrors(b) {
  const size = Number(b.size) || 0;
  let list = CONFIG.pdfMirrors.filter(m => !m.max || size <= m.max);
  const good = store.get(MIRROR_KEY, null);
  if (good) {
    const i = list.findIndex(m => m.id === good);
    if (i > 0) list = [list[i]].concat(list.slice(0, i), list.slice(i + 1));
  }
  const branch = b.ref || CONFIG.pdfBranch;
  return list.map(m => ({ id: m.id, url: m.base + branch + '/' + encodeURI(b.file) }));
}
/* أول مرآة = الرابط الافتراضي (زرار التحميل وفتح في نافذة) */
const pdfUrl = (b) => pdfMirrors(b)[0].url;

/* ---------- عدّاد الزيارات والتحميلات ----------
   Abacus (abacus.jasoncameron.dev): خدمة عدّ مجانية، من غير حساب ولا تسجيل.
   بيسجّل رقم بس — مفيش أي بيانات شخصية عن الزائر. */
const STATS = { base: 'https://abacus.jasoncameron.dev', ns: 'a7medelbia3.github.io' };
/* مفتاح ثابت لكل ملف — نفس دالة التجزئة موجودة في admin.js، أي تعديل هنا لازم يتعدل هناك */
function statKey(id) {
  let h1 = 0x811c9dc5, h2 = 0x9e3779b1;
  const s = String(id);
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = (Math.imul(h2, 33) ^ c) >>> 0;
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}
function statHit(key) {
  try { fetch(STATS.base + '/hit/' + STATS.ns + '/' + key, { cache: 'no-store', keepalive: true }).catch(() => {}); } catch (e) {}
}
const dayStamp = () => {
  const d = new Date(), p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
};
/* زيارة واحدة لكل جلسة متصفح + زيارة يومية واحدة لكل جهاز */
function countVisit() {
  try {
    if (!sessionStorage.getItem('q_vs')) {
      sessionStorage.setItem('q_vs', '1');
      statHit('visits');
    }
    const dk = 'visits-' + dayStamp();
    if (localStorage.getItem('q_vd') !== dk) {
      localStorage.setItem('q_vd', dk);
      statHit(dk);
    }
  } catch (e) {}
}
/* فتح صفحة ملف: مرة واحدة لكل ملف في الجلسة */
function countBookView(id) {
  try {
    const k = 'q_bv_' + id;
    if (sessionStorage.getItem(k)) return;
    sessionStorage.setItem(k, '1');
    statHit('views');
    statHit('v-' + statKey(id));
  } catch (e) {}
}
/* كل ضغطة تحميل بتتعد */
function countDownload(id) {
  try {
    statHit('downloads');
    statHit('d-' + statKey(id));
  } catch (e) {}
}

const STAGE_LABELS = {
  prim1: 'الأول الابتدائي', prim2: 'الثاني الابتدائي', prim3: 'الثالث الابتدائي',
  prim4: 'الرابع الابتدائي', prim5: 'الخامس الابتدائي', prim6: 'السادس الابتدائي',
  prep1: 'الأول الإعدادي', prep2: 'الثاني الإعدادي', prep3: 'الثالث الإعدادي',
  sec1: 'الأول الثانوي', sec2: 'الثاني الثانوي', sec3: 'الثالث الثانوي',
  primary: 'المرحلة الابتدائية', other: 'عام'
};
const STAGE_ORDER = ['prim1','prim2','prim3','prim4','prim5','prim6','prep1','prep2','prep3','sec1','sec2','sec3','primary','other'];
const STAGE_COLORS = {
  prim1:'#8A6E4B', prim2:'#4E7A6B', prim3:'#9A5B72',
  prim4:'#6A7A3F', prim5:'#4A6E8C', prim6:'#7A4B8C',
  prep1:'#3B7A6B', prep2:'#3A6F92', prep3:'#6C7F45',
  sec1:'#9A6B3A', sec2:'#8A4B5C', sec3:'#4A5C8E',
  primary:'#7A5C8A', other:'#5A6670'
};
/* ---------- المراحل الثلاث + الترقيم ----------
   الهوم بقى بيعرض المراحل (ابتدائي/إعدادي/ثانوي)، والمرحلة بتعرض صفوفها،
   والصف بيعرض مواده وملفاته. الملفات نفسها بتتقسم 20 في الصفحة. */
const GROUPS = [
  { key: 'prim', label: 'ابتدائي', hint: 'من الأول للسادس الابتدائي', color: '#8A6E4B',
    stages: ['prim1','prim2','prim3','prim4','prim5','prim6'] },
  { key: 'prep', label: 'إعدادي', hint: 'من الأول للثالث الإعدادي', color: '#3B7A6B',
    stages: ['prep1','prep2','prep3'] },
  { key: 'sec', label: 'ثانوي', hint: 'من الأول للثالث الثانوي', color: '#9A6B3A',
    stages: ['sec1','sec2','sec3'] }
];
const groupByKey = (k) => GROUPS.find(g => g.key === k) || null;
const groupOf = (s) => (GROUPS.find(g => g.stages.indexOf(s) >= 0) || {}).key || '';
const PER_PAGE = 20;
const arDigit = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);

const SECTION_LABELS = {
  notes:'مذكرات', books:'كتب', summaries:'ملخصات', exams:'امتحانات',
  reviews:'مراجعات', models:'نماذج', homework:'واجبات', tests:'اختبارات', other:'ملفات'
};
/* ---------- المواد ----------
   المادة بتتحدد من عنوان الملف بدالة واحدة في assets/subjects.js، وبتتحسب كل مرة
   الصفحة بتفتح — فأي ملف جديد (من لوحة التحكم أو من مجلد pdfs-store) بياخد مادته
   لوحده من غير ما نعيد بناء library.json. لو الملف مش محمّل لأي سبب، كل حاجة تحت
   «أخرى» بدل ما الصفحة توقع. */
const SUBJ = window.QSubjects || {
  classify: () => 'other',
  label: (k) => (k && k !== 'other' ? String(k) : 'أخرى'),
  order: ['other']
};
const subjectLabel = (k) => SUBJ.label(k);
const subjectOrder = () => SUBJ.order.slice();
/* فهرس عربي للمواد: ٠١، ٠٢، … */
const arNum = (n) => String(n).padStart(2, '0').replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
/* عدّ الملفات بالعربي: ملف واحد، ملفين، 3–10 ملفات، 11+ ملف */
const fileCount = (n) => (n === 1 ? 'ملف واحد' : n === 2 ? 'ملفين' : n <= 10 ? n + ' ملفات' : n + ' ملف');
/* عدّ المواد بنفس القاعدة */
const matCount = (n) => (n === 1 ? 'مادة واحدة' : n === 2 ? 'مادتين' : n <= 10 ? n + ' مواد' : n + ' مادة');
const SOCIAL = [
  {name:'يوتيوب', url:'https://www.youtube.com/@mrahmedelbiaa',
   svg:'<path d="M23 12s0-3.2-.4-4.7c-.2-.9-.9-1.6-1.8-1.8C19.2 5 12 5 12 5s-7.2 0-8.8.5c-.9.2-1.6.9-1.8 1.8C1 8.8 1 12 1 12s0 3.2.4 4.7c.2.9.9 1.6 1.8 1.8C4.8 19 12 19 12 19s7.2 0 8.8-.5c.9-.2 1.6-.9 1.8-1.8C23 15.2 23 12 23 12Zm-13 3.2V8.8L15.5 12 10 15.2Z"/>'},
  {name:'فيسبوك', url:'https://www.facebook.com/mrahmedmelbiaa',
   svg:'<path d="M13.5 21v-7.3h2.5l.4-2.9h-2.9V8.9c0-.8.2-1.4 1.4-1.4h1.6V4.9c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2h-2.5v2.9h2.5V21h3.2Z"/>'},
  {name:'تليجرام', url:'https://t.me/mrahmedelbiaa',
   svg:'<path d="M21.9 4.3 18.7 19c-.2 1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.4-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.3 12.6l-4.8-1.5c-1-.3-1-1 .2-1.5l18.8-7.3c.9-.3 1.6.2 1.4 2Z"/>'}
];

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = (s) => String(s || '').toLowerCase()
  .replace(/[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه')
  .replace(/\s+/g, ' ').trim();
const fmtSize = (b) => { if (!b) return ''; const mb = b / 1048576; return mb >= 1 ? mb.toFixed(1).replace('.0','') + ' م.ب' : Math.max(1, Math.round(b / 1024)) + ' ك.ب'; };
const fmtDate = (d) => { if (!d) return ''; const t = new Date(d); if (isNaN(t)) return ''; return t.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }); };
const stageLabel = (s) => STAGE_LABELS[s] || (s ? String(s).replace(/[-_]/g, ' ') : 'عام');
const sectionLabel = (s) => SECTION_LABELS[s] || (s ? String(s).replace(/[-_]/g, ' ') : 'ملفات');
const stageColor = (s) => STAGE_COLORS[s] || '#5A6670';
const titleFromFile = (p) => {
  const base = decodeURIComponent(String(p).split('/').pop().replace(/\.pdf$/i, ''));
  return base.replace(/[_]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
};
const slug = (s) => String(s).replace(/[^\w\u0600-\u06FF]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};

const state = {
  books: [], loading: true, error: '',
  /* counts/total بتيجي من data/index.json قبل ما الفهرس الكامل يوصل،
     عشان العدّاد وأول الملفات يظهروا فورًا. allLoaded بتتحول true لما
     library.json كله يوصل، وساعتها العدّادات بتتحسب من الملفات نفسها. */
  counts: null, total: 0, allLoaded: false, loadedStages: {}, version: '',
  stage: store.get('q_stage', 'all'),
  section: store.get('q_section', 'all'),
  subject: store.get('q_subject', 'all'),
  sort: store.get('q_sort', 'new'),
  view: store.get('q_view', 'grid'),
  page: 1,
  group: store.get('q_group', '') || groupOf(store.get('q_stage', 'all')),
  q: ''
};

/* ---------- data ---------- */
function normalize(b) {
  const stage = b.stage || 'other';
  const section = b.section || 'other';
  const title = b.title || titleFromFile(b.file || '');
  return {
    id: b.id || slug(b.file || b.title),
    title, stage, section,
    subject: b.subject || SUBJ.classify(title),
    file: b.file,
    ref: b.ref || null,
    pages: b.pages || null,
    size: b.size || null,
    date: b.date || null,
    desc: b.desc || ''
  };
}

async function fetchIndex() {
  const r = await fetch(CONFIG.indexUrl, { cache: 'no-cache' });
  if (!r.ok) throw new Error('index ' + r.status);
  return r.json();
}
async function fetchManifest(v, force) {
  const url = 'library.json' + (v ? '?v=' + encodeURIComponent(v) : '');
  const r = await fetch(url, { cache: force ? 'reload' : 'default' });
  if (!r.ok) throw new Error('manifest ' + r.status);
  const j = await r.json();
  return (j.books || []).map(normalize);
}
async function fetchStageFile(stage, v, force) {
  const q = v ? '?v=' + encodeURIComponent(v) : '';
  const cache = force ? 'reload' : 'default';
  /* نسخة المعاينة: بنقرا ملف الصف مقسوم على الأقسام، وبنرجع للملف القديم لو مش موجود */
  try {
    const ir = await fetch(CONFIG.stageIndexUrl(stage) + q, { cache });
    if (ir.ok) {
      const meta = await ir.json();
      const secs = Object.keys(meta.sections || {});
      const parts = await Promise.all(secs.map(sec => fetch(CONFIG.sectionUrl(stage, sec) + q, { cache })
        .then(r => (r.ok ? r.json() : null)).catch(() => null)));
      /* لو أي قسم فشل منرجعش قائمة ناقصة: بنقع على ملف الصف القديم كامل */
      if (secs.length && parts.every(p => p && Array.isArray(p.books))) {
        const books = [];
        parts.forEach(p => { books.push.apply(books, p.books); });
        if (books.length) return books.map(normalize);
      }
    }
  } catch (e) {}
  const r = await fetch(CONFIG.stageUrl(stage) + q, { cache });
  if (!r.ok) throw new Error('stage ' + r.status);
  const j = await r.json();
  return (j.books || []).map(normalize);
}
/* استكشاف ملفات اتحطت في مجلد pdfs من غير ما تتضاف للفهرس.
   بقى في الخلفية وبكاش يوم كامل — مش على مسار أول رسم. */
async function fetchTree(force) {
  const cached = store.get('q_tree', null);
  if (!force && cached && cached.at && (Date.now() - cached.at) < CONFIG.treeCacheMs) return cached.books;
  const url = `https://api.github.com/repos/${CONFIG.owner}/${CONFIG.repo}/git/trees/${CONFIG.pdfBranch}?recursive=1`;
  const r = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error('tree ' + r.status);
  const j = await r.json();
  const books = (j.tree || [])
    .filter(t => t.type === 'blob' && /^pdfs\/.+\.pdf$/i.test(t.path))
    .map(t => {
      const parts = t.path.split('/');
      return normalize({
        id: slug(t.path),
        title: titleFromFile(t.path),
        stage: parts[1] || 'other',
        section: parts[2] && parts.length > 3 ? parts[2] : 'other',
        file: t.path,
        size: t.size || null,
        date: null
      });
    });
  store.set('q_tree', { at: Date.now(), books });
  return books;
}

function mergeBooks(primary, extra) {
  const byFile = new Map(primary.map(b => [b.file, b]));
  extra.forEach(b => { if (b.file && !byFile.has(b.file)) byFile.set(b.file, b); });
  return Array.from(byFile.values());
}

/* تطبيق فهرس التحميل السريع: العدّادات + أحدث ٣٠ ملف، من غير انتظار الفهرس الكامل */
function applyIndex(idx) {
  state.version = String(idx.v || '');
  state.total = Number(idx.count) || 0;
  state.counts = idx.stages || {};
  state.sectionsAll = idx.sections || {};
  state.allLoaded = false;
  state.loadedStages = {};
  const latest = (idx.latest || []).map(normalize);
  latest.forEach(b => { state.loadedStages[b.stage] = true; });
  state.books = latest;
}

let allPromise = null;
function loadAll(force) {
  if (state.allLoaded && !force) return Promise.resolve();
  if (allPromise && !force) return allPromise;
  allPromise = fetchManifest(state.version, force).then(books => {
    state.books = books; state.allLoaded = true; state.counts = null; allPromise = null;
    render();
  }).catch(() => {
    allPromise = null;
    if (!state.books.length) { state.error = 'تعذر تحميل قائمة الملفات. تأكد من الاتصال بالإنترنت ثم أعد المحاولة.'; render(); }
  });
  return allPromise;
}
function loadStage(stage, force) {
  if (!stage || stage === 'all' || state.loadedStages[stage]) return Promise.resolve();
  return fetchStageFile(stage, state.version, force).then(list => {
    state.books = state.books.filter(b => b.stage !== stage).concat(list);
    state.loadedStages[stage] = true;
    render();
  }).catch(() => loadAll(force));
}
/* أي تفاعل محتاج بيانات أكتر من اللي اتحمّل (صفحة تانية، بحث، ترتيب) بينادي هنا */
function ensureData() {
  if (state.allLoaded) return Promise.resolve();
  if (state.q || state.sort !== 'new') return loadAll();
  if (state.stage && state.stage !== 'all' && !state.loadedStages[state.stage]) return loadStage(state.stage);
  return Promise.resolve();
}

async function loadLibrary(force) {
  state.loading = true; state.error = '';
  if (force) { state.allLoaded = false; allPromise = null; state.books = []; }
  render();
  let idx = null;
  try { idx = await fetchIndex(); } catch (e) { idx = null; }
  if (idx) { applyIndex(idx); state.loading = false; render(); }
  // الصف اللي المستخدم واقف عليه الأول، وبعده الفهرس الكامل في الخلفية
  if (idx && state.stage && state.stage !== 'all') { try { await loadStage(state.stage, force); } catch (e) {} }
  loadAll(force).then(() => { state.loading = false; render(); });
  // استكشاف الملفات الجديدة: في الخلفية وبعد الرسم، ومش بيوقف الصفحة
  if (CONFIG.autoDiscover) {
    setTimeout(() => {
      fetchTree(force).then(extra => {
        if (!extra || !extra.length) return;
        const merged = mergeBooks(state.books, extra);
        if (merged.length !== state.books.length) { state.books = merged; render(); }
      }).catch(() => {});
    }, 4000);
  }
}

/* ---------- filtering ---------- */
/* skipSubject: العدّ بتاع شريط المواد بيحصل على كل الملفات المطابقة للصف والنوع
   والبحث، من غير فلتر المادة نفسه — عشان الأرقام تفضل صح مهما اخترت مادة. */
function matches(b, skipSubject) {
  if (state.stage !== 'all' && b.stage !== state.stage) return false;
  if (state.section !== 'all' && b.section !== state.section) return false;
  if (!skipSubject && state.subject !== 'all' && b.subject !== state.subject) return false;
  const q = norm(state.q);
  if (q) {
    const hay = norm([b.title, stageLabel(b.stage), sectionLabel(b.section), subjectLabel(b.subject), b.desc].join(' '));
    if (!q.split(' ').every(w => hay.includes(w))) return false;
  }
  return true;
}
function scopedBooks() { return state.books.filter(b => matches(b, true)); }
function visibleBooks() {
  const list = state.books.filter(b => matches(b, false));
  const by = {
    new: (a, b) => (new Date(b.date || 0) - new Date(a.date || 0)) || String(a.title).localeCompare(String(b.title), 'ar'),
    old: (a, b) => (new Date(a.date || 0) - new Date(b.date || 0)) || String(a.title).localeCompare(String(b.title), 'ar'),
    az:  (a, b) => String(a.title).localeCompare(String(b.title), 'ar'),
    size:(a, b) => (b.size || 0) - (a.size || 0),
    pages:(a, b) => (b.pages || 0) - (a.pages || 0)
  };
  return list.sort(by[state.sort] || by.new);
}

/* ---------- views ---------- */
function stageCounts() {
  if (!state.allLoaded && state.counts) {
    const c = {};
    Object.keys(state.counts).forEach(k => { c[k] = state.counts[k].n || 0; });
    return c;
  }
  const c = {};
  state.books.forEach(b => { c[b.stage] = (c[b.stage] || 0) + 1; });
  return c;
}
function totalBooks() {
  return (!state.allLoaded && state.total) ? state.total : state.books.length;
}
function sectionsPresent() {
  if (!state.allLoaded && state.sectionsAll) return Object.keys(state.sectionsAll);
  const set = new Set(state.books.map(b => b.section));
  return Array.from(set);
}
/* تقسيم قائمة الملفات على المواد، بترتيب المواد الثابت */
function partitionsOf(list) {
  const map = new Map();
  list.forEach(b => {
    const k = b.subject || 'other';
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(b);
  });
  const keys = subjectOrder().filter(k => map.has(k));
  Array.from(map.keys()).forEach(k => { if (!keys.includes(k)) keys.push(k); });
  return keys.map(k => ({ key: k, label: subjectLabel(k), books: map.get(k) }));
}

function renderStagebar() {
  const counts = stageCounts();
  const stages = STAGE_ORDER.filter(s => counts[s]).concat(Object.keys(counts).filter(s => !STAGE_ORDER.includes(s)));
  const chips = [
    `<button class="chip" data-stage="all" aria-pressed="${state.stage === 'all'}">كل الصفوف <span class="n">${totalBooks()}</span></button>`,
    ...stages.map(s => `<button class="chip" data-stage="${esc(s)}" aria-pressed="${state.stage === s}">${esc(stageLabel(s))} <span class="n">${counts[s]}</span></button>`)
  ];
  const links = [
    `<a class="chip ic" href="#/fav" title="المفضلة" aria-label="المفضلة"><svg viewBox="0 0 24 24"><path d="m12 3.6 2.6 5.3 5.9.9-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.8l5.9-.9L12 3.6Z"/></svg></a>`,
    `<a class="chip ic" href="#/recent" title="آخر ما قرأت" aria-label="آخر ما قرأت"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg></a>`
  ];
  $('#stagebar').innerHTML = `<div class="stagebar-inner"><div class="stage-scroll">${chips.join('')}</div><div class="stage-links">${links.join('')}</div></div>`;
  /* لو الصف المختار بره الشاشة (زي لما المستخدم يفتح الصف المحفوظ)، نزوّح الشريط عليه */
  const scroller = $('#stagebar .stage-scroll');
  const activeChip = scroller && scroller.querySelector('.chip[data-stage][aria-pressed="true"]');
  if (scroller && activeChip) {
    const a = activeChip.getBoundingClientRect(), s = scroller.getBoundingClientRect();
    if (a.left < s.left || a.right > s.right) {
      try { activeChip.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) {}
    }
  }
  $$('#stagebar .chip[data-stage]').forEach(el => el.addEventListener('click', () => {
    state.stage = el.dataset.stage; store.set('q_stage', state.stage);
    ensureData();
    state.group = el.dataset.stage === 'all' ? '' : groupOf(el.dataset.stage);
    store.set('q_group', state.group);
    state.page = 1;
    /* لو المادة المختارة مش موجودة في الصف الجديد، نرجّع الفلتر لكل المواد */
    if (state.subject !== 'all' && !state.books.some(b => b.subject === state.subject && (state.stage === 'all' || b.stage === state.stage))) {
      state.subject = 'all'; store.set('q_subject', 'all');
    }
    const target = state.stage === 'all' ? '#/' : '#/grade/' + encodeURIComponent(state.stage);
    if (location.hash === target) render(); else location.hash = target;
  }));
}

function cardHTML(b) {
  const fav = isFav(b.id);
  const url = pdfUrl(b);
  const meta = [
    `<span class="card-stage">${esc(stageLabel(b.stage))}</span>`,
    b.size ? `<span class="dot"></span><span>${fmtSize(b.size)}</span>` : ''
  ].join('');
  return `<article class="card" style="--sc:${stageColor(b.stage)}">
    <a class="card-cover" href="#/book/${encodeURIComponent(b.id)}" aria-label="${esc(b.title)}">
      <span class="spine"></span>
      <span class="cc-top"><span class="card-cat">${esc(sectionLabel(b.section))}</span>${b.pages ? `<span class="card-pages">${b.pages} صفحة</span>` : ''}</span>
      <h3 class="card-title">${esc(b.title)}</h3>
    </a>
    <div class="card-body">
      <div class="card-txt"><div class="card-meta">${meta}</div></div>
      <div class="card-actions">
        <a class="btn btn-primary btn-sm" href="#/book/${encodeURIComponent(b.id)}">عرض</a>
        <a class="mini" data-dl="${esc(b.id)}" href="${url}" download title="تحميل" aria-label="تحميل ${esc(b.title)}"><svg viewBox="0 0 24 24"><path d="M12 3v12m0 0 4.5-4.5M12 15l-4.5-4.5M4 20h16"/></svg></a>
        <button class="mini fav" data-id="${esc(b.id)}" aria-pressed="${fav}" title="أضف للمفضلة" aria-label="أضف للمفضلة"><svg viewBox="0 0 24 24"><path d="m12 3.6 2.6 5.3 5.9.9-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.8l5.9-.9L12 3.6Z"/></svg></button>
      </div>
    </div>
  </article>`;
}

function skeleton(n = 8) {
  return `<div class="grid">${Array.from({ length: n }).map(() => `<div class="sk"><div class="a"></div><div class="b"></div><div class="c"></div></div>`).join('')}</div>`;
}

function emptyState(title, text, cta) {
  return `<div class="state"><div class="em">📚</div><h3>${esc(title)}</h3><p>${esc(text)}</p>${cta || ''}</div>`;
}

function heroStages() {
  const counts = stageCounts();
  const lastDate = state.books.map(b => b.date).filter(Boolean).sort().pop();
  return `<section class="ht">
    <figure class="ht-photo"><img src="assets/img/teacher.jpg" alt="مستر أحمد البياع" width="900" height="563" fetchpriority="high"></figure>
    <div class="ht-body">
      <span class="ht-kicker">إعداد مستر أحمد البياع</span>
      <h1>مكتبة <span>القيصر</span></h1>
      <p>مذكرات وملخصات وكتب وامتحانات PDF، مرتبة حسب المرحلة والصف والمادة. اقرأ الملف أو حمّله مباشرة.</p>
      <div class="ht-stats">
        <div class="stat"><b>${totalBooks()}</b><span>ملف</span></div>
        <div class="stat"><b>${Object.keys(counts).length}</b><span>صف دراسي</span></div>
        <div class="stat"><b>${lastDate ? esc(new Date(lastDate).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })) : '—'}</b><span>آخر إضافة</span></div>
      </div>
    </div>
  </section>`;
}

/* كروت المراحل الثلاث على الهوم */
function stageCardsHTML() {
  const counts = stageCounts();
  return `<div class="stagecards">${GROUPS.map(g => {
    const n = g.stages.reduce((t, k) => t + (counts[k] || 0), 0);
    const grades = g.stages.filter(k => counts[k]).length;
    return `<button type="button" class="stagecard" data-group="${g.key}" style="--sc:${g.color}">
      <span class="sc-k">${esc(g.label)}</span>
      <span class="sc-h">${esc(g.hint)}</span>
      <span class="sc-n">${n ? fileCount(n) : 'فاضي لسه'}${grades ? ` · ${grades} صفوف` : ''}</span>
      <span class="sc-go" aria-hidden="true">‹</span>
    </button>`;
  }).join('')}</div>`;
}

/* كروت الصفوف جوه المرحلة */
function gradeCardsHTML(group) {
  const counts = stageCounts();
  return `<div class="stagecards grades">${group.stages.map(k => {
    const n = counts[k] || 0;
    return `<button type="button" class="stagecard grade" data-grade="${esc(k)}" style="--sc:${stageColor(k)}"${n ? '' : ' disabled'}>
      <span class="sc-k">${esc(stageLabel(k))}</span>
      <span class="sc-n">${n ? fileCount(n) : 'مفيش ملفات بعد'}</span>
      <span class="sc-go" aria-hidden="true">‹</span>
    </button>`;
  }).join('')}</div>`;
}

/* الترقيم: ١ ٢ ٣ … وبيعرض اللي حوالين الصفحة الحالية لو الصفحات كتير */
function pagerHTML(total, page) {
  const pages = Math.ceil(total / PER_PAGE);
  if (pages <= 1) return '';
  const num = (p) => `<button class="pg" data-page="${p}"${p === page ? ' aria-current="page"' : ''}>${arDigit(p)}</button>`;
  let nums = '';
  if (pages <= 7) { for (let p = 1; p <= pages; p++) nums += num(p); }
  else {
    nums += num(1);
    if (page > 3) nums += '<span class="pg-dots">…</span>';
    for (let p = Math.max(2, page - 2); p <= Math.min(pages - 1, page + 2); p++) nums += num(p);
    if (page < pages - 2) nums += '<span class="pg-dots">…</span>';
    nums += num(pages);
  }
  return `<nav class="pager" aria-label="التنقل بين الصفحات">
    <button class="pg nav" data-page="${page - 1}"${page === 1 ? ' disabled' : ''}>السابق</button>
    <div class="pg-nums">${nums}</div>
    <button class="pg nav" data-page="${page + 1}"${page === pages ? ' disabled' : ''}>التالي</button>
  </nav>`;
}

function renderHome() {
  const group = groupByKey(state.group);
  const inGrade = state.stage !== 'all';
  const list = visibleBooks();
  const base = scopedBooks();
  const sections = sectionsPresent();
  const filtering = state.section !== 'all' || state.subject !== 'all' || !!state.q;
  /* قبل ما الفهرس الكامل يوصل، العدد والصفحات بيتحسبوا من عدّاد الفهرس */
  const totalForPages = (state.allLoaded || filtering) ? list.length : totalBooks();
  const pages = Math.max(1, Math.ceil(totalForPages / PER_PAGE));
  const page = Math.min(Math.max(1, state.page || 1), pages);
  state.page = page;
  const pageList = list.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const parts = partitionsOf(pageList);
  const showStages = !inGrade && !group && !filtering;
  const showGrades = !inGrade && !!group && !filtering;
  const showList = inGrade || filtering || showStages;

  const hero = showStages || showGrades
    ? (showStages ? heroStages()
      : `<section class="hero hero-stage">
    <div class="crumbs"><button class="linkbtn" data-group="">المراحل</button><span>/</span><span>${esc(group.label)}</span></div>
    <div>
      <h1>${esc(group.label)}</h1>
      <p>${esc(group.hint)} — اختار الصف عشان تشوف مواده وملفاته.</p>
    </div>
  </section>`)
    : `<section class="hero hero-stage">
    <div class="crumbs">${group ? `<button class="linkbtn" data-group="${group.key}">${esc(group.label)}</button><span>/</span>` : `<button class="linkbtn" data-group="">المراحل</button><span>/</span>`}<span>${esc(stageLabel(state.stage))}</span></div>
    <div>
      <h1>${esc(stageLabel(state.stage))}</h1>
      <p>الملفات مقسّمة على ${matCount(partitionsOf(list).length)}</p>
    </div>
  </section>`;

  const toolbar = `<div class="toolbar">
    <div class="seg" role="group" aria-label="نوع الملف">
      <button class="pill" data-section="all" aria-pressed="${state.section === 'all'}">الكل</button>
      ${sections.map(s => `<button class="pill" data-section="${esc(s)}" aria-pressed="${state.section === s}">${esc(sectionLabel(s))}</button>`).join('')}
    </div>
    <span class="spacer"></span>
    <label class="control" title="ترتيب"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7h16M6 12h12M9 17h6"/></svg>
      <select id="sort" aria-label="ترتيب النتائج" style="border:0;background:transparent;font:inherit;font-weight:700;color:var(--ink-2)">
        <option value="new"${state.sort==='new'?' selected':''}>الأحدث</option>
        <option value="old"${state.sort==='old'?' selected':''}>الأقدم</option>
        <option value="az"${state.sort==='az'?' selected':''}>أبجديًا</option>
        <option value="pages"${state.sort==='pages'?' selected':''}>الأكثر صفحات</option>
        <option value="size"${state.sort==='size'?' selected':''}>الأكبر حجمًا</option>
      </select>
    </label>
    <div class="view-toggle" role="group" aria-label="طريقة العرض">
      <button data-view="grid" aria-pressed="${state.view==='grid'}" title="شبكة"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg></button>
      <button data-view="list" aria-pressed="${state.view==='list'}" title="قائمة"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>
    </div>
    <button class="control" id="refresh" title="تحديث المكتبة"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/></svg></button>
  </div>`;

  /* شريط المواد: بيتغير مع الصف والنوع والبحث */
  const subjCounts = {};
  base.forEach(b => { subjCounts[b.subject] = (subjCounts[b.subject] || 0) + 1; });
  const subjKeys = subjectOrder().filter(k => subjCounts[k]);
  /* شريط المواد بيظهر بعد ما البيانات الكاملة توصل، لأن عدّاده بيتحسب من الملفات نفسها */
  const rail = (showList && subjKeys.length > 1 && (state.allLoaded || state.subject !== 'all'))
    ? `<div class="subjbar" role="group" aria-label="تصفية حسب المادة">
        <span class="subjbar-lab">المادة</span>
        <div class="subjbar-scroll">
          <button class="pill" data-subject="all" aria-pressed="${state.subject === 'all'}">كل المواد <span class="n">${base.length}</span></button>
          ${subjKeys.map(k => `<button class="pill" data-subject="${esc(k)}" aria-pressed="${state.subject === k}">${esc(subjectLabel(k))} <span class="n">${subjCounts[k]}</span></button>`).join('')}
        </div>
      </div>`
    : '';

  let body;
  if (state.loading) body = skeleton();
  else if (state.error) body = emptyState('مش قادر أحمّل المكتبة', state.error, `<button class="btn btn-primary" id="retry">إعادة المحاولة</button>`);
  else if (!state.books.length) body = emptyState('المكتبة فاضية لسه', 'أول ما ترفع أول ملف PDF هيظهر هنا على طول.');
  else if (!list.length) body = emptyState('مفيش نتائج مطابقة', 'جرّب كلمة بحث تانية أو اختار صف مختلف.', `<button class="btn btn-soft" id="clear-filters">مسح الفلاتر</button>`);
  else if (showGrades) body = gradeCardsHTML(group);
  else {
    const head = showStages ? `<div class="sect-head"><h2>أحدث الملفات</h2><span class="sect-n">${totalForPages} ملف</span></div>` : '';
    const cards = parts.map((p, i) => `<section class="subj" data-subj="${esc(p.key)}">
      <div class="subj-head">
        <span class="subj-idx">${arNum(i + 1)}</span>
        <h2 class="subj-name">${esc(p.label)}</h2>
        <span class="subj-n">${fileCount(p.books.length)}</span>
      </div>
      <div class="grid${state.view === 'list' ? ' list' : ''}">${p.books.map(cardHTML).join('')}</div>
    </section>`).join('');
    body = (showStages ? stageCardsHTML() : '') + head + `<div id="files-top"></div>` + cards + pagerHTML(list.length, page);
  }

  const filtered = state.stage !== 'all' || state.section !== 'all' || state.subject !== 'all' || !!state.q;
  const countLine = (!state.loading && !state.error && state.books.length && showList)
    ? `<div class="count-line"><div class="res"><b>${totalForPages}</b> ملف${state.subject !== 'all' ? ` في ${esc(subjectLabel(state.subject))}` : ''}${state.q ? ` لـ «${esc(state.q)}»` : ''}${totalForPages > PER_PAGE ? ` · صفحة ${arDigit(page)} من ${arDigit(Math.ceil(totalForPages / PER_PAGE))}` : ''}</div>${filtered ? `<button class="linkbtn" id="clear-filters-2">مسح الفلاتر</button>` : ''}</div>`
    : '';

  const showToolbar = showList;
  $('#app').innerHTML = hero + (showToolbar ? toolbar : '') + rail + countLine + body;
  bindHome();
}

function bindHome() {
  $$('#app .pill[data-section]').forEach(el => el.addEventListener('click', () => {
    ensureData();
    state.section = el.dataset.section; store.set('q_section', state.section); state.page = 1; renderHome();
  }));
  $$('#app .pill[data-subject]').forEach(el => el.addEventListener('click', () => {
    ensureData();
    state.subject = el.dataset.subject; store.set('q_subject', state.subject); state.page = 1; renderHome();
  }));
  $$('#app [data-group]').forEach(el => el.addEventListener('click', () => {
    ensureData();
    const g = el.dataset.group || '';
    state.group = g; store.set('q_group', g);
    state.stage = 'all'; store.set('q_stage', 'all');
    state.section = 'all'; store.set('q_section', 'all');
    state.subject = 'all'; store.set('q_subject', 'all');
    state.page = 1;
    const target = g ? '#/stage/' + g : '#/';
    if (location.hash === target) render(); else location.hash = target;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
  $$('#app [data-grade]').forEach(el => el.addEventListener('click', () => {
    ensureData();
    const k = el.dataset.grade;
    state.stage = k; store.set('q_stage', k);
    state.group = groupOf(k); store.set('q_group', state.group);
    state.section = 'all'; store.set('q_section', 'all');
    state.subject = 'all'; store.set('q_subject', 'all');
    state.page = 1;
    const target = '#/grade/' + encodeURIComponent(k);
    if (location.hash === target) render(); else location.hash = target;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
  $$('#app .pager .pg[data-page]').forEach(el => el.addEventListener('click', () => {
    const p = parseInt(el.dataset.page, 10);
    if (!p || p < 1) return;
    ensureData();
    state.page = p;
    renderHome();
    const top = $('#files-top');
    if (top) { const y = top.getBoundingClientRect().top + window.scrollY - 90; window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); }
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
  const sort = $('#sort');
  if (sort) sort.addEventListener('change', () => { ensureData(); state.sort = sort.value; store.set('q_sort', state.sort); state.page = 1; renderHome(); });
  $$('#app .view-toggle button').forEach(el => el.addEventListener('click', () => {
    state.view = el.dataset.view; store.set('q_view', state.view); renderHome();
  }));
  const rf = $('#refresh'); if (rf) rf.addEventListener('click', () => refreshLibrary());
  const rt = $('#retry'); if (rt) rt.addEventListener('click', () => loadLibrary(true));
  $$('#clear-filters, #clear-filters-2').forEach(b => b.addEventListener('click', () => {
    state.stage = 'all'; state.section = 'all'; state.subject = 'all'; state.q = ''; state.page = 1;
    if ($('#search')) $('#search').value = '';
    if ($('#search-clear')) $('#search-clear').hidden = true;
    store.set('q_stage', 'all'); store.set('q_section', 'all'); store.set('q_subject', 'all');
    if (location.hash && location.hash !== '#/') location.hash = '#/'; else render();
  }));
  bindFavs();
}

function bindFavs() {
  $$('#app .fav').forEach(btn => btn.addEventListener('click', (e) => {
    e.preventDefault();
    toggleFav(btn.dataset.id);
    btn.setAttribute('aria-pressed', String(isFav(btn.dataset.id)));
    if (location.hash.startsWith('#/fav')) renderList('fav');
  }));
}

function renderList(kind) {
  ensureData();
  const ids = kind === 'fav' ? store.get('q_favs', []) : store.get('q_recent', []);
  const books = ids.map(id => state.books.find(b => b.id === id)).filter(Boolean);
  const title = kind === 'fav' ? 'المفضلة' : 'آخر ما قرأت';
  const sub = kind === 'fav' ? 'الملفات اللي حفظتها للرجوع السريع.' : 'أحدث الملفات اللي فتحتها.';
  const head = `<div class="crumbs"><a href="#/">الرئيسية</a><span>/</span><span>${esc(title)}</span></div>
    <section class="hero"><div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div></section>`;
  const body = state.loading ? skeleton(4)
    : books.length ? `<div class="grid${state.view === 'list' ? ' list' : ''}">${books.map(cardHTML).join('')}</div>`
    : emptyState(kind === 'fav' ? 'مفيش ملفات في المفضلة' : 'لسه مفتحتش أي ملف', 'اضغط النجمة ★ على أي ملف وهو هيتحفظ هنا.', `<a class="btn btn-primary" href="#/">اتفرج على المكتبة</a>`);
  $('#app').innerHTML = head + body;
  bindFavs();
}

function renderBook(id) {
  const b = state.books.find(x => x.id === id);
  /* رابط مباشر لملف لسه ما اتحمّلش: نحمّل الفهرس الكامل ونجرب تاني */
  if (!b && !state.allLoaded) {
    if (!state.loading) { $('#app').innerHTML = skeleton(2); }
    loadAll().then(() => renderBook(id));
    return;
  }
  if (!b) {
    $('#app').innerHTML = state.loading ? skeleton(2)
      : `<div class="crumbs"><a href="#/">الرئيسية</a><span>/</span><span>ملف غير موجود</span></div>${emptyState('الملف مش موجود', 'يمكن الرابط قديم أو الملف اتشال.', `<a class="btn btn-primary" href="#/">ارجع للمكتبة</a>`)}`;
    return;
  }
  addRecent(b.id);
  countBookView(b.id);
  const mirrors = pdfMirrors(b);
  const url = mirrors[0].url;
  const shareUrl = location.href;
  const tags = [
    `<span class="tag green">${esc(stageLabel(b.stage))}</span>`,
    `<span class="tag">${esc(subjectLabel(b.subject))}</span>`,
    `<span class="tag">${esc(sectionLabel(b.section))}</span>`,
    b.pages ? `<span class="tag">${b.pages} صفحة</span>` : '',
    b.size ? `<span class="tag">${fmtSize(b.size)}</span>` : '',
    b.date ? `<span class="tag">${esc(fmtDate(b.date))}</span>` : ''
  ].join('');
  $('#app').innerHTML = `
    <div class="crumbs"><a href="#/">الرئيسية</a><span>/</span><a href="#/" data-stage-jump="${esc(b.stage)}">${esc(stageLabel(b.stage))}</a><span>/</span><span>${esc(sectionLabel(b.section))}</span></div>
    <div class="book-head">
      <div class="book-cover" style="--sc:${stageColor(b.stage)}">
        <div class="bc-t">${esc(b.title)}</div>
        <div class="bc-b">القيصر — ${esc(stageLabel(b.stage))}</div>
      </div>
      <div class="book-info">
        <h1>${esc(b.title)}</h1>
        <div class="book-tags">${tags}</div>
        ${b.desc ? `<p class="book-desc">${esc(b.desc)}</p>` : ''}
        <div class="book-actions">
          <a class="btn btn-primary" data-dl="${esc(b.id)}" href="${url}" download><svg viewBox="0 0 24 24"><path d="M12 3v12m0 0 4.5-4.5M12 15l-4.5-4.5M4 20h16"/></svg> تحميل الملف</a>
          <a class="btn btn-ghost" href="${url}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M9 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-4"/></svg> فتح في نافذة</a>
          <button class="btn btn-soft" id="copy-link"><svg viewBox="0 0 24 24"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M15 5.5A2.5 2.5 0 0 0 12.5 3H5.5A2.5 2.5 0 0 0 3 5.5v7A2.5 2.5 0 0 0 5.5 15"/></svg> نسخ الرابط</button>
          <a class="btn btn-ghost" href="https://wa.me/?text=${encodeURIComponent(b.title + ' — ' + shareUrl)}" target="_blank" rel="noopener">مشاركة واتساب</a>
          <button class="mini fav" data-id="${esc(b.id)}" aria-pressed="${isFav(b.id)}" title="أضف للمفضلة" aria-label="أضف للمفضلة"><svg viewBox="0 0 24 24"><path d="m12 3.6 2.6 5.3 5.9.9-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.8l5.9-.9L12 3.6Z"/></svg></button>
        </div>
      </div>
    </div>
    <div class="viewer-wrap">
      <div class="viewer-bar">
        <span>عرض الملف</span><span class="spacer"></span>
        <span>${b.pages ? b.pages + ' صفحة · ' : ''}${fmtSize(b.size)}</span>
      </div>
      <div id="pv-root" class="pv-root" dir="rtl"></div>
    </div>`;
  mountViewer(b, mirrors);
  const cl = $('#copy-link');
  if (cl) cl.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(shareUrl); toast('تم نسخ الرابط'); }
    catch (e) { toast('انسخ الرابط من شريط العنوان'); }
  });
  bindFavs();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/* ---------- favorites / recent ---------- */
const isFav = (id) => store.get('q_favs', []).includes(id);
function toggleFav(id) {
  const favs = store.get('q_favs', []);
  const i = favs.indexOf(id);
  if (i >= 0) { favs.splice(i, 1); toast('تم الحذف من المفضلة'); }
  else { favs.push(id); toast('تم الحفظ في المفضلة'); }
  store.set('q_favs', favs);
}
function addRecent(id) {
  const r = store.get('q_recent', []).filter(x => x !== id);
  r.unshift(id); store.set('q_recent', r.slice(0, 12));
}

/* ---------- misc ui ---------- */
let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200);
}
/* المظهر الافتراضي فاتح. قبل كده كان بيمشي على إعداد النظام، وده اللي كان بيخلي
   الموقع غامق على موبايل المستخدم. اختياره من زرار المظهر بيتحفظ وبيكسب دايمًا. */
const THEME_COLOR = { light: '#F4F6F8', dark: '#0E1620' };
function applyTheme(t) {
  t = t === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = t;
  store.set('q_theme', t);
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute('content', THEME_COLOR[t]);
  $$('#theme-seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.setTheme === t)));
}
function renderSocial() {
  const el = $('#footer-social');
  if (!el) return;
  el.innerHTML = SOCIAL.map(s => `<a href="${s.url}" target="_blank" rel="noopener" title="${esc(s.name)}" aria-label="${esc(s.name)}"><svg viewBox="0 0 24 24" aria-hidden="true">${s.svg}</svg></a>`).join('');
}
/* ---------- إضافة المكتبة لشاشة الهاتف (PWA — المسار الثانوي) ----------
   التطبيق الرئيسي هو الـ APK (بيتحضّر منفصل). ده المسار البديل: الطريقة الوحيدة
   على آيفون/آيباد، وخيار احتياطي لباقي الأجهزة. الزر بيظهر في الفوتر بس لما
   التثبيت يكون متاح (أو على iOS دايمًا، لأن سفاري مبيديش حدث تثبيت). */
let deferredInstall = null;
const isIosDevice = () => /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const inStandaloneMode = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function openInstallHelp() {
  const d = $('#modal');
  $('#modal-title').textContent = 'إضافة المكتبة لشاشة هاتفك';
  $('#modal-body').innerHTML = isIosDevice()
    ? `<p>عشان تفتح المكتبة كتطبيق على الآيفون أو الآيباد:</p>
       <ol>
         <li>اضغط زر <b>المشاركة</b> (المربع اللي فيه سهم لفوق) في سفاري.</li>
         <li>اختار <b>«إضافة إلى الشاشة الرئيسية»</b> (Add to Home Screen).</li>
         <li>اضغط <b>«إضافة»</b> — هتلاقي أيقونة «مكتبة القيصر» على شاشتك وتفتح منها مباشرة.</li>
       </ol>`
    : `<p>عشان تضيف المكتبة لشاشة هاتفك من غير تطبيق:</p>
       <ol>
         <li>افتح قائمة المتصفح (<b>⋮</b> في كروم).</li>
         <li>اختار <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b>.</li>
         <li>هتلاقي أيقونة «مكتبة القيصر» على شاشتك وتفتح منها مباشرة.</li>
       </ol>`;
  d.showModal();
}
function setupInstall() {
  const btn = $('#install-btn');
  if (!btn) return;
  if (inStandaloneMode()) { btn.hidden = true; return; }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstall = e;
    btn.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    deferredInstall = null;
    btn.hidden = true;
    toast('تم تثبيت التطبيق — هتلاقيه على شاشتك');
  });
  if (isIosDevice()) btn.hidden = false; // iOS مبيسمعش حدث التثبيت — نظهر الزر دايمًا مع شرح
  btn.addEventListener('click', async () => {
    if (deferredInstall) {
      deferredInstall.prompt();
      try { await deferredInstall.userChoice; } catch (e) {}
      deferredInstall = null;
      btn.hidden = true;
    } else {
      openInstallHelp();
    }
  });
}

function openHowTo() {
  const d = $('#modal');
  $('#modal-title').textContent = 'إضافة ملفات للمكتبة';
  $('#modal-body').innerHTML = `
    <p><a class="btn btn-primary" href="admin.html">افتح لوحة التحكم</a></p>
    <p>من لوحة التحكم تختار الصف والنوع وترفع الـ PDF، وتعدّل العنوان أو تحذف ملف — كل ده من المتصفح من غير جيت هاب.</p>
    <hr>
    <p>ولو حبيت من جيت هاب مباشرة: ملفات الـ PDF بتتخزن على فرع لوحده اسمه <code>pdfs-store</code> (مش <code>main</code> — فرع main لملفات الموقع بس، ورفع PDF عليه بيكسّر نشر الموقع). كل صف له مجلد وكل نوع له مجلد جواه:</p>
    <ol>
      <li>افتح المستودع على جيت هب وبدّل لفرع <code>pdfs-store</code> → مجلد <code>pdfs</code> → مجلد الصف (مثال <code>sec1</code>).</li>
      <li>ادخل مجلد النوع (<code>notes</code> مذكرات، <code>books</code> كتب، <code>summaries</code> ملخصات، <code>exams</code> امتحانات) وارفع الـ PDF.</li>
      <li>اسم الملف هو اللي هيظهر كعنوان، فسمّيه زي ما تحب يظهر للطلبة.</li>
      <li>خلاص. الصفحة بتحدّث نفسها، ولو مش ظاهر اضغط زر التحديث في المكتبة.</li>
    </ol>
    <p>الصفوف: <code>prim1</code>–<code>prim6</code> (ابتدائي) <code>prep1</code> <code>prep2</code> <code>prep3</code> <code>sec1</code> <code>sec2</code> <code>sec3</code></p>`;
  d.showModal();
}
function refreshLibrary() {
  store.del('q_tree');
  toast('جاري تحديث المكتبة…');
  state.allLoaded = false; allPromise = null;
  loadLibrary(true);
}

/* ---------- routing ---------- */
/* عارض الـ PDF داخل الصفحة (assets/pdfviewer.js بيتحمّل أول ما حد يفتح ملف) */
let pvScript = null;
function mountViewer(b, mirrors) {
  const root = $('#pv-root');
  if (!root) return;
  const url = mirrors[0].url;
  /* لما مرآة تنجح: زراير التحميل/الفتح تتوجّه لنفس المرآة، والمرآة تتفتكر للمرات الجاية */
  const onMirror = (id, mUrl) => {
    store.set(MIRROR_KEY, id);
    const dl = document.querySelector('.book-actions a[data-dl]');
    const op = document.querySelector('.book-actions a[target="_blank"]');
    if (dl) dl.href = mUrl;
    if (op) op.href = mUrl;
  };
  const go = () => { window._pv = window.QViewer.mount(root, { url, mirrors, size: b.size, title: b.title, downloadHref: url, dlId: b.id, onMirror }); };
  if (window.QViewer) return go();
  if (!pvScript) pvScript = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'assets/pdfviewer.js'; s.onload = res; s.onerror = () => { pvScript = null; rej(); };
    document.head.appendChild(s);
  });
  pvScript.then(() => { if (document.body.contains(root) && !window._pv) go(); }).catch(() => {
    root.innerHTML = '<div class="viewer-note">تعذّر تحميل العارض. <a href="' + url + '" target="_blank" rel="noopener">افتح الملف</a> أو <a href="' + url + '" download>حمّله</a>.</div>';
  });
}

function route() {
  if (window._pv) { try { window._pv.destroy(); } catch (e) {} window._pv = null; }
  const h = location.hash.replace(/^#\/?/, '');
  const parts = h.split('/').filter(Boolean);
  if (parts[0] === 'book' && parts[1]) renderBook(decodeURIComponent(parts.slice(1).join('/')));
  else if (parts[0] === 'fav') renderList('fav');
  else if (parts[0] === 'recent') renderList('recent');
  else if (parts[0] === 'stage' && parts[1]) {
    const g = groupByKey(decodeURIComponent(parts[1]));
    if (g) {
      state.group = g.key; store.set('q_group', g.key);
      state.stage = 'all'; store.set('q_stage', 'all');
      state.section = 'all'; store.set('q_section', 'all');
      state.subject = 'all'; store.set('q_subject', 'all');
      state.page = 1;
    }
    renderHome();
  }
  else if (parts[0] === 'grade' && parts[1]) {
    const k = decodeURIComponent(parts[1]);
    state.stage = k; store.set('q_stage', k);
    state.group = groupOf(k); store.set('q_group', state.group);
    state.section = 'all'; store.set('q_section', 'all');
    state.subject = 'all'; store.set('q_subject', 'all');
    state.page = 1;
    renderHome();
  }
  else {
    state.stage = 'all'; store.set('q_stage', 'all');
    state.group = ''; store.set('q_group', '');
    renderHome();
  }
}
function render() {
  route(); renderStagebar();
  if (!state.allLoaded && state.stage && state.stage !== 'all') loadStage(state.stage);
}

/* ---------- init ---------- */
document.addEventListener('DOMContentLoaded', () => {
  const forcedTheme = new URLSearchParams(location.search).get('theme');
  applyTheme(forcedTheme === 'dark' || forcedTheme === 'light' ? forcedTheme : store.get('q_theme', 'light'));
  renderSocial();
  $$('#theme-seg button').forEach(btn => btn.addEventListener('click', () => {
    const next = btn.dataset.setTheme;
    applyTheme(next);
    toast(next === 'dark' ? 'الوضع الغامق' : 'الوضع الفاتح');
  }));
  const s = $('#search');
  let deb;
  s.addEventListener('input', () => {
    clearTimeout(deb);
    deb = setTimeout(() => { ensureData(); state.q = s.value; state.page = 1; $('#search-clear').hidden = !s.value; if (location.hash && location.hash !== '#/') location.hash = '#/'; else renderHome(); }, 130);
  });
  $('#search-form').addEventListener('submit', e => e.preventDefault());
  $('#search-clear').addEventListener('click', () => { s.value = ''; state.q = ''; state.page = 1; $('#search-clear').hidden = true; renderHome(); s.focus(); });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && document.activeElement !== s) { e.preventDefault(); s.focus(); }
    if (e.key === 'Escape' && document.activeElement === s) { s.value = ''; state.q = ''; state.page = 1; renderHome(); }
  });
  countVisit();
  document.addEventListener('click', (e) => {
    const a = e.target && e.target.closest ? e.target.closest('a[data-dl]') : null;
    if (a) countDownload(a.getAttribute('data-dl'));
  }, true);
  const syncHdr = () => document.documentElement.style.setProperty('--hdr', $('#hdr').offsetHeight + 'px');
  syncHdr();
  addEventListener('resize', syncHdr);
  $('#how-add').addEventListener('click', openHowTo);
  $('#modal-close').addEventListener('click', () => $('#modal').close());
  window.addEventListener('hashchange', render);
  setupInstall();
  // جوه تطبيق الأندرويد مفيش service worker خالص: عشان التطبيق ما يعلقش على نسخة قديمة من الكاش
  if ('serviceWorker' in navigator && !/ElbiaaLibraryApp/.test(navigator.userAgent)) navigator.serviceWorker.register('sw.js').catch(() => {});
  loadLibrary(false);
});
