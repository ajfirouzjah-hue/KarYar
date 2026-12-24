/* تست چند کاربر (v2.0.0) — ساخت کاربر دوم/سوم، جدایی داده، جابه‌جایی و حذف
   اجرا:  node tests/users.test.js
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

  console.log('\n=== ۱. کاربر اول ===');
  const first = await page.evaluate(async () => {
    const K = window.K;
    const r = await K.store.create('pass-A-1234', { seed: true });
    K.boot();
    await new Promise((x) => setTimeout(x, 400));
    const reg = K.store.registry();
    return {
      code: r && r.code,
      n: reg.list.length,
      active: K.store.activeId(),
      name: K.store.activeProfile().name,
      projects: K.store.col('projects').length,
      vaultKey: localStorage.getItem('karyar.vault.v1') ? 'legacy' : 'missing'
    };
  });
  ok('گاوصندوق ساخته شد', !!first.code);
  ok('ثبت کاربران ساخته شد و ۱ کاربر دارد', first.n === 1, first.n);
  ok('کاربر فعال p1 است', first.active === "p1", first.active);
  ok('دادهٔ نمونه دارد', first.projects > 0, first.projects);
  ok('کلید گاوصندوق اول همان کلید قدیمی است (سازگاری)', first.vaultKey === "legacy");

  console.log('\n=== ۲. افزودن کاربر دوم از تنظیمات ===');
  await page.evaluate(async () => {
    const K = window.K;
    K.go('settings');
    await new Promise((x) => setTimeout(x, 350));
    const tab = Array.from(document.querySelectorAll('.tab')).find((t) => t.dataset.t === 'users');
    if (tab) tab.click();
    await new Promise((x) => setTimeout(x, 350));
  });
  const tabUi = await page.evaluate(() => ({
    hasAdd: !!document.querySelector('#u-add'),
    rows: document.querySelectorAll('#view .row').length,
    text: document.querySelector('#view').textContent.indexOf('کاربران این دستگاه') >= 0
  }));
  ok('تب «کاربران» رندر شد', tabUi.text);
  ok('دکمهٔ افزودن کاربر هست', tabUi.hasAdd);
  ok('یک ردیف کاربر نمایش داده شد', tabUi.rows >= 1, tabUi.rows);

  await page.click('#u-add');
  await page.waitForTimeout(350);
  await page.fill('#nu-name', 'همکار');
  await page.fill('#nu-p1', '123');
  await page.fill('#nu-p2', '123');
  await page.click('#nu-ok');
  await page.waitForTimeout(300);
  const shortErr = await page.evaluate(() => {
    const e = document.querySelector('#nu-err');
    return e && e.style.display !== 'none' ? e.textContent : '';
  });
  ok('رمز کوتاه رد می‌شود', shortErr.indexOf('۸') >= 0, shortErr);

  await page.fill('#nu-p1', 'pass-B-5678');
  await page.fill('#nu-p2', 'pass-B-5678');
  await page.click('#nu-ok');
  await page.waitForTimeout(1400);

  const second = await page.evaluate(() => {
    const K = window.K;
    const reg = K.store.registry();
    return {
      n: reg.list.length,
      names: reg.list.map((p) => p.name),
      ids: reg.list.map((p) => p.id),
      hasP2Vault: !!localStorage.getItem('karyar.p2.vault'),
      hasP2Data: !!localStorage.getItem('karyar.p2.data'),
      activeStillP1: K.store.activeId(),
      unlocked: K.store.unlocked,
      projects: K.store.col('projects').length,
      codeShown: !!document.querySelector('#rc-cp')
    };
  });
  ok('کاربر دوم ساخته شد', second.n === 2, second.n);
  ok('نامش «همکار» است', second.names.join(",") === "کاربر اصلی,همکار", second.names.join(","));
  ok('کلید گاوصندوق جدا دارد', second.hasP2Vault && second.hasP2Data);
  ok('ساخت کاربر، نشست فعلی را عوض نکرد', second.activeStillP1 === "p1" && second.unlocked === true);
  ok('دادهٔ کاربر اول دست‌نخورده ماند', second.projects === first.projects, second.projects);
  ok('کد بازیابی کاربر دوم نمایش داده شد', second.codeShown === true);

  console.log('\n=== ۳. جابه‌جایی به کاربر دوم ===');
  const sw = await page.evaluate(async () => {
    const K = window.K;
    K.closeTopModal();
    await K.switchUser('p2');
    await new Promise((x) => setTimeout(x, 300));
    return {
      locked: !K.store.unlocked,
      active: K.store.activeId(),
      lockName: (document.querySelector('#app h2') || {}).textContent || '',
      hasSwitcher: !!document.querySelector('[data-sw="p1"]')
    };
  });
  ok('با جابه‌جایی، برنامه قفل می‌شود', sw.locked === true);
  ok('کاربر فعال p2 شد', sw.active === "p2", sw.active);
  ok('صفحهٔ قفل نام «همکار» را نشان می‌دهد', sw.lockName.indexOf("همکار") >= 0, sw.lockName);
  ok('در صفحهٔ قفل می‌شود به کاربر دیگر رفت', sw.hasSwitcher === true);

  const unlockB = await page.evaluate(async () => {
    const K = window.K;
    let wrong = "";
    try { await K.store.unlock('pass-A-1234'); } catch (e) { wrong = e.message; }
    await K.store.unlock('pass-B-5678');
    K.boot();
    await new Promise((x) => setTimeout(x, 400));
    return { wrong, unlocked: K.store.unlocked, projects: K.store.col('projects').length, tasks: K.store.col('tasks').length };
  });
  ok('رمز کاربر اول برای کاربر دوم کار نمی‌کند', unlockB.wrong === "bad-password", unlockB.wrong);
  ok('با رمز خودش باز شد', unlockB.unlocked === true);
  ok('کاربر دوم دادهٔ جدا دارد (خالی)', unlockB.projects === 0 && unlockB.tasks === 0, `${unlockB.projects}/${unlockB.tasks}`);

  console.log('\n=== ۴. کاربر دوم دادهٔ خودش را دارد ===');
  const own = await page.evaluate(async () => {
    const K = window.K;
    K.store.insert('projects', { title: 'پروژهٔ مخصوص همکار', category: 'c_graphic', stage: 's1', progress: 10, price: 1000, paid: 0, tags: [] });
    await K.store.flush();
    await new Promise((x) => setTimeout(x, 300));
    return { projects: K.store.col('projects').length };
  });
  ok('کاربر دوم پروژهٔ خودش را ثبت کرد', own.projects === 1, own.projects);

  console.log('\n=== ۵. برگشت به کاربر اول ===');
  const back = await page.evaluate(async () => {
    const K = window.K;
    await K.switchUser('p1');
    await new Promise((x) => setTimeout(x, 250));
    await K.store.unlock('pass-A-1234');
    K.boot();
    await new Promise((x) => setTimeout(x, 400));
    return {
      projects: K.store.col('projects').length,
      hasColleague: K.store.col('projects').some((p) => p.title === 'پروژهٔ مخصوص همکار')
    };
  });
  ok('داده‌های کاربر اول برگشت', back.projects === first.projects, `${back.projects} vs ${first.projects}`);
  ok('دادهٔ کاربر دوم به کاربر اول نشت نکرد', back.hasColleague === false);

  console.log('\n=== ۶. حذف کاربر دوم ===');
  const del = await page.evaluate(async () => {
    const K = window.K;
    const orig = K.confirm;
    K.confirm = async () => true;
    K.go('settings');
    await new Promise((x) => setTimeout(x, 300));
    const tab = Array.from(document.querySelectorAll('.tab')).find((t) => t.dataset.t === 'users');
    if (tab) tab.click();
    await new Promise((x) => setTimeout(x, 350));
    const btn = document.querySelector('[data-u-del="p2"]');
    if (btn) btn.click();
    await new Promise((x) => setTimeout(x, 500));
    K.confirm = orig;
    const reg = K.store.registry();
    return {
      n: reg.list.length,
      names: reg.list.map((p) => p.name),
      vaultGone: !localStorage.getItem('karyar.p2.vault'),
      dataGone: !localStorage.getItem('karyar.p2.data'),
      p1Intact: !!localStorage.getItem('karyar.vault.v1'),
      projects: K.store.col('projects').length
    };
  });
  ok('کاربر حذف شد', del.n === 1 && del.names.join(",") === "کاربر اصلی", del.names.join(","));
  ok('گاوصندوق کاربر دوم پاک شد', del.vaultGone && del.dataGone);
  ok('دادهٔ کاربر اول سالم ماند', del.p1Intact && del.projects === first.projects, del.projects);

  const lastDel = await page.evaluate(() => {
    const K = window.K;
    const r = K.store.deleteProfile('p1');
    return { ok: r.ok, reason: r.reason, n: K.store.registry().list.length };
  });
  ok('آخرین کاربر حذف نمی‌شود', lastDel.ok === false && lastDel.reason === "last");

  console.log('\n=== ۷. خطای صفحه ===');
  ok('هیچ خطای صفحه‌ای رخ نداد', errors.length === 0, errors.slice(0, 3).join(' | '));

  console.log('\n────────────────────────────');
  console.log(`  ✅ موفق: ${pass}   ❌ ناموفق: ${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
