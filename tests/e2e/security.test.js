/* ==========================================================================
   فاز ۳ — تست‌های امنیتی e2e: XSS، تزریق فایل، قفل/باز کردن و محدودیت تلاش
   اجرا: node tests/e2e/security.test.js
   ========================================================================== */
const path = require("path");
const { chromium } = require("playwright-core");

const ROOT = path.resolve(__dirname, "../..");
const FILE = "file:///" + path.join(ROOT, "dist", "KarYar.html").replace(/\\/g, "/");
const CHROME = process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; }
  else { fail++; console.log("  ❌ " + name + (extra !== undefined ? "  → " + JSON.stringify(extra) : "")); }
};

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--allow-file-access-from-files"] });
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.goto(FILE, { waitUntil: "load" });
  await page.waitForTimeout(250);

  console.log("\n=== ۱. CSP: جلوگیری از اجرای اسکریپت تزریقی ===");
  const csp = await page.evaluate(async () => {
    window.__xss = 0;
    const s = document.createElement("script");
    s.textContent = "window.__xss = 1;";
    document.body.appendChild(s);
    await new Promise((r) => setTimeout(r, 120));
    const img = document.createElement("img");
    img.setAttribute("src", "x");
    img.setAttribute("onerror", "window.__xss = 2;");
    document.body.appendChild(img);
    await new Promise((r) => setTimeout(r, 150));
    return window.__xss;
  });
  ok("اسکریپت inline تزریقی اجرا نمی‌شود", csp === 0, csp);

  console.log("\n=== ۲. XSS در داده‌های کاربر ===");
  const xss = await page.evaluate(async () => {
    const K = window.K;
    await K.store.create("sec-fixture-pass-1234", { seed: true });
    K.boot();
    const payload = '<img src=x onerror="window.__xss=9">';
    K.store.insert("tasks", { title: payload, done: false, prio: "high" });
    K.go("tasks");
    await new Promise((r) => setTimeout(r, 300));
    const view = document.querySelector("#view");
    const hasText = view.textContent.indexOf(payload) >= 0;
    const injectedImg = view.querySelector('img[src="x"]');
    return { hasText: hasText, img: !!injectedImg, xss: window.__xss || 0 };
  });
  ok("عنوان مخرب به‌صورت متن نمایش داده می‌شود (escape)", xss.hasText);
  ok("هیچ عنصر img تزریقی ساخته نمی‌شود", xss.img === false);
  ok("کد مخرب اجرا نمی‌شود", xss.xss === 0, xss.xss);

  console.log("\n=== ۳. اعتبارسنجی ورودی و ضد prototype pollution ===");
  const val = await page.evaluate(() => {
    const K = window.K;
    const V = K.pure.validate;
    /* JSON خام با کلید خطرناک */
    const raw = '{"magic":"KARYAR-DATA","v":1,"data":{"tasks":[{"id":"t1","title":"ok"}],"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"x":1}}}}';
    const parsed = K.transfer.parse(raw);
    const polluted = ({}).polluted !== undefined || ({}).x !== undefined;
    const cleanHasProto = Object.prototype.hasOwnProperty.call(parsed.data || {}, "__proto__");
    const badJson = K.transfer.parse("{ not json");
    const wrongMagic = K.transfer.parse('{"magic":"OTHER","v":1,"data":{}}');
    const noData = K.transfer.parse('{"magic":"KARYAR-DATA","v":1}');
    const tooNew = K.transfer.parse('{"magic":"KARYAR-DATA","v":99,"data":{"tasks":[]}}');
    return {
      parsedOk: parsed.ok, polluted: polluted, cleanHasProto: cleanHasProto,
      badJson: badJson.ok, wrongMagic: wrongMagic.ok, noData: noData.ok, tooNew: tooNew.ok,
      intClamp: V.int("999999", 0, 100), strCut: V.str("abcdef", 3).length, isoOk: V.isoDate("2026-01-01"), isoBad: V.isoDate("2026/01/01")
    };
  });
  ok("فایل معتبر پذیرفته می‌شود", val.parsedOk === true);
  ok("prototype آلوده نمی‌شود", val.polluted === false);
  ok("کلید __proto__ حذف شده", val.cleanHasProto === false);
  ok("JSON نامعتبر رد می‌شود", val.badJson === false);
  ok("magic نادرست رد می‌شود", val.wrongMagic === false);
  ok("فایل بدون data رد می‌شود", val.noData === false);
  ok("نسخهٔ جدیدتر رد می‌شود", val.tooNew === false);
  ok("int به بازه محدود می‌شود", val.intClamp === 100, val.intClamp);
  ok("str به طول مجاز بریده می‌شود", val.strCut === 3, val.strCut);
  ok("isoDate درست/غلط", val.isoOk === true && val.isoBad === false);

  console.log("\n=== ۴. قفل، باز کردن و محدودیت تلاش ===");
  const lock = await page.evaluate(async () => {
    const K = window.K;
    await K.lockNow();
    let wrong = null;
    try { await K.store.unlock("wrong-pass"); } catch (e) { wrong = e.message; }
    const good = await K.store.unlock("sec-fixture-pass-1234");
    return { wrong: wrong, good: good };
  });
  ok("رمز اشتباه → bad-password", lock.wrong === "bad-password", lock.wrong);
  ok("رمز درست → باز می‌شود", lock.good === true);

  const rl = await page.evaluate(async () => {
    const K = window.K;
    K.store.resetAuthGuard();
    await K.lockNow();
    let last = "";
    for (let i = 0; i < 5; i++) { try { await K.store.unlock("wrong-" + i); } catch (e) { last = e.message; } }
    let limited = "";
    try { await K.store.unlock("sec-fixture-pass-1234"); } catch (e) { limited = e.message; }
    const g = K.store.authGuard();
    K.store.resetAuthGuard();
    const afterReset = await K.store.unlock("sec-fixture-pass-1234");
    return { last: last, limited: limited, waitSec: g.waitSec, afterReset: afterReset };
  });
  ok("پس از ۵ تلاش ناموفق محدودیت فعال می‌شود", /^rate-limited:\d+$/.test(rl.limited), rl.limited);
  ok("زمان انتظار مثبت است", rl.waitSec > 0, rl.waitSec);
  ok("بعد از reset قفل با رمز درست باز می‌شود", rl.afterReset === true);
  ok("بدون خطای صفحه‌ای", errs.length === 0, errs.slice(0, 3));

  console.log(`\n=== فاز ۳: تست امنیتی e2e ===\n  ✅ موفق: ${pass}   ❌ ناموفق: ${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
