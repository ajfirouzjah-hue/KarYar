#!/usr/bin/env node
/* ==========================================================================
   KarYar test runner
   Runs the Node unit tests + every browser test file, prints a summary table.
   Usage: node tests/run-all.mjs [--e2e]   (--e2e = browser tests only)
   ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TESTS = path.join(ROOT, "tests");
const onlyE2E = process.argv.includes("--e2e");

/* فاز ۱: کشف تست‌ها در ریشهٔ tests/ و زیرپوشه‌های unit و e2e */
function collect(dir, rel = "") {
  let out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const nextRel = rel ? rel + "/" + entry.name : entry.name;
    if (entry.isDirectory()) {
      if (["unit", "e2e"].includes(entry.name)) out = out.concat(collect(path.join(dir, entry.name), nextRel));
    } else if (/\.test\.(js|mjs)$/.test(entry.name)) {
      out.push(nextRel);
    }
  }
  return out;
}
const files = collect(TESTS).sort();
const run = files.filter((f) => {
  if (onlyE2E) return f.endsWith(".test.js");
  return true;
});

let failed = 0;
const rows = [];
for (const f of run) {
  const started = Date.now();
  process.stdout.write(`\n▶ ${f}\n`);
  const r = spawnSync(process.execPath, [path.join(TESTS, f)], { cwd: ROOT, encoding: "utf8", timeout: 300000 });
  const out = (r.stdout || "") + (r.stderr || "");
  const ok = r.status === 0;
  if (!ok) failed++;
  // last meaningful summary line
  const lines = out.split(/\r?\n/).filter((l) => /موفق|passed|ناموفق|❌|Error/.test(l));
  const summary = (lines[lines.length - 1] || (ok ? "ok" : "failed")).trim().slice(0, 110);
  if (!ok) console.log(out.split(/\r?\n/).slice(-25).join("\n"));
  rows.push({ f, ok, sec: ((Date.now() - started) / 1000).toFixed(1), summary });
}

console.log("\n══════════════════════════════════════════════════════════");
console.log("  KarYar test summary");
console.log("══════════════════════════════════════════════════════════");
for (const r of rows) console.log(`  ${r.ok ? "✅" : "❌"} ${r.f.padEnd(30)} ${r.sec.padStart(6)}s  ${r.summary}`);
console.log("──────────────────────────────────────────────────────────");
console.log(`  ${rows.filter((r) => r.ok).length}/${rows.length} فایل تست موفق` + (failed ? ` — ${failed} ناموفق` : ""));
process.exit(failed ? 1 : 0);
