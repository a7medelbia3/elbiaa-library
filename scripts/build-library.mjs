/**
 * يبني library.json من ملفات الـ PDF الموجودة على فرع pdfs-store.
 * ملحوظة: الـ PDFs مش على main — main فيه ملفات الموقع بس عشان GitHub Pages
 * يفضل تحت حد الـ 1 جيجا. ترتيب المجلدات: pdfs/<الصف>/<النوع>/<اسم الملف>.pdf
 * اسم الملف هو عنوان الملف اللي يظهر في الموقع.
 *
 * التشغيل: node scripts/build-library.mjs > library.json
 */
const REPO = 'https://api.github.com/repos/a7medelbia3/elbiaa-library';
const PDF_BRANCH = 'pdfs-store';
const STAGE_ORDER = ['prim1', 'prim2', 'prim3', 'prim4', 'prim5', 'prim6', 'prep1', 'prep2', 'prep3', 'sec1', 'sec2', 'sec3', 'primary', 'other'];
const STAGE_LABELS = {
  prim1: 'الأول الابتدائي', prim2: 'الثاني الابتدائي', prim3: 'الثالث الابتدائي',
  prim4: 'الرابع الابتدائي', prim5: 'الخامس الابتدائي', prim6: 'السادس الابتدائي',
  prep1: 'الأول الإعدادي', prep2: 'الثاني الإعدادي', prep3: 'الثالث الإعدادي',
  sec1: 'الأول الثانوي', sec2: 'الثاني الثانوي', sec3: 'الثالث الثانوي',
  primary: 'المرحلة الابتدائية', other: 'عام'
};
const SECTION_LABELS = {
  notes: 'مذكرات', books: 'كتب', summaries: 'ملخصات', exams: 'امتحانات',
  reviews: 'مراجعات', models: 'نماذج', homework: 'واجبات', tests: 'اختبارات', other: 'ملفات'
};
const stageLabel = (s) => STAGE_LABELS[s] || (s && s !== 'other' ? String(s).replace(/[-_]/g, ' ') : 'عام');
const sectionLabel = (s) => SECTION_LABELS[s] || (s && s !== 'other' ? String(s).replace(/[-_]/g, ' ') : 'ملفات');
const slug = (s) => String(s).replace(/[^\w\u0600-\u06FF]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
const titleFromFile = (p) => {
  const base = decodeURIComponent(String(p).split('/').pop().replace(/\.pdf$/i, ''));
  return base.replace(/_+/g, ' ').replace(/\s{2,}/g, ' ').trim();
};
const today = new Date().toISOString().slice(0, 10);

const headers = { Accept: 'application/vnd.github+json' };
if (process.env.GITHUB_TOKEN) headers.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN;

const tree = await fetch(`${REPO}/git/trees/${PDF_BRANCH}?recursive=1`, { headers }).then(r => r.json());
const pdfs = (tree.tree || []).filter(t => t.type === 'blob' && /^pdfs\/.+\.pdf$/i.test(t.path));

let old = { books: [] };
try {
  old = await fetch(`${REPO}/contents/library.json?ref=main`, { headers: { ...headers, Accept: 'application/vnd.github.raw+json' } }).then(r => r.json());
} catch (e) { /* أول مرة */ }
const oldByFile = new Map((old.books || []).map(b => [b.file, b]));

const books = pdfs.map((t) => {
  const prev = oldByFile.get(t.path) || {};
  const parts = t.path.split('/');
  return {
    id: prev.id || slug(t.path),
    title: prev.title || titleFromFile(t.path),
    stage: prev.stage || (parts.length > 2 ? parts[1] : 'other'),
    section: prev.section || (parts.length > 3 ? parts[2] : 'other'),
    file: t.path,
    ref: prev.ref || null,
    pages: prev.pages != null ? prev.pages : null,
    size: t.size != null ? t.size : (prev.size != null ? prev.size : null),
    date: prev.date || today,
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
const sections = [...new Set(books.map(b => b.section))].map(s => ({ slug: s, label: sectionLabel(s) }));

console.log(JSON.stringify({ updated: new Date().toISOString(), count: books.length, stages, sections, books }, null, 2));
