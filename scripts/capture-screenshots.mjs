#!/usr/bin/env node
/* ==========================================================================
   Capture real product screenshots from dist/KarYar.html (v2.4.0 «طلوع»).
   Usage: node scripts/capture-screenshots.mjs
   ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HTML = path.join(ROOT, "dist", "KarYar.html");
const OUT = path.join(ROOT, "assets", "screenshots");
const FILE = "file:///" + HTML.replace(/\\/g, "/");
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: CHROME, headless: true, args: ["--allow-file-access-from-files"]
});

async function shot(name, width, height, theme, route) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(FILE, { waitUntil: "load" });
  await page.waitForTimeout(400);
  await page.evaluate(async ({ theme, route }) => {
    await window.K.store.create("screenshot-demo", { seed: true });
    window.K.look.set({ theme });
    window.K.boot();
    if (route) window.K.go(route);
  }, { theme, route });
  await page.waitForTimeout(900);
  const dest = path.join(OUT, name);
  await page.screenshot({ path: dest });
  console.log("  ✓", name, `(${Math.round(fs.statSync(dest).size / 1024)} KB)`);
  await ctx.close();
}

await shot("dashboard-light.png", 1440, 900, "light", "dashboard");
await shot("tasks-light.png", 1440, 900, "light", "tasks");
await shot("calendar-light.png", 1440, 900, "light", "calendar");
await shot("dashboard-dark.png", 1440, 900, "dark", "dashboard");
await shot("mobile-dashboard.png", 400, 860, "light", "dashboard");

await browser.close();
console.log("\n✓ تصاویر محصول در assets/screenshots/ ذخیره شدند");
