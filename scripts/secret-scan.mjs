#!/usr/bin/env node
/* ==========================================================================
   فاز ۳ — اسکن راز (Secret scan) برای جلوگیری از نشت کلید/توکن
   روی فایل‌های tracked در گیت اجرا می‌شود؛ بدون وابستگی خارجی.
   Usage: node scripts/secret-scan.mjs
   ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/* مسیرهایی که هرگز نباید در گیت باشند */
const FORBIDDEN_PATHS = [
  /^licensing\/keys-private\//,
  /^licensing\/LicenseGen-private\.html$/,
  /\.env$/,
  /\.pem$/,
  /\.p12$/
];

/* الگوهای راز (با حساسیت به False positive کم) */
const PATTERNS = [
  ["private-key", /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/],
  ["github-token", /\bgh[pousr]_[A-Za-z0-9]{30,}\b/],
  ["aws-access-key", /\bAKIA[0-9A-Z]{16}\b/],
  ["openai-key", /\bsk-[A-Za-z0-9_-]{20,}\b/],
  ["slack-token", /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/],
  ["google-api-key", /\bAIza[0-9A-Za-z_-]{35}\b/],
  [
    "hardcoded-secret",
    /\b(?:api[_-]?key|client[_-]?secret|access[_-]?token|auth[_-]?token)\s*[:=]\s*["'][A-Za-z0-9+/=_-]{16,}["']/i
  ]
];

const ALLOW = [
  /^licensing\/public-key\.txt$/, // کلید عمومی (غیرحساس)
  /^tests\/fixtures\/golden-encrypted\.karyar$/, // نمونهٔ رمزنگاری‌شدهٔ تستی
  /^tests\//,
  /^docs\//,
  /^CHANGELOG\.md$/,
  /^releases\/archive\//,
  /^releases\/v2\.[0-9.]+\//
];

let tracked;
try {
  tracked = execFileSync("git", ["ls-files"], { cwd: ROOT, encoding: "utf8" })
    .split(/\r?\n/)
    .filter(Boolean);
} catch (e) {
  console.error("✗ git در دسترس نیست");
  process.exit(1);
}

const findings = [];
for (const rel of tracked) {
  if (FORBIDDEN_PATHS.some((r) => r.test(rel))) {
    findings.push({ file: rel, rule: "forbidden-path", detail: "مسیر حساس در گیت ثبت شده است" });
    continue;
  }
  if (ALLOW.some((r) => r.test(rel))) continue;
  const full = path.join(ROOT, rel);
  let st;
  try {
    st = fs.statSync(full);
  } catch {
    continue;
  }
  if (!st.isFile() || st.size > 2 * 1024 * 1024) continue;
  const buf = fs.readFileSync(full);
  if (buf.includes(0)) continue; // فایل باینری
  const text = buf.toString("utf8");
  for (const [rule, re] of PATTERNS) {
    const m = re.exec(text);
    if (m) findings.push({ file: rel, rule, detail: m[0].slice(0, 24) + "…" });
  }
}

if (findings.length) {
  console.error(`\n✗ اسکن راز: ${findings.length} مورد مشکوک`);
  for (const f of findings) console.error(`   · ${f.file}  [${f.rule}]  ${f.detail}`);
  process.exit(1);
}
console.log(`✓ اسکن راز: ${tracked.length} فایل tracked بررسی شد — ۰ مورد مشکوک`);
