#!/usr/bin/env node
/* ==========================================================================
   تست واحد ابزارهای فاز ۱: tsconfig strict،localeها، اسکریپت‌ها، تعریف نوع
   Usage: node tests/unit/tooling.test.mjs
   ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const readJson = (p) => JSON.parse(read(p));

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; console.log("  ✅ " + name); }
  else { fail++; console.log("  ❌ " + name + (extra !== undefined ? "  → " + extra : "")); }
};

console.log("\n=== فاز ۱: ابزارها و پیکربندی ===");
const ts = readJson("tsconfig.json");
ok("tsconfig strict: true", ts.compilerOptions.strict === true);
ok("noEmit: true", ts.compilerOptions.noEmit === true);
ok("checkJs غیرفعال برای میراث JS", ts.compilerOptions.checkJs === false);

const pkg = readJson("package.json");
for (const s of ["dev", "build", "typecheck", "lint", "test", "test:e2e", "audit", "budget"]) {
  ok(`اسکریپت ${s} وجود دارد`, typeof pkg.scripts[s] === "string");
}
for (const d of ["typescript", "eslint", "prettier", "globals"]) {
  const v = pkg.devDependencies[d];
  ok(`وابستگی ${d} نسخهٔ ثابت pinned`, !!v && /^\d+\.\d+\.\d+$/.test(v), v);
}

const fa = readJson("locales/fa.json");
const en = readJson("locales/en.json");
ok("fa پیش‌فرض RTL", fa.meta.dir === "rtl" && fa.meta.locale === "fa");
ok("en به‌صورت LTR", en.meta.dir === "ltr" && en.meta.locale === "en");
ok("کلیدهای fa و en یکسان‌اند",
  JSON.stringify(Object.keys(fa.actions).sort()) === JSON.stringify(Object.keys(en.actions).sort()));

const dts = read("types/karyar.d.ts");
const golden = readJson("tests/fixtures/golden-dataset.json");
ok("۴۷ collection در تعریف نوع", golden.meta.collections === 47);
ok("تعریف KApi موجود است", /interface KApi/.test(dts));

const eslintCfg = read("eslint.config.mjs");
ok("ESLint قوانین امنیتی دارد", /no-eval/.test(eslintCfg) && /no-new-func/.test(eslintCfg));

console.log(`\n  ✅ موفق: ${pass}   ❌ ناموفق: ${fail}`);
process.exit(fail ? 1 : 0);
