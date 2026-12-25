#!/usr/bin/env node
/* ==========================================================================
   فاز ۱ — بودجهٔ باندل (Bundle budget)
   JS اولیه باید زیر ۳۰۰ کیلوبایت gzip باشد (قانون فاز ۱ طرح جامع).
   Usage: node scripts/budget.mjs
   ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HTML = path.join(ROOT, "dist", "KarYar.html");
const LIMIT_KB = 300;

if (!fs.existsSync(HTML)) {
  console.error("✗ dist/KarYar.html نیست — اول npm run build");
  process.exit(1);
}

const html = fs.readFileSync(HTML, "utf8");
const js = html.slice(html.indexOf("<script>") + 8, html.lastIndexOf("</script>"));
const gzipKB = zlib.gzipSync(Buffer.from(js, "utf8"), { level: 9 }).length / 1024;
const rawKB = Buffer.byteLength(js, "utf8") / 1024;
const pass = gzipKB < LIMIT_KB;

console.log(`\nKarYar bundle budget — ${LIMIT_KB} KB gzip (JS اولیه)`);
console.log(`  JS خام:   ${rawKB.toFixed(1)} KB`);
console.log(`  JS gzip:  ${gzipKB.toFixed(1)} KB  ${pass ? "✅" : "❌"}`);
if (!pass) console.error(`  ✗ بودجه نقض شد: ${(gzipKB - LIMIT_KB).toFixed(1)} KB اضافه`);
process.exit(pass ? 0 : 1);
