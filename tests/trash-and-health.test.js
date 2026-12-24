/* تست سطل بازیافت + بررسی سلامت داده
   اجرا: node test-trash.js   (به playwright-core و Chrome سیستم نیاز دارد)
   مسیر خروجی خودش را پیدا می‌کند — نیازی به ویرایش ندارد.
*/
const { chromium } = require('playwright-core');
const path = require('path');
const os = require('os');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const HTML = path.join(ROOT, 'dist', 'KarYar.html');
const FILE = 'file:///' + HTML.replace(/\\/g, '/');
const SHOTS = path.join(os.tmpdir(), 'karyar-trash-shots');
fs.mkdirSync(SHOTS, { recursive: true });

const errors = [];
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✅ ' + name); }
  else { fail++; console.log('  ❌ ' + name + (extra ? '  → ' + extra : '')); }
}

(async () => {
  if (!fs.existsSync(HTML)) { console.error('dist/KarYar.html پیدا نشد. اول build.py را اجرا کن.'); process.exit(1); }

  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true, args: ['--allow-file-access-from-files']
  });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(e.message); console.log('  !! pageerror:', e.message.slice(0, 300)); });
  page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('  !! console:', m.text().slice(0, 300)); } });

  await page.goto(FILE, { waitUntil: 'load' });
  await page.waitForTimeout(1000);

  console.log('\n=== ۱. بارگذاری و ماژول ===');
  const env = await page.evaluate(() => ({
    hasK: !!window.K,
    trashPage: !!(window.K && window.K.pages && window.K.pages.trash),
    health: !!(window.K && window.K.health),
    storeTrash: !!(window.K && window.K.store && window.K.store.trashItems)
  }));
  ok('K بارگذاری شد', env.hasK);
  ok('صفحه‌ی trash ثبت شد', env.trashPage);
  ok('ماژول health موجود است', env.health);
  ok('store.trashItems موجود است', env.storeTrash);

  /* --- ساخت گاوصندوق تست با رمز و داده‌ی نمونه --- */
  console.log('\n=== ۲. ساخت گاوصندوق و حذف نرم ===');
  const r = await page.evaluate(async () => {
    const K = window.K;
    const out = {};
    try {
      /* رمز تست */
      await K.store.create('test-pass-1234', { seed: true });
      out.created = true;
      out.projectsBefore = K.store.col('projects').length;
      /* یک پروژه را انتخاب و حذف نرم کن */
      const p = K.store.col('projects')[0];
      out.pickedId = p ? p.id : null;
      out.pickedTitle = p ? p.title : null;
      if (p) {
        const done = K.store.remove('projects', p.id);
        out.removeReturned = done;
      }
      out.projectsAfter = K.store.col('projects').length;
      out.trashCount = K.store.trashItems().length;
      out.trashEntry = K.store.trashItems()[0] || null;
      /* اطمینان: رکورد از مجموعه بیرون رفته ولی در سطل هست */
      out.getAfterRemove = p ? K.store.get('projects', p.id) : 'n/a';
      out.getAnyAfterRemove = p ? !!K.store.getAny('projects', p.id) : 'n/a';
    } catch (e) { out.error = e.message; }
    return out;
  });
  ok('گاوصندوق ساخته شد', r.created, r.error);
  ok('remove() مقدار true برگرداند', r.removeReturned === true);
  ok('رکورد از مجموعه کم شد', r.projectsAfter === r.projectsBefore - 1, `${r.projectsBefore} → ${r.projectsAfter}`);
  ok('سطل بازیافت ۱ مورد گرفت', r.trashCount === 1);
  ok('get() رکورد حذف‌شده را برنمی‌گرداند', r.getAfterRemove === null);
  ok('getAny() رکورد حذف‌شده را پیدا می‌کند', r.getAnyAfterRemove === true);
  ok('ساختار سطل درست است (col/rec/deletedAt)',
     r.trashEntry && r.trashEntry.col === 'projects' && r.trashEntry.rec && r.trashEntry.deletedAt);

  console.log('\n=== ۳. بازیابی ===');
  const r2 = await page.evaluate(() => {
    const K = window.K;
    const t = K.store.trashItems()[0];
    const out = {};
    out.restored = K.store.restore(t.col, t.rec.id);
    out.backInCol = t.col ? K.store.col(t.col).some((x) => x.id === t.rec.id) : false;
    out.trashAfter = K.store.trashItems().length;
    return out;
  });
  ok('restore() موفق بود', r2.restored === true);
  ok('رکورد به مجموعه برگشت', r2.backInCol === true);
  ok('سطل تخلیه شد', r2.trashAfter === 0);

  console.log('\n=== ۴. حذف دائمی (purge) ===');
  const r3 = await page.evaluate(() => {
    const K = window.K;
    const p = K.store.col('projects')[0];
    K.store.remove('projects', p.id);
    const before = K.store.trashItems().length;
    const purged = K.store.purge('projects', p.id);
    return { before, purged, after: K.store.trashItems().length, inCol: K.store.get('projects', p.id) };
  });
  ok('purge() موفق بود', r3.purged === true);
  ok('مورد از سطل پاک شد', r3.after === r3.before - 1);
  ok('رکورد دیگر برنمی‌گردد', r3.inCol === null);

  console.log('\n=== ۵. navCounts و شمارش ===');
  const r4 = await page.evaluate(() => {
    const K = window.K;
    K.store.col('projects').slice(0, 2).forEach((p) => K.store.remove('projects', p.id));
    const c = K.navCounts();
    return { trashNav: c.trash ? c.trash.n : null, trashCount: K.store.trashCount() };
  });
  ok('navCounts شمارش سطل را می‌دهد', r4.trashNav === r4.trashCount, `${r4.trashNav} vs ${r4.trashCount}`);
  ok('شمارش سطل غیرصفر است', r4.trashCount > 0);

  console.log('\n=== ۶. بررسی سلامت داده ===');
  const r5 = await page.evaluate(() => {
    const K = window.K;
    const results = K.health.run();
    return {
      checks: results.length,
      hasOrphanCheck: results.some((x) => x.check.id === 'orphan-task'),
      total: results.reduce((n, x) => n + x.items.length, 0),
      panel: K.health.panel().length > 0,
      count: K.health.count()
    };
  });
  ok('بررسی‌ها اجرا شدند', r5.checks >= 5, `${r5.checks} بررسی`);
  ok('بررسی orphan-task هست', r5.hasOrphanCheck);
  ok('K.health.count() کار می‌کند', r5.count === r5.total);
  ok('پنل سلامت رندر می‌شود', r5.panel);

  console.log('\n=== ۷. صفحه‌ی سطل بازیافت در UI ===');
  const r6 = await page.evaluate(async () => {
    const K = window.K;
    /* پوسته‌ی برنامه را بساز تا K.go مقصد داشته باشد */
    K.boot();
    await new Promise((r) => setTimeout(r, 200));
    K.go('trash');
    await new Promise((r) => setTimeout(r, 400));
    const body = document.querySelector('#view') || document.body;
    return {
      route: K.currentRoute(),
      hasView: !!document.querySelector('#view'),
      hasTrashBtn: !!document.querySelector('[data-restore]'),
      hasPurgeBtn: !!document.querySelector('[data-purge]'),
      text: (body.innerText || '').slice(0, 200)
    };
  });
  ok('مسیر ترش فعال شد', r6.route === 'trash', r6.route);
  ok('قاب برنامه ساخته شد (#view)', r6.hasView);
  ok('دکمه‌ی بازیابی نمایش داده شد', r6.hasTrashBtn);
  ok('دکمه‌ی حذف دائمی نمایش داده شد', r6.hasPurgeBtn);
  await page.screenshot({ path: path.join(SHOTS, 'trash-page.png') });

  console.log('\n=== ۸. تنظیمات — پنل سلامت ===');
  const r7 = await page.evaluate(async () => {
    const K = window.K;
    K.go('settings');
    await new Promise((r) => setTimeout(r, 300));
    /* تب «داده‌ها» را باز کن */
    const tabBtn = document.querySelector('#stabs [data-t="data"]');
    if (tabBtn) tabBtn.click();
    await new Promise((r) => setTimeout(r, 350));
    const btn = document.querySelector('#dt-health');
    if (btn) btn.click();
    await new Promise((r) => setTimeout(r, 300));
    return {
      hasDataTab: !!tabBtn,
      hasHealthBtn: !!btn,
      hasTrashLink: !!document.querySelector('#dt-trash'),
      healthOut: (document.querySelector('#health-out') || {}).innerHTML ? true : false
    };
  });
  ok('تب «داده‌ها» در تنظیمات هست', r7.hasDataTab);
  ok('دکمه‌ی بررسی سلامت در تنظیمات هست', r7.hasHealthBtn);
  ok('لینک سطل بازیافت در تنظیمات هست', r7.hasTrashLink);
  ok('پنل سلامت رندر شد', r7.healthOut);
  await page.screenshot({ path: path.join(SHOTS, 'settings-health.png') });

  console.log('\n=== ۹. یکپارچگی سایر ماژول‌ها ===');
  const r8 = await page.evaluate(async () => {
    const K = window.K;
    const pages = ['dashboard', 'tasks', 'projects', 'finance', 'crm', 'calendar', 'games'];
    const bad = [];
    for (const p of pages) {
      try {
        K.go(p);
        await new Promise((r) => setTimeout(r, 250));
      } catch (e) { bad.push(p + ': ' + e.message); }
    }
    return { bad, errors: 0 };
  });
  ok('همه‌ی صفحات اصلی بدون خطا رندر شدند', r8.bad.length === 0, r8.bad.join(' | '));

  console.log('\n=== نتیجه ===');
  console.log(`  ✅ ${pass} تست موفق`);
  console.log(`  ❌ ${fail} تست ناموفق`);
  console.log(`  خطاهای صفحه: ${errors.length}`);
  if (errors.length) errors.forEach((e) => console.log('     - ' + e.slice(0, 200)));
  console.log('  اسکرین‌شات‌ها: ' + SHOTS);

  await browser.close();
  process.exit(fail || errors.length ? 1 : 0);
})();
