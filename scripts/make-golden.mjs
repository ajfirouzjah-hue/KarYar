#!/usr/bin/env node
/* ==========================================================================
   فاز ۰ — ساخت «مجموعهٔ طلعی» (Golden Dataset) و فایل رمزنگاری‌شدهٔ معتبر
   با استفاده از خود Program (WebCrypto واقعی) در Chromium headless.

   خروجی‌ها:
     tests/fixtures/golden-dataset.json      ← متن آشکار + تعداد و checksum هر collection
     tests/fixtures/golden-encrypted.karyar  ← همان	data در فرمت دقیق فایل کاریار (رمزنگاری‌شده)

   رمز این فایل تستی است و فقط برای تست مهاجرت ساخته شده؛ هیچ دادهٔ واقعی کاربر در آن نیست.
   Usage: node scripts/make-golden.mjs
   ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HTML = path.join(ROOT, "dist", "KarYar.html");
const FIX = path.join(ROOT, "tests", "fixtures");
const FILE = "file:///" + HTML.replace(/\\/g, "/");
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const TEST_PASSWORD = "karyar-golden-fixture-only-2026"; // تستی، نه راز واقعی

fs.mkdirSync(FIX, { recursive: true });

const browser = await chromium.launch({
  executablePath: CHROME, headless: true, args: ["--allow-file-access-from-files"]
});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
await page.goto(FILE, { waitUntil: "load" });
await page.waitForTimeout(300);

const result = await page.evaluate(async (password) => {
  const K = window.K;
  /* ۱) ساخت خزانه با دادهٔ نمونهٔ واقعی برنامه */
  await K.store.create(password, { seed: true });
  const d = JSON.parse(JSON.stringify(K.store.data));

  /* ۲) فهرست ۴۷ collection و پرکردن موارد خالی با رکورد نمونه */
  const cols = Object.keys(d).filter((k) => Array.isArray(d[k]) && k !== "__trash" &&
    k !== "stages" && k !== "categories" && k !== "holidays");
  const filled = [];
  for (const c of cols) {
    if (!d[c].length) {
      d[c].push({ id: "gold_" + c, title: "نمونهٔ " + c, name: "نمونهٔ " + c,
        createdAt: K.nowISO(), updatedAt: K.nowISO() });
      filled.push(c);
    }
  }
  /* ۳) بازسازی خزانه با دقیقاً همین داده، و استخراج بلاک‌های رمزنگاری‌شده */
  await K.store.create(password, { data: d, seed: false });
  const vault = JSON.parse(localStorage.getItem(K.store.vaultKey()));
  const dataBlob = JSON.parse(localStorage.getItem(K.store.dataKey()));
  const payload = {
    app: "کاریار", kind: "karyar-data-file", v: 1,
    updated: K.nowISO(), vault, data: dataBlob
  };
  /* ۴) تأیید round-trip: قفل → باز کردن با همان رمز → مقایسهٔ تعداد رکوردها */
  await K.lockNow();
  await K.store.unlock(password);
  const after = K.store.data;
  const mismatch = cols.filter((c) => (after[c] || []).length !== d[c].length);
  return { d, cols, filled, payload, mismatch };
}, TEST_PASSWORD);

if (result.mismatch.length) {
  console.error("✗ عدم تطابق پس از باز کردن:", result.mismatch);
  process.exit(1);
}

const counts = {};
const checksums = {};
for (const c of result.cols) {
  const arr = result.d[c];
  counts[c] = arr.length;
  checksums[c] = crypto.createHash("sha256").update(JSON.stringify(arr)).digest("hex");
}
const golden = {
  meta: {
    app: "کاریار", kind: "golden-dataset", version: "2.4.0",
    created: new Date().toISOString(), collections: result.cols.length,
    note: "دادهٔ نمونه برای تست مهاجرت فاز ۴؛ فاقد اطلاعات واقعی کاربر"
  },
  counts,
  checksums,
  data: result.d
};
const plainPath = path.join(FIX, "golden-dataset.json");
const encPath = path.join(FIX, "golden-encrypted.karyar");
fs.writeFileSync(plainPath, JSON.stringify(golden, null, 2), "utf8");
fs.writeFileSync(encPath, JSON.stringify(result.payload), "utf8");

console.log(`✓ ${result.cols.length} collection پوشش داده شد (${result.filled.length} مورد خالی با رکورد نمونه پر شد)`);
console.log(`✓ round-trip رمزنگاری/باز کردن با موفقیت تأیید شد (۰ عدم تطابق)`);
console.log(`  → ${path.relative(ROOT, plainPath)} (${(fs.statSync(plainPath).size / 1024).toFixed(1)} KB)`);
console.log(`  → ${path.relative(ROOT, encPath)} (${(fs.statSync(encPath).size / 1024).toFixed(1)} KB)`);

await browser.close();
