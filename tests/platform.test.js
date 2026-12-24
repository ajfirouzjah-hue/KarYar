/* تست پلتفرم v2.3.0 — تم‌ها، دسترسی‌پذیری، لایسنس، انتقال داده، PWA، نسخه
   اجرا: node tests/platform.test.js */
const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { createRequire } = require('module');

const ROOT = path.resolve(__dirname, '..');
const HTML = path.join(ROOT, 'dist', 'KarYar.html');
const FILE = 'file:///' + HTML.replace(/\\/g, '/');
const SHOTS = path.join(os.tmpdir(), 'karyar-platform-shots');
fs.mkdirSync(SHOTS, { recursive: true });
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium-browser',
  '/usr/bin/chromium'
].filter(Boolean);
const CHROME = CHROME_CANDIDATES.find((p) => fs.existsSync(p));

const req = createRequire(__filename);
const L = req(path.join(ROOT, 'licensing', 'license-core.js'));
const VERSION = fs.readFileSync(path.join(ROOT, 'VERSION'), 'utf8').trim();

const errors = [];
let pass = 0, fail = 0, skip = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✅ ' + name); }
  else { fail++; console.log('  ❌ ' + name + (extra !== undefined ? '  → ' + extra : '')); }
}
function skipped(name, why) { skip++; console.log('  ⏭️  ' + name + ' — ' + why); }

