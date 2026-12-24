/* تست نجات (v1.9.1) — رمز فراموش‌شده: بازیابی با کد اضطراری و ساخت گاوصندوق تازه از فایل
   اجرا:  node tests/rescue.test.js
*/
const path = require('path');
const os = require('os');
const fs = require('fs');

function loadChromium() {
  const tries = ['playwright-core', path.join(os.tmpdir(), 'ky-tools', 'node_modules', 'playwright-core')];
  for (const t of tries) { try { return require(t).chromium; } catch (e) { } }
  console.error('playwright-core پیدا نشد. نصب: npm i playwright-core');
  process.exit(1);
}
const chromium = loadChromium();

const ROOT = path.resolve(__dirname, '..');
const HTML = path.join(ROOT, 'dist', 'KarYar.html');
const FILE = 'file:///' + HTML.replace(/\\/g, '/');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const errors = [];
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✅ ' + name); }
  else { fail++; console.log('  ❌ ' + name + (extra !== undefined ? '  → ' + extra : '')); }
}

(async () => {
  if (!fs.existsSync(HTML)) { console.error('dist/KarYar.html نیست — اول build.py.'); process.exit(1); }

  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--allow-file-access-from-files'] });
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(e.message); console.log('  !! pageerror:', e.message.slice(0, 300)); });
  page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('  !! console:', m.text().slice(0, 300)); } });

  await page.goto(FILE, { waitUntil: 'load' });
  await page.waitForTimeout(900);

  console.log('\n=== ۱. ساخت گاوصندوق و گرفتن نسخهٔ متنی ===');
  const setup = await page.evaluate(async () => {
    const K = window.K;
    const r = await K.store.create('pass-A-1234', { seed: true });
    K.boot();
    await new Promise((x) => setTimeout(x, 400));
    return {
      code: r && r.code,
      backup: JSON.stringify(K.store.data),
      projects: K.store.col("projects").length,
      tasks: K.store.col("tasks").length
    };
  });
  ok('گاوصندوق ساخته شد', !!setup.code, setup.code);
  ok('کد بازیابی ۲۴ کاراکتری است', /^[A-Z0-9]{6}(-[A-Z0-9]{6}){3}$/.test(setup.code || ""), setup.code);
  ok('نسخهٔ متنی داده گرفته شد', setup.backup.length > 1000, setup.backup.length + " بایت");
  ok('دادهٔ نمونه هست', setup.projects > 0, setup.projects);

  console.log('\n=== ۲. بازیابی با کد اضطراری ===');
  const rec = await page.evaluate(async (code) => {
    const K = window.K;
    K.lockNow();
    await new Promise((x) => setTimeout(x, 300));
    const locked = !K.store.unlocked;
    /* کد غلط باید رد شود */
    let wrong = "";
    try { await K.store.unlockWithRecovery("AAAAAA-BBBBBB-CCCCCC-DDDDDD"); } catch (e) { wrong = e.message; }
    const stillLocked = !K.store.unlocked;
    /* کد درست */
    await K.store.unlockWithRecovery(code);
    return { locked, wrong, stillLocked, unlocked: K.store.unlocked, projects: K.store.col("projects").length };
  }, setup.code);
  ok('قفل شد', rec.locked === true);
  ok('کد نادرست رد می‌شود', rec.wrong === "bad-code", rec.wrong);
  ok('با کد نادرست باز نمی‌شود', rec.stillLocked === true);
  ok('با کد درست باز شد', rec.unlocked === true);
  ok('داده‌ها سالم برگشتند', rec.projects === setup.projects, `${rec.projects} vs ${setup.projects}`);

  console.log('\n=== ۳. رمز را نمی‌دانیم + فایل پشتیبان داریم ===');
  await page.evaluate(() => window.K.lockNow());
  await page.waitForTimeout(400);
  const lockUi = await page.evaluate(() => ({
    hasRec: !!document.querySelector("#rec"),
    hasImp: !!document.querySelector("#imp"),
    hasFresh: !!document.querySelector("#fresh"),
    freshText: (document.querySelector("#fresh") || {}).textContent || ""
  }));
  ok('دکمهٔ «کد بازیابی» روی صفحهٔ قفل هست', lockUi.hasRec);
  ok('دکمهٔ «بازیابی از فایل» هست', lockUi.hasImp);
  ok('راه فرار «رمز را فراموش کردم» اضافه شد', lockUi.hasFresh, lockUi.freshText.trim());

  /* دیالوگ پشتیبان‌گیری را باز کن و فایل متنی را بده */
  await page.evaluate(() => window.K.backupDialog());
  await page.waitForTimeout(400);
  await page.setInputFiles("#bk-file", {
    name: "karyar-full-test.json",
    mimeType: "application/json",
    buffer: Buffer.from(setup.backup, "utf8")
  });
  await page.click("#bk-imp");
  await page.waitForTimeout(500);

  const pwModal = await page.evaluate(() => ({
    open: !!document.querySelector("#np1"),
    ok: !!document.querySelector("#npok")
  }));
  ok('دیالوگ «رمز تازه» باز شد', pwModal.open && pwModal.ok);

  /* رمز کوتاه باید رد شود */
  await page.fill("#np1", "123");
  await page.fill("#np2", "123");
  await page.click("#npok");
  await page.waitForTimeout(250);
  const shortErr = await page.evaluate(() => {
    const e = document.querySelector("#nperr");
    return e && e.style.display !== "none" ? e.textContent : "";
  });
  ok('رمز کوتاه رد می‌شود', shortErr.indexOf("۸") >= 0, shortErr);

  /* رمز تازه و درست */
  await page.fill("#np1", "new-pass-9999");
  await page.fill("#np2", "new-pass-9999");
  await page.click("#npok");
  await page.waitForTimeout(1200);

  const rescued = await page.evaluate(() => {
    const K = window.K;
    return {
      unlocked: K.store.unlocked,
      projects: K.store.col("projects").length,
      codeShown: !!document.querySelector("#rc-cp"),
      hasVault: K.store.hasVault(),
      appRendered: !!document.querySelector("#view") && document.querySelector("#view").children.length > 0
    };
  });
  ok('گاوصندوق تازه ساخته شد و باز است', rescued.unlocked === true);
  ok('داده‌های فایل برگشتند', rescued.projects === setup.projects, `${rescued.projects} vs ${setup.projects}`);
  ok('کد بازیابی تازه نمایش داده شد', rescued.codeShown === true);
  ok('برنامه بالا آمد', rescued.appRendered === true);

  console.log('\n=== ۴. رمز تازه کار می‌کند ===');
  const relock = await page.evaluate(async () => {
    const K = window.K;
    K.lockNow();
    await new Promise((x) => setTimeout(x, 300));
    let e1 = "";
    try { await K.store.unlock("pass-A-1234"); } catch (e) { e1 = e.message; }
    const okNew = await K.store.unlock("new-pass-9999");
    return { e1, okNew, projects: K.store.col("projects").length };
  });
  ok('رمز قدیمی دیگر کار نمی‌کند', relock.e1 === "bad-password", relock.e1);
  ok('رمز تازه کار می‌کند', relock.okNew === true);
  ok('داده‌ها همان‌جا هستند', relock.projects === setup.projects);

  console.log('\n=== ۵. خطای صفحه ===');
  ok('هیچ خطای صفحه‌ای رخ نداد', errors.length === 0, errors.slice(0, 3).join(' | '));

  console.log('\n────────────────────────────');
  console.log(`  ✅ موفق: ${pass}   ❌ ناموفق: ${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
