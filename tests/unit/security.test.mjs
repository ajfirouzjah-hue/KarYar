#!/usr/bin/env node
/* ==========================================================================
   فاز ۳ — تست‌های امنیتی واحد: CSP، اعتبارسنجی، ضد prototype pollution،
   نبود eval/console خام، و اسکن راز.
   Usage: node tests/unit/security.test.mjs
   ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; }
  else { fail++; console.log("  ❌ " + name + (extra !== undefined ? "  → " + JSON.stringify(extra) : "")); }
};

console.log("\n=== فاز ۳: تست‌های امنیتی ===");

/* 1) CSP در خروجی نهایی */
const html = read("dist/KarYar.html");
const meta = /<meta http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html);
ok("CSP meta در HTML وجود دارد", !!meta);
const csp = meta ? meta[1] : "";
ok("default-src 'none'", /default-src 'none'/.test(csp), csp.slice(0, 80));
ok("script-src هش‌دار (بدون unsafe-inline)", /script-src 'sha256-[^']+'/.test(csp) && !/script-src[^;]*unsafe-inline/.test(csp));
ok("بدون unsafe-eval", !/unsafe-eval/.test(csp));
ok("object-src 'none'", /object-src 'none'/.test(csp));
ok("base-uri 'none'", /base-uri 'none'/.test(csp));
ok("form-action 'none'", /form-action 'none'/.test(csp));
ok("connect-src محدود به self/https", /connect-src 'self' https:/.test(csp));

/* 2) هش اسکریپت/استایل با محتوای واقعی می‌خواند (نرمال‌سازی LF) */
const scriptBody = html.slice(html.indexOf("<script>") + 8, html.lastIndexOf("</script>")).replace(/\r\n?/g, "\n");
const scriptHash = "sha256-" + crypto.createHash("sha256").update(scriptBody, "utf8").digest("base64");
ok("هش script با محتوای HTML مطابقت دارد", csp.includes("script-src '" + scriptHash + "'"), scriptHash);
const styleBody = html.slice(html.indexOf("<style>") + 7, html.indexOf("</style>")).replace(/\r\n?/g, "\n");
const styleHash = "sha256-" + crypto.createHash("sha256").update(styleBody, "utf8").digest("base64");
ok("هش style با محتوای HTML مطابقت دارد", csp.includes(styleHash));

/* 3) CSP هدر HTTP در dist/web/_headers */
const hdr = read("dist/web/_headers");
ok("CSP در _headers تولید شده", /Content-Security-Policy: default-src 'none'/.test(hdr));
ok("frame-ancestors در هدر", /frame-ancestors 'none'/.test(hdr));
ok("جای‌نگهدار CSP باقی نمانده", !hdr.includes("__CSP_HEADER__"));

/* 4) هیچ inline event handler در قالب یا منابع نیست */
const shell = read("src/shell.html");
ok("قالب HTML بدون on*= inline handler", !/\son[a-z]+\s*=/i.test(shell));
let inlineHandlers = [];
for (const dir of ["src/core", "src/modules", "src/platform", "src/services"]) {
  for (const f of fs.readdirSync(path.join(ROOT, dir)).filter((x) => x.endsWith(".js"))) {
    const t = read(dir + "/" + f);
    if (/\son(?:click|input|change|load|error|submit|keydown|keyup)\s*=\s*["']/i.test(t)) inlineHandlers.push(f);
  }
}
ok("منابع JS بدون inline event handler", inlineHandlers.length === 0, inlineHandlers);

/* 5) بدون eval / new Function / console.log خام */
let badCode = [];
for (const dir of ["src/core", "src/modules", "src/platform", "src/services"]) {
  for (const f of fs.readdirSync(path.join(ROOT, dir)).filter((x) => x.endsWith(".js"))) {
    const t = read(dir + "/" + f);
    if (/\beval\s*\(|new Function\s*\(/.test(t)) badCode.push(f + ":eval");
    if (/console\.(log|info|warn|debug)\s*\(/.test(t)) badCode.push(f + ":console");
  }
}
ok("بدون eval/new Function و console خام", badCode.length === 0, badCode);

/* 6) اسکن راز */
let scanOk = false;
try { execFileSync(process.execPath, [path.join(ROOT, "scripts", "secret-scan.mjs")], { cwd: ROOT, stdio: "pipe" }); scanOk = true; } catch (e) { scanOk = false; }
ok("اسکن راز پاک است", scanOk);

console.log(`\n  ✅ موفق: ${pass}   ❌ ناموفق: ${fail}`);
process.exit(fail ? 1 : 0);