(async () => {
  if (!fs.existsSync(HTML)) { console.error('dist/KarYar.html نیست — اول npm run build'); process.exit(1); }

  /* کلید فروشنده برای ساخت لایسنس تست (فقط محلی؛ در CI موجود نیست) */
  const keyFile = path.join(ROOT, 'licensing', 'keys-private', 'seller-key.json');
  const seller = fs.existsSync(keyFile) ? JSON.parse(fs.readFileSync(keyFile, 'utf8')) : null;

  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--allow-file-access-from-files'] });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(e.message); console.log('  !! pageerror:', e.message.slice(0, 300)); });
  page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('  !! console:', m.text().slice(0, 300)); } });

  await page.goto(FILE, { waitUntil: 'load' });
  await page.waitForTimeout(900);

  console.log('\n=== ۱. نسخه و ساخت ===');
  const info = await page.evaluate(() => window.__KARYAR__ || null);
  ok('window.__KARYAR__ موجود است', !!info);
  ok('نسخه با فایل VERSION یکی است', info && info.version === VERSION, info && info.version);
  ok('شناسهٔ بیلد و کلید عمومی ثبت شده', !!(info && info.build && info.publicKey));
  ok('متن نسخه در متا تگ صفحه هست', await page.evaluate(() => (document.querySelector('meta[name="karyar-version"]') || {}).content === window.__KARYAR__.version));

  await page.evaluate(async () => { await window.K.store.create('test-pass-1234', { seed: true }); window.K.boot(); });
  await page.waitForTimeout(900);

  console.log('\n=== ۲. تم‌ها و پوسته‌های رنگی ===');
  const skins = await page.evaluate(async () => {
    const K = window.K;
    const ids = ['indigo', 'emerald', 'rose', 'amber', 'ocean', 'graphite'];
    const seen = {};
    for (const id of ids) {
      K.look.set({ skin: id, theme: 'light' });
      await new Promise((r) => setTimeout(r, 40));
      seen[id] = {
        attr: document.documentElement.getAttribute('data-skin'),
        brand: getComputedStyle(document.documentElement).getPropertyValue('--brand').trim()
      };
    }
    K.look.set({ skin: 'indigo' });
    return seen;
  });
  ok('شش پوسته اعمال می‌شوند', Object.values(skins).every((s) => s.attr), JSON.stringify(skins));
  const brands = new Set(Object.values(skins).map((s) => s.brand));
  ok('هر پوسته رنگ برند متفاوتی دارد', brands.size === 6, Array.from(brands).join(' | '));

  const darkSkin = await page.evaluate(async () => {
    const K = window.K;
    K.look.set({ theme: 'dark', skin: 'emerald' });
    await new Promise((r) => setTimeout(r, 60));
    const r = { theme: document.documentElement.getAttribute('data-theme'), skin: document.documentElement.getAttribute('data-skin'), brand: getComputedStyle(document.documentElement).getPropertyValue('--brand').trim() };
    K.look.set({ theme: 'light', skin: 'indigo' });
    return r;
  });
  ok('پوسته در تم تاریک هم اعمال می‌شود', darkSkin.theme === 'dark' && darkSkin.skin === 'emerald' && darkSkin.brand.length > 0, JSON.stringify(darkSkin));

  const picker = await page.evaluate(async () => {
    const K = window.K;
    const m = K.look.panel();
    await new Promise((r) => setTimeout(r, 120));
    const n = m.body.querySelectorAll('.skin-sw').length;
    const b = m.body.querySelector('.skin-sw[data-v="ocean"]');
    if (b) b.click();
    await new Promise((r) => setTimeout(r, 80));
    const applied = document.documentElement.getAttribute('data-skin');
    const pressed = b && b.getAttribute('aria-pressed');
    m.close();
    K.look.set({ skin: 'indigo' });
    return { n, applied, pressed };
  });
  ok('انتخابگر پوسته ۶ گزینه دارد', picker.n === 6, picker.n);
  ok('کلیک روی پوسته آن را اعمال می‌کند', picker.applied === 'ocean' && picker.pressed === 'true', JSON.stringify(picker));

  console.log('\n=== ۳. دسترسی‌پذیری ===');
  const a11y = await page.evaluate(async () => {
    const K = window.K;
    const skip = document.querySelector('.skip-link');
    const appTab = document.querySelector('#app').getAttribute('tabindex');
    const m = K.modal({ title: 'آزمون دسترسی', icon: 'info', body: '<button id="a1">یک</button><button id="a2">دو</button><button id="a3">سه</button>', foot: '<button class="btn" data-close>بستن</button>' });
    await new Promise((r) => setTimeout(r, 150));
    const bg = m.bg;
    const role = bg.getAttribute('role'), modal = bg.getAttribute('aria-modal'), labelled = bg.getAttribute('aria-labelledby');
    const focusables = K.a11y.focusables(m.el).length;
    /* Tab از آخرین عنصر باید به اول برگردد */
    const f = K.a11y.focusables(m.el);
    if (f.length) f[f.length - 1].focus();
    const ev = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    bg.dispatchEvent(ev);
    const wrapped = document.activeElement === f[0];
    const beforeClose = document.activeElement;
    m.close();
    await new Promise((r) => setTimeout(r, 200));
    const stillOpen = !!document.querySelector('.modal-bg[role="dialog"]');
    return { skip: !!skip, appTab, role, modal, labelled: !!labelled, focusables, wrapped, stillOpen };
  });
  ok('اسکیپ‌لینک وجود دارد', a11y.skip);
  ok('#app قابل فوکوس است (tabindex=-1)', a11y.appTab === '-1');
  ok('مودال role=dialog و aria-modal دارد', a11y.role === 'dialog' && a11y.modal === 'true');
  ok('مودال با aria-labelledby به عنوان وصل است', a11y.labelled);
  ok('تلهٔ فوکوس Tab را به ابتدای مودال برمی‌گرداند', a11y.wrapped, a11y.focusables + ' focusable');

  const navAria = await page.evaluate(async () => {
    const K = window.K;
    K.go('dashboard');
    await new Promise((r) => setTimeout(r, 200));
    const cur = document.querySelectorAll('[aria-current="page"]').length;
    return { cur };
  });
  ok('صفحهٔ فعال aria-current دارد', navAria.cur > 0, navAria.cur);

  console.log('\n=== ۴. لایسنس ===');
  const trial = await page.evaluate(async () => await window.K.license.status());
  ok('وضعیت اولیه: دورهٔ آزمایشی', trial.state === 'trial', trial.state);
  ok('دورهٔ آزمایشی ~۳۰ روز است', trial.daysLeft >= 28 && trial.daysLeft <= 30, trial.daysLeft);

  const bad = await page.evaluate(async () => await window.K.license.activate('KRY1.bad.bad'));
  ok('کد نامعتبر رد می‌شود', bad.ok === false, bad.reason);

  if (seller) {
    const good = await L.issue({ plan: 'pro', holder: 'تستر پلتفرم', months: 3 }, seller.privateKey);
    const res = await page.evaluate(async (tok) => await window.K.license.activate(tok), good.token);
    ok('کد معتبر فعال می‌شود', res.ok === true, JSON.stringify(res).slice(0, 120));
    const st = await page.evaluate(async () => await window.K.license.status());
    ok('وضعیت پس از فعال‌سازی: licensed', st.state === 'licensed' && st.payload.plan === 'pro', st.state);

    const old = await L.issue({ plan: 'personal', holder: 'قدیمی', months: 1, issuedAt: '2020-01-01T00:00:00Z' }, seller.privateKey);
    const res2 = await page.evaluate(async (tok) => await window.K.license.activate(tok), old.token);
    ok('لایسنس منقضی رد می‌شود', res2.ok === false && res2.reason === 'expired', res2.reason);
    const st2 = await page.evaluate(async () => await window.K.license.status());
    ok('لایسنس معتبر قبلی پس از تلاش ناموفق حفظ می‌شود', st2.state === 'licensed');

    const future = await L.issue({ plan: 'studio', holder: 'آینده', months: 6, minApp: '2.3.0' }, seller.privateKey);
    const res3 = await page.evaluate(async (tok) => await window.K.license.activate(tok), future.token);
    ok('لایسنس با minApp سازگار پذیرفته می‌شود', res3.ok === true, res3.reason);
    const tooNew = await L.issue({ plan: 'studio', holder: 'نسخه بالا', months: 6, minApp: '9.0.0' }, seller.privateKey);
    const res4 = await page.evaluate(async (tok) => await window.K.license.activate(tok), tooNew.token);
    ok('لایسنس با minApp بالاتر رد می‌شود', res4.ok === false && res4.reason === 'app-too-old', res4.reason);
    await page.evaluate(async () => { await window.K.license.activate(''); await window.K.license.deactivate(); });
  } else {
    skipped('آزمون‌های فعال‌سازی لایسنس', 'کلید فروشنده در این محیط نیست (CI)');
  }

  console.log('\n=== ۵. انتقال داده ===');
  const tr = await page.evaluate(async () => {
    const K = window.K;
    const env = K.transfer.build();
    const parsed = K.transfer.parse(JSON.stringify(env));
    const badParse = K.transfer.parse('{"magic":"NOPE"}');
    /* ادغام: مورد جدید اضافه، مورد قدیمی‌تر بازنده */
    const local = { projects: [{ id: 'p1', title: 'قدیمی', updatedAt: '2026-01-01T00:00:00Z' }, { id: 'p2', title: 'فقط محلی', updatedAt: '2026-01-01T00:00:00Z' }], tags: ['a'], settings: { licenseKey: 'LOCAL-KEY', trialStart: '2026-01-01', currency: 'تومان' } };
    const incoming = { projects: [{ id: 'p1', title: 'جدید', updatedAt: '2026-06-01T00:00:00Z' }, { id: 'p3', title: 'تازه', updatedAt: '2026-06-01T00:00:00Z' }], tags: ['b'], settings: { licenseKey: 'REMOTE-KEY', trialStart: '2020-01-01', currency: 'دلار', theme: 'dark' } };
    const merged = K.transfer.merge(local, incoming);
    return {
      magic: env.magic, hasData: !!env.data, counts: env.counts,
      parsedOk: parsed.ok, badOk: badParse.ok,
      p1: merged.projects.find((x) => x.id === 'p1').title,
      p2: !!merged.projects.find((x) => x.id === 'p2'),
      p3: !!merged.projects.find((x) => x.id === 'p3'),
      tags: merged.tags.sort().join(','),
      lic: merged.settings.licenseKey, trial: merged.settings.trialStart, cur: merged.settings.currency, theme: merged.settings.theme
    };
  });
  ok('بستهٔ داده magic درست دارد', tr.magic === 'KARYAR-DATA' && tr.hasData);
  ok('parse فایل معتبر را می‌پذیرد', tr.parsedOk === true);
  ok('parse فایل نامعتبر را رد می‌کند', tr.badOk === false);
  ok('ادغام: نسخهٔ جدیدتر برنده است', tr.p1 === 'جدید', tr.p1);
  ok('ادغام: مورد فقط‌محلی حفظ می‌شود', tr.p2 === true);
  ok('ادغام: مورد جدید اضافه می‌شود', tr.p3 === true);
  ok('ادغام: برچسب‌ها یکی می‌شوند', tr.tags === 'a,b', tr.tags);
  ok('ادغام: لایسنس و trialStart محلی دست‌نخورده می‌ماند', tr.lic === 'LOCAL-KEY' && tr.trial === '2026-01-01', tr.lic + '/' + tr.trial);
  ok('ادغام: تنظیمات غایب از فایل اضافه می‌شود', tr.theme === 'dark' && tr.cur === 'تومان');

  const roundtrip = await page.evaluate(async () => {
    const K = window.K;
    const before = K.store.col('projects').length;
    const env = K.transfer.build();
    const c = await K.transfer.applyImport(env.data, 'merge');
    const after = K.store.col('projects').length;
    return { before, after, c: c.projects };
  });
  ok('ادغام فایل با خودش داده را تکراری نمی‌کند', roundtrip.before === roundtrip.after, `${roundtrip.before} → ${roundtrip.after}`);

  console.log('\n=== ۶. PWA و خروجی وب ===');
  const web = path.join(ROOT, 'dist', 'web');
  const idx = fs.existsSync(path.join(web, 'index.html')) ? fs.readFileSync(path.join(web, 'index.html'), 'utf8') : '';
  ok('dist/web/index.html ساخته شده', idx.length > 100000);
  ok('لینک manifest در صفحهٔ وب هست', idx.includes('rel="manifest"'));
  const man = fs.existsSync(path.join(web, 'manifest.webmanifest')) ? JSON.parse(fs.readFileSync(path.join(web, 'manifest.webmanifest'), 'utf8')) : null;
  ok('manifest معتبر است (نام، display، icons)', !!(man && man.name && man.display === 'standalone' && man.icons && man.icons.length >= 3));
  ok('manifest راست‌به‌چپ و فارسی است', man && man.dir === 'rtl' && man.lang === 'fa');
  const sw = fs.existsSync(path.join(web, 'sw.js')) ? fs.readFileSync(path.join(web, 'sw.js'), 'utf8') : '';
  ok('سرویس‌ورکر نسخه‌دار است', sw.includes('"karyar-v"') && sw.includes(`"${VERSION}"`));
  ok('سرویس‌ورکر API را کش نمی‌کند', sw.includes('/api/'));
  ok('آیکون‌های PWA موجودند', ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png'].every((f) => fs.existsSync(path.join(web, 'icons', f))));
  ok('هدرهای امنیتی (_headers) کپی شده', fs.existsSync(path.join(web, '_headers')));

  console.log('\n=== ۷. خطای صفحه ===');
  ok('هیچ خطای صفحه‌ای رخ نداد', errors.length === 0, errors.slice(0, 2).join(' | '));

  await page.screenshot({ path: path.join(SHOTS, 'platform.png') });
  await browser.close();

  console.log('\n────────────────────────────');
  console.log(`  ✅ موفق: ${pass}   ❌ ناموفق: ${fail}` + (skip ? `   ⏭️ ردشده: ${skip}` : ''));
  process.exit(fail ? 1 : 0);
})();
