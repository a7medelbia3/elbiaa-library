#!/usr/bin/env node
/* ============================================================
   فحص الواجهة قبل النشر — مكتبة القيصر
   بوابة إجبارية بعد حادثة 12 ديسمبر: admin.js باظ من تعديل يدوي
   (تعليق فقد /** بتاعه) فالصفحة فضلت فاضية أسبوع لحد ما المستر لاحظها.

   الفحص بيعمل حاجتين:
   1) فحص صيغة (syntax) لكل سكربت اتغير — بالطريقة اللي تفهم الـ modules.
   2) فحص دخان (smoke) على /admin.html وإنت مسجّل خروج: لازم فورم الدخول يظهر
      فعلًا، والقوائم تتحمّل — يعني الملف اشتغل مش بس اتحمّل.

   الاستخدام:
     node scripts/check-frontend.mjs              # اللي اتغير بس (مقارنة بـ origin/main)
     node scripts/check-frontend.mjs --all        # كل سكربتات الموقع
     node scripts/check-frontend.mjs --base https://a7medelbia3.github.io/elbiaa-library/
                                                  # فحص الدخان على الموقع المنشور بعد النشر
     node scripts/check-frontend.mjs assets/app.js # ملفات بعينها
   خيارات: --skip-syntax  --skip-smoke  --strict (غياب المتصفح = فشل)
   بيرجع بكود 1 لو أي فحص فشل، عشان البوابة توقف النشر.
   ============================================================ */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n, d = null) => {
  const i = args.indexOf(n);
  return i >= 0 && args[i + 1] ? args[i + 1] : d;
};
const explicit = args.filter((a) => !a.startsWith('--') && !/^https?:/.test(a) && a !== opt('--base'));

const SKIP_DIRS = new Set(['node_modules', 'vendor', '.git', 'pdfs', 'data', 'icons']);
const SCRIPT_EXT = /\.(m?js)$/i;

let failed = 0;
const ok = (m) => console.log('  ok   ' + m);
const bad = (m) => { failed++; console.log('  FAIL ' + m); };
const note = (m) => console.log('  --   ' + m);

/* ---------- 1) فحص الصيغة ---------- */
/* node --check بيقرا الملف كـ CommonJS، فأي export/import بيطلع خطأ وهمي.
   الحل: نسخة .mjs مؤقتة — كل سكربتات الموقع بتتحلل صح كـ module. */
function syntaxCheck(files) {
  console.log('\n[1/2] فحص صيغة السكربتات (' + files.length + ')');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'q-check-'));
  let problems = 0;
  for (const rel of files) {
    const src = path.join(ROOT, rel);
    if (!fs.existsSync(src)) { note('مش موجود، اتخطى: ' + rel); continue; }
    const copy = path.join(tmp, path.basename(rel).replace(/\.js$/i, '') + '-' + problems + '.mjs');
    fs.copyFileSync(src, copy);
    const r = spawnSync(process.execPath, ['--check', copy], { encoding: 'utf8' });
    if (r.status === 0) ok(rel);
    else {
      problems++;
      bad(rel + ' — ' + String(r.stderr || '').split('\n').filter(Boolean).slice(0, 3).join(' / '));
    }
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  return problems === 0;
}

function allScripts() {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (SKIP_DIRS.has(e.name)) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (SCRIPT_EXT.test(e.name)) out.push(path.relative(ROOT, p));
    }
  };
  walk(ROOT);
  return out.sort();
}

function changedScripts() {
  const run = (a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' });
  let base = 'origin/main';
  try { run(['rev-parse', '--verify', base]); } catch { base = 'HEAD'; }
  const lists = [];
  for (const a of [['diff', '--name-only', base], ['diff', '--name-only'], ['diff', '--name-only', '--cached'], ['ls-files', '--others', '--exclude-standard']]) {
    try { lists.push(...run(a).split('\n')); } catch { /* مش مستودع جيت */ }
  }
  return [...new Set(lists)].filter((f) => SCRIPT_EXT.test(f) && !f.split('/').some((d) => SKIP_DIRS.has(d))).sort();
}

/* ---------- 2) فحص الدخان ---------- */
function findBrowser() {
  const cands = [
    process.env.CHROME_BIN,
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ].filter(Boolean);
  return cands.find((p) => { try { return fs.statSync(p).isFile(); } catch { return false; } }) || null;
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

function serveLocal() {
  const srv = createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port })));
}

