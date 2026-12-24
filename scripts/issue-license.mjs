#!/usr/bin/env node
/* ==========================================================================
   Issue a KarYar license from the command line (seller side).

   Examples:
     node scripts/issue-license.mjs --plan personal --holder "امین" --months 12
     node scripts/issue-license.mjs --plan lifetime --holder "امین" --never
     node scripts/issue-license.mjs --plan trial --holder "تستر" --months 1 --out test-license.txt
   ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const L = require(path.join(ROOT, "licensing", "license-core.js"));

const args = process.argv.slice(2);
const has = (n) => args.includes(n);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] ? args[i + 1] : d; };

const keyFile = path.join(ROOT, "licensing", "keys-private", "seller-key.json");
if (!fs.existsSync(keyFile)) { console.error("✗ کلید فروشنده نیست. اول npm run license:keys"); process.exit(1); }
const key = JSON.parse(fs.readFileSync(keyFile, "utf8"));

const input = {
  plan: opt("--plan", "personal"),
  holder: opt("--holder", ""),
  months: has("--never") ? -1 : (opt("--months", "") === "" ? undefined : Number(opt("--months"))),
  days: opt("--days", "") === "" ? undefined : Number(opt("--days")),
  device: opt("--device", ""),
  note: opt("--note", ""),
  minApp: opt("--min-app", "") || null,
  maxApp: opt("--max-app", "") || null
};
if (!input.months && !input.days && !has("--never")) input.months = 12;

const r = await L.issue(input, key.privateKey);
console.log("شناسه :", r.payload.id);
console.log("طرح   :", r.payload.plan, "| دارنده:", r.payload.holder || "—");
console.log("صادر  :", r.payload.issued.slice(0, 10), "| انقضا:", r.payload.expires ? r.payload.expires.slice(0, 10) : "بدون انقضا");
console.log("\n" + r.token + "\n");
const out = opt("--out", "");
if (out) {
  const p = path.isAbsolute(out) ? out : path.join(ROOT, out);
  fs.writeFileSync(p, `کاریار — لایسنس ${r.payload.holder || ""}\nشناسه: ${r.payload.id}\nانقضا: ${r.payload.expires ? r.payload.expires.slice(0, 10) : "بدون انقضا"}\n\n${r.token}\n`, "utf8");
  console.log("→ ذخیره شد:", path.relative(ROOT, p));
}
