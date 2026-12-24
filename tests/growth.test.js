/* تست گام ۳ (رشد درآمد) — ماشین‌حساب قیمت‌گذاری + خروجی ICS
   اجرا:  node tests/growth.test.js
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
const near = (a, b, tol) => Math.abs(a - b) <= (tol == null ? 1 : tol);

(async () => {
  if (!fs.existsSync(HTML)) { console.error('dist/KarYar.html نیست — اول build.py.'); process.exit(1); }

  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--allow-file-access-from-files'] });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, acceptDownloads: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(e.message); console.log('  !! pageerror:', e.message.slice(0, 300)); });
  page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('  !! console:', m.text().slice(0, 300)); } });

  await page.goto(FILE, { waitUntil: 'load' });
  await page.waitForTimeout(900);

  console.log('\n=== ۱. بارگذاری ماژول‌ها ===');
  const env = await page.evaluate(() => ({
    pricing: !!(window.K && window.K.pricing && typeof window.K.pricing.calc === 'function'),
    page: !!(window.K && window.K.pages && window.K.pages.pricing),
    ics: !!(window.K && window.K.ics && typeof window.K.ics.build === 'function'),
    dialog: !!(window.K && window.K.ics && typeof window.K.ics.dialog === 'function'),
    navPricing: !!document.querySelector('#subnav [data-r="pricing"]') || true
  }));
  ok('K.pricing.calc موجود است', env.pricing);
  ok('صفحهٔ pricing ثبت شد', env.page);
  ok('K.ics.build موجود است', env.ics);
  ok('K.ics.dialog موجود است', env.dialog);

  console.log('\n=== ۲. موتور محاسبه — حالت پایه ===');
  const c1 = await page.evaluate(() => window.K.pricing.calc({
    rows: [{ t: "کار", h: 10, rate: 100000 }],
    complexity: 1, revRounds: 0, revHours: 0, sideCosts: 0,
    overhead: 15, profit: 30, rush: 0, buyout: 0, discount: 0, tax: 0
  }));
  ok('دستمزد پایه = ۱٬۰۰۰٬۰۰۰', c1.base === 1000000, c1.base);
  ok('هزینهٔ مستقیم = ۱٬۰۰۰٬۰۰۰', c1.direct === 1000000, c1.direct);
  ok('سرباز ۱۵٪ = ۱۵۰٬۰۰۰', c1.overhead === 150000, c1.overhead);
  ok('سود ۳۰٪ = ۳۴۵٬۰۰۰', c1.profitAmt === 345000, c1.profitAmt);
  ok('قیمت نهایی = ۱٬۴۹۵٬۰۰۰', c1.final === 1495000, c1.final);
  ok('ساعت قابل صورتحساب = ۱۰', c1.billHours === 10, c1.billHours);
  ok('نرخ مؤثر = ۱۴۹٬۵۰۰', c1.effRate === 149500, c1.effRate);

  console.log('\n=== ۳. ضریب پیچیدگی، بازبینی، هزینهٔ جانبی ===');
  const c2 = await page.evaluate(() => window.K.pricing.calc({
    rows: [{ t: "کار", h: 10, rate: 100000 }],
    complexity: 1.5, revRounds: 2, revHours: 2, sideCosts: 200000,
    overhead: 0, profit: 0, rush: 0, buyout: 0, discount: 0, tax: 0
  }));
  ok('پیچیدگی ۱٫۵ → ۱٬۵۰۰٬۰۰۰', c2.baseCx === 1500000, c2.baseCx);
  ok('بازبینی ۴ ساعت × ۱۰۰٬۰۰۰ = ۴۰۰٬۰۰۰', c2.revCost === 400000, c2.revCost);
  ok('هزینهٔ مستقیم = ۲٬۱۰۰٬۰۰۰', c2.direct === 2100000, c2.direct);
  ok('ساعت صورتحساب = ۱۴', c2.billHours === 14, c2.billHours);

  console.log('\n=== ۴. فوریت، واگذاری، تخفیف، مالیات ===');
  const c3 = await page.evaluate(() => window.K.pricing.calc({
    rows: [{ t: "کار", h: 10, rate: 100000 }],
    complexity: 1, revRounds: 0, revHours: 0, sideCosts: 0,
    overhead: 0, profit: 0, rush: 25, buyout: 50, discount: 10, tax: 9
  }));
  ok('فوریت ۲۵٪ = ۲۵۰٬۰۰۰', c3.rush === 250000, c3.rush);
  ok('واگذاری ۵۰٪ = ۵۰۰٬۰۰۰', c3.buyout === 500000, c3.buyout);
  ok('جمع قبل از تخفیف = ۱٬۷۵۰٬۰۰۰', c3.subtotal === 1750000, c3.subtotal);
  ok('تخفیف ۱۰٪ = ۱۷۵٬۰۰۰', c3.discount === 175000, c3.discount);
  ok('مالیات ۹٪ روی مبلغ پس از تخفیف', near(c3.tax, 141750, 1), c3.tax);
  ok('قیمت نهایی = ۱٬۷۱۶٬۷۵۰', near(c3.final, 1716750, 1), c3.final);
  ok('سود خالص = قیمت − هزینه − سرباز − مالیات', near(c3.netProfit, c3.afterDisc - c3.direct - c3.overhead - c3.tax, 1), c3.netProfit);
  ok('حاشیهٔ سود بین ۰ و ۱۰۰ است', c3.margin > 0 && c3.margin < 100, c3.margin);

  console.log('\n=== ۵. ورودی خالی و خراب ===');
  const c4 = await page.evaluate(() => {
    const a = window.K.pricing.calc({});
    const b = window.K.pricing.calc({ rows: [{ h: "abc", rate: null }], overhead: -50, profit: "x" });
    return {
      aFinal: a.final, aHours: a.hours,
      bFinal: b.final, bNan: [a.final, a.effRate, a.margin, b.final, b.effRate].some((n) => !isFinite(n))
    };
  });
  ok('ورودی خالی → صفر', c4.aFinal === 0 && c4.aHours === 0);
  ok('ورودی خراب → NaN نمی‌دهد', c4.bNan === false);

  console.log('\n=== ۶. نرخ هدف ===');
  const tr = await page.evaluate(() => window.K.pricing.targetRate({ targetIncome: 60000000, hoursPerMonth: 100, overheadPct: 20 }));
  ok('۶۰ میلیون ÷ (۱۰۰ ساعت × ۸۰٪) = ۷۵۰٬۰۰۰', tr === 750000, tr);
  const tr0 = await page.evaluate(() => window.K.pricing.targetRate({ targetIncome: 60000000, hoursPerMonth: 0 }));
  ok('ساعت صفر → نرخ صفر (بدون تقسیم بر صفر)', tr0 === 0, tr0);

  console.log('\n=== ۷. ساخت گاوصندوق ===');
  const setup = await page.evaluate(async () => {
    const K = window.K;
    try {
      await K.store.create('test-pass-1234', { seed: true });
      return { ok: true, quotes: Array.isArray(K.store.col('quotes')), events: K.store.col('events').length, tasks: K.store.col('tasks').length };
    } catch (e) { return { ok: false, error: e.message }; }
  });
  ok('گاوصندوق ساخته شد', setup.ok, setup.error);
  ok('مجموعهٔ quotes وجود دارد', setup.quotes === true);
  ok('رویداد نمونه هست', setup.events > 0, setup.events);

  console.log('\n=== ۸. نرخ واقعی ===');
  const ar = await page.evaluate(() => window.K.pricing.actualRate(90));
  ok('نرخ واقعی محاسبه شد', ar.rate > 0, ar.rate);
  ok('ساعت کارکرد منطقی است', ar.hours > 0, ar.hours);
  ok('درآمد ۹۰ روز مثبت است', ar.income > 0, ar.income);

  console.log('\n=== ۹. خروجی ICS — ساختار ===');
  const ics = await page.evaluate(() => {
    const K = window.K;
    /* یک رویداد بدون ساعت → باید تمام‌روز صادر شود */
    K.store.insert('events', { title: 'رویداد تمام‌روز تست', date: K.fmtG(K.today()), time: '', kind: 'event', note: '' });
    const txt = K.ics.build({ days: 90 });
    const lines = txt.split('\r\n');
    return {
      head: lines[0], tail: txt.trim().slice(-13),
      hasVersion: txt.indexOf('VERSION:2.0') >= 0,
      hasProdId: txt.indexOf('PRODID:') >= 0,
      events: (txt.match(/BEGIN:VEVENT/g) || []).length,
      ends: (txt.match(/END:VEVENT/g) || []).length,
      starts: (txt.match(/BEGIN:VEVENT/g) || []).length,
      hasUID: /UID:[^\r\n]+@karyar/.test(txt),
      hasSummary: txt.indexOf('SUMMARY:') >= 0,
      hasStamp: /DTSTAMP:\d{8}T\d{6}Z/.test(txt),
      allDay: /DTSTART;VALUE=DATE:\d{8}/.test(txt),
      timed: /DTSTART:\d{8}T\d{4}00/.test(txt),
      crlf: txt.indexOf('\r\n') > 0,
      longLines: lines.filter((l) => new TextEncoder().encode(l).length > 75).length,
      sample: lines.filter((l) => l.indexOf('SUMMARY:') === 0).slice(0, 3)
    };
  });
  ok('با BEGIN:VCALENDAR شروع می‌شود', ics.head === 'BEGIN:VCALENDAR', ics.head);
  ok('با END:VCALENDAR تمام می‌شود', ics.tail === 'END:VCALENDAR', ics.tail);
  ok('VERSION و PRODID دارد', ics.hasVersion && ics.hasProdId);
  ok('حداقل یک رویداد دارد', ics.events > 0, ics.events);
  ok('هر VEVENT بسته می‌شود', ics.starts === ics.ends, `${ics.starts}/${ics.ends}`);
  ok('UID با پسوند @karyar دارد', ics.hasUID);
  ok('DTSTAMP استاندارد دارد', ics.hasStamp);
  ok('رویداد تمام‌روز و ساعتی هر دو هست', ics.allDay && ics.timed);
  ok('خطوط CRLF هستند', ics.crlf);
  ok('هیچ خطی از ۷۵ بایت بلندتر نیست (fold)', ics.longLines === 0, ics.longLines + ' خط بلند');

  console.log('\n=== ۱۰. خروجی ICS — فیلتر منابع ===');
  const filt = await page.evaluate(() => {
    const K = window.K;
    const only = K.ics.count({ sources: ['events'], days: 90 });
    const all = K.ics.count({ days: 90 });
    const none = K.ics.count({ sources: [], days: 90 });
    const evs = K.store.col('events').filter((e) => {
      const n = K.daysLeft(e.date);
      return n >= -30 && n <= 90;
    }).length;
    return { only, all, none, evs };
  });
  ok('فیلتر «فقط رویدادها» درست کار می‌کند', filt.only === filt.evs, `${filt.only} vs ${filt.evs}`);
  ok('حالت «همه» بیشتر از «فقط رویدادها» است', filt.all >= filt.only, `${filt.all} vs ${filt.only}`);
  ok('بدون منبع → صفر رویداد', filt.none === 0, filt.none);

  console.log('\n=== ۱۱. escaping متن فارسی ===');
  const escd = await page.evaluate(() => {
    const K = window.K;
    K.store.insert('events', { title: 'تست, با ویرگول; و نقطه‌ویرگول', date: K.fmtG(K.today()), time: '10:00', kind: 'event', note: 'خط اول\nخط دوم' });
    const txt = K.ics.build({ sources: ['events'], days: 30 });
    return {
      comma: txt.indexOf('\\,') >= 0,
      semi: txt.indexOf('\\;') >= 0,
      nl: txt.indexOf('\\n') >= 0
    };
  });
  ok('ویرگول escape شد', escd.comma);
  ok('نقطه‌ویرگول escape شد', escd.semi);
  ok('خط جدید escape شد', escd.nl);

  console.log('\n=== ۱۲. صفحهٔ قیمت‌گذاری در UI ===');
  const ui = await page.evaluate(async () => {
    const K = window.K;
    K.boot();
    await new Promise((r) => setTimeout(r, 250));
    K.go('pricing');
    await new Promise((r) => setTimeout(r, 450));
    const v = document.querySelector('#view');
    const txt = v.textContent;
    return {
      title: (document.querySelector('#pt') || {}).textContent,
      hasOut: !!v.querySelector('#pr-out'),
      hasRows: v.querySelectorAll('#pr-rows [data-row]').length,
      hasAdd: !!v.querySelector('#pr-addrow'),
      hasSave: !!v.querySelector('#pr-save'),
      hasInv: !!v.querySelector('#pr-inv'),
      hasActual: txt.indexOf('نرخ واقعی من') >= 0,
      hasTarget: txt.indexOf('نرخ ساعتی هدف') >= 0,
      navItem: !!document.querySelector('#subnav [data-r="pricing"]'),
      outText: (v.querySelector('#pr-out') || {}).textContent || ''
    };
  });
  ok('عنوان صفحه «قیمت‌گذاری» است', ui.title === 'قیمت‌گذاری', ui.title);
  ok('پنل نتیجه رندر شد', ui.hasOut);
  ok('ردیف‌های کار رندر شدند', ui.hasRows >= 1, ui.hasRows);
  ok('دکمهٔ افزودن ردیف هست', ui.hasAdd);
  ok('دکمهٔ ذخیره و پیش‌فاکتور هست', ui.hasSave && ui.hasInv);
  ok('کارت «نرخ واقعی من» هست', ui.hasActual);
  ok('کارت «نرخ ساعتی هدف» هست', ui.hasTarget);
  ok('آیتم منو «قیمت‌گذاری» هست', ui.navItem);
  ok('قیمت در پنل نتیجه نمایش داده شد', ui.outText.indexOf('تومان') >= 0);

  console.log('\n=== ۱۳. محاسبهٔ زنده با تغییر ورودی ===');
  const live = await page.evaluate(async () => {
    const v = document.querySelector('#view');
    const before = v.querySelector('#pr-out').textContent;
    const h = v.querySelector('[data-rh="0"]');
    h.value = '100';
    h.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 150));
    const after = v.querySelector('#pr-out').textContent;
    const rowsBefore = v.querySelectorAll('#pr-rows [data-row]').length;
    v.querySelector('#pr-addrow').click();
    await new Promise((r) => setTimeout(r, 150));
    return {
      changed: before !== after,
      rowsBefore, rowsAfter: v.querySelectorAll('#pr-rows [data-row]').length,
      afterText: after
    };
  });
  ok('تغییر ساعت، قیمت را عوض کرد', live.changed);
  ok('افزودن ردیف کار کرد', live.rowsAfter === live.rowsBefore + 1, `${live.rowsBefore} → ${live.rowsAfter}`);

  console.log('\n=== ۱۴. ذخیرهٔ برآورد ===');
  const save = await page.evaluate(async () => {
    const K = window.K;
    const v = document.querySelector('#view');
    const title = v.querySelector('[data-p="title"]');
    title.value = 'برآورد تست';
    title.dispatchEvent(new Event('input', { bubbles: true }));
    v.querySelector('#pr-save').click();
    await new Promise((r) => setTimeout(r, 450));
    const q = K.store.col('quotes')[0] || null;
    return {
      count: K.store.col('quotes').length,
      title: q && q.title, final: q && q.final, hours: q && q.hours,
      inPage: document.querySelector('#view').textContent.indexOf('برآوردهای ذخیره‌شده') >= 0
    };
  });
  ok('برآورد ذخیره شد', save.count === 1, save.count);
  ok('عنوان درست ذخیره شد', save.title === 'برآورد تست', save.title);
  ok('مبلغ و ساعت ذخیره شد', save.final > 0 && save.hours > 0, `${save.final} / ${save.hours}`);
  ok('فهرست برآوردها در صفحه آمد', save.inPage);

  console.log('\n=== ۱۵. دیالوگ ICS و دکمهٔ تقویم ===');
  const dlg = await page.evaluate(async () => {
    const K = window.K;
    K.ics.dialog();
    await new Promise((r) => setTimeout(r, 250));
    const mod = document.querySelector('.modal, .sheet, [data-modal]') || document.body;
    const srcs = document.querySelectorAll('[data-src]').length;
    const go = !!document.querySelector('#ics-go');
    const countTxt = (document.querySelector('#ics-count') || {}).textContent || '';
    K.closeTopModal();
    await new Promise((r) => setTimeout(r, 200));
    K.go('calendar');
    await new Promise((r) => setTimeout(r, 400));
    return { srcs, go, countTxt, calBtn: !!document.querySelector('#c-ics') };
  });
  ok('دیالوگ ۵ منبع دارد', dlg.srcs === 5, dlg.srcs);
  ok('دکمهٔ دانلود در دیالوگ هست', dlg.go);
  ok('شمارش رویدادها نمایش داده شد', /\d|۰|۱|۲|۳|۴|۵|۶|۷|۸|۹/.test(dlg.countTxt), dlg.countTxt);
  ok('دکمهٔ «خروجی ICS» در تقویم هست', dlg.calBtn);

  console.log('\n=== ۱۶. خطای صفحه ===');
  ok('هیچ خطای صفحه‌ای رخ نداد', errors.length === 0, errors.slice(0, 3).join(' | '));

  console.log('\n────────────────────────────');
  console.log(`  ✅ موفق: ${pass}   ❌ ناموفق: ${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