/* بيحمّل /admin.html في متصفح نضيف (بروفايل فاضي = مسجّل خروج) وبيقرا الـ DOM بعد ما السكربتات تشتغل.
   مهم: spawn مش spawnSync — السيرفر المحلي شغال في نفس العملية، وspawnSync بيقفل الـ event loop
   فالمتصفح يستنى الصفحة والسيرفر يستنى المتصفح = تعليق. */
function loadAdminDom(base, browser) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'q-prof-'));
  const url = new URL('admin.html', base).href;
  return new Promise((resolve) => {
    const child = spawn(browser, [
      '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-first-run',
      '--disable-extensions', '--virtual-time-budget=10000', '--user-data-dir=' + profile, '--dump-dom', url
    ], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    const timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch {} }, 60000);
    child.on('close', (status) => {
      clearTimeout(timer);
      fs.rmSync(profile, { recursive: true, force: true });
      resolve({ dom: out, status, err: err.slice(-300) });
    });
    child.on('error', (e) => {
      clearTimeout(timer);
      fs.rmSync(profile, { recursive: true, force: true });
      resolve({ dom: '', status: -1, err: String(e.message || e) });
    });
  });
}

const tagOf = (dom, id) => {
  const m = dom.match(new RegExp('<(\\w+)[^>]*\\bid="' + id + '"[^>]*>'));
  return m ? m[0] : null;
};
const isHidden = (tag) => /\shidden(?:=|\s|>)/.test(tag);

async function smokeCheck(baseArg) {
  console.log('\n[2/2] فحص الدخان على admin.html' + (baseArg ? ' (الموقع المنشور)' : ' (نسخة محلية)'));
  const browser = findBrowser();
  if (!browser) {
    if (flag('--strict')) bad('مفيش متصفح (CHROME_BIN أو google-chrome) — والفحص إجباري');
    else note('مفيش متصفح على الجهاز ده — فحص الدخان اتخطى (شغّله بـ --strict في CI)');
    return !!flag('--strict') ? false : true;
  }

  let srv = null, base = baseArg;
  if (!base) {
    const s = await serveLocal();
    srv = s.srv;
    base = 'http://127.0.0.1:' + s.port + '/';
  }
  try {
    const { dom, status, err } = await loadAdminDom(base, browser);
    if (!dom) { bad('المتصفح مرجّعش صفحة (exit ' + status + '): ' + err); return false; }

    const login = tagOf(dom, 'view-login');
    const app = tagOf(dom, 'view-app');
    if (!login) bad('مفيش عنصر #view-login في الصفحة');
    else if (isHidden(login)) bad('#view-login مخفي — السكربت ما اشتغلش (غالبًا خطأ صيغة في admin.js)');
    else ok('فورم الدخول ظاهر (زائر مسجّل خروج)');

    if (!app) bad('مفيش عنصر #view-app');
    else if (!isHidden(app)) bad('#view-app ظاهر قبل الدخول');
    else ok('اللوحة مخفية قبل الدخول');

    const stages = (dom.match(/<option\b/g) || []).length;
    if (stages > 0) ok('قوائم الصفوف/الأنواع اتحمّلت (' + stages + ' خيار)');
    else bad('القوائم فاضية — السكربت ما وصلش لآخر التحميل');

    if (/SyntaxError|Uncaught/i.test(dom)) bad('الصفحة فيها رسالة خطأ ظاهرة');
    return failed === 0;
  } finally {
    if (srv) srv.close();
  }
}

/* ---------- تشغيل ---------- */
const files = explicit.length ? explicit : (flag('--all') ? allScripts() : changedScripts());
console.log('بوابة نشر مكتبة القيصر — فحص الواجهة');

if (!flag('--skip-syntax')) {
  if (!files.length) note('\n[1/2] مفيش سكربتات اتغيرت — فحص الصيغة اتخطى');
  else syntaxCheck(files);
}
if (!flag('--skip-smoke')) await smokeCheck(opt('--base'));

console.log('\n' + (failed ? 'فشل: ' + failed + ' فحص — النشر يتوقف.' : 'كله تمام — النشر مسموح.'));
process.exit(failed ? 1 : 0);
