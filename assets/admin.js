/* =========================================================
   لوحة تحكم مكتبة القيصر — إعداد مستر أحمد البياع
   ترفع الملفات وتعدّلها في المستودع مباشرة من المتصفح
   ========================================================= */

export const REPO = { owner: 'a7medelbia3', repo: 'elbiaa-library', branch: 'main', pdfBranch: 'pdfs-store' };
const API = 'https://api.github.com';

/* روابط الـ PDF: الملفات على فرع pdfs-store، وبتتفتح من raw.githubusercontent الأول
   لأن rawcdn.githack.com مش بيتحل على شبكات كتير (منها مصر). نفس ترتيب app.js — أي تعديل هنا لازم يتعدل هناك. */
export function pdfUrl(b) {
  return 'https://raw.githubusercontent.com/' + REPO.owner + '/' + REPO.repo + '/' + (b.ref || REPO.pdfBranch) + '/' + encodeURI(b.file);
}

/* ---------- عدّاد الزيارات (Abacus — نفس إعدادات app.js) ---------- */
const STATS = { base: 'https://abacus.jasoncameron.dev', ns: 'a7medelbia3.github.io' };
/* نفس دالة التجزئة في app.js — أي تعديل هنا لازم يتعدل هناك */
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
const dayStamp = () => {
  const d = new Date(), p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
};
async function statGet(key) {
  const r = await fetch(STATS.base + '/get/' + STATS.ns + '/' + key, { cache: 'no-store' });
  if (r.status === 404) return 0;
  if (!r.ok) {
    const e = new Error('عداد ' + r.status);
    e.status = r.status;
    e.retryAfter = Number(r.headers.get('Retry-After')) || 1200;
    throw e;
  }
  const j = await r.json();
  return Number(j.value) || 0;
}

export const STAGES = [
  { slug: 'prim1', label: 'الأول الابتدائي' },
  { slug: 'prim2', label: 'الثاني الابتدائي' },
  { slug: 'prim3', label: 'الثالث الابتدائي' },
  { slug: 'prim4', label: 'الرابع الابتدائي' },
  { slug: 'prim5', label: 'الخامس الابتدائي' },
  { slug: 'prim6', label: 'السادس الابتدائي' },
  { slug: 'prep1', label: 'الأول الإعدادي' },
  { slug: 'prep2', label: 'الثاني الإعدادي' },
  { slug: 'prep3', label: 'الثالث الإعدادي' },
  { slug: 'sec1', label: 'الأول الثانوي' },
  { slug: 'sec2', label: 'الثاني الثانوي' },
  { slug: 'sec3', label: 'الثالث الثانوي' }
];
const STAGE_LABELS = Object.fromEntries(STAGES.map(s => [s.slug, s.label]));
const STAGE_ORDER = STAGES.map(s => s.slug).concat(['primary', 'other']);

export const SECTIONS = [
  { slug: 'notes', label: 'مذكرات' },
  { slug: 'books', label: 'كتب' },
  { slug: 'summaries', label: 'ملخصات' },
  { slug: 'exams', label: 'امتحانات' },
  { slug: 'reviews', label: 'مراجعات' },
  { slug: 'homework', label: 'واجبات' },
  { slug: 'models', label: 'نماذج' },
  { slug: 'tests', label: 'اختبارات' }
];
const SECTION_LABELS = Object.fromEntries(SECTIONS.map(s => [s.slug, s.label]));

/* ---------- أدوات مساعدة ---------- */
export const stageLabel = (s) => STAGE_LABELS[s] || (s && s !== 'other' ? String(s).replace(/[-_]/g, ' ') : 'عام');
export const sectionLabel = (s) => SECTION_LABELS[s] || (s && s !== 'other' ? String(s).replace(/[-_]/g, ' ') : 'ملفات');

