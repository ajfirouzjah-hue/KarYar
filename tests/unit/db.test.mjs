#!/usr/bin/env node
/* ==========================================================================
   فاز ۴ — تست‌های پایگاه دادهٔ SQLite (Node 22 · node:sqlite)
   پوشش: migrations پیشرو، UUID v7، اسکیما (FK/CHECK)، مهاجرت golden با checksum،
   rollback، پشتیبان/بازیابی رمزنگاری‌شده، کارایی ۱۰۰٬۰۰۰ رکورد (< 200ms).
   Usage: node tests/unit/db.test.mjs
   ========================================================================== */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  openDb, migrate, uuidv7, importData, readCollections, checksums, sha256,
  migrateLegacy, backupDb, restoreDb, perfTest
} from "../../scripts/db.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "karyar-db-test-"));
const GOLDEN = JSON.parse(fs.readFileSync(path.join(ROOT, "tests", "fixtures", "golden-dataset.json"), "utf8"));
const PASS = "karyar-golden-fixture-only-2026";

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; }
  else { fail++; console.log("  ❌ " + name + (extra !== undefined ? "  → " + JSON.stringify(extra) : "")); }
};

console.log("\n=== فاز ۴: پایگاه دادهٔ SQLite ===");

/* 1) migrations */
const db1 = openDb(path.join(TMP, "m.db"));
const applied1 = migrate(db1);
ok("migration اولیه اعمال شد", applied1.length >= 1, applied1);
const applied2 = migrate(db1);
ok("migration idempotent است (بار دوم چیزی اعمال نمی‌شود)", applied2.length === 0, applied2);
const rows = db1.prepare("SELECT version, name FROM schema_migrations").all();
ok("schema_migrations ثبت شد", rows.length === applied1.length && rows[0].version === 1, rows);
const jm = db1.prepare("PRAGMA journal_mode").get();
ok("WAL فعال است", String(jm.journal_mode).toLowerCase() === "wal", jm);
const fk = db1.prepare("PRAGMA foreign_keys").get();
ok("foreign_keys فعال است", Number(fk.foreign_keys) === 1, fk);

/* 2) UUID v7 */
const id1 = uuidv7(1700000000000), id2 = uuidv7(1700000000001);
ok("UUID v7 قالب درست دارد", /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id1), id1);
ok("UUID v7 زمان‌مرتب است", id1 < id2, [id1, id2]);

/* 3) اسکیما: CHECK و FK */
let checkErr = "";
try { db1.prepare("INSERT INTO projects (id,title,stage,progress) VALUES (?,?,?,?)").run("p_bad", "x", "s9", 0); } catch (e) { checkErr = e.message; }
ok("CHECK وضعیت نامعتبر پروژه رد می‌شود", /CHECK|constraint/i.test(checkErr), checkErr);
let fkErr = "";
try { db1.prepare("INSERT INTO tasks (id,title,project_id) VALUES (?,?,?)").run("t_bad", "x", "no_such_project"); } catch (e) { fkErr = e.message; }
ok("FK پروژهٔ ناموجود رد می‌شود", /FOREIGN KEY|constraint/i.test(fkErr), fkErr);
db1.prepare("INSERT INTO companies (id,name) VALUES (?,?)").run("co_x", "شرکت");
db1.prepare("INSERT INTO contacts (id,name,company_id) VALUES (?,?,?)").run("ct_x", "مخاطب", "co_x");
db1.prepare("DELETE FROM companies WHERE id=?").run("co_x");
const after = db1.prepare("SELECT company_id FROM contacts WHERE id=?").get("ct_x");
ok("ON DELETE SET NULL عمل می‌کند", after.company_id === null, after);
db1.close();

