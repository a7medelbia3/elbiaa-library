/**
 * يبني فهرس التحميل السريع من library.json:
 *   data/index.json      عدّادات المراحل والأقسام والمواد + أحدث ٣٠ ملف (صغير جدًا)
 *   data/s/<stage>.json  ملفات كل صف لوحده
 *
 * الهدف: الصفحة تعرض العدّاد وأول المذكرات فورًا من data/index.json،
 * وبعد كده تحمّل اللي تحتاجه بس (صف معيّن) أو الفهرس الكامل عند البحث.
 *
 * التشغيل بعد أي تحديث لـ library.json:
 *   node scripts/build-index.mjs
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const lib = JSON.parse(readFileSync(ROOT + 'library.json', 'utf8'));
const books = lib.books || [];
const v = String(lib.updated || lib.count || Date.now());

const LATEST = 30;
const byDate = books.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

const stages = {};
const stageBooks = {};
for (const b of books) {
  const s = b.stage || 'other';
  const sec = b.section || 'other';
  const subj = b.subject || null;
  const st = (stages[s] = stages[s] || { n: 0, sections: {}, subjects: {} });
  st.n++;
  st.sections[sec] = (st.sections[sec] || 0) + 1;
  if (subj) st.subjects[subj] = (st.subjects[subj] || 0) + 1;
  (stageBooks[s] = stageBooks[s] || []).push(b);
}

const sections = {};
const subjects = {};
for (const b of books) {
  const sec = b.section || 'other';
  sections[sec] = (sections[sec] || 0) + 1;
  if (b.subject) subjects[b.subject] = (subjects[b.subject] || 0) + 1;
}

mkdirSync(ROOT + 'data/s', { recursive: true });
for (const f of readdirSync(ROOT + 'data/s')) if (f.endsWith('.json')) rmSync(ROOT + 'data/s/' + f);

const index = {
  v,
  updated: lib.updated || null,
  count: books.length,
  stages,
  sections,
  subjects,
  latest: byDate.slice(0, LATEST),
};
writeFileSync(ROOT + 'data/index.json', JSON.stringify(index));

let total = 0;
for (const [stage, list] of Object.entries(stageBooks)) {
  const out = JSON.stringify({ v, stage, count: list.length, books: list });
  writeFileSync(ROOT + 'data/s/' + stage + '.json', out);
  total += out.length;
}
console.log('index', JSON.stringify(index).length, 'bytes | stages', Object.keys(stageBooks).length, '| stage files', total, 'bytes | books', books.length);
