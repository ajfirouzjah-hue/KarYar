#!/usr/bin/env node
/* ==========================================================================
   فاز ۰ — اسکریپت خطاهای کنسول (Baseline console audit)
   فایل اصلی را در Chromium headless باز می‌کند، خزانهٔ نمونه می‌سازد،
   از تمام routeها بازدید می‌کند و خطاهای console/pageerror را ثبت می‌نماید.

   Usage: node scripts/console-audit.mjs
   خروجی: docs/CONSOLE-AUDIT-0.json
   ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HTML = path.join(ROOT, "dist", "KarYar.html");
const FILE = "file:///" + HTML.replace(/\\/g, "/");
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const OUT = path.join(ROOT, "docs", "CONSOLE-AUDIT-0.json");

if (!fs.existsSync(HTML)) { console.error("✗ dist/KarYar.html نیست — اول npm run build"); process.exit(1); }

const browser = await chromium.launch({
  executablePath: CHROME, headless: true, args: ["--allow-file-access-from-files"]
});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push({ type: "pageerror", message: e.message }));
page.on("console", (m) => { if (m.type() === "error") errors.push({ type: "console", message: m.text() }); });

await page.goto(FILE, { waitUntil: "load" });
await page.waitForTimeout(300);
await page.evaluate(async () => {
  await window.K.store.create("console-audit-fixture", { seed: true });
  window.K.boot();
});
await page.waitForTimeout(500);

const routes = await page.evaluate(() => window.K.shell.flatNav().map((x) => x.r));
const visited = [];
for (const r of routes) {
  const before = errors.length;
  await page.evaluate((route) => window.K.go(route), r);
  await page.waitForTimeout(60);
  visited.push({ route: r, errors: errors.slice(before) });
}

const report = {
  date: new Date().toISOString(),
  file: "dist/KarYar.html",
  routes: routes.length,
  visited,
  totalErrors: errors.length,
  errors
};
fs.writeFileSync(OUT, JSON.stringify(report, null, 2), "utf8");

const bad = visited.filter((v) => v.errors.length);
console.log(`✓ ${routes.length} route بررسی شد`);
console.log(`  خطاهای کنسول/صفحه: ${errors.length}`);
if (bad.length) {
  for (const v of bad) console.log(`  ✗ ${v.route}:`, v.errors.map((e) => e.message).slice(0, 3));
} else {
  console.log("  ✅ هیچ خطایی در هیچ صفحه‌ای ثبت نشد");
}
console.log(`  → ${path.relative(ROOT, OUT)}`);
await browser.close();
process.exit(errors.length ? 1 : 0);
