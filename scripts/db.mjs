#!/usr/bin/env node
/* ==========================================================================
   فاز ۴ — لایهٔ پایگاه دادهٔ SQLite (Node 22 · node:sqlite · بدون وابستگی خارجی)
   - migrations پیشرو (forward-only) با جدول schema_migrations
   - UUID v7 (زمان‌مرتب)
   - import دادهٔ ۴۷ مجموعه به records + جداول تایپ‌دار در یک تراکنش
   - مهاجرت از فایل قدیمی رمزنگاری‌شدهٔ کاریار (.karyar) با پشتیبان و checksum
   - پشتیبان رمزنگاری‌شدهٔ نسخه‌دار (v2) + بازیابی
   - سنجش کارایی ۱۰۰٬۰۰۰ رکورد
   Usage: node scripts/db.mjs <migrate|migrate-legacy|backup|restore|perf|info> ...
   ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIG_DIR = path.join(ROOT, "db", "migrations");

/* ------------------------------- UUID v7 -------------------------------- */
export function uuidv7(now) {
  const ms = now == null ? Date.now() : now;
  const b = crypto.randomBytes(16);
  b[0] = Math.floor(ms / 2 ** 40) & 0xff;
  b[1] = Math.floor(ms / 2 ** 32) & 0xff;
  b[2] = Math.floor(ms / 2 ** 24) & 0xff;
  b[3] = Math.floor(ms / 2 ** 16) & 0xff;
  b[4] = Math.floor(ms / 2 ** 8) & 0xff;
  b[5] = ms & 0xff;
  b[6] = (b[6] & 0x0f) | 0x70; // version 7
  b[8] = (b[8] & 0x3f) | 0x80; // variant RFC 4122
  const h = b.toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/* ------------------------------ open + WAL ------------------------------- */
export function openDb(file) {
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA synchronous = NORMAL;");
  return db;
}

/* --------------------------- migrations (forward) ------------------------ */
export function migrate(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL)`);
  const done = new Set(db.prepare("SELECT version FROM schema_migrations").all().map((r) => r.version));
  const files = fs.existsSync(MIG_DIR) ? fs.readdirSync(MIG_DIR).filter((f) => /^\d+_.+\.sql$/.test(f)).sort() : [];
  const applied = [];
  for (const f of files) {
    const version = parseInt(f.split("_")[0], 10);
    if (done.has(version)) continue;
    const sql = fs.readFileSync(path.join(MIG_DIR, f), "utf8");
    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec(sql);
      db.prepare("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)").run(version, f, new Date().toISOString());
      db.exec("COMMIT");
      applied.push(f);
    } catch (e) {
      db.exec("ROLLBACK");
      throw new Error("migration failed: " + f + " — " + e.message);
    }
  }
  return applied;
}

/* ----------------------------- checksums -------------------------------- */
export const sha256 = (s) => crypto.createHash("sha256").update(s, "utf8").digest("hex");

/* --------------------------- import collections -------------------------- */
const TYPED = {
  companies: (r, o) => o.prepare("INSERT OR REPLACE INTO companies (id,name,field,phone,site,created_at,updated_at,deleted_at,version) VALUES (?,?,?,?,?,?,?,?,?)")
    .run(r.id, r.name || "(بی‌نام)", r.field || null, r.phone || null, r.site || null, r.createdAt || null, r.updatedAt || null, r.deletedAt || null, Number(r.version) || 1),
  contacts: (r, o) => o.prepare("INSERT OR REPLACE INTO contacts (id,name,company_id,role,phone,email,created_at,updated_at,deleted_at,version) VALUES (?,?,?,?,?,?,?,?,?,?)")
    .run(r.id, r.name || "(بی‌نام)", r.companyId || null, r.role || null, r.phone || null, r.email || null, r.createdAt || null, r.updatedAt || null, r.deletedAt || null, Number(r.version) || 1),
  projects: (r, o) => o.prepare("INSERT OR REPLACE INTO projects (id,title,category,stage,priority,client_id,company_id,price,paid,start_date,deadline,progress,created_at,updated_at,deleted_at,version) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .run(r.id, r.title || "(بی‌عنوان)", r.category || null, r.stage || "s1", r.priority || null, r.clientId || null, r.companyId || null, Number(r.price) || 0, Number(r.paid) || 0, r.start || null, r.deadline || null, Math.max(0, Math.min(100, Number(r.progress) || 0)), r.createdAt || null, r.updatedAt || null, r.deletedAt || null, Number(r.version) || 1),
  tasks: (r, o) => o.prepare("INSERT OR REPLACE INTO tasks (id,title,project_id,done,due,prio,created_at,updated_at,deleted_at,version) VALUES (?,?,?,?,?,?,?,?,?,?)")
    .run(r.id, r.title || "(بی‌عنوان)", r.projectId || null, r.done ? 1 : 0, r.due || null, r.prio || null, r.createdAt || null, r.updatedAt || null, r.deletedAt || null, Number(r.version) || 1),
  invoices: (r, o) => {
    const items = Array.isArray(r.items) ? r.items : [];
    const sub = items.reduce((s, it) => s + (Number(it.q == null ? 1 : it.q) || 0) * (Number(it.p) || 0), 0);
    const total = sub - (Number(r.discount) || 0) + (Number(r.tax) || 0);
    return o.prepare("INSERT OR REPLACE INTO invoices (id,no,project_id,contact_id,status,due,total,paid,created_at,updated_at,deleted_at,version) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
      .run(r.id, r.no || null, r.projectId || null, r.contactId || null, r.status || "unpaid", r.due || null, total, Number(r.paid) || 0, r.createdAt || null, r.updatedAt || null, r.deletedAt || null, Number(r.version) || 1);
  },
  transactions: (r, o) => o.prepare("INSERT OR REPLACE INTO transactions (id,kind,amount,date,cat,project_id,created_at,updated_at,deleted_at,version) VALUES (?,?,?,?,?,?,?,?,?,?)")
    .run(r.id, r.kind === "out" ? "out" : "in", Number(r.amount) || 0, r.date || null, r.cat || null, r.projectId || null, r.createdAt || null, r.updatedAt || null, r.deletedAt || null, Number(r.version) || 1),
  timeLogs: (r, o) => o.prepare("INSERT OR REPLACE INTO time_logs (id,project_id,task_id,start,end,mins,created_at,updated_at,deleted_at,version) VALUES (?,?,?,?,?,?,?,?,?,?)")
    .run(r.id, r.projectId || null, r.taskId || null, r.start || null, r.end || null, Number(r.mins) || 0, r.createdAt || null, r.updatedAt || null, r.deletedAt || null, Number(r.version) || 1),
  events: (r, o) => o.prepare("INSERT OR REPLACE INTO events (id,title,date,created_at,updated_at,deleted_at,version) VALUES (?,?,?,?,?,?,?)")
    .run(r.id, r.title || "(بی‌عنوان)", r.date || null, r.createdAt || null, r.updatedAt || null, r.deletedAt || null, Number(r.version) || 1),
  jobs: (r, o) => o.prepare("INSERT OR REPLACE INTO jobs (id,no,customer,status,total,paid,received,due,created_at,updated_at,deleted_at,version) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
    .run(r.id, r.no || null, r.customer || null, r.status || "received", Number(r.total) || 0, Number(r.paid) || 0, r.received || null, r.due || null, r.createdAt || null, r.updatedAt || null, r.deletedAt || null, Number(r.version) || 1)
};

export function importData(db, data) {
  const cols = Object.keys(data || {}).filter((k) => Array.isArray(data[k]));
  const insRec = db.prepare("INSERT OR REPLACE INTO records (collection,id,seq,data,created_at,updated_at,deleted_at,version) VALUES (?,?,?,?,?,?,?,?)");
  const insKv = db.prepare("INSERT OR REPLACE INTO kv (key,value,updated_at) VALUES (?,?,?)");
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const k of Object.keys(data || {})) {
      if (!Array.isArray(data[k])) insKv.run(k, JSON.stringify(data[k]), new Date().toISOString());
    }
    for (const c of cols) {
      data[c].forEach((r, i) => {
        if (r && typeof r === "object") {
          insRec.run(c, String(r.id || uuidv7()), i, JSON.stringify(r), r.createdAt || null, r.updatedAt || null, r.deletedAt || null, Number(r.version) || 1);
        } else if (typeof r === "string" || typeof r === "number" || typeof r === "boolean") {
          /* مقادیر ساده (مثل مجموعهٔ tags) هم بی‌اتلاف نگه داشته می‌شوند */
          insRec.run(c, "v:" + i, i, JSON.stringify(r), null, null, null, 1);
        }
      });
    }
    /* جداول تایپ‌دار: ابتدا والدها (شرکت/مخاطب) سپس فرزندان برای ارضای FK */
    const order = ["companies", "contacts", "projects", "tasks", "invoices", "transactions", "timeLogs", "events", "jobs"];
    for (const c of order) {
      const fn = TYPED[c];
      if (!fn || !Array.isArray(data[c])) continue;
      /* رکوردهایی که ارجاع‌شان به والد ناموجود است، ارجاع را null می‌کنیم تا FK نشکند */
      const ids = { contacts: new Set((data.contacts || []).map((x) => x.id)), companies: new Set((data.companies || []).map((x) => x.id)), projects: new Set((data.projects || []).map((x) => x.id)), tasks: new Set((data.tasks || []).map((x) => x.id)) };
      for (const r of data[c]) {
        if (!r || typeof r !== "object") continue;
        const x = Object.assign({}, r);
        if (x.companyId && ids.companies && !ids.companies.has(x.companyId)) x.companyId = null;
        if (x.clientId && ids.contacts && !ids.contacts.has(x.clientId)) x.clientId = null;
        if (x.projectId && ids.projects && !ids.projects.has(x.projectId)) x.projectId = null;
        if (x.taskId && ids.tasks && !ids.tasks.has(x.taskId)) x.taskId = null;
        if (x.contactId && ids.contacts && !ids.contacts.has(x.contactId)) x.contactId = null;
        fn(x, db);
      }
    }
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  return cols.length;
}

/* -------------------- read back collections for checksum ----------------- */
export function readCollections(db) {
  const rows = db.prepare("SELECT collection, data FROM records ORDER BY collection, seq").all();
  const out = {};
  for (const r of rows) { (out[r.collection] = out[r.collection] || []).push(JSON.parse(r.data)); }
  return out;
}

export function checksums(db) {
  const cols = readCollections(db);
  const out = {};
  for (const c of Object.keys(cols).sort()) out[c] = sha256(JSON.stringify(cols[c]));
  return out;
}

/* --------------------- decrypt legacy .karyar payload -------------------- */
export async function decryptLegacy(payload, password) {
  const { webcrypto } = crypto;
  const subtle = webcrypto.subtle;
  const b64 = (s) => Uint8Array.from(Buffer.from(s, "base64"));
  const te = new TextEncoder();
  const v = payload.vault;
  if (!v || !v.salt || !v.wrap || !payload.data) throw new Error("bad-legacy-file");
  const base = await subtle.importKey("raw", te.encode(password), "PBKDF2", false, ["deriveKey"]);
  const kek = await subtle.deriveKey({ name: "PBKDF2", salt: b64(v.salt), iterations: v.iter || 310000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["unwrapKey", "decrypt"]);
  const raw = await subtle.decrypt({ name: "AES-GCM", iv: b64(v.wrap.iv) }, kek, b64(v.wrap.ct));
  const dek = await subtle.importKey("raw", raw, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  const pt = await subtle.decrypt({ name: "AES-GCM", iv: b64(payload.data.iv) }, dek, b64(payload.data.ct));
  return JSON.parse(new TextDecoder().decode(pt));
}

/* ----------------------- migrate legacy file → sqlite -------------------- */
export async function migrateLegacy(file, password, dbFile) {
  const raw = fs.readFileSync(file, "utf8");
  let data;
  const parsed = JSON.parse(raw);
  if (parsed && parsed.vault && parsed.data) {
    data = await decryptLegacy(parsed, password);
  } else if (parsed && parsed.magic === "KARYAR-DATA" && parsed.data) {
    data = parsed.data;
  } else if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    data = parsed;
  } else throw new Error("unsupported-file");

  /* پشتیبان کامل پیش از مهاجرت */
  const backupFile = file + ".pre-migration.bak";
  if (!fs.existsSync(backupFile)) fs.copyFileSync(file, backupFile);

  const srcCounts = {};
  const srcChecks = {};
  for (const k of Object.keys(data).filter((x) => Array.isArray(data[x])).sort()) {
    srcCounts[k] = data[k].length;
    srcChecks[k] = sha256(JSON.stringify(data[k]));
  }

  if (fs.existsSync(dbFile)) fs.rmSync(dbFile);
  const db = openDb(dbFile);
  let dstChecks, dstCols;
  try {
    migrate(db);
    importData(db, data);
    dstChecks = checksums(db);
    dstCols = readCollections(db);
  } catch (e) {
    db.close();
    for (const suffix of ["", "-wal", "-shm"]) { try { fs.rmSync(dbFile + suffix, { force: true }); } catch (x) { /* ignore */ } }
    throw new Error("migration failed (rolled back): " + (e && e.message || e));
  }

  const problems = [];
  for (const k of Object.keys(srcCounts)) {
    const arr = dstCols[k] || [];
    const n = arr.length;
    if (n !== srcCounts[k]) problems.push(`${k}: count ${n} != ${srcCounts[k]}`);
    else if ((dstChecks[k] || sha256("[]")) !== srcChecks[k]) problems.push(`${k}: checksum mismatch`);
  }
  if (problems.length) {
    db.close();
    for (const suffix of ["", "-wal", "-shm"]) { try { fs.rmSync(dbFile + suffix, { force: true }); } catch (x) { /* ignore */ } }
    throw new Error("migration mismatch (rolled back): " + problems.slice(0, 5).join("; "));
  }
  const report = { ok: true, backup: backupFile, collections: Object.keys(srcCounts).length, records: Object.values(srcCounts).reduce((a, b) => a + b, 0), db: dbFile };
  db.close();
  return report;
}

/* ------------------------- backup (versioned, encrypted) ----------------- */
export function backupDb(dbFile, outFile, password) {
  const db = openDb(dbFile);
  const dump = { kv: {}, collections: readCollections(db) };
  for (const r of db.prepare("SELECT key, value FROM kv").all()) dump.kv[r.key] = JSON.parse(r.value);
  db.close();
  const salt = crypto.randomBytes(16), iv1 = crypto.randomBytes(12), iv2 = crypto.randomBytes(12);
  const kek = crypto.pbkdf2Sync(password, salt, 310000, 32, "sha256");
  const dek = crypto.randomBytes(32);
  const c1 = crypto.createCipheriv("aes-256-gcm", kek, iv1); const wrapped = Buffer.concat([c1.update(dek), c1.final(), c1.getAuthTag()]);
  const c2 = crypto.createCipheriv("aes-256-gcm", dek, iv2); const ct = Buffer.concat([c2.update(JSON.stringify(dump), "utf8"), c2.final(), c2.getAuthTag()]);
  const payload = { magic: "KARYAR-DB-BACKUP", v: 2, at: new Date().toISOString(), iter: 310000, salt: salt.toString("base64"), wrap: { iv: iv1.toString("base64"), ct: wrapped.toString("base64") }, data: { iv: iv2.toString("base64"), ct: ct.toString("base64") } };
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(payload), "utf8");
  return outFile;
}

export function restoreDb(backupFile, dbFile, password) {
  const p = JSON.parse(fs.readFileSync(backupFile, "utf8"));
  if (p.magic !== "KARYAR-DB-BACKUP" || p.v !== 2) throw new Error("unsupported-backup");
  const salt = Buffer.from(p.salt, "base64");
  const kek = crypto.pbkdf2Sync(password, salt, p.iter || 310000, 32, "sha256");
  const d1 = crypto.createDecipheriv("aes-256-gcm", kek, Buffer.from(p.wrap.iv, "base64"));
  d1.setAuthTag(Buffer.from(p.wrap.ct, "base64").subarray(-16));
  const dek = Buffer.concat([d1.update(Buffer.from(p.wrap.ct, "base64").subarray(0, -16)), d1.final()]);
  const d2 = crypto.createDecipheriv("aes-256-gcm", dek, Buffer.from(p.data.iv, "base64"));
  d2.setAuthTag(Buffer.from(p.data.ct, "base64").subarray(-16));
  const json = Buffer.concat([d2.update(Buffer.from(p.data.ct, "base64").subarray(0, -16)), d2.final()]).toString("utf8");
  const dump = JSON.parse(json);
  if (fs.existsSync(dbFile)) fs.rmSync(dbFile);
  const db = openDb(dbFile);
  migrate(db);
  importData(db, dump.collections);
  for (const k of Object.keys(dump.kv || {})) db.prepare("INSERT OR REPLACE INTO kv (key,value,updated_at) VALUES (?,?,?)").run(k, JSON.stringify(dump.kv[k]), new Date().toISOString());
  db.close();
  return { ok: true, db: dbFile, collections: Object.keys(dump.collections).length };
}

/* ----------------------------- perf: 100k -------------------------------- */
export function perfTest() {
  const db = openDb(":memory:");
  migrate(db);
  const N = 100000;
  const now = Date.now();
  const pid = db.prepare("INSERT INTO projects (id,title,stage,progress) VALUES (?,?,?,?)");
  const tin = db.prepare("INSERT INTO tasks (id,title,project_id,done,due,prio) VALUES (?,?,?,?,?,?)");
  const txn = db.prepare("INSERT INTO transactions (id,kind,amount,date) VALUES (?,?,?,?)");
  db.exec("BEGIN IMMEDIATE");
  const pids = [];
  for (let i = 0; i < 200; i++) { const id = uuidv7(now + i); pids.push(id); pid.run(id, "پروژه " + i, "s" + ((i % 8) + 1), i % 100); }
  for (let i = 0; i < N; i++) tin.run(uuidv7(now + i), "کار " + i, pids[i % pids.length], i % 2, "2026-01-" + String((i % 28) + 1).padStart(2, "0"), ["low", "med", "high"][i % 3]);
  for (let i = 0; i < 20000; i++) txn.run(uuidv7(now + i), i % 2 ? "in" : "out", (i % 1000) * 1000, "2026-01-" + String((i % 28) + 1).padStart(2, "0"));
  db.exec("COMMIT");
  const q = (sql, ...a) => { const t0 = performance.now(); const r = db.prepare(sql).all(...a); return { ms: +(performance.now() - t0).toFixed(2), rows: r.length }; };
  const res = {
    tasks_project_page: q("SELECT * FROM tasks WHERE project_id = ? AND deleted_at IS NULL ORDER BY due LIMIT 50", pids[0]),
    tasks_due_open: q("SELECT * FROM tasks WHERE done = 0 AND deleted_at IS NULL ORDER BY due LIMIT 50"),
    tasks_count_project: q("SELECT COUNT(*) AS n FROM tasks WHERE project_id = ? AND deleted_at IS NULL", pids[0]),
    transactions_page: q("SELECT * FROM transactions WHERE deleted_at IS NULL ORDER BY date DESC LIMIT 50"),
    projects_deadline: q("SELECT * FROM projects WHERE deleted_at IS NULL ORDER BY deadline LIMIT 50")
  };
  db.close();
  return res;
}

/* --------------------------------- CLI ----------------------------------- */
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const [cmd, ...args] = process.argv.slice(2);
  try {
    if (cmd === "migrate") {
      const db = openDb(args[0] || path.join(ROOT, "dist", "karyar.db"));
      const a = migrate(db); db.close();
      console.log("✓ migrations applied:", a.length ? a.join(", ") : "(already up to date)");
    } else if (cmd === "migrate-legacy") {
      const r = await migrateLegacy(args[0], args[1], args[2] || path.join(ROOT, "dist", "karyar.db"));
      console.log("✓ migrated:", JSON.stringify(r));
    } else if (cmd === "backup") {
      console.log("✓ backup:", backupDb(args[0], args[1], args[2]));
    } else if (cmd === "restore") {
      console.log("✓ restore:", JSON.stringify(restoreDb(args[0], args[1], args[2])));
    } else if (cmd === "perf") {
      console.log(JSON.stringify(perfTest(), null, 2));
    } else {
      console.log("usage: node scripts/db.mjs <migrate|migrate-legacy|backup|restore|perf> ...");
    }
  } catch (e) {
    console.error("✗ " + (e && e.message || e));
    process.exit(1);
  }
}
