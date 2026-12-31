/* تست اوقات شرعی (v2.1.0) — محاسبهٔ آفلاین، کارت داشبورد، تنظیم شهر
   اجرا:  node tests/prayer.test.js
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
const toMin = (s) => { const p = String(s).split(":"); return (+p[0]) * 60 + (+p[1]); };

(async () => {
  if (!fs.existsSync(HTML)) { console.error('dist/KarYar.html نیست — اول build.py.'); process.exit(1); }

  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--allow-file-access-from-files'] });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(e.message); console.log('  !! pageerror:', e.message.slice(0, 300)); });
  page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('  !! console:', m.text().slice(0, 300)); } });

  await page.goto(FILE, { waitUntil: 'load' });
  await page.waitForTimeout(900);

  console.log('\n=== ۱. ماژول ===');
  const env = await page.evaluate(() => ({
    mod: !!(window.K && window.K.prayer),
    cities: window.K && window.K.prayer ? window.K.prayer.CITIES.length : 0,
    fns: window.K && window.K.prayer
      ? ['compute', 'today', 'next', 'card', 'dialog', 'settings', 'save'].filter((f) => typeof window.K.prayer[f] === 'function').length
      : 0
  }));
  ok('K.prayer موجود است', env.mod);
  ok('۲۰ شهر دارد', env.cities === 20, env.cities);
  ok('۷ تابع اصلی موجودند', env.fns === 7, env.fns + '/7');

  await page.evaluate(async () => { await window.K.store.create('pass-A-1234', { seed: true }); window.K.boot(); });
  await page.waitForTimeout(800);

  console.log('\n=== ۲. درستی محاسبه (تهران، ۱۲ آبان) ===');
  const t = await page.evaluate(() => {
    const K = window.K;
    const r = K.prayer.compute(new Date(2026, 10, 3, 12, 0, 0), { lat: 35.6892, lng: 51.3890 });
    const f = K.prayer.fmt;
    return { fajr: f(r.fajr), sunrise: f(r.sunrise), dhuhr: f(r.dhuhr), asr: f(r.asr), maghrib: f(r.maghrib), isha: f(r.isha) };
  });
  console.log("     " + JSON.stringify(t));
  const seq = [toMin(t.fajr), toMin(t.sunrise), toMin(t.dhuhr), toMin(t.asr), toMin(t.maghrib), toMin(t.isha)];
  ok('ترتیب زمانی درست است', seq.every((v, i) => i === 0 || v > seq[i - 1]), seq.join(","));
  ok('اذان صبح بین ۰۴:۴۵ و ۰۵:۲۰', seq[0] >= 285 && seq[0] <= 320, t.fajr);
  ok('طلوع آفتاب بین ۰۶:۱۰ و ۰۶:۵۰', seq[1] >= 370 && seq[1] <= 410, t.sunrise);
  ok('اذان ظهر بین ۱۱:۳۵ و ۱۲:۰۰', seq[2] >= 695 && seq[2] <= 720, t.dhuhr);
  ok('عصر بین ۱۴:۲۰ و ۱۵:۱۰', seq[3] >= 860 && seq[3] <= 910, t.asr);
  ok('مغرب بین ۱۷:۰۰ و ۱۷:۵۰', seq[4] >= 1020 && seq[5] <= 1100, t.maghrib);
  ok('فاصلهٔ مغرب تا عشاء منطقی است (۴۰–۹۰ دقیقه)', seq[5] - seq[4] >= 40 && seq[5] - seq[4] <= 90, seq[5] - seq[4]);

  console.log('\n=== ۳. تغییر شهر ===');
  const city = await page.evaluate(() => {
    const K = window.K;
    const a = K.prayer.fmt(K.prayer.compute(new Date(2026, 10, 3, 12), { lat: 35.6892, lng: 51.3890 }).fajr);
    const b = K.prayer.fmt(K.prayer.compute(new Date(2026, 10, 3, 12), { lat: 36.2605, lng: 59.6168 }).fajr);
    return { tehran: a, mashhad: b };
  });
  ok('مشهد با تهران فرق دارد', city.tehran !== city.mashhad, `${city.tehran} / ${city.mashhad}`);
  ok('اذان صبح مشهد زودتر است (شرق‌تر)', toMin(city.mashhad) < toMin(city.tehran), `${city.mashhad} < ${city.tehran}`);

  console.log('\n=== ۴. کارت داشبورد ===');
  const card = await page.evaluate(async () => {
    const K = window.K;
    K.go('dashboard');
    await new Promise((r) => setTimeout(r, 450));
    const rows = document.querySelectorAll('.pt-row');
    const on = document.querySelectorAll('.pt-row.on');
    const txt = document.querySelector('#view').textContent;
    return {
      rows: rows.length, on: on.length,
      hasTitle: txt.indexOf("اوقات شرعی") >= 0,
      hasCity: txt.indexOf("تهران") >= 0,
      hasNext: txt.indexOf("اذان بعدی") >= 0,
      nextTomorrow: !!(K.prayer && K.prayer.next(K.prayer.settings()).tomorrow),
      times: Array.from(rows).map((r) => (r.querySelector(".pt-time") || {}).textContent)
    };
  });
  ok('کارت اوقات شرعی در داشبورد هست', card.hasTitle);
  ok('۶ ردیف زمانی دارد', card.rows === 6, card.rows);
  /* بعد از عشاء، اذان بعدی فردا است و هیچ ردیفی امروز برجسته نمی‌شود */
  ok('فقط یک ردیف «بعدی» برجسته است (یا صفر بعد از عشاء)', card.on === (card.nextTomorrow ? 0 : 1), card.on);
  ok('نام شهر نمایش داده می‌شود', card.hasCity);
  ok('جملهٔ اذان بعدی هست', card.hasNext);
  ok('همهٔ ساعت‌ها پر شده‌اند', card.times.every((x) => x && x.indexOf(":") > 0), card.times.join(" | "));

  console.log('\n=== ۵. تغییر شهر از دیالوگ ===');
  const dlg = await page.evaluate(async () => {
    const K = window.K;
    document.querySelector("#pt-set").click();
    await new Promise((r) => setTimeout(r, 300));
    const sel = document.querySelector("#pt-city");
    const has = !!sel && !!document.querySelector("#pt-lat") && !!document.querySelector("#pt-lng");
    sel.value = "مشهد";
    sel.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise((r) => setTimeout(r, 120));
    const lat = document.querySelector("#pt-lat").value;
    document.querySelector("#pt-ok").click();
    await new Promise((r) => setTimeout(r, 450));
    return { has, lat: lat, saved: K.prayer.settings(), chip: document.querySelector("#view").textContent.indexOf("مشهد") >= 0 };
  });
  ok('دیالوگ شهر و مختصات دارد', dlg.has);
  ok('انتخاب شهر، مختصات را پر می‌کند', Math.abs(Number(dlg.lat) - 36.2605) < 0.01, dlg.lat);
  ok('شهر ذخیره شد', dlg.saved.city === "مشهد", dlg.saved.city);
  ok('کارت با شهر تازه به‌روز شد', dlg.chip);

  console.log('\n=== ۶. پنهان کردن کارت ===');
  const hide = await page.evaluate(async () => {
    const K = window.K;
    K.prayer.save({ show: false });
    K.renderPage();
    await new Promise((r) => setTimeout(r, 400));
    const gone = !document.querySelector(".pt-row");
    K.prayer.save({ show: true });
    K.renderPage();
    await new Promise((r) => setTimeout(r, 400));
    const back = !!document.querySelector(".pt-row");
    K.prayer.save({ city: "تهران", lat: 35.6892, lng: 51.389 });
    return { gone, back };
  });
  ok('با خاموش کردن تنظیم، کارت پنهان می‌شود', hide.gone);
  ok('با روشن کردن، برمی‌گردد', hide.back);

  console.log('\n=== ۷. اذان بعدی ===');
  const next = await page.evaluate(() => {
    const K = window.K;
    const n = K.prayer.next(K.prayer.settings());
    return { title: n && n.title, left: n && n.left, ok: !!(n && n.key && n.title && typeof n.left === "number") };
  });
  ok('اذان بعدی مشخص می‌شود', next.ok, next.title);
  ok('زمان باقی‌مانده منطقی است', next.left >= 0 && next.left <= 1440, next.left);

  console.log('\n=== ۸. خطای صفحه ===');
  ok('هیچ خطای صفحه‌ای رخ نداد', errors.length === 0, errors.slice(0, 3).join(' | '));

  console.log('\n────────────────────────────');
  console.log(`  ✅ موفق: ${pass}   ❌ ناموفق: ${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
