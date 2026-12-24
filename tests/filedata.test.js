/* تست فایل داده (v1.9.0) — ذخیرهٔ لحظه‌ای روی دیسک بدون SQL
   اجرا:  node tests/filedata.test.js
   نکته: دیالوگ انتخاب فایل را نمی‌شود خودکار باز کرد؛ به‌جایش یک handle واقعی
   روی OPFS با همان رابط FileSystemFileHandle ساخته و به‌جای showSaveFilePicker می‌گذاریم.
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

  console.log('\n=== ۱. پشتیبانی مرورگر ===');
  const env = await page.evaluate(() => ({
    mod: !!(window.K && window.K.fileData),
    supported: window.K && window.K.fileData ? window.K.fileData.supported() : false,
    picker: typeof window.showSaveFilePicker,
    opfs: !!(navigator.storage && navigator.storage.getDirectory),
    state: window.K && window.K.fileData ? window.K.fileData.status() : null
  }));
  ok('K.fileData موجود است', env.mod);
  ok('مرورگر پشتیبانی می‌کند', env.supported === true);
  ok('showSaveFilePicker هست', env.picker === "function");
  ok('OPFS برای تست موجود است', env.opfs === true);
  ok('وضعیت اولیه: متصل نیست', env.state === "off", env.state);

  console.log('\n=== ۲. ساخت گاوصندوق و بوت ===');
  await page.evaluate(async () => { await window.K.store.create('test-pass-1234', { seed: true }); window.K.boot(); });
  await page.waitForTimeout(800);
  const boot = await page.evaluate(() => ({
    unlocked: window.K.store.unlocked,
    btn: !!document.querySelector('#file-btn'),
    title: (document.querySelector('#file-btn') || {}).title || ''
  }));
  ok('برنامه باز شد', boot.unlocked === true);
  ok('دکمهٔ فایل داده در منو هست', boot.btn);
  ok('راهنما می‌گوید متصل نیست', boot.title.indexOf("متصل نیست") >= 0, boot.title);

  console.log('\n=== ۳. اتصال به فایل (با handle واقعی OPFS) ===');
  const attach = await page.evaluate(async () => {
    const K = window.K;
    const root = await navigator.storage.getDirectory();
    const fh = await root.getFileHandle("karyar-test.json", { create: true });
    window.__fake = {
      name: "karyar-test.json", kind: "file",
      async queryPermission() { return "granted"; },
      async requestPermission() { return "granted"; },
      async getFile() { return fh.getFile(); },
      async createWritable() { return fh.createWritable(); }
    };
    window.showSaveFilePicker = async () => window.__fake;
    window.__root = root;
    window.__fh = fh;
    const okWrite = await K.fileData.attachNew();
    await new Promise((r) => setTimeout(r, 250));
    const txt = await (await fh.getFile()).text();
    let o = null;
    try { o = JSON.parse(txt); } catch (e) { }
    return {
      okWrite, size: txt.length, info: K.fileData.info(),
      kind: o && o.kind, hasVault: !!(o && o.vault), hasData: !!(o && o.data),
      salt: o && o.vault && o.vault.salt ? String(o.vault.salt).slice(0, 12) : "",
      plainLeak: txt.indexOf("طراحی کاراکترهای بازی") >= 0,
      updated: o && o.updated
    };
  });
  ok('نوشتن اولیه موفق بود', attach.okWrite === true);
  ok('فایل داده ساخته شد و محتوا دارد', attach.size > 500, attach.size + " بایت");
  ok('ساختار فایل درست است (kind)', attach.kind === "karyar-data-file", attach.kind);
  ok('گاوصندوق و داده داخلش هست', attach.hasVault && attach.hasData);
  ok('داده رمزنگاری‌شده است (متن خوانا نیست)', attach.plainLeak === false);
  ok('وضعیت: متصل', attach.info.state === "on", attach.info.state);
  ok('نام فایل ثبت شد', attach.info.name === "karyar-test.json", attach.info.name);

  console.log('\n=== ۴. ذخیرهٔ لحظه‌ای با هر تغییر ===');
  const live = await page.evaluate(async () => {
    const K = window.K;
    const before = JSON.parse(await (await window.__fh.getFile()).text());
    const beforeUpd = before.updated;
    const beforeLen = (before.data && before.data.ct) ? before.data.ct.length : 0;

    /* یک تغییر واقعی: افزودن کار */
    K.store.insert("tasks", { title: "کار تست فایل داده", due: "", prio: "high", done: false, tags: [] });
    await K.store.flush();
    await new Promise((r) => setTimeout(r, 1100));   /* debounce نوشتن */

    const after = JSON.parse(await (await window.__fh.getFile()).text());
    return {
      beforeUpd, afterUpd: after.updated,
      changed: beforeUpd !== after.updated,
      ivChanged: before.data.iv !== after.data.iv,
      lenGrew: (after.data && after.data.ct ? after.data.ct.length : 0) !== beforeLen,
      lastWrite: K.fileData.info().lastWrite > 0
    };
  });
  ok('فایل پس از تغییر بازنویسی شد', live.changed === true, `${live.beforeUpd} → ${live.afterUpd}`);
  ok('بلوک رمزشده تازه ساخته شد (iv نو)', live.ivChanged === true);
  ok('حجم دادهٔ رمزشده عوض شد', live.lenGrew === true);
  ok('زمان آخرین نوشتن ثبت شد', live.lastWrite === true);

  console.log('\n=== ۵. نوشتن دستی و خواندن ===');
  const manual = await page.evaluate(async () => {
    const K = window.K;
    const okW = await K.fileData.write();
    const o = await K.fileData.read();
    return { okW, kind: o && o.kind, updated: o && o.updated };
  });
  ok('نوشتن دستی موفق بود', manual.okW === true);
  ok('خواندن فایل کار می‌کند', manual.kind === "karyar-data-file");

  console.log('\n=== ۶. بارگذاری از فایل (بازیابی) ===');
  const restore = await page.evaluate(async () => {
    const K = window.K;
    /* یک رکورد موقت اضافه کن، در فایل بنویس، بعد از حافظه پاک کن و از فایل برگردان */
    K.store.insert("notes", { title: "یادداشت فقط-در-فایل", body: "متن تست", tags: [] });
    await K.store.flush();
    await new Promise((r) => setTimeout(r, 900));
    const inStore = K.store.col("notes").some((n) => n.title === "یادداشت فقط-در-فایل");

    const o = await K.fileData.read();
    localStorage.removeItem("karyar.data.v1");
    const gone = !localStorage.getItem("karyar.data.v1");
    const okAdopt = K.fileData.adopt(o);
    const back = !!localStorage.getItem("karyar.data.v1");
    const txt = localStorage.getItem("karyar.data.v1") || "";
    return { inStore, gone, okAdopt, back, sameBlob: txt.indexOf(o.data.ct.slice(0, 40)) > 0 };
  });
  ok('رکورد در حافظه بود', restore.inStore === true);
  ok('حافظه پاک شد', restore.gone === true);
  ok('بازیابی از فایل انجام شد', restore.okAdopt === true && restore.back === true);
  ok('همان بلوک رمزشده برگشت', restore.sameBlob === true);

  console.log('\n=== ۷. پنل فایل داده در UI ===');
  const panel = await page.evaluate(async () => {
    const K = window.K;
    K.fileData.panel();
    await new Promise((r) => setTimeout(r, 300));
    const body = document.body.textContent;
    return {
      open: !!document.querySelector("#fd-new"),
      hasOpen: !!document.querySelector("#fd-open"),
      hasLoad: !!document.querySelector("#fd-load"),
      hasOff: !!document.querySelector("#fd-off"),
      status: body.indexOf("متصل به") >= 0
    };
  });
  ok('پنل باز شد', panel.open);
  ok('دکمهٔ ساخت و اتصال هست', panel.hasOpen);
  ok('دکمهٔ بارگذاری و قطع اتصال هست', panel.hasLoad && panel.hasOff);
  ok('وضعیت اتصال در پنل نوشته شده', panel.status);

  console.log('\n=== ۸. قطع اتصال ===');
  const off = await page.evaluate(async () => {
    const K = window.K;
    K.closeTopModal();
    const before = K.fileData.info().state;
    /* تأیید را خودکار «بله» می‌کنیم */
    const orig = K.confirm;
    K.confirm = async () => true;
    await K.fileData.detach();
    K.confirm = orig;
    await new Promise((r) => setTimeout(r, 150));
    return { before, after: K.fileData.info().state, has: K.fileData.info().hasHandle };
  });
  ok('قبل از قطع، متصل بود', off.before === "on");
  ok('بعد از قطع، وضعیت off شد', off.after === "off", off.after);
  ok('handle آزاد شد', off.has === false);

  console.log('\n=== ۹. اتصال مجدد و پایداری داده ===');
  const again = await page.evaluate(async () => {
    const K = window.K;
    const root = window.__root;
    const fh = window.__fh;
    window.__fake = {
      name: "karyar-test.json", kind: "file",
      async queryPermission() { return "granted"; },
      async requestPermission() { return "granted"; },
      async getFile() { return fh.getFile(); },
      async createWritable() { return fh.createWritable(); }
    };
    window.showSaveFilePicker = async () => window.__fake;
    const orig = K.confirm;
    K.confirm = async () => false;   /* «نه» = بازنویسی با داده‌های فعلی */
    const okWrite = await K.fileData.attachNew();
    K.confirm = orig;
    await new Promise((r) => setTimeout(r, 200));
    const o = await K.fileData.read();
    return { okWrite, state: K.fileData.info().state, kind: o && o.kind };
  });
  ok('اتصال دوباره کار کرد', again.okWrite === true && again.state === "on");
  ok('فایل سالم ماند', again.kind === "karyar-data-file");

  console.log('\n=== ۱۰. تنظیمات → داده‌ها ===');
  const st = await page.evaluate(async () => {
    const K = window.K;
    K.go("settings");
    await new Promise((r) => setTimeout(r, 350));
    const tab = Array.from(document.querySelectorAll(".tab")).find((t) => t.dataset.t === "data");
    if (tab) tab.click();
    await new Promise((r) => setTimeout(r, 350));
    return { btn: !!document.querySelector("#dt-file"), text: document.querySelector("#view").textContent.indexOf("فایل داده") >= 0 };
  });
  ok('کارت «فایل داده» در تنظیمات هست', st.btn);
  ok('متن توضیح نمایش داده می‌شود', st.text);

  console.log('\n=== ۱۱. خطای صفحه ===');
  ok('هیچ خطای صفحه‌ای رخ نداد', errors.length === 0, errors.slice(0, 3).join(' | '));

  console.log('\n────────────────────────────');
  console.log(`  ✅ موفق: ${pass}   ❌ ناموفق: ${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
