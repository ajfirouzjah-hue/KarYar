/* تست گام ۴ (باقی‌ماندهٔ منتخب) — پشتیبانی ★6 · ایده‌بانک ★5 · پروفایل ۳۶۰ D2
   اجرا:  node tests/extras.test.js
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
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(e.message); console.log('  !! pageerror:', e.message.slice(0, 300)); });
  page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('  !! console:', m.text().slice(0, 300)); } });

  await page.goto(FILE, { waitUntil: 'load' });
  await page.waitForTimeout(900);

  console.log('\n=== ۱. بارگذاری ماژول‌ها ===');
  const env = await page.evaluate(() => ({
    support: !!(window.K && window.K.support && typeof window.K.support.renew === 'function'),
    supportPage: !!(window.K && window.K.pages && window.K.pages.support),
    ideas: !!(window.K && window.K.ideas && typeof window.K.ideas.score === 'function'),
    ideasPage: !!(window.K && window.K.pages && window.K.pages.ideas),
    fns: ['list', 'status', 'set', 'renew', 'revenue', 'edit'].filter((f) => window.K && window.K.support && typeof window.K.support[f] === 'function').length
  }));
  ok('K.support موجود است', env.support);
  ok('صفحهٔ support ثبت شد', env.supportPage);
  ok('K.ideas موجود است', env.ideas);
  ok('صفحهٔ ideas ثبت شد', env.ideasPage);
  ok('۶ تابع پشتیبانی موجودند', env.fns === 6, env.fns + '/6');

  console.log('\n=== ۲. ساخت گاوصندوق ===');
  const setup = await page.evaluate(async () => {
    const K = window.K;
    try {
      await K.store.create('test-pass-1234', { seed: true });
      return { ok: true, ideas: Array.isArray(K.store.col('ideas')), projects: K.store.col('projects').length };
    } catch (e) { return { ok: false, error: e.message }; }
  });
  ok('گاوصندوق ساخته شد', setup.ok, setup.error);
  ok('مجموعهٔ ideas وجود دارد', setup.ideas === true);

  console.log('\n=== ۳. وضعیت پشتیبانی ===');
  const sup = await page.evaluate(() => {
    const K = window.K;
    const t = K.today();
    const mk = (deliveredAgo, days) => {
      const d = new Date(t.getTime() - deliveredAgo * 86400000);
      const p = K.store.insert('projects', {
        title: 'تست پشتیبانی', category: 'c_graphic', stage: 's7', progress: 100,
        start: K.fmtG(new Date(d.getTime() - 30 * 86400000)), deadline: K.fmtG(d),
        price: 1000000, paid: 1000000, tags: []
      });
      K.support.set(p.id, { deliveredAt: K.fmtG(d), days: days, price: 500000 });
      return p.id;
    };
    const activeId = mk(10, 30);   // ۲۰ روز مانده
    const soonId = mk(28, 30);     // ۲ روز مانده
    const expId = mk(60, 30);      // ۳۰ روز گذشته
    const g = (id) => K.store.get('projects', id);
    return {
      active: K.support.status(g(activeId)),
      soon: K.support.status(g(soonId)),
      expired: K.support.status(g(expId)),
      activeUntil: g(activeId).supportUntil,
      listN: K.support.list().length,
      ids: { activeId, soonId, expId }
    };
  });
  ok('پروژهٔ تازه → فعال', sup.active.state === 'active', sup.active.state + '/' + sup.active.days);
  ok('نزدیک انقضا → soon', sup.soon.state === 'soon', sup.soon.state + '/' + sup.soon.days);
  ok('گذشته → منقضی', sup.expired.state === 'expired', sup.expired.state + '/' + sup.expired.days);
  ok('تاریخ پایان درست محاسبه شد (۲۰ روز مانده)', sup.active.days === 20, sup.active.days);
  ok('فهرست پشتیبانی پروژه‌ها را می‌آورد', sup.listN >= 3, sup.listN);

  console.log('\n=== ۴. تمدید و درآمد پشتیبانی ===');
  const ren = await page.evaluate(() => {
    const K = window.K;
    const p = K.store.col('projects').filter((x) => x.title === 'تست پشتیبانی' && K.support.status(x).state === 'expired')[0];
    const txBefore = K.store.col('transactions').length;
    const until = K.support.renew(p.id, 30, 2000000);
    const after = K.store.get('projects', p.id);
    const tx = K.store.col('transactions')[0];
    return {
      until: until, status: K.support.status(after), renewals: (after.renewals || []).length,
      txDelta: K.store.col('transactions').length - txBefore,
      txAmount: tx && tx.amount, txDesc: tx && tx.desc,
      revenue: K.support.revenue(365)
    };
  });
  ok('تمدید تاریخ پایان را جلو برد', ren.status.state === 'active', ren.status.state);
  ok('تمدید ۳۰ روز اضافه کرد', ren.status.days === 30, ren.status.days);
  ok('تمدید در تاریخچه ثبت شد', ren.renewals === 1, ren.renewals);
  ok('درآمد در مالی ثبت شد', ren.txDelta === 1, ren.txDelta);
  ok('مبلغ تراکنش درست است', ren.txAmount === 2000000, ren.txAmount);
  ok('توضیح تراکنش درست است', String(ren.txDesc || '').indexOf('تمدید پشتیبانی') === 0, ren.txDesc);
  ok('درآمد پشتیبانی جمع می‌زند', ren.revenue.total >= 2000000 && ren.revenue.count >= 1, ren.revenue.total);

  console.log('\n=== ۵. دورهٔ صفر ===');
  const zero = await page.evaluate(() => {
    const K = window.K;
    const p = K.store.col('projects').filter((x) => x.title === 'تست پشتیبانی')[0];
    K.support.set(p.id, { deliveredAt: K.fmtG(K.today()), days: 0 });
    const g = K.store.get('projects', p.id);
    return { state: K.support.status(g).state, until: g.supportUntil };
  });
  ok('دورهٔ صفر → تنظیم‌نشده', zero.state === 'none' && zero.until === '', zero.state);

  console.log('\n=== ۶. امتیاز ایده ===');
  const sc = await page.evaluate(() => {
    const K = window.K;
    return {
      best: K.ideas.score({ impact: 5, effort: 2, fit: 5 }),
      worst: K.ideas.score({ impact: 1, effort: 5, fit: 1 }),
      mid: K.ideas.score({ impact: 3, effort: 3, fit: 3 }),
      broken: K.ideas.score({})
    };
  });
  ok('تأثیر ۵/سختی ۲/تناسب ۵ → ۲۱', sc.best.raw === 21, sc.best.raw);
  ok('درصد بالا برای ایدهٔ خوب', sc.best.pct >= 90, sc.best.pct);
  ok('ایدهٔ بد → ‎-۵‎', sc.worst.raw === -5, sc.worst.raw);
  ok('درصد پایین برای ایدهٔ بد', sc.worst.pct === 0, sc.worst.pct);
  ok('حالت میانه (۳/۳/۳) = ۹', sc.mid.raw === 9, sc.mid.raw);
  ok('ورودی خالی → پیش‌فرض ۳/۳/۳ = ۹', sc.broken.raw === 9, sc.broken.raw);

  console.log('\n=== ۷. فهرست و شمارش ایده‌ها ===');
  const lst = await page.evaluate(() => {
    const K = window.K;
    K.store.insert('ideas', { title: 'ایدهٔ کم‌اثر', impact: 1, effort: 5, fit: 1, status: 'raw', tags: [] });
    K.store.insert('ideas', { title: 'ایدهٔ طلایی', impact: 5, effort: 2, fit: 5, status: 'raw', tags: ['بازی'] });
    K.store.insert('ideas', { title: 'ایدهٔ میانی', impact: 3, effort: 3, fit: 4, status: 'review', tags: [] });
    const byScore = K.ideas.list({ sort: 'score' });
    const counts = K.ideas.counts();
    const filtered = K.ideas.list({ status: 'review' });
    const q = K.ideas.list({ q: 'طلایی' });
    return {
      first: byScore[0].title, last: byScore[byScore.length - 1].title,
      sorted: byScore.every((x, i) => i === 0 || byScore[i - 1].__s.raw >= x.__s.raw),
      counts: counts, reviewN: filtered.length, qN: q.length
    };
  });
  ok('مرتب‌سازی: بهترین اول', lst.first === 'ایدهٔ طلایی', lst.first);
  ok('مرتب‌سازی: بدترین آخر', lst.last === 'ایدهٔ کم‌اثر', lst.last);
  ok('ترتیب امتیاز نزولی است', lst.sorted);
  ok('شمارش کل = ۳', lst.counts.all === 3, lst.counts.all);
  ok('فیلتر وضعیت کار می‌کند', lst.reviewN === 1, lst.reviewN);
  ok('جست‌وجو کار می‌کند', lst.qN === 1, lst.qN);

  console.log('\n=== ۸. صفحهٔ پشتیبانی در UI ===');
  const uiSup = await page.evaluate(async () => {
    const K = window.K;
    K.boot();
    await new Promise((r) => setTimeout(r, 250));
    K.go('support');
    await new Promise((r) => setTimeout(r, 450));
    const v = document.querySelector('#view');
    const txt = v.textContent;
    return {
      title: (document.querySelector('#pt') || {}).textContent,
      kpis: v.querySelectorAll('.kpis .kpi').length,
      rows: v.querySelectorAll('[data-sp]').length,
      filters: v.querySelectorAll('[data-sf]').length,
      hasBulk: !!v.querySelector('#sp-bulk'),
      navItem: !!document.querySelector('#subnav [data-r="support"]'),
      hasRenewBtn: !!v.querySelector('[data-sp-renew]')
    };
  });
  ok('عنوان صفحه «پشتیبانی پس از تحویل»', uiSup.title === 'پشتیبانی پس از تحویل', uiSup.title);
  ok('۴ کارت KPI', uiSup.kpis === 4, uiSup.kpis);
  ok('ردیف‌های پروژه رندر شدند', uiSup.rows > 0, uiSup.rows);
  ok('فیلترها رندر شدند', uiSup.filters === 5, uiSup.filters);
  ok('دکمهٔ فعال‌سازی هست', uiSup.hasBulk);
  ok('دکمهٔ تمدید در ردیف هست', uiSup.hasRenewBtn);
  ok('آیتم منو هست', uiSup.navItem);

  console.log('\n=== ۹. دیالوگ تمدید ===');
  const dlg = await page.evaluate(async () => {
    const v = document.querySelector('#view');
    v.querySelector('[data-sp-renew]').click();
    await new Promise((r) => setTimeout(r, 350));
    const has = !!document.querySelector('#sp-days') && !!document.querySelector('#sp-price');
    const title = (document.querySelector('.modal-title, .modal h3') || {}).textContent || '';
    window.K.closeTopModal();
    await new Promise((r) => setTimeout(r, 200));
    return { has: has, title: title };
  });
  ok('دیالوگ تمدید روز و مبلغ دارد', dlg.has);

  console.log('\n=== ۱۰. صفحهٔ ایده‌بانک در UI ===');
  const uiId = await page.evaluate(async () => {
    const K = window.K;
    K.go('ideas');
    await new Promise((r) => setTimeout(r, 450));
    const v = document.querySelector('#view');
    return {
      title: (document.querySelector('#pt') || {}).textContent,
      kpis: v.querySelectorAll('.kpis .kpi').length,
      rows: v.querySelectorAll('[data-idea]').length,
      rings: v.querySelectorAll('.ring').length,
      filters: v.querySelectorAll('[data-if]').length,
      hasNew: !!v.querySelector('#id-new'),
      navItem: !!document.querySelector('#subnav [data-r="ideas"]'),
      hasConvert: !!v.querySelector('[data-i-proj]')
    };
  });
  ok('عنوان صفحه «ایده‌بانک»', uiId.title === 'ایده‌بانک', uiId.title);
  ok('۴ کارت KPI', uiId.kpis === 4, uiId.kpis);
  ok('ایده‌ها رندر شدند', uiId.rows === 3, uiId.rows);
  ok('حلقهٔ امتیاز رسم شد', uiId.rings === 3, uiId.rings);
  ok('۶ فیلتر وضعیت', uiId.filters === 6, uiId.filters);
  ok('دکمهٔ ایدهٔ جدید هست', uiId.hasNew);
  ok('دکمهٔ تبدیل به پروژه هست', uiId.hasConvert);
  ok('آیتم منو هست', uiId.navItem);

  console.log('\n=== ۱۱. فرم ایده و تبدیل ===');
  const conv = await page.evaluate(async () => {
    const K = window.K;
    const v = document.querySelector('#view');
    v.querySelector('#id-new').click();
    await new Promise((r) => setTimeout(r, 350));
    const hasForm = !!document.querySelector('#frm') && !!document.querySelector('[data-name="impact"]');
    const sliders = document.querySelectorAll('[data-name="impact"],[data-name="effort"],[data-name="fit"]').length;
    K.closeTopModal();
    await new Promise((r) => setTimeout(r, 200));

    /* تبدیل به پروژه: فرم پروژه باز می‌شود و ایده «در حال اجرا» می‌شود */
    const idea = K.store.col('ideas').filter((x) => x.title === 'ایدهٔ میانی')[0];
    K.ideas.toProject(idea.id);
    await new Promise((r) => setTimeout(r, 350));
    const projForm = !!document.querySelector('#frm');
    K.closeTopModal();
    await new Promise((r) => setTimeout(r, 200));
    return { hasForm, sliders, projForm, status: (K.store.get('ideas', idea.id) || {}).status };
  });
  ok('فرم ایده باز شد', conv.hasForm);
  ok('سه اسلایدر امتیازدهی دارد', conv.sliders === 3, conv.sliders);
  ok('تبدیل به پروژه فرم پروژه را باز کرد', conv.projForm);
  ok('وضعیت ایده «در حال اجرا» شد', conv.status === 'doing', conv.status);

  console.log('\n=== ۱۲. پروفایل ۳۶۰ مخاطب ===');
  const p360 = await page.evaluate(async () => {
    const K = window.K;
    K.go('crm');
    await new Promise((r) => setTimeout(r, 400));
    K.crm.open('p1');
    await new Promise((r) => setTimeout(r, 400));
    const body = document.body.textContent;
    const m = {
      hasBalance: body.indexOf('مانده حساب') >= 0,
      hasLast: body.indexOf('آخرین تعامل') >= 0,
      hasReceived: body.indexOf('دریافت‌شده') >= 0,
      kpis: document.querySelectorAll('.modal .kpi').length
    };
    K.closeTopModal();
    await new Promise((r) => setTimeout(r, 200));
    /* مخاطبی که پذیرش کار دارد */
    K.crm.open('p3');
    await new Promise((r) => setTimeout(r, 400));
    const t3 = document.body.textContent;
    m.hasJobs = t3.indexOf('پذیرش کارها') >= 0;
    K.closeTopModal();
    await new Promise((r) => setTimeout(r, 200));
    return m;
  });
  ok('کارت «مانده حساب» هست', p360.hasBalance);
  ok('کارت «آخرین تعامل» هست', p360.hasLast);
  ok('کارت «دریافت‌شده» هست', p360.hasReceived);
  ok('۴ کارت KPI در پروفایل', p360.kpis === 4, p360.kpis);
  ok('بخش «پذیرش کارها» برای مخاطب دارای کار', p360.hasJobs);

  console.log('\n=== ۱۳. داشبورد و شمارش ===');
  const dash = await page.evaluate(async () => {
    const K = window.K;
    K.go('dashboard');
    await new Promise((r) => setTimeout(r, 400));
    const c = K.navCounts();
    const mainGroups = document.querySelectorAll('#nav .nav-main').length;
    K.go('ideas');
    await new Promise((r) => setTimeout(r, 350));
    return {
      support: c.support ? c.support.n : null,
      mainGroups,
      ideasNav: !!document.querySelector('#subnav [data-r="ideas"]')
    };
  });
  ok('navCounts پشتیبانی را می‌شمارد', dash.support !== null, dash.support);
  ok('سایدبار فقط ۷ گروه اصلی دارد', dash.mainGroups === 7, dash.mainGroups);
  ok('تب‌ها آیتم ایده‌بانک را نشان می‌دهند', dash.ideasNav);

  console.log('\n=== ۱۴. خطای صفحه ===');
  ok('هیچ خطای صفحه‌ای رخ نداد', errors.length === 0, errors.slice(0, 3).join(' | '));

  console.log('\n────────────────────────────');
  console.log(`  ✅ موفق: ${pass}   ❌ ناموفق: ${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
