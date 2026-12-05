/**
 * يبني library.json من الملفات الموجودة داخل مجلد pdfs
 * ترتيب المجلدات: pdfs/<الصف>/<النوع>/<اسم الملف>.pdf
 * اسم الملف هو عنوان الملف اللي يظهر في الموقع.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'pdfs';
const STAGE_ORDER = ['prep1', 'prep2', 'prep3', 'sec1', 'sec2', 'sec3', 'primary', 'other'];
const STAGE_LABELS = {
  prep1: 'الأول الإعدادي', prep2: 'الثاني الإعدادي', prep3: 'الثالث الإعدادي',
  sec1: 'الأول الثانوي', sec2: 'الثاني الثانوي', sec3: 'الثالث الثانوي',
  primary: 'المرحلة الابتدائية', other: 'عام'
};
const SECTION_LABELS = {
  notes: 'مذكرات', books: 'كتب', summaries: 'ملخصات', exams: 'امتحانات',
  reviews: 'مراجعات', models: 'نماذج', homework: 'واجبات', tests: 'اختبارات', other: 'ملفات'
};

let PDFLib = null;
try { PDFLib = await import('pdf-lib'); } catch (e) { console.log('pdf-lib غير متاح، عدد الصفحات هيفضل فاضي'); }

const slug = (s) => s.replace(/[^\w\u0600-\u06FF]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
const today = new Date().toISOString().slice(0, 10);

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, out);
    else if (/\.pdf$/i.test(entry.name)) out.push(p.split(path.sep).join('/'));
  }
  return out;
}

const old = fs.existsSync('library.json')
  ? JSON.parse(fs.readFileSync('library.json', 'utf8'))
  : { books: [] };
const oldByFile = new Map((old.books || []).map(b => [b.file, b]));

const books = [];
for (const file of walk(ROOT)) {
  const parts = file.split('/');
  const stage = parts.length > 2 ? parts[1] : 'other';
  const section = parts.length > 3 ? parts[2] : 'other';
  const prev = oldByFile.get(file) || {};
  let pages = prev.pages || null;
  if (PDFLib) {
    try {
      const doc = await PDFLib.PDFDocument.load(fs.readFileSync(file), { ignoreEncryption: true, updateMetadata: false });
      pages = doc.getPageCount();
    } catch (e) { /* ملف مشفّر أو تالف */ }
  }
  books.push({
    id: prev.id || slug(file),
    title: parts[parts.length - 1].replace(/\.pdf$/i, '').replace(/_+/g, ' ').trim(),
    stage,
    section,
    file,
    pages,
    size: fs.statSync(file).size,
    date: prev.date || today,
    desc: prev.desc || ''
  });
}

books.sort((a, b) => {
  const sa = STAGE_ORDER.indexOf(a.stage), sb = STAGE_ORDER.indexOf(b.stage);
  if (sa !== sb) return (sa < 0 ? 99 : sa) - (sb < 0 ? 99 : sb);
  if (a.section !== b.section) return a.section.localeCompare(b.section, 'ar');
  return a.title.localeCompare(b.title, 'ar');
});

const stages = STAGE_ORDER
  .filter(s => books.some(b => b.stage === s))
  .concat([...new Set(books.map(b => b.stage))].filter(s => !STAGE_ORDER.includes(s)))
  .map(s => ({ slug: s, label: STAGE_LABELS[s] || s }));

const sections = [...new Set(books.map(b => b.section))]
  .map(s => ({ slug: s, label: SECTION_LABELS[s] || s }));

fs.writeFileSync('library.json', JSON.stringify({
  updated: new Date().toISOString(),
  count: books.length,
  stages,
  sections,
  books
}, null, 2) + '\n', 'utf8');

console.log(`library.json: ${books.length} ملف`);
