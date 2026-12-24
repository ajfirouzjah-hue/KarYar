/* تست هوش کاری (گام ۲) — رادار ریسک، دستیار شروع روز، مرور هفتگی و ژورنال
   اجرا:  node tests/intel.test.js
   نیاز: playwright-core + Chrome سیستم (مسیرها خودکار پیدا می‌شوند)
*/
const path = require('path');
const os = require('os');
const fs = require('fs');

/* playwright-core ممکن است در پروژه نصب نباشد — از پوشه‌ی موقت هم قبول می‌کنیم */
function loadChromium() {
  const tries = [
    'playwright-core',
    path.join(os.tmpdir(), 'ky-tools', 'node_modules', 'playwright-core')
  ];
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
  else { fail++; console.log('  ❌ ' + name + (extra ? '  → ' + extra : '')); }
}

(async () => {
  if (!fs.existsSync(HTML)) { console.error('dist/KarYar.html نیست — اول build.py را اجرا کن.'); process.exit(1); }

  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--allow-file-access-from-files'] });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(e.message); console.log('  !! pageerror:', e.message.slice(0, 300)); });
  page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('  !! console:', m.text().slice(0, 300)); } });

  await page.goto(FILE, { waitUntil: 'load' });
  await page.waitForTimeout(900);

  console.log('\n=== ۱. بارگذاری ماژول ===');
  const env = await page.evaluate(() => ({
    hasK: !!window.K,
    intel: !!(window.K && window.K.intel),
    review: !!(window.K && window.K.pages && window.K.pages.review),
    fns: ['risks', 'hot', 'hotCount', 'startDay', 'week', 'saveJournal', 'journalFor', 'levelOf']
      .filter((f) => window.K && window.K.intel && typeof window.K.intel[f] === 'function').length,
    journalDefault: !!(window.K && window.K.store && window.K.store.data === null)
  }));
  ok('K بارگذاری شد', env.hasK);
  ok('K.intel موجود است', env.intel);
  ok('صفحهٔ review ثبت شد', env.review);
  ok('همهٔ ۸ تابع هوش کاری موجودند', env.fns === 8, `${env.fns}/8`);

  console.log('\n=== ۲. ساخت گاوصندوق با دادهٔ نمونه ===');
  const setup = await page.evaluate(async () => {
    const K = window.K;
    try {
      await K.store.create('test-pass-1234', { seed: true });
      return {
        ok: true,
        projects: K.store.col('projects').length,
        tasks: K.store.col('tasks').length,
        hasJournal: Array.isArray(K.store.col('journal'))
      };
    } catch (e) { return { ok: false, error: e.message }; }
  });
  ok('گاوصندوق ساخته شد', setup.ok, setup.error);
  ok('مجموعهٔ journal وجود دارد', setup.hasJournal === true);

  console.log('\n=== ۳. رادار ریسک ===');
  const risk = await page.evaluate(() => {
    const K = window.K;
    const all = K.intel.risks();
    const hot = K.intel.hot();
    const sample = all[0] || null;
    return {
      n: all.length,
      hot: hot.length,
      sample: sample && {
        kind: sample.kind, id: sample.id, title: sample.title,
        level: sample.level, reason: sample.reason, delay: sample.delay,
        hasLevel: ['late', 'high', 'med', 'low', 'ok'].indexOf(sample.level) >= 0
      },
      sortedDesc: all.every((r, i) => i === 0 || (all[i - 1].delay || 0) >= (r.delay || 0) || all[i - 1].level !== 'ok'),
      lateExists: all.some((r) => r.level === 'late' || r.level === 'high' || r.level === 'med'),
      reasonsOk: all.every((r) => typeof r.reason === 'string' && r.reason.length > 3),
      hotSubset: hot.every((r) => ['late', 'high', 'med'].indexOf(r.level) >= 0)
    };
  });
  ok('ریسک‌ها محاسبه شدند', risk.n > 0, `${risk.n} مورد`);
  ok('سطح‌ها معتبرند', risk.sample && risk.sample.hasLevel, risk.sample && risk.sample.level);
  ok('دلیل برای هر ریسک نوشته شده', risk.reasonsOk);
  ok('حداقل یک ریسک نیازمند اقدام هست', risk.lateExists);
  ok('hot() فقط موارد نیازمند اقدام را می‌دهد', risk.hotSubset);
  ok('hotCount با طول hot() می‌خواند', (await page.evaluate(() => window.K.intel.hotCount())) === risk.hot);

  console.log('\n=== ۴. پیش‌بینی عددی تأخیر ===');
  const pred = await page.evaluate(() => {
    const K = window.K;
    const t = K.fmtG(K.today());
    const mk = (id, prog, startAgo, dlAhead) => {
      const s = new Date(); s.setDate(s.getDate() - startAgo);
      const d = new Date(); d.setDate(d.getDate() + dlAhead);
      const p = K.store.insert('projects', {
        title: 'تست ریسک ' + id, category: 'c_graphic', stage: 's5', progress: prog,
        start: K.fmtG(s), deadline: K.fmtG(d), priority: 'med', price: 0, paid: 0, tags: []
      });
      return p.id;
    };
    /* ۲۰ روز گذشته، ۲۰٪ پیشرفته، ۱۰ روز مانده → سرعت ۱٪/روز → ۸۰ روز لازم → تأخیر ≈ ۷۰ */
    const slow = mk('slow', 20, 20, 10);
    /* ۲۰ روز گذشته، ۸۰٪ پیشرفته، ۱۰ روز مانده → ۵ روز لازم → زودتر تمام می‌شود */
    const fast = mk('fast', 80, 20, 10);
    const r = K.intel.risks();
    const a = r.find((x) => x.id === slow) || null;
    const b = r.find((x) => x.id === fast) || null;
    K.store.remove('projects', slow); K.store.remove('projects', fast);
    return { a: a && { level: a.level, delay: a.delay, vel: a.velocity, reason: a.reason }, b: b && { level: b.level, delay: b.delay } };
  });
  ok('پروژهٔ کند ریسک بالا گرفت', pred.a && (pred.a.level === 'high' || pred.a.level === 'late'), pred.a && pred.a.level);
  ok('تأخیر پروژهٔ کند ≈۷۰ روز پیش‌بینی شد', pred.a && Math.abs(pred.a.delay - 70) <= 4, pred.a && pred.a.delay);
  ok('سرعت واقعی محاسبه شد (≈۱٪/روز)', pred.a && Math.abs(pred.a.vel - 1) < 0.15, pred.a && pred.a.vel);
  ok('پروژهٔ سریع ریسک بالا نگرفت', pred.b && pred.b.level !== 'high', pred.b && pred.b.level);

  console.log('\n=== ۵. دستیار شروع روز ===');
  const sd = await page.evaluate(() => {
    const K = window.K;
    const picks = K.intel.startDay(3);
    const all = K.intel.startDay(50);
    return {
      n: picks.length,
      scores: picks.map((p) => p.score),
      sorted: all.every((p, i) => i === 0 || all[i - 1].score >= p.score),
      hasWhy: picks.every((p) => Array.isArray(p.why) && p.why.length > 0),
      hasTask: picks.every((p) => p.task && p.task.id && !p.task.done),
      topTitle: picks[0] ? picks[0].task.title : null
    };
  });
  ok('حداکثر ۳ پیشنهاد برگشت', sd.n > 0 && sd.n <= 3, `${sd.n}`);
  ok('امتیازها نزولی مرتب‌اند', sd.sorted);
  ok('هر پیشنهاد دلیل دارد', sd.hasWhy);
  ok('هر پیشنهاد به یک کار باز وصل است', sd.hasTask);

  console.log('\n=== ۶. مرور هفته ===');
  const wk = await page.evaluate(() => {
    const K = window.K;
    const w = K.intel.week(0);
    const prev = K.intel.week(-1);
    return {
      key: w.key,
      label: w.label,
      isCurrent: w.isCurrent,
      keyShape: /^\d{4}\/\d{2}\/\d{2}$/.test(w.key),
      numbers: [w.doneCount, w.openCount, w.mins, w.hours, w.income, w.expense].every((n) => typeof n === 'number' && isFinite(n)),
      done: w.doneCount,
      arrays: Array.isArray(w.doneList) && Array.isArray(w.overdue) && Array.isArray(w.nextTasks) && Array.isArray(w.stalled),
      prevDifferent: prev.key !== w.key,
      prevIsPast: prev.isCurrent === false
    };
  });
  ok('کلید هفته درست است (jYYYY/MM/DD)', wk.keyShape, wk.key);
  ok('برچسب هفته ساخته شد', !!wk.label);
  ok('هفتهٔ جاری isCurrent است', wk.isCurrent === true);
  ok('همهٔ اعداد عددی‌اند', wk.numbers);
  ok('آرایه‌های مرور موجودند', wk.arrays);
  ok('هفتهٔ قبل کلید متفاوت دارد', wk.prevDifferent && wk.prevIsPast);

  console.log('\n=== ۷. ژورنال (داده) ===');
  const jr = await page.evaluate(() => {
    const K = window.K;
    const w = K.intel.week(0);
    const a = K.intel.saveJournal(w.key, { wins: 'کاراکتر تحویل شد', blockers: 'منتظر فیدبک', next: 'رندر نهایی', mood: 4 });
    const b = K.intel.saveJournal(w.key, { wins: 'ویرایش شد', mood: 5 });
    const list = K.store.col('journal');
    const cur = K.intel.journalFor(w.key);
    return {
      created: !!a, updated: !!b,
      sameId: a && b && a.id === b.id,
      count: list.length,
      wins: cur && cur.wins,
      mood: cur && cur.mood,
      hasTitle: !!(cur && cur.title)
    };
  });
  ok('ژورنال ساخته شد', jr.created);
  ok('ذخیرهٔ دوباره رکورد جدید نساخت', jr.sameId === true && jr.count === 1, `count=${jr.count}`);
  ok('مقدار به‌روزرسانی شد', jr.wins === 'ویرایش شد', jr.wins);
  ok('حال هفته ذخیره شد', jr.mood === 5, jr.mood);
  ok('عنوان خوانا دارد', jr.hasTitle);

  console.log('\n=== ۸. صفحهٔ مرور در UI ===');
  const ui = await page.evaluate(async () => {
    const K = window.K;
    K.boot();
    await new Promise((r) => setTimeout(r, 250));
    K.go('review');
    await new Promise((r) => setTimeout(r, 400));
    const v = document.querySelector('#view');
    const txt = v ? v.textContent : '';
    return {
      title: (document.querySelector('#pt') || {}).textContent,
      hasWins: txt.indexOf('چه چیزی پیش رفت') >= 0,
      hasBlock: txt.indexOf('کجا گیر کردی') >= 0,
      hasNext: txt.indexOf('هفتهٔ بعد') >= 0,
      hasJournal: txt.indexOf('ژورنال این هفته') >= 0,
      hasKpis: !!v.querySelector('.kpis .kpi'),
      hasPrevBtn: !!v.querySelector('#w-prev'),
      hasSave: !!v.querySelector('#jr-save'),
      winsValue: (v.querySelector('#jr-wins') || {}).value,
      navHasReview: !!document.querySelector('#subnav [data-r="review"]')
    };
  });
  ok('عنوان صفحه «مرور هفتگی» است', ui.title === 'مرور هفتگی', ui.title);
  ok('کارت «چه چیزی پیش رفت» رندر شد', ui.hasWins);
  ok('کارت «کجا گیر کردی» رندر شد', ui.hasBlock);
  ok('کارت «هفتهٔ بعد» رندر شد', ui.hasNext);
  ok('فرم ژورنال رندر شد', ui.hasJournal);
  ok('KPIها رندر شدند', ui.hasKpis);
  ok('دکمهٔ ناوبری هفته هست', ui.hasPrevBtn);
  ok('دکمهٔ ذخیره هست', ui.hasSave);
  ok('مقدار ذخیره‌شده در فرم برگشت', ui.winsValue === 'ویرایش شد', ui.winsValue);
  ok('آیتم «مرور هفتگی» در منو هست', ui.navHasReview);

  console.log('\n=== ۹. ذخیره از داخل UI ===');
  const save = await page.evaluate(async () => {
    const K = window.K;
    const ta = document.querySelector('#jr-wins');
    ta.value = 'از طریق رابط کاربری';
    document.querySelector('#jr-mood').value = '2';
    document.querySelector('#jr-save').click();
    await new Promise((r) => setTimeout(r, 400));
    const w = K.intel.week(0);
    const cur = K.intel.journalFor(w.key);
    return { wins: cur && cur.wins, mood: cur && cur.mood, count: K.store.col('journal').length };
  });
  ok('ذخیره از UI کار کرد', save.wins === 'از طریق رابط کاربری', save.wins);
  ok('حال هفته از UI ذخیره شد', save.mood === 2, save.mood);
  ok('رکورد تکراری ساخته نشد', save.count === 1, `count=${save.count}`);

  console.log('\n=== ۱۰. ناوبری هفته ===');
  const nav = await page.evaluate(async () => {
    const K = window.K;
    document.querySelector('#w-prev').click();
    await new Promise((r) => setTimeout(r, 350));
    const txt1 = document.querySelector('#view').textContent;
    const back = !!document.querySelector('#w-now');
    document.querySelector('#w-now').click();
    await new Promise((r) => setTimeout(r, 350));
    return { wentBack: txt1.indexOf('هفتهٔ جاری') < 0 || back, backBtn: back };
  });
  ok('رفتن به هفتهٔ قبل کار کرد', nav.wentBack);
  ok('دکمهٔ «هفتهٔ جاری» ظاهر شد', nav.backBtn);

  console.log('\n=== ۱۱. داشبورد ===');
  const dash = await page.evaluate(async () => {
    const K = window.K;
    K.go('dashboard');
    await new Promise((r) => setTimeout(r, 400));
    const v = document.querySelector('#view');
    const txt = v.textContent;
    return {
      assistant: txt.indexOf('دستیار شروع روز') >= 0,
      risk: txt.indexOf('پیش‌بینی تأخیر') >= 0,
      reviewBtn: !!v.querySelector('#d-review'),
      counts: (() => { const c = K.navCounts(); return { review: c.review ? c.review.n : null, hot: K.intel.hotCount() }; })()
    };
  });
  ok('کارت «دستیار شروع روز» روی داشبورد هست', dash.assistant);
  ok('کارت «پیش‌بینی تأخیر» روی داشبورد هست', dash.risk);
  ok('دکمهٔ «مرور هفته» در سرصفحه هست', dash.reviewBtn);
  ok('نشان ریسک در navCounts درست است', dash.counts.review === dash.counts.hot, `${dash.counts.review} vs ${dash.counts.hot}`);

  console.log('\n=== ۱۲. پایداری داده ===');
  const persist = await page.evaluate(async () => {
    const K = window.K;
    await K.store.save(true);
    const raw = localStorage.getItem('karyar.data.v1') || localStorage.getItem('karyar:data');
    return { saved: !!raw, journalInStore: K.store.col('journal').length };
  });
  ok('داده ذخیره شد', persist.saved);
  ok('ژورنال در استور هست', persist.journalInStore === 1, `${persist.journalInStore}`);

  console.log('\n=== ۱۳. خطای صفحه ===');
  ok('هیچ خطای صفحه‌ای رخ نداد', errors.length === 0, errors.slice(0, 3).join(' | '));

  console.log('\n────────────────────────────');
  console.log(`  ✅ موفق: ${pass}   ❌ ناموفق: ${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
