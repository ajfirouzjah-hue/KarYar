/* تست e2e همگام‌سازی ابری — به یک Worker در حال اجرا نیاز دارد.
   اجرا:
     npx wrangler dev --config worker/wrangler.local.jsonc --port 8789
     SYNC_URL=http://127.0.0.1:8789 node tests/sync.e2e.test.js
   اگر سرور در دسترس نباشد، تست با پیام رد می‌شود (برای CI امن است). */
const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');
const os = require('os');

const ROOT = path.resolve(__dirname, '..');
const WEB = path.join(ROOT, 'dist', 'web', 'index.html');
const CHROME = process.env.CHROME_PATH || (fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe')
  ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  : 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe');
const BASE = process.env.SYNC_URL || '';
const SHOTS = path.join(os.tmpdir(), 'karyar-sync-shots');
fs.mkdirSync(SHOTS, { recursive: true });

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✅ ' + name); }
  else { fail++; console.log('  ❌ ' + name + (extra !== undefined ? '  → ' + extra : '')); }
}

(async () => {
  if (!BASE) { console.log('⏭️  SYNC_URL تنظیم نشده — تست e2e همگام‌سازی رد شد.'); process.exit(0); }
  let health;
  try {
    const r = await fetch(BASE + '/api/health');
    health = await r.json();
  } catch (e) { console.log('⏭️  سرور همگام‌سازی در دسترس نیست — رد شد.'); process.exit(0); }
  if (!health.sync) { console.log('⏭️  D1 روی سرور فعال نیست — رد شد.'); process.exit(0); }

  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const errors = [];
  const open = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(BASE + '/', { waitUntil: 'load' });
    await page.waitForTimeout(900);
    await page.evaluate(async () => { await window.K.store.create('pass-1234', { seed: true }); window.K.boot(); });
    await page.waitForTimeout(900);
    return page;
  };

  const code = 'e2e-' + Math.random().toString(36).slice(2, 10) + '-' + Date.now().toString(36);
  console.log('\n=== دستگاه ۱: ارسال ===');
  const a = await open();
  const r1 = await a.evaluate(async (args) => {
    const K = window.K;
    K.store.insert('projects', { title: 'پروژهٔ آزمایشی همگام‌سازی', stage: 's5', status: 'active' });
    await K.store.flush();
    K.sync.save({ server: args.base, code: args.code });
    const res = await K.sync.syncNow();
    return { res, projects: K.store.col('projects').length };
  }, { base: BASE + '/api', code });
  ok('ارسال از دستگاه ۱ موفق بود', r1.res && r1.res.ok === true, JSON.stringify(r1.res).slice(0, 140));

  /* بررسی اینکه سرور متن رمز را نگه می‌دارد نه داده خام */
  const raw = await a.evaluate(async (args) => {
    const d = await K.sync.derive(args.code);
    const r = await fetch(args.base + '/sync/' + d.id, { headers: { 'x-karyar-auth': d.auth } });
    return await r.json();
  }, { base: BASE + '/api', code });
  ok('سرور فقط بلاب رمزنگاری‌شده دارد', !!raw.blob && !String(raw.blob).includes('پروژهٔ آزمایشی'), String(raw.blob || '').slice(0, 40));

  console.log('\n=== دستگاه ۲: دریافت ===');
  const b = await open();
  const r2 = await b.evaluate(async (args) => {
    const K = window.K;
    const before = K.store.col('projects').length;
    K.sync.save({ server: args.base, code: args.code });
    const res = await K.sync.syncNow();
    const titles = K.store.col('projects').map((p) => p.title);
    return { res, before, after: K.store.col('projects').length, found: titles.includes('پروژهٔ آزمایشی همگام‌سازی') };
  }, { base: BASE + '/api', code });
  ok('دریافت در دستگاه ۲ موفق بود', r2.res && (r2.res.ok === true || r2.res.pushed === true), JSON.stringify(r2.res).slice(0, 140));
  ok('پروژه از دستگاه ۱ به دستگاه ۲ منتقل شد', r2.found === true, `${r2.before} → ${r2.after}`);

  const wrong = await b.evaluate(async () => {
    const K = window.K;
    K.sync.save({ code: 'wrong-code-xyz' });
    const before = K.store.col('projects').length;
    const r = await K.sync.pull();
    return { empty: !!(r && r.empty), same: K.store.col('projects').length === before };
  });
  ok('کد همگام‌سازی اشتباه چیزی دریافت نمی‌کند و دادهٔ محلی دست‌نخورده می‌ماند', wrong.empty && wrong.same, JSON.stringify(wrong));

  await a.evaluate(async () => { try { await K.sync.remove(); } catch (e) { } });
  ok('هیچ خطای صفحه‌ای رخ نداد', errors.length === 0, errors.slice(0, 2).join(' | '));

  await b.screenshot({ path: path.join(SHOTS, 'sync-device2.png') });
  await browser.close();
  console.log(`\n  ✅ موفق: ${pass}   ❌ ناموفق: ${fail}`);
  process.exit(fail ? 1 : 0);
})();
