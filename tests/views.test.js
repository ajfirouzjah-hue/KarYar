/* تست v1.7.0 — تقویم روز/هفته/ماه · تراز کارت‌های KPI · قیف فروش کنار هم
   اجرا:  node tests/views.test.js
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
  await page.evaluate(async () => { await window.K.store.create('test-pass-1234', { seed: true }); window.K.boot(); });
  await page.waitForTimeout(800);

  console.log('\n=== ۱. تقویم — سه نما ===');
  const cal = await page.evaluate(async () => {
    const K = window.K;
    K.go('calendar');
    await new Promise((r) => setTimeout(r, 400));
    const seg = document.querySelector('#cview');
    const btns = seg ? Array.from(seg.querySelectorAll('[data-v]')).map((b) => b.dataset.v) : [];
    const monthCells = document.querySelectorAll('#cgrid .cal-cell').length;
    return { btns, monthCells, modeVisible: !!document.querySelector('#cmode') };
  });
  ok('سه دکمهٔ نما (روز/هفته/ماه) هست', cal.btns.join(",") === "day,week,month", cal.btns.join(","));
  ok('نمای ماه پیش‌فرض است و شبکه را می‌سازد', cal.monthCells >= 28, cal.monthCells);
  ok('انتخاب شمسی/قمری/میلادی در نمای ماه هست', cal.modeVisible);

  console.log('\n=== ۲. نمای هفته ===');
  const week = await page.evaluate(async () => {
    document.querySelector('#cview [data-v="week"]').click();
    await new Promise((r) => setTimeout(r, 400));
    const cols = document.querySelectorAll('.cal-week .cw-col');
    const dows = Array.from(cols).map((c) => (c.querySelector('.cw-dow') || {}).textContent);
    const today = document.querySelectorAll('.cw-col.today').length;
    const head = document.querySelector('.toolbar b').textContent;
    const modeHidden = !document.querySelector('#cmode');
    const saved = window.K.store.ui().calView;
    return { n: cols.length, dows, today, head, modeHidden, saved };
  });
  ok('۷ ستون روزانه ساخته شد', week.n === 7, week.n);
  ok('نام روزها کامل است', week.dows.join(",") === "شنبه,یک‌شنبه,دوشنبه,سه‌شنبه,چهارشنبه,پنج‌شنبه,جمعه", week.dows.join(","));
  ok('روز جاری مشخص شده', week.today === 1, week.today);
  ok('عنوان بازهٔ هفته نمایش داده می‌شود', week.head.indexOf("تا") > 0, week.head);
  ok('در نمای هفته، انتخاب تقویم پنهان می‌شود', week.modeHidden);
  ok('نمای انتخاب‌شده ذخیره شد', week.saved === "week", week.saved);

  console.log('\n=== ۳. ناوبری هفته و روز ===');
  const nav = await page.evaluate(async () => {
    const K = window.K;
    const t0 = document.querySelector('.toolbar b').textContent;
    document.querySelector('#c-next').click();
    await new Promise((r) => setTimeout(r, 350));
    const t1 = document.querySelector('.toolbar b').textContent;
    document.querySelector('#c-prev').click();
    await new Promise((r) => setTimeout(r, 350));
    const t2 = document.querySelector('.toolbar b').textContent;
    return { t0, t1, t2, back: t0 === t2 };
  });
  ok('هفتهٔ بعد عنوان را عوض می‌کند', nav.t1 !== nav.t0, `${nav.t0} → ${nav.t1}`);
  ok('هفتهٔ قبل برمی‌گردد', nav.back);

  console.log('\n=== ۴. نمای روز ===');
  const day = await page.evaluate(async () => {
    document.querySelector('#cview [data-v="day"]').click();
    await new Promise((r) => setTimeout(r, 400));
    const head = document.querySelector('.card-head h3');
    const rows = document.querySelectorAll('#view .row[data-item]');
    const times = Array.from(rows).map((r) => (r.querySelector('.cd-time') || {}).textContent);
    const addBtn = !!document.querySelector('#cd-add');
    const before = document.querySelector('.toolbar b').textContent;
    document.querySelector('#c-next').click();
    await new Promise((r) => setTimeout(r, 350));
    const after = document.querySelector('.toolbar b').textContent;
    return {
      head: head ? head.textContent : "", n: rows.length, times, addBtn,
      moved: before !== after, saved: window.K.store.ui().calView
    };
  });
  ok('عنوان روز با نام روز و تاریخ', day.head.indexOf("—") > 0, day.head);
  ok('ردیف‌های روز رندر شدند', day.n > 0, day.n);
  ok('ساعت‌ها نمایش داده می‌شوند', day.times.length > 0);
  ok('دکمهٔ رویداد این روز هست', day.addBtn);
  ok('رفتن به روز بعد کار می‌کند', day.moved);
  ok('نمای روز ذخیره شد', day.saved === "day", day.saved);

  console.log('\n=== ۵. بازگشت به ماه ===');
  const back = await page.evaluate(async () => {
    document.querySelector('#cview [data-v="month"]').click();
    await new Promise((r) => setTimeout(r, 400));
    return {
      cells: document.querySelectorAll('#cgrid .cal-cell').length,
      mode: !!document.querySelector('#cmode'),
      saved: window.K.store.ui().calView
    };
  });
  ok('شبکهٔ ماه برگشت', back.cells >= 28, back.cells);
  ok('انتخاب تقویم برگشت', back.mode);
  ok('نمای ماه ذخیره شد', back.saved === "month", back.saved);

  console.log('\n=== ۶. تراز کارت‌های KPI ===');
  const kpi = await page.evaluate(async () => {
    const K = window.K;
    K.look.set({ cols: 0 });
    K.go('dashboard');
    await new Promise((r) => setTimeout(r, 400));
    const grid = document.querySelector('.kpis');
    const n = grid.children.length;
    const cols = getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length;
    return { n, fit: grid.getAttribute("data-fit"), cols };
  });
  ok('داشبورد ۶ کارت دارد', kpi.n === 6, kpi.n);
  ok('۶ کارت → data-fit=۳', kpi.fit === "3", kpi.fit);
  ok('واقعاً ۳ ستون شد', kpi.cols === 3, kpi.cols);

  const eight = await page.evaluate(() => {
    /* شبیه‌سازی صفحه‌ای با ۸ کارت */
    const v = document.querySelector('#view');
    const box = document.createElement("div");
    box.className = "kpis";
    for (let i = 0; i < 8; i++) box.appendChild(document.createElement("div"));
    v.appendChild(box);
    window.K.fitKpis(v);
    const fit = box.getAttribute("data-fit");
    const cols = getComputedStyle(box).gridTemplateColumns.split(" ").filter(Boolean).length;
    box.remove();
    return { fit, cols };
  });
  ok('۸ کارت → data-fit=۴', eight.fit === "4", eight.fit);
  ok('۸ کارت در ۴ ستون', eight.cols === 4, eight.cols);

  const four = await page.evaluate(() => {
    const v = document.querySelector('#view');
    const box = document.createElement("div");
    box.className = "kpis";
    for (let i = 0; i < 4; i++) box.appendChild(document.createElement("div"));
    v.appendChild(box);
    window.K.fitKpis(v);
    const fit = box.getAttribute("data-fit");
    const cols = getComputedStyle(box).gridTemplateColumns.split(" ").filter(Boolean).length;
    box.remove();
    return { fit, cols };
  });
  ok('۴ کارت → یک ردیف ۴تایی', four.fit === "4" && four.cols === 4, `${four.fit}/${four.cols}`);

  console.log('\n=== ۷. قیف فروش کنار هم ===');
  const funnel = await page.evaluate(async () => {
    const K = window.K;
    K.go('crm');
    await new Promise((r) => setTimeout(r, 400));
    const tab = Array.from(document.querySelectorAll('.tab')).find((t) => t.textContent.indexOf('قیف') >= 0);
    if (tab) tab.click();
    await new Promise((r) => setTimeout(r, 500));
    const kb = document.querySelector('.kb-fit');
    if (!kb) return { missing: true };
    const cols = kb.querySelectorAll('.kb-col');
    const steps = Array.from(kb.querySelectorAll('.kb-step')).map((x) => x.textContent.trim());
    const overflow = kb.scrollWidth - kb.clientWidth;
    const widths = Array.from(cols).map((c) => Math.round(c.getBoundingClientRect().width));
    return {
      n: cols.length, steps, overflow, widths,
      names: Array.from(kb.querySelectorAll('.kb-name b')).map((x) => x.textContent)
    };
  });
  ok('تختهٔ قیف با کلاس kb-fit رندر شد', !funnel.missing);
  ok('۶ ستون مرحله دارد', funnel.n === 6, funnel.n);
  ok('مرحله ۱ تا ۴ برچسب خورده', funnel.steps.join(",") === "مرحله ۱,مرحله ۲,مرحله ۳,مرحله ۴", funnel.steps.join(","));
  ok('اسکرول افقی ندارد (کنار هم جا شد)', funnel.overflow <= 2, `${funnel.overflow}px`);
  ok('عرض ستون‌ها نزدیک به هم است', Math.max(...funnel.widths) - Math.min(...funnel.widths) < 12, funnel.widths.join("/"));
  ok('نام مراحل خوانده می‌شود', funnel.names.length === 6, funnel.names.join(","));

  console.log('\n=== ۸. سایدبار اصلی + تب‌های افقی وسط‌چین ===');
  const shellUi = await page.evaluate(async () => {
    const K = window.K;
    K.look.set({ collapsed: false });
    K.go('projects');
    await new Promise((r) => setTimeout(r, 400));
    const main = document.querySelectorAll('#nav .nav-main');
    const oldItems = document.querySelectorAll('#nav .nav-item').length;
    const sub = document.querySelector('#subnav');
    const tabs = sub.querySelectorAll('.subtab');
    const rect = sub.getBoundingClientRect();
    const first = tabs[0].getBoundingClientRect();
    const last = tabs[tabs.length - 1].getBoundingClientRect();
    /* در RTL اولین تب سمت راست است */
    const gapStart = Math.round(rect.right - first.right);
    const gapEnd = Math.round(last.left - rect.left);
    const dir = getComputedStyle(sub).flexDirection;
    const active = sub.querySelectorAll('.subtab.on').length;

    const moneyBtn = Array.from(main).find((b) => b.dataset.g === 'money');
    if (moneyBtn) moneyBtn.click();
    await new Promise((r) => setTimeout(r, 350));
    const routeAfter = K.currentRoute();

    K.go('campaigns');
    await new Promise((r) => setTimeout(r, 350));
    const subHidden = document.querySelector('#subnav').hidden;
    return {
      groups: main.length, oldItems, tabs: tabs.length,
      active: active,
      gapStart, gapEnd, dir, routeAfter, subHidden,
      groupKeys: Array.from(main).map((b) => b.dataset.g),
      railGone: !document.querySelector('#rail')
    };
  });
  ok('سایدبار فقط ۷ گروه اصلی دارد', shellUi.groups === 7, shellUi.groups);
  ok('زیرمنوها از سایدبار حذف شدند', shellUi.oldItems === 0, shellUi.oldItems);
  ok('گروه‌ها همان هفت بخش‌اند', shellUi.groupKeys.join(",") === "today,work,money,mkt,learn,game,tools", shellUi.groupKeys.join(","));
  ok('ریل عمودی حذف شد', shellUi.railGone);
  ok('تب‌های گروه «کار و مشتری» افقی‌اند', shellUi.tabs === 6, shellUi.tabs);
  ok('تب‌ها در یک ردیف‌اند (flex row)', shellUi.dir === "row", shellUi.dir);
  ok('تب‌ها وسط‌چین‌اند', Math.abs(shellUi.gapStart - shellUi.gapEnd) <= 6, `${shellUi.gapStart} vs ${shellUi.gapEnd}`);
  ok('یک تب فعال است', shellUi.active === 1, shellUi.active);
  ok('کلیک روی گروه، به صفحهٔ همان گروه می‌برد', ["finance", "pricing", "installments", "subs"].indexOf(shellUi.routeAfter) >= 0, shellUi.routeAfter);
  ok('گروه تک‌آیتمی تب ندارد', shellUi.subHidden === true);

  console.log('\n=== ۹. منوی جمع‌شده = ستون آیکن ===');
  const mini = await page.evaluate(async () => {
    const K = window.K;
    K.go('projects');
    await new Promise((r) => setTimeout(r, 300));
    K.look.set({ collapsed: true });
    await new Promise((r) => setTimeout(r, 420));
    const btns = Array.from(document.querySelectorAll('#nav .nav-main'));
    const boxes = btns.map((b) => { const r = b.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), y: Math.round(r.y) }; });
    const logo = document.querySelector('.side-mark').getBoundingClientRect();
    const gaps = boxes.slice(1).map((b, i) => b.y - (boxes[i].y + boxes[i].h));
    const svg = btns[0].querySelector('svg').getBoundingClientRect();
    const labelsHidden = getComputedStyle(btns[0].querySelector('.nm')).display === 'none';
    const sbW = Math.round(document.querySelector('#sidebar').getBoundingClientRect().width);
    K.look.set({ collapsed: false });
    await new Promise((r) => setTimeout(r, 300));
    return {
      n: btns.length, boxes, logo: Math.round(logo.width), gaps,
      svgW: Math.round(svg.width), labelsHidden, sbW
    };
  });
  ok('در حالت جمع‌شده ۷ آیکن می‌ماند', mini.n === 7, mini.n);
  ok('عرض ستون آیکن‌ها ۶۸px', mini.sbW === 68, mini.sbW);
  ok('همهٔ دکمه‌ها یک اندازه‌اند (۴۲px)', mini.boxes.every((b) => b.w === 42 && b.h === 42), JSON.stringify(mini.boxes[0]));
  ok('اندازهٔ دکمه = اندازهٔ لوگو', Math.abs(mini.boxes[0].w - mini.logo) <= 2, `${mini.boxes[0].w} vs ${mini.logo}`);
  ok('فاصلهٔ عمودی یکسان است', new Set(mini.gaps).size === 1, mini.gaps.join(","));
  ok('آیکن‌ها اندازهٔ استاندارد دارند (۲۲px)', mini.svgW === 22, mini.svgW);
  ok('برچسب‌ها پنهان می‌شوند', mini.labelsHidden);

  console.log('\n=== ۱۰. تقویم — طراحی تازه ===');
  const calUi = await page.evaluate(async () => {
    const K = window.K;
    K.go('calendar');
    await new Promise((r) => setTimeout(r, 450));
    const hero = document.querySelector('.cal-hero');
    const chips = document.querySelectorAll('.cal-hero-stats .cal-stat');
    const dows = document.querySelectorAll('.cal-dows .cal-dow');
    const today = document.querySelector('.cal-cell.today');
    const layers = document.querySelectorAll('.cal-layer');
    const dlBefore = document.querySelectorAll('.ev.d').length;
    /* خاموش کردن لایهٔ «مهلت پروژه» */
    const dlBtn = Array.from(layers).find((b) => b.dataset.layer === 'dl');
    if (dlBtn) dlBtn.click();
    await new Promise((r) => setTimeout(r, 400));
    const dlAfter = document.querySelectorAll('.ev.d').length;
    const dlBtnAfter = document.querySelector('.cal-layer[data-layer="dl"]');
    const off = dlBtnAfter && !dlBtnAfter.classList.contains('on');
    /* روشن کردن دوباره */
    if (dlBtnAfter) dlBtnAfter.click();
    await new Promise((r) => setTimeout(r, 400));
    const dlBack = document.querySelectorAll('.ev.d').length;
    return {
      hero: !!hero,
      heroMonth: (document.querySelector('.cal-hero-m') || {}).textContent || '',
      chips: chips.length,
      dows: dows.length,
      fri: document.querySelectorAll('.cal-dow.fri').length,
      todayBadge: !!(today && today.querySelector('.cal-today')),
      layers: layers.length,
      dlBefore, dlAfter, off, dlBack,
      evTime: !!document.querySelector('.ev b')
    };
  });
  ok('هدر ماه (hero) رندر شد', calUi.hero && calUi.heroMonth.length > 2, calUi.heroMonth);
  ok('سه چیپ آماری دارد', calUi.chips === 3, calUi.chips);
  ok('نوار روزهای هفته ۷ خانه دارد', calUi.dows === 7, calUi.dows);
  ok('جمعه با رنگ متفاوت مشخص شده', calUi.fri === 1, calUi.fri);
  ok('سلول امروز نشان «امروز» دارد', calUi.todayBadge);
  ok('۷ چیپ لایه هست', calUi.layers === 7, calUi.layers);
  ok('خاموش کردن لایهٔ مهلت، چیپ‌ها را پنهان می‌کند', calUi.dlAfter === 0 && calUi.dlBefore > 0, `${calUi.dlBefore} → ${calUi.dlAfter}`);
  ok('دکمهٔ لایه وضعیت خاموش می‌گیرد', calUi.off === true);
  ok('روشن کردن دوباره برمی‌گرداند', calUi.dlBack === calUi.dlBefore, `${calUi.dlBack} vs ${calUi.dlBefore}`);
  ok('چیپ‌های رویداد ساعت دارند', calUi.evTime === true);

  console.log('\n=== ۱۱. خطای صفحه ===');
  ok('هیچ خطای صفحه‌ای رخ نداد', errors.length === 0, errors.slice(0, 3).join(' | '));

  console.log('\n────────────────────────────');
  console.log(`  ✅ موفق: ${pass}   ❌ ناموفق: ${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
