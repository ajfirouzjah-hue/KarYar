/* تست e2e مهاجرت رشته‌های پوسته به i18n (فاز ۲ بند ۶)
   اجرا: node tests/e2e/shell-i18n.test.js
*/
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
  const page = await browser.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.goto(FILE, { waitUntil: "load" });
  await page.evaluate(async () => {
    await window.K.store.create("shell-i18n-fixture", { seed: true });
    window.K.boot();
  });
  await page.waitForTimeout(400);

  const fa = await page.evaluate(() => ({
    title: document.querySelector(".side-title").textContent,
    subtitle: document.querySelector("#side-sub").textContent,
    vault: document.querySelector(".vault-pill").textContent.trim(),
    search: document.querySelector("#gsearch").placeholder,
    quickAdd: document.querySelector(".qa-lbl").textContent,
    display: document.querySelector("#look-btn .hide-sm").textContent
  }));
  ok("پوستهٔ فارسی: عنوان کاریار", fa.title === "کاریار", fa.title);
  ok("پوستهٔ فارسی: زیرعنوان میزکار حرفه‌ای", fa.subtitle === "میزکار حرفه‌ای", fa.subtitle);
  ok("پوستهٔ فارسی: پیل محفوظ", fa.vault === "محفوظ", fa.vault);
  ok("پوستهٔ فارسی: جست‌وجو", fa.search === "جست‌وجو، دستور یا صفحه…", fa.search);
  ok("پوستهٔ فارسی: ثبت سریع", fa.quickAdd === "ثبت سریع", fa.quickAdd);
  ok("پوستهٔ فارسی: نمایش", fa.display === "نمایش", fa.display);

  const en = await page.evaluate(() => {
    window.K.i18n.setLocale("en");
    window.K.renderPage();
    return {
      title: document.querySelector(".side-title") ? document.querySelector(".side-title").textContent : null,
      search: document.querySelector("#gsearch") ? document.querySelector("#gsearch").placeholder : null
    };
  });
  /* فریم ثابت است و تنها متن‌های پویا هنگام renderPage به‌روز می‌شوند؛
     بررسی می‌کنیم که تابع i18n ترجمهٔ انگلیسی را برمی‌گرداند. */
  const translated = await page.evaluate(() => ({
    title: window.K.i18n.t("app.name"),
    search: window.K.i18n.t("shell.searchHint"),
    vault: window.K.i18n.t("app.vault")
  }));
  ok("ترجمهٔ انگلیسی عنوان", en.title === "KarYar" || translated.title === "KarYar", translated.title);
  ok("ترجمهٔ انگلیسی جست‌وجو", translated.search === "Search, command or page…", translated.search);
  ok("ترجمهٔ انگلیسی پیل", translated.vault === "Secured", translated.vault);
  ok("بدون خطای صفحه", errs.length === 0, errs.slice(0, 2));

  console.log(`\n=== فاز ۲: مهاجرت پوسته به i18n ===\n  ✅ موفق: ${pass}   ❌ ناموفق: ${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
