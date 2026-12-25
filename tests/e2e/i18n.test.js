/* تست e2e لایهٔ i18n فاز ۱ — در مرورگر واقعی
   اجرا: node tests/e2e/i18n.test.js
*/
const path = require("path");
const { chromium } = require("playwright-core");

const ROOT = path.resolve(__dirname, "../..");
const FILE = "file:///" + path.join(ROOT, "dist", "KarYar.html").replace(/\\/g, "/");
const CHROME = process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; console.log("  ✅ " + name); }
  else { fail++; console.log("  ❌ " + name + (extra !== undefined ? "  → " + extra : "")); }
};

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--allow-file-access-from-files"] });
  const page = await browser.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.goto(FILE, { waitUntil: "load" });
  await page.waitForTimeout(300);

  const r = await page.evaluate(() => {
    const K = window.K;
    return {
      hasI18n: !!(K && K.i18n && typeof K.i18n.t === "function"),
      locale: K && K.i18n ? K.i18n.locale() : null,
      dir: K && K.i18n ? K.i18n.dir() : null,
      faName: K && K.i18n ? K.i18n.t("app.name") : null,
      available: K && K.i18n ? K.i18n.available() : [],
      afterSwitch: K && K.i18n ? (K.i18n.setLocale("en"), K.i18n.t("app.name")) : null,
      vars: K && K.i18n ? K.i18n.t("app.version", { x: 1 }) : null
    };
  });

  console.log("\n=== فاز ۱: i18n در مرورگر ===");
  ok("K.i18n موجود است", r.hasI18n);
  ok("پیش‌فرض fa / rtl", r.locale === "fa" && r.dir === "rtl", JSON.stringify([r.locale, r.dir]));
  ok("رشتهٔ فارسی «کاریار»", r.faName === "کاریار", r.faName);
  ok("دو زبان fa و en بارگذاری شد", r.available.includes("fa") && r.available.includes("en"), r.available);
  ok("تغییر به en → KarYar", r.afterSwitch === "KarYar", r.afterSwitch);
  ok("بدون خطای صفحه", errs.length === 0, errs.slice(0, 2));

  console.log(`\n  ✅ موفق: ${pass}   ❌ ناموفق: ${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