export const slug = (s) => String(s).replace(/[^\w\u0600-\u06FF]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

export function titleFromFile(p) {
  const base = String(p).split('/').pop().replace(/\.pdf$/i, '');
  let t = base;
  try { t = decodeURIComponent(base); } catch (e) { /* اسم مش مشفّر */ }
  return t.replace(/_+/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

export function safeName(name) {
  let n = String(name || '').trim();
  try { n = decodeURIComponent(n); } catch (e) { /* ignore */ }
  n = n.replace(/\.pdf$/i, '');
  n = n.replace(/[\\/:*?"<>|#%{}^~`\[\]]+/g, '-');
  n = n.replace(/\s+/g, ' ').trim();
  return (n || 'ملف') + '.pdf';
}

export const todayISO = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
};

export function toBase64(bytes) {
  if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
  let out = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    out += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(out);
}

export function fromBase64(b64) {
  const clean = String(b64 || '').replace(/\s+/g, '');
  if (typeof Buffer !== 'undefined') return Buffer.from(clean, 'base64').toString('utf8');
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder('utf-8').decode(bytes);
}

export function fmtSize(b) {
  if (!b) return '—';
  const mb = b / 1048576;
  return mb >= 1 ? mb.toFixed(1).replace('.0', '') + ' م.ب' : Math.max(1, Math.round(b / 1024)) + ' ك.ب';
}

export function fmtDate(d) {
  if (!d) return '—';
  const t = new Date(d);
  if (isNaN(t)) return '—';
  try { return t.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' }); }
  catch (e) { return d; }
}

/* ---------- بناء الفهرس library.json ---------- */
export function buildIndex(pdfs, prevIndex, extraMeta = {}) {
  const prevByFile = new Map((((prevIndex || {}).books) || []).map(b => [b.file, b]));
  const today = todayISO();
  const books = pdfs.map((p) => {
    const prev = prevByFile.get(p.path) || {};
    const meta = extraMeta[p.path] || {};
    const parts = p.path.split('/');
    const stage = prev.stage || meta.stage || (parts.length > 2 ? parts[1] : 'other');
    const section = prev.section || meta.section || (parts.length > 3 ? parts[2] : 'other');
    return {
      id: prev.id || slug(p.path),
      title: prev.title || meta.title || titleFromFile(p.path),
      stage,
      section,
      file: p.path,
      ref: prev.ref || meta.ref || null,
      pages: prev.pages != null ? prev.pages : (meta.pages != null ? meta.pages : null),
      size: p.size != null ? p.size : (prev.size != null ? prev.size : null),
      date: prev.date || meta.date || today,
      desc: prev.desc || ''
    };
  });

  books.sort((a, b) => {
    const sa = STAGE_ORDER.indexOf(a.stage), sb = STAGE_ORDER.indexOf(b.stage);
    const ra = sa < 0 ? 99 : sa, rb = sb < 0 ? 99 : sb;
    if (ra !== rb) return ra - rb;
    if (a.section !== b.section) return String(a.section).localeCompare(String(b.section), 'ar');
    return String(a.title).localeCompare(String(b.title), 'ar');
  });

  const stages = STAGE_ORDER
    .filter(s => books.some(b => b.stage === s))
    .concat([...new Set(books.map(b => b.stage))].filter(s => !STAGE_ORDER.includes(s)))
    .map(s => ({ slug: s, label: stageLabel(s) }));
  const sections = [...new Set(books.map(b => b.section))]
    .map(s => ({ slug: s, label: sectionLabel(s) }));

  return {
    updated: new Date().toISOString(),
    count: books.length,
    stages,
    sections,
    books
  };
}

/* ---------- عميل GitHub ---------- */
export class GitHub {
  constructor(token, repo = REPO) {
    this.token = token;
    this.repo = repo;
  }

  base(path) {
    return API + '/repos/' + this.repo.owner + '/' + this.repo.repo + path;
  }

  async call(method, path, body) {
    const res = await fetch(this.base(path), {
      method,
      cache: 'no-store',
      headers: {
        Authorization: 'Bearer ' + this.token,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = { raw: text }; }
    if (!res.ok) {
      const err = new Error((data && data.message) || ('HTTP ' + res.status));
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  repoInfo() {
    return this.call('GET', '');
  }

  headSha(branch) {
    return this.call('GET', '/git/ref/heads/' + (branch || this.repo.branch) + '?t=' + Date.now()).then(r => r.object.sha);
  }

  tree(branch) {
    return this.call('GET', '/git/trees/' + (branch || this.repo.pdfBranch) + '?recursive=1');
  }

  async readText(path) {
    try {
      const j = await this.call('GET', '/contents/' + encodeURI(path) + '?ref=' + this.repo.branch + '&t=' + Date.now());
      if (!j || !j.content) return null;
      return fromBase64(j.content);
    } catch (e) {
      if (e.status === 404) return null;
      throw e;
    }
  }

  async readJson(path) {
    const t = await this.readText(path);
    if (!t) return null;
    try { return JSON.parse(t); } catch (e) { return null; }
  }

  async createBlob(bytes) {
    return this.call('POST', '/git/blobs', { content: toBase64(bytes), encoding: 'base64' });
  }

  async commit({ message, adds = [], deletes = [], branch }) {
    const ref = branch || this.repo.branch;
    const entries = [
      ...adds.map(a => ({ path: a.path, mode: '100644', type: 'blob', sha: a.blobSha })),
      ...deletes.map(p => ({ path: p, mode: '100644', type: 'blob', sha: null }))
    ];
    let lastErr = null;
    // جيت هاب أحيانًا بيرجّع نسخة قديمة من الفرع، فبنعيد المحاولة بدل ما الحفظ يفشل
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const parentSha = await this.headSha(ref);
        const parent = await this.call('GET', '/git/commits/' + parentSha);
        const tree = await this.call('POST', '/git/trees', { base_tree: parent.tree.sha, tree: entries });
        const commit = await this.call('POST', '/git/commits', { message, tree: tree.sha, parents: [parentSha] });
        await this.call('PATCH', '/git/refs/heads/' + ref, { sha: commit.sha, force: false });
        return commit;
      } catch (e) {
        lastErr = e;
        const txt = String((e && e.message) || '') + ' ' + String((e && e.status) || '');
        if (!/fast forward|conflict|422|409/i.test(txt)) throw e;
        await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
      }
    }
    throw lastErr || new Error('تعذر الحفظ');
  }
}

/* ---------- العمليات ---------- */
export async function loadLibrary(gh) {
  const [tree, index] = await Promise.all([gh.tree(), gh.readJson('library.json')]);
  const pdfs = (tree.tree || [])
    .filter(t => t.type === 'blob' && /^pdfs\/.+\.pdf$/i.test(t.path))
    .map(t => ({ path: t.path, size: t.size, sha: t.sha }));
  return { pdfs, index, books: buildIndex(pdfs, index).books };
}

function indexBlobText(index) {
  return new TextEncoder().encode(JSON.stringify(index, null, 2) + '\n');
}

function uniquePath(base, taken) {
  const set = new Set(taken);
  if (!set.has(base)) return base;
  const dir = base.slice(0, base.lastIndexOf('/') + 1);
  const name = base.slice(base.lastIndexOf('/') + 1).replace(/\.pdf$/i, '');
  let i = 2;
  while (set.has(dir + name + ' (' + i + ').pdf')) i++;
  return dir + name + ' (' + i + ').pdf';
}

/**
 * رفع ملفات PDF: كل الملفات + الفهرس في كوميت واحد.
 * items: [{ name, bytes, pages, title }]
 */
export async function uploadPdfs(gh, items, { stage, section, onStep = () => {} } = {}) {
  if (!items || !items.length) throw new Error('مفيش ملفات');
  onStep('بقرأ المكتبة الحالية…');
  const state = await loadLibrary(gh);
  const taken = state.pdfs.map(p => p.path);
  const adds = [];
  const extraMeta = {};
  const added = [];

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    onStep(`برفع (${i + 1}/${items.length}): ${it.title || it.name}`);
    const path = uniquePath(`pdfs/${stage}/${section}/${safeName(it.name)}`, taken);
    taken.push(path);
    const blob = await gh.createBlob(it.bytes);
    adds.push({ path, blobSha: blob.sha });
    extraMeta[path] = { title: it.title || titleFromFile(path), pages: it.pages != null ? it.pages : null, stage, section };
    added.push({ path, size: it.bytes.length });
  }

  onStep('بحفظ الملفات…');
  const pdfCommit = await gh.commit({
    message: `لوحة التحكم: إضافة ${items.length} ملف`,
    adds,
    branch: gh.repo.pdfBranch
  });
  // ثبّت نسخة الـ CDN على الكوميت ده عشان الملفات الجديدة تظهر فورًا
  for (const a of added) {
    (extraMeta[a.path] = extraMeta[a.path] || {}).ref = pdfCommit.sha;
  }

  onStep('بحدّث فهرس المكتبة…');
  const nextIndex = buildIndex([...state.pdfs, ...added], state.index, extraMeta);
  const idxBlob = await gh.createBlob(indexBlobText(nextIndex));

  onStep('بحفظ الفهرس…');
  const commit = await gh.commit({
    message: 'لوحة التحكم: تحديث الفهرس',
    adds: [{ path: 'library.json', blobSha: idxBlob.sha }, ...await fastIndexAdds(gh, nextIndex)]
  });
  return { commit, index: nextIndex, added };
}

/**
/* ---------- فهرس التحميل السريع ----------
   نفس اللي بيعمله scripts/build-index.mjs: data/index.json (عدّادات + أحدث ٣٠ ملف)
   وdata/s/<stage>.json لكل صف. لازم يتكتب مع library.json في نفس الكوميت،
   وإلا الصفحة هتعرض عدّاد قديم لحد ما الفهرس الكامل يوصل. */
export function buildFastIndex(index) {
  const books = (index && index.books) || [];
  const v = String((index && index.updated) || books.length);
  const stages = {}; const sections = {}; const byStage = {};
  for (const b of books) {
    const s = b.stage || 'other';
    const sec = b.section || 'other';
    const st = (stages[s] = stages[s] || { n: 0, sections: {}, subjects: {} });
    st.n++;
    st.sections[sec] = (st.sections[sec] || 0) + 1;
    sections[sec] = (sections[sec] || 0) + 1;
    (byStage[s] = byStage[s] || []).push(b);
  }
  const latest = books.slice()
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
    .slice(0, 30);
  const files = {
    'data/index.json': JSON.stringify({ v, updated: (index && index.updated) || null, count: books.length, stages, sections, subjects: {}, latest })
  };
  for (const [s, list] of Object.entries(byStage)) {
    files['data/s/' + s + '.json'] = JSON.stringify({ v, stage: s, count: list.length, books: list });
    /* نفس الصف مقسوم على الأقسام: data/s/<stage>/_index.json + <section>.json */
    const bySec = {}; const meta = { v, stage: s, count: list.length, sections: {} };
    for (const b of list) { const sec = b.section || 'other'; (bySec[sec] = bySec[sec] || []).push(b); }
    for (const [sec, sl] of Object.entries(bySec)) {
      files['data/s/' + s + '/' + sec + '.json'] = JSON.stringify({ v, stage: s, section: sec, count: sl.length, books: sl });
      meta.sections[sec] = { n: sl.length };
    }
    files['data/s/' + s + '/_index.json'] = JSON.stringify(meta);
  }
  return files;
}
async function fastIndexAdds(gh, index) {
  const adds = [];
  for (const [path, text] of Object.entries(buildFastIndex(index))) {
    const blob = await gh.createBlob(text);
    adds.push({ path, blobSha: blob.sha });
  }
  return adds;
}

/**
 * تعديل بيانات ملفات (العنوان، الوصف، الصف، النوع) — بيكتب في library.json بس.
 * edits: { 'pdfs/…/x.pdf': { title, desc, stage, section } }
 */
export async function saveEdits(gh, edits, { onStep = () => {} } = {}) {
  onStep('بقرأ المكتبة الحالية…');
  const state = await loadLibrary(gh);
  const merged = state.books.map(b => (edits[b.file] ? { ...b, ...edits[b.file] } : b));
  const nextIndex = buildIndex(state.pdfs, { books: merged });
  onStep('بحفظ التعديلات…');
  const idxBlob = await gh.createBlob(indexBlobText(nextIndex));
  const commit = await gh.commit({
    message: 'لوحة التحكم: تعديل بيانات ' + Object.keys(edits).length + ' ملف',
    adds: [{ path: 'library.json', blobSha: idxBlob.sha }, ...await fastIndexAdds(gh, nextIndex)]
  });
  return { commit, index: nextIndex };
}

/** حذف ملفات */
export async function deleteFiles(gh, paths, { onStep = () => {} } = {}) {
  onStep('بقرأ المكتبة الحالية…');
  const state = await loadLibrary(gh);
  const remaining = state.pdfs.filter(p => !paths.includes(p.path));
  const nextIndex = buildIndex(remaining, state.index);
  onStep('بحذف الملفات…');
  await gh.commit({
    message: 'لوحة التحكم: حذف ' + paths.length + ' ملف',
    deletes: paths,
    branch: gh.repo.pdfBranch
  });
  const idxBlob = await gh.createBlob(indexBlobText(nextIndex));
  const commit = await gh.commit({
    message: 'لوحة التحكم: تحديث الفهرس',
    adds: [{ path: 'library.json', blobSha: idxBlob.sha }, ...await fastIndexAdds(gh, nextIndex)]
  });
  return { commit, index: nextIndex };
}

/** عدد صفحات PDF من المتصفح (اختياري — لو الشبكة سمحت) */
export async function countPages(bytes) {
  try {
    const lib = await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm');
    const doc = await lib.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
    return doc.getPageCount();
  } catch (e) {
    return null;
  }
}

/* =========================================================
   الواجهة
   ========================================================= */
const TOKEN_KEY = 'q_admin_token';
const SITE = 'https://a7medelbia3.github.io/elbiaa-library/';

function boot() {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let toastT;
  function toast(msg, bad) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast show' + (bad ? ' bad' : '');
    clearTimeout(toastT);
    toastT = setTimeout(() => { t.className = 'toast'; }, 3200);
  }

  const state = {
    gh: null,
    books: [],
    queue: [],
    busy: false,
    q: '',
    stage: 'all'
  };

  /* ---- login ---- */
  function showLogin(msg) {
    $('#view-app').hidden = true;
    $('#view-login').hidden = false;
    if (msg) $('#login-err').textContent = msg;
    setTimeout(() => $('#token').focus(), 50);
  }

  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || '';
    } catch (e) { return ''; }
  }

  async function signIn(token, remember) {
    const gh = new GitHub(token.trim());
    $('#login-btn').disabled = true;
    $('#login-err').textContent = '';
    try {
      const info = await gh.repoInfo();
      const perms = info.permissions || {};
      if (perms.push === false) {
        throw new Error('المفتاح ده مش مسموح له يكتب في المستودع. لازم يكون فيه Contents: Read and write.');
      }
      state.gh = gh;
      try {
        if (remember) { localStorage.setItem(TOKEN_KEY, token.trim()); sessionStorage.removeItem(TOKEN_KEY); }
        else { sessionStorage.setItem(TOKEN_KEY, token.trim()); localStorage.removeItem(TOKEN_KEY); }
      } catch (e) { /* ignore */ }
      $('#view-login').hidden = true;
      $('#view-app').hidden = false;
      $('#logout-btn').hidden = false;
      $('#refresh-btn').hidden = false;
      await refresh();
    } catch (e) {
      const m = e.status === 401
        ? 'المفتاح غلط أو انتهت صلاحيته. جرّب مفتاح جديد.'
        : (e.status === 404 ? 'المفتاح مش شايف المستودع. اتأكد إنه متاح لـ elbiaa-library.' : (e.message || 'مش قادر أدخل'));
      $('#login-err').textContent = m;
      state.gh = null;
    } finally {
      $('#login-btn').disabled = false;
    }
  }

  function logout() {
    try { localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(TOKEN_KEY); } catch (e) {}
    state.gh = null;
    state.books = [];
    $('#token').value = '';
    showLogin('');
    $('#logout-btn').hidden = true;
    $('#refresh-btn').hidden = true;
  }

  /* ---- data ---- */
  async function refresh(silent) {
    if (!state.gh) return;
    if (!silent) $('#files').innerHTML = '<div class="skel">بجيب قائمة الملفات…</div>';
    try {
      const { books } = await loadLibrary(state.gh);
      state.books = books;
      renderFiles();
      renderStats();
      loadVisitStats();
    } catch (e) {
      if (e.status === 401) { showLogin('انتهت صلاحية المفتاح. دخّل مفتاح جديد.'); return; }
      $('#files').innerHTML = '<div class="skel bad">مش قادر أجيب الملفات: ' + esc(e.message) + '</div>';
    }
  }

  function applyIndex(index) {
    if (!index) return;
    state.books = index.books || [];
    renderFiles();
    renderStats();
  }

  function renderStats() {
    const n = state.books.length;
    const stages = new Set(state.books.map(b => b.stage)).size;
    const last = state.books.map(b => b.date).filter(Boolean).sort().pop();
    $('#stats').innerHTML = `
      <div class="stat"><b>${n}</b><span>ملف في المكتبة</span></div>
      <div class="stat"><b>${stages}</b><span>صف فيه ملفات</span></div>
      <div class="stat"><b>${last ? esc(fmtDate(last)) : '—'}</b><span>آخر إضافة</span></div>`;
  }

  /* ---- إحصائيات الزيارات ---- */
  async function loadVisitStats() {
    const box = $('#visit-stats');
    if (!box) return;
    try {
      const [all, today, views, dls] = await Promise.all([
        statGet('visits'), statGet('visits-' + dayStamp()), statGet('views'), statGet('downloads')
      ]);
      box.hidden = false;
      box.innerHTML = `
        <div class="stat"><b>${all}</b><span>زيارة للموقع (الإجمالي)</span></div>
        <div class="stat"><b>${today}</b><span>زيارة النهارده</span></div>
        <div class="stat"><b>${views}</b><span>مرة فتح ملف</span></div>
        <div class="stat"><b>${dls}</b><span>مرة تحميل</span></div>`;
    } catch (e) {
      box.hidden = false;
      box.innerHTML = `<div class="stat" style="grid-column:1/-1"><b>—</b><span>عدّاد الزيارات مش متاح دلوقتي، اضغط تحديث بعد شوية</span></div>`;
    }
  }

  async function loadFileStats() {
    const btn = $('#load-file-stats'), status = $('#file-stats-status'), out = $('#file-stats');
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    const queue = state.books.slice();
    const total = queue.length;
    const rows = [];
    let done = 0;
    status.textContent = total ? `بحمّل الإحصائيات… 0/${total}` : 'المكتبة فاضية.';
    async function worker() {
      while (queue.length) {
        const b = queue.shift();
        let tries = 0, v = 0, d = 0, ok = false;
        while (tries < 4 && !ok) {
          try {
            v = await statGet('v-' + statKey(b.id));
            d = await statGet('d-' + statKey(b.id));
            ok = true;
          } catch (e) {
            tries++;
            await new Promise(r => setTimeout(r, (e.retryAfter || 1200) + 500 * tries));
          }
        }
        if (ok) rows.push({ title: b.title, stage: b.stage, v, d });
        done++;
        status.textContent = `بحمّل الإحصائيات… ${done}/${total}`;
      }
    }
    await Promise.all(Array.from({ length: 4 }, worker));
    rows.sort((x, y) => (y.v - x.v) || (y.d - x.d));
    const shown = rows.filter(r => r.v || r.d);
    const tv = rows.reduce((s, r) => s + r.v, 0), td = rows.reduce((s, r) => s + r.d, 0);
    out.innerHTML = shown.length ? `
      <div class="frow fstats-head">
        <div class="fmain"><b>الملف</b></div>
        <div class="fstats-nums"><span>فتح</span><span>تحميل</span></div>
      </div>` + shown.map(r => `
      <div class="frow">
        <div class="fmain">
          <div class="ftitle">${esc(r.title)}</div>
          <div class="fmeta"><span class="tag st">${esc(stageLabel(r.stage))}</span></div>
        </div>
        <div class="fstats-nums"><b>${r.v}</b><b>${r.d}</b></div>
      </div>`).join('') + `<p class="tiny">الإجمالي: ${tv} فتح · ${td} تحميل.</p>`
      : `<div class="empty">لسه مفيش أي فتح أو تحميل متسجّل.</div>`;
    status.textContent = '';
    btn.textContent = 'تحديث الإحصائيات';
    btn.disabled = false;
  }

  function filtered() {
    const q = state.q.trim().toLowerCase();
    return state.books.filter(b => {
      if (state.stage !== 'all' && b.stage !== state.stage) return false;
      if (!q) return true;
      const hay = [b.title, stageLabel(b.stage), sectionLabel(b.section)].join(' ').toLowerCase();
      return q.split(/\s+/).every(w => hay.includes(w));
    });
  }

  function renderFiles() {
    const list = filtered();
    $('#count').textContent = String(state.books.length);
    const stages = [...new Set(state.books.map(b => b.stage))];
    $('#stage-filter').innerHTML = `<option value="all">كل الصفوف</option>` +
      stages.map(s => `<option value="${esc(s)}"${state.stage === s ? ' selected' : ''}>${esc(stageLabel(s))}</option>`).join('');
    if (!list.length) {
      $('#files').innerHTML = `<div class="empty">${state.books.length ? 'مفيش نتائج مطابقة للبحث.' : 'المكتبة فاضية. ارفع أول ملف من فوق.'}</div>`;
      return;
    }
    $('#files').innerHTML = list.map(b => `
      <article class="frow" data-file="${esc(b.file)}">
        <div class="fmain">
          <div class="ftitle">${esc(b.title)}</div>
          <div class="fmeta">
            <span class="tag st">${esc(stageLabel(b.stage))}</span>
            <span class="tag">${esc(sectionLabel(b.section))}</span>
            <span>${esc(fmtSize(b.size))}</span>
            ${b.pages ? `<span>${b.pages} صفحة</span>` : ''}
            <span>${esc(fmtDate(b.date))}</span>
          </div>
        </div>
        <div class="factions">
          <a class="mini2" href="${pdfUrl(b)}" target="_blank" rel="noopener" title="فتح الملف">فتح</a>
          <button class="mini2" data-act="edit" data-file="${esc(b.file)}">تعديل</button>
          <button class="mini2 danger" data-act="del" data-file="${esc(b.file)}">حذف</button>
        </div>
      </article>`).join('');

    $$('#files [data-act="edit"]').forEach(el => el.addEventListener('click', () => openEdit(el.dataset.file)));
    $$('#files [data-act="del"]').forEach(el => el.addEventListener('click', () => onDelete(el.dataset.file, el)));
  }

  /* ---- edit ---- */
  function openEdit(file) {
    const b = state.books.find(x => x.file === file);
    if (!b) return;
    $('#e-file').value = file;
    $('#e-title').value = b.title;
    $('#e-desc').value = b.desc || '';
    $('#e-stage').value = b.stage;
    $('#e-section').value = b.section;
    $('#edit-dlg').showModal();
  }

  async function saveEdit() {
    const file = $('#e-file').value;
    const edits = {};
    edits[file] = {
      title: $('#e-title').value.trim() || titleFromFile(file),
      desc: $('#e-desc').value.trim(),
      stage: $('#e-stage').value,
      section: $('#e-section').value
    };
    $('#edit-save').disabled = true;
    $('#edit-err').textContent = '';
    try {
      const res = await saveEdits(state.gh, edits, { onStep: m => { $('#edit-err').textContent = m; } });
      $('#edit-dlg').close();
      toast('تم حفظ التعديل');
      applyIndex(res.index);
    } catch (e) {
      $('#edit-err').textContent = e.status === 401 ? 'انتهت صلاحية المفتاح.' : ('مش قادر أحفظ: ' + e.message + ' — جرّب تحفظ تاني.');
    } finally {
      $('#edit-save').disabled = false;
    }
  }

  function onDelete(file, btn) {
    if (btn && btn.dataset.confirm !== '1') {
      btn.dataset.confirm = '1';
      btn.textContent = 'تأكيد الحذف';
      setTimeout(() => { if (btn.isConnected) { btn.dataset.confirm = '0'; btn.textContent = 'حذف'; } }, 6000);
      return;
    }
    doDelete(file);
  }

  async function doDelete(file) {
    const b = state.books.find(x => x.file === file);
    if (!b) return;
    toast('بحذف الملف…');
    try {
      const res = await deleteFiles(state.gh, [file]);
      applyIndex(res.index);
      toast('تم حذف الملف');
    } catch (e) {
      toast('مش قادر أحذف: ' + e.message, true);
    }
  }

  /* ---- upload ---- */
  function renderQueue() {
    const ul = $('#queue');
    ul.innerHTML = state.queue.map((it, i) => `
      <li class="qitem">
        <div class="qname">
          <b>${esc(it.name)}</b>
          <span>${esc(fmtSize(it.bytes.length))}${it.pages ? ' · ' + it.pages + ' صفحة' : ''}</span>
        </div>
        <input class="qtitle" data-i="${i}" value="${esc(it.title)}" aria-label="عنوان الملف في المكتبة">
        <button class="mini2 danger" data-rm="${i}" aria-label="شيل من القائمة">×</button>
      </li>`).join('');
    $$('#queue [data-rm]').forEach(el => el.addEventListener('click', () => {
      state.queue.splice(Number(el.dataset.rm), 1);
      renderQueue();
    }));
    $$('#queue .qtitle').forEach(el => el.addEventListener('input', () => {
      state.queue[Number(el.dataset.i)].title = el.value;
    }));
    $('#do-upload').disabled = !state.queue.length || state.busy;
    $('#do-upload').textContent = state.queue.length ? `ارفع ${state.queue.length} ملف` : 'ارفع الملفات';
  }

  async function addFiles(fileList) {
    const files = Array.from(fileList || []).filter(f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf');
    if (!files.length) { toast('اختار ملفات PDF بس', true); return; }
    $('#up-status').textContent = 'بجهّز الملفات…';
    for (const f of files) {
      if (f.size > 50 * 1048576) { toast('«' + f.name + '» أكبر من 50 م.ب', true); continue; }
      const bytes = new Uint8Array(await f.arrayBuffer());
      const pages = await countPages(bytes);
      state.queue.push({ name: f.name, bytes, pages, title: titleFromFile(f.name) });
      renderQueue();
    }
    $('#up-status').textContent = '';
  }

  async function doUpload() {
    if (!state.queue.length || state.busy) return;
    state.busy = true;
    $('#do-upload').disabled = true;
    const stage = $('#up-stage').value;
    const section = $('#up-section').value;
    const items = state.queue.slice();
    try {
      const res = await uploadPdfs(state.gh, items, {
        stage, section,
        onStep: m => { $('#up-status').textContent = m; }
      });
      state.queue = [];
      renderQueue();
      $('#up-status').innerHTML = `تم الرفع ✅ — <a href="${SITE}?v=${Date.now()}" target="_blank" rel="noopener">شوف الموقع</a> (بيظهر خلال دقيقة تقريبًا)`;
      applyIndex(res.index);
      toast('تم رفع ' + items.length + ' ملف');
    } catch (e) {
      $('#up-status').textContent = e.status === 401 ? 'انتهت صلاحية المفتاح — دخّل مفتاح جديد.' : ('الرفع وقف: ' + e.message);
      toast('الرفع وقف', true);
    } finally {
      state.busy = false;
      renderQueue();
    }
  }

  /* ---- wiring ---- */
  document.addEventListener('DOMContentLoaded', () => {
    // قوائم الصفوف والنوع
    $('#up-stage').innerHTML = STAGES.map(s => `<option value="${s.slug}">${s.label}</option>`).join('');
    $('#up-section').innerHTML = SECTIONS.map(s => `<option value="${s.slug}">${s.label}</option>`).join('');
    $('#e-stage').innerHTML = STAGES.map(s => `<option value="${s.slug}">${s.label}</option>`).join('');
    $('#e-section').innerHTML = SECTIONS.map(s => `<option value="${s.slug}">${s.label}</option>`).join('');

    $('#login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      signIn($('#token').value, $('#remember').checked);
    });
    $('#logout-btn').addEventListener('click', logout);
    $('#refresh-btn').addEventListener('click', () => { toast('بحدّث…'); refresh(); });

    $('#pick').addEventListener('click', () => $('#file-input').click());
    $('#file-input').addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });

    const drop = $('#drop');
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', (e) => addFiles(e.dataTransfer.files));

    $('#do-upload').addEventListener('click', doUpload);
    const lfs = $('#load-file-stats');
    if (lfs) lfs.addEventListener('click', loadFileStats);
    $('#q').addEventListener('input', (e) => { state.q = e.target.value; renderFiles(); });
    $('#stage-filter').addEventListener('change', (e) => { state.stage = e.target.value; renderFiles(); });

    $('#edit-save').addEventListener('click', (e) => { e.preventDefault(); saveEdit(); });
    $('#edit-cancel').addEventListener('click', () => $('#edit-dlg').close());
    $('#edit-dlg').addEventListener('click', (e) => { if (e.target === $('#edit-dlg')) $('#edit-dlg').close(); });

    renderQueue();
    const t = getToken();
    if (t) { $('#token').value = t; signIn(t, true); }
    else showLogin('');
  });
}

if (typeof document !== 'undefined') boot();
