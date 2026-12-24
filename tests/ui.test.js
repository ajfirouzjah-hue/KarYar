/* تست UI و دسترسی (v1.6.0) — تم، اندازهٔ متن، کنتراست، چیدمان کارت، منوی جمع‌شده، تب‌های زیرمنو
   اجرا:  node tests/ui.test.js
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

  console.log('\n=== ۱. ماژول ظاهر ===');
  const env = await page.evaluate(() => ({
    look: !!(window.K && window.K.look),
    fns: ['get', 'set', 'apply', 'resolve', 'toggleTheme', 'toggleSide', 'stepFont', 'panel', 'controls', 'bind']
      .filter((f) => window.K && window.K.look && typeof window.K.look[f] === 'function').length,
    def: window.K && window.K.look ? window.K.look.get() : null
  }));
  ok('K.look موجود است', env.look);
  ok('۱۰ تابع ظاهر موجودند', env.fns === 10, env.fns + '/10');
  ok('پیش‌فرض‌ها درست‌اند', env.def && env.def.font === 100 && env.def.contrast === 'normal', JSON.stringify(env.def));

  console.log('\n=== ۲. ساخت گاوصندوق و بوت ===');
  await page.evaluate(async () => { await window.K.store.create('test-pass-1234', { seed: true }); window.K.boot(); });
  await page.waitForTimeout(800);

  console.log('\n=== ۳. کنترل تم در نوار بالا ===');
  const top = await page.evaluate(() => ({
    themeBtn: !!document.querySelector('#theme-btn-top'),
    lookBtn: !!document.querySelector('#look-btn'),
    themeAttr: document.documentElement.getAttribute('data-theme')
  }));
  ok('دکمهٔ تم در نوار بالا هست', top.themeBtn);
  ok('دکمهٔ «نمایش» در نوار بالا هست', top.lookBtn);
  ok('تم روی html اعمال شده', top.themeAttr === 'light' || top.themeAttr === 'dark', top.themeAttr);

  const cycle = await page.evaluate(async () => {
    const K = window.K;
    const seq = [];
    K.look.set({ theme: 'light' });
    for (let i = 0; i < 3; i++) {
      document.querySelector('#theme-btn-top').click();
      await new Promise((r) => setTimeout(r, 60));
      seq.push({ pref: K.look.get().theme, real: document.documentElement.getAttribute('data-theme') });
    }
    return seq;
  });
  ok('تم: روشن → تاریک', cycle[0].pref === 'dark' && cycle[0].real === 'dark', JSON.stringify(cycle[0]));
  ok('تم: تاریک → خودکار', cycle[1].pref === 'auto', JSON.stringify(cycle[1]));
  ok('حالت خودکار هم data-theme معتبر می‌دهد', cycle[1].real === 'light' || cycle[1].real === 'dark', cycle[1].real);
  ok('تم: خودکار → روشن', cycle[2].pref === 'light', JSON.stringify(cycle[2]));

  console.log('\n=== ۴. اندازهٔ متن و کنتراست ===');
  const acc = await page.evaluate(async () => {
    const K = window.K;
    K.look.set({ font: 125, contrast: 'high' });
    await new Promise((r) => setTimeout(r, 80));
    const root = document.documentElement;
    const hintEl = document.querySelector('.hint');
    const fs125 = hintEl ? parseFloat(getComputedStyle(hintEl).fontSize) : 0;
    K.look.set({ font: 100 });
    await new Promise((r) => setTimeout(r, 80));
    const fs100 = hintEl ? parseFloat(getComputedStyle(hintEl).fontSize) : 0;
    K.look.set({ contrast: 'normal' });
    return {
      attrFs: root.getAttribute('data-fs'),
      attrContrast: root.getAttribute('data-contrast'),
      fs125: fs125, fs100: fs100,
      bigger: fs125 > fs100
    };
  });
  ok('data-fs روی html ست می‌شود', acc.attrFs === '100', acc.attrFs);
  ok('data-contrast روی html ست می‌شود', acc.attrContrast === 'normal', acc.attrContrast);
  ok('اندازهٔ متن واقعاً بزرگ‌تر می‌شود', acc.bigger, `${acc.fs100} → ${acc.fs125}`);

  const step = await page.evaluate(() => {
    const K = window.K;
    K.look.set({ font: 100 });
    K.look.stepFont(1); const a = K.look.get().font;
    K.look.stepFont(1); const b = K.look.get().font;
    K.look.stepFont(1); const c = K.look.get().font;
    K.look.stepFont(-1); const d = K.look.get().font;
    K.look.set({ font: 100 });
    return { a, b, c, d };
  });
  ok('پله‌های اندازهٔ متن: ۱۰۰ → ۱۱۰ → ۱۲۵', step.a === 110 && step.b === 125, `${step.a}/${step.b}`);
  ok('بیشتر از سقف نمی‌رود', step.c === 125, step.c);
  ok('یک پله برمی‌گردد', step.d === 110, step.d);

  console.log('\n=== ۵. چیدمان کارت‌ها ===');
  const cols = await page.evaluate(async () => {
    const K = window.K;
    K.go('dashboard');
    await new Promise((r) => setTimeout(r, 350));
    const grid = document.querySelector('.kpis');
    const count = (n) => {
      const cs = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length;
      return cs;
    };
    K.look.set({ cols: 4 }); await new Promise((r) => setTimeout(r, 120));
    const c4 = count();
    K.look.set({ cols: 2 }); await new Promise((r) => setTimeout(r, 120));
    const c2 = count();
    K.look.set({ cols: 0 }); await new Promise((r) => setTimeout(r, 120));
    const cAuto = count();
    return { c4, c2, cAuto, attr: document.documentElement.getAttribute('data-cols') };
  });
  ok('چیدمان ۴ ستون اعمال شد', cols.c4 === 4, cols.c4);
  ok('چیدمان ۲ ستون اعمال شد', cols.c2 === 2, cols.c2);
  ok('حالت خودکار ستون‌ها را آزاد می‌گذارد', cols.attr === null && cols.cAuto >= 2, `${cols.attr}/${cols.cAuto}`);

  console.log('\n=== ۶. منوی جمع‌شده ===');
  const mini = await page.evaluate(async () => {
    const K = window.K;
    K.look.set({ collapsed: false });
    await new Promise((r) => setTimeout(r, 80));
    const before = document.querySelector('#sidebar').classList.contains('mini');
    document.querySelector('#side-mark').click();
    /* منتظر پایان انیمیشن عرض منو (حداکثر ۲ ثانیه) — جای انتظار ثابت */
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 50));
      if (document.querySelector('#sidebar').getBoundingClientRect().width <= 70) break;
    }
    const after = document.querySelector('#sidebar').classList.contains('mini');
    const width = document.querySelector('#sidebar').getBoundingClientRect().width;
    const labelHidden = getComputedStyle(document.querySelector('.nav-main .nm')).display === 'none';
    document.querySelector('#side-mark').click();
    await new Promise((r) => setTimeout(r, 120));
    const back = document.querySelector('#sidebar').classList.contains('mini');
    return { before, after, width, labelHidden, back };
  });
  ok('کلیک روی «ک» منو را جمع می‌کند', mini.before === false && mini.after === true);
  ok('عرض منوی جمع‌شده ≈۶۸px', Math.abs(mini.width - 68) < 3, mini.width);
  ok('برچسب آیتم‌ها پنهان می‌شود', mini.labelHidden);
  ok('کلیک دوباره منو را باز می‌کند', mini.back === false);

  console.log('\n=== ۷. تب‌های زیرمنو ===');
  const tabs = await page.evaluate(async () => {
    const K = window.K;
    K.go('projects');
    await new Promise((r) => setTimeout(r, 350));
    const host = document.querySelector('#subnav');
    const items = host.querySelectorAll('.subtab').length;
    const active = host.querySelector('.subtab.on');
    const label = active ? active.textContent.trim() : "";
    /* گروه تک‌آیتمی → تب پنهان */
    K.go('campaigns');
    await new Promise((r) => setTimeout(r, 350));
    const hidden = document.querySelector('#subnav').hidden;
    /* کلیک روی تب → جابه‌جایی */
    K.go('projects');
    await new Promise((r) => setTimeout(r, 300));
    const target = Array.from(document.querySelectorAll('.subtab')).find((b) => b.dataset.r === 'crm');
    if (target) target.click();
    await new Promise((r) => setTimeout(r, 300));
    return { items, label, hidden, route: K.currentRoute(), title: document.querySelector('#pt').textContent };
  });
  ok('تب‌های گروه «کار و مشتری» نمایش داده شد', tabs.items >= 5, tabs.items);
  ok('تب فعال درست است', tabs.label.indexOf('پروژه‌ها') >= 0, tabs.label);
  ok('گروه تک‌آیتمی تب نشان نمی‌دهد', tabs.hidden === true);
  ok('کلیک روی تب، صفحه را عوض کرد', tabs.route === 'crm' && tabs.title === 'مشتریان و CRM', `${tabs.route}/${tabs.title}`);

  console.log('\n=== ۸. پنل «نمایش و دسترسی» ===');
  const panel = await page.evaluate(async () => {
    const K = window.K;
    K.look.panel();
    await new Promise((r) => setTimeout(r, 300));
    const segs = document.querySelectorAll('.modal .seg').length;
    const themeBtn = document.querySelector('#lk-theme [data-v="dark"]');
    if (themeBtn) themeBtn.click();
    await new Promise((r) => setTimeout(r, 150));
    const theme = K.look.get().theme;
    const colsBtn = document.querySelector('#lk-cols [data-v="3"]');
    if (colsBtn) colsBtn.click();
    await new Promise((r) => setTimeout(r, 150));
    const cols = K.look.get().cols;
    K.closeTopModal();
    await new Promise((r) => setTimeout(r, 150));
    return { segs, theme, cols };
  });
  ok('پنل ۴ بخش تنظیم دارد', panel.segs === 4, panel.segs);
  ok('تغییر تم از پنل کار کرد', panel.theme === 'dark', panel.theme);
  ok('تغییر چیدمان از پنل کار کرد', panel.cols === 3, panel.cols);

  console.log('\n=== ۹. تنظیمات → ظاهر ===');
  const st = await page.evaluate(async () => {
    const K = window.K;
    K.go('settings');
    await new Promise((r) => setTimeout(r, 350));
    const tab = Array.from(document.querySelectorAll('.tab')).find((t) => t.dataset.t === 'appearance');
    if (tab) tab.click();
    await new Promise((r) => setTimeout(r, 350));
    return {
      segs: document.querySelectorAll('#view .seg').length,
      hasFont: !!document.querySelector('#lk-font'),
      hasCols: !!document.querySelector('#lk-cols'),
      hasContrast: !!document.querySelector('#lk-contrast'),
      hasSave: !!document.querySelector('#ap-save')
    };
  });
  ok('تب «ظاهر» چهار تنظیم نمایش دارد', st.segs >= 4, st.segs);
  ok('اندازهٔ متن در تنظیمات هست', st.hasFont);
  ok('چیدمان در تنظیمات هست', st.hasCols);
  ok('کنتراست در تنظیمات هست', st.hasContrast);
  ok('دکمهٔ ذخیرهٔ تنظیمات سر جایش است', st.hasSave);

  console.log('\n=== ۱۰. پایداری انتخاب‌ها ===');
  const persist = await page.evaluate(async () => {
    const K = window.K;
    K.look.set({ theme: 'auto', font: 110, contrast: 'high', cols: 2, collapsed: true });
    await new Promise((r) => setTimeout(r, 120));
    const saved = K.store.ui().look || {};
    /* شبیه‌سازی بارگذاری دوباره */
    return { saved: saved, json: JSON.stringify(saved).length };
  });
  ok('انتخاب‌ها در حافظهٔ محلی ذخیره شدند', persist.saved && persist.saved.font === 110 && persist.saved.cols === 2, JSON.stringify(persist.saved));
  ok('حالت منو هم ذخیره شد', persist.saved.collapsed === true);

  console.log('\n=== ۱۱. خطای صفحه ===');
  ok('هیچ خطای صفحه‌ای رخ نداد', errors.length === 0, errors.slice(0, 3).join(' | '));

  console.log('\n────────────────────────────');
  console.log(`  ✅ موفق: ${pass}   ❌ ناموفق: ${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