/* 4) مهاجرت golden dataset از فایل رمزنگاری‌شده با checksum */
const srcCopy = path.join(TMP, "golden-encrypted.karyar");
fs.copyFileSync(path.join(ROOT, "tests", "fixtures", "golden-encrypted.karyar"), srcCopy);
const dbPath = path.join(TMP, "golden.db");
const rep = await migrateLegacy(srcCopy, PASS, dbPath);
ok("مهاجرت موفق بود", rep.ok === true, rep);
ok("پشتیبان پیش از مهاجرت ساخته شد", fs.existsSync(rep.backup), rep.backup);
ok("تعداد رکوردها حفظ شد", rep.records === 206, rep.records);
const gdb = openDb(dbPath);
const dst = readCollections(gdb);
let allMatch = true, mismatched = [];
for (const c of Object.keys(GOLDEN.counts)) {
  const arr = dst[c] || [];
  if (arr.length !== GOLDEN.counts[c] || (arr.length && sha256(JSON.stringify(arr)) !== GOLDEN.checksums[c])) { allMatch = false; mismatched.push(c); }
}
ok("checksum هر ۴۷ collection با golden برابر است", allMatch, mismatched.slice(0, 5));
const typed = gdb.prepare("SELECT (SELECT COUNT(*) FROM projects) AS p, (SELECT COUNT(*) FROM tasks) AS t, (SELECT COUNT(*) FROM invoices) AS i, (SELECT COUNT(*) FROM transactions) AS tx").get();
ok("جداول تایپ‌دار پر شدند", typed.p === GOLDEN.counts.projects && typed.t === GOLDEN.counts.tasks && typed.i === GOLDEN.counts.invoices && typed.tx === GOLDEN.counts.transactions, typed);
gdb.close();

/* 5) rollback در خطا (دادهٔ ناسازگار با CHECK) */
const badFile = path.join(TMP, "bad.karyar.json");
fs.writeFileSync(badFile, JSON.stringify({ magic: "KARYAR-DATA", v: 1, data: { projects: [{ id: "p1", title: "x", stage: "BAD" }], tasks: [] } }), "utf8");
let badErr = "";
try { await migrateLegacy(badFile, "x", path.join(TMP, "bad.db")); } catch (e) { badErr = e.message; }
ok("مهاجرت ناسازگار خطا می‌دهد", /rolled back|failed/i.test(badErr), badErr);
ok("در rollback فایل DB باقی نمی‌ماند", !fs.existsSync(path.join(TMP, "bad.db")), fs.readdirSync(TMP));
let wrongPw = "";
try { await migrateLegacy(path.join(TMP, "golden-encrypted.karyar"), "wrong-pass", path.join(TMP, "w.db")); } catch (e) { wrongPw = e.message; }
ok("رمز اشتباه فایل قدیمی رد می‌شود", wrongPw.length > 0 && !fs.existsSync(path.join(TMP, "w.db")), wrongPw);

/* 6) پشتیبان نسخه‌دار رمزنگاری‌شده + بازیابی */
const bk = path.join(TMP, "backup.karyar-db");
backupDb(dbPath, bk, "backup-pass-1234");
const bkJson = JSON.parse(fs.readFileSync(bk, "utf8"));
ok("فرمت پشتیبان نسخه ۲ است", bkJson.magic === "KARYAR-DB-BACKUP" && bkJson.v === 2, bkJson.v);
let restoreErr = "";
try { restoreDb(bk, path.join(TMP, "r_bad.db"), "wrong"); } catch (e) { restoreErr = e.message; }
ok("بازیابی با رمز اشتباه رد می‌شود", restoreErr.length > 0);
const rdbPath = path.join(TMP, "restored.db");
const rr = restoreDb(bk, rdbPath, "backup-pass-1234");
ok("بازیابی موفق بود", rr.ok === true, rr);
const rdb = openDb(rdbPath);
const rc = checksums(rdb);
ok("checksum پس از بازیابی با golden برابر است", Object.keys(GOLDEN.checksums).every((c) => rc[c] === GOLDEN.checksums[c] || (GOLDEN.counts[c] === 0 && !rc[c])));
rdb.close();

/* 7) کارایی ۱۰۰٬۰۰۰ رکورد */
const perf = perfTest();
const times = Object.values(perf).map((x) => x.ms);
ok("همهٔ کوئری‌های اصلی زیر ۲۰۰ میلی‌ثانیه", times.every((ms) => ms < 200), perf);
ok("نتایج صفحه‌بندی برگشتند", perf.tasks_project_page.rows === 50 && perf.transactions_page.rows === 50 && perf.tasks_count_project.rows === 1, perf);

/* 8) importData با آرایهٔ مقادیر ساده (tags) */
const tdb = openDb(path.join(TMP, "t.db"));
migrate(tdb);
importData(tdb, { tags: ["a", "b"], projects: [{ id: "p1", title: "t", stage: "s1" }] });
ok("آرایهٔ رشته‌ای (tags) حفظ می‌شود", JSON.stringify(readCollections(tdb).tags) === JSON.stringify(["a", "b"]));
tdb.close();

console.log(`\n  ✅ موفق: ${pass}   ❌ ناموفق: ${fail}`);
try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* ignore */ }
process.exit(fail ? 1 : 0);
