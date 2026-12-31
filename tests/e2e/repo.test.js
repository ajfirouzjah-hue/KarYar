/* ==========================================================================
   فاز ۴ — تست e2e لایهٔ Repository (K.repo) در مرورگر واقعی
   صفحه‌بندی، UUID v7، کنترل هم‌زمانی خوش‌بینانه (version)، حذف نرم، تراکنش
   اجرا: node tests/e2e/repo.test.js
   ========================================================================== */
const path = require("path");
const { chromium } = require("playwright-core");

const ROOT = path.resolve(__dirname, "../..");
const FILE = "file:///" + path.join(ROOT, "dist", "KarYar.html").replace(/\\/g, "/");
const CHROME = process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; }
  else { fail++; console.log("  ❌ " + name + (extra !== undefined ? "  → " + JSON.stringify(extra) : "")); }
};

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--allow-file-access-from-files"] });
  const page = await browser.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.goto(FILE, { waitUntil: "load" });
  await page.evaluate(async () => {
    await window.K.store.create("repo-fixture-pass-1234", { seed: true });
    window.K.boot();
  });
  await page.waitForTimeout(350);

  const r = await page.evaluate(async () => {
    const K = window.K;
    const R = K.repo;
    const out = {};

    /* UUID v7 */
    const u = K.pure.ids.uuidv7();
    out.uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(u);

    /* insert: شناسهٔ uuidv7 + version 1 */
    const created = R.insert("tasks", { title: "کار تست ریپو", done: false, prio: "high" });
    out.createdId = created.id;
    out.createdVersion = created.version;

    /* list با صفحه‌بندی */
    const p1 = R.list("tasks", { page: 1, pageSize: 3, sort: "title", dir: "asc" });
    const p2 = R.list("tasks", { page: 2, pageSize: 3, sort: "title", dir: "asc" });
    out.page1 = p1.items.length;
    out.total = p1.total;
    out.pages = p1.pages;
    out.p2diff = p1.items[0].id !== p2.items[0].id;

    /* filter + q */
    out.filtered = R.list("tasks", { filter: (x) => x.title === "کار تست ریپو" }).total;
    out.q = R.list("tasks", { q: "تست ریپو" }).total;

    /* update خوش‌بینانه */
    const upd = R.update("tasks", created.id, { title: "کار ویرایش‌شده" }, 1);
    out.updVersion = upd && upd.version;
    let conflict = "";
    try { R.update("tasks", created.id, { title: "تلاش دوم" }, 1); } catch (e) { conflict = e.code || e.message; }
    out.conflict = conflict;

    /* حذف نرم + بازیابی */
    const removed = R.remove("tasks", created.id);
    const inTrash = K.store.trashItems().some((t) => t.rec.id === created.id && t.deleted_at);
    const restored = R.restore("tasks", created.id);
    const back = !!R.get("tasks", created.id);
    out.soft = removed && inTrash && restored && back;

    /* تراکنش: خطا → بازگشت داده */
    const before = K.store.col("tasks").length;
    let threw = false;
    try {
      R.transaction(() => {
        R.insert("tasks", { title: "داخل تراکنش" });
        R.insert("tasks", { title: "دوم" });
        throw new Error("boom");
      });
    } catch (e) { threw = e.message === "boom"; }
    out.txRollback = threw && K.store.col("tasks").length === before;

    /* تراکنش موفق */
    const n = R.transaction(() => { R.insert("tasks", { title: "تراکنش موفق" }); return K.store.col("tasks").length; });
    out.txOk = n === before + 1;

    /* health */
    out.health = R.health();

    return out;
  });

  console.log("\n=== فاز ۴: Repository (K.repo) ===");
  ok("UUID v7 معتبر است", r.uuid);
  ok("insert شناسهٔ uuidv7 می‌سازد", /^[0-9a-f-]{36}$/.test(r.createdId), r.createdId);
  ok("insert نسخهٔ ۱ می‌دهد", r.createdVersion === 1, r.createdVersion);
  ok("صفحه‌بندی درست است", r.page1 === 3 && r.total >= 7 && r.pages >= 3, [r.page1, r.total, r.pages]);
  ok("صفحه‌های بعدی متفاوت‌اند", r.p2diff);
  ok("فیلتر کار می‌کند", r.filtered === 1, r.filtered);
  ok("جست‌وجوی q کار می‌کند", r.q === 1, r.q);
  ok("update نسخه را افزایش می‌دهد", r.updVersion === 2, r.updVersion);
  ok("کنترل هم‌زمانی خوش‌بینانه conflict می‌دهد", r.conflict === "conflict", r.conflict);
  ok("حذف نرم + deleted_at + بازیابی", r.soft === true);
  ok("تراکنش خطادار داده را برمی‌گرداند", r.txRollback === true);
  ok("تراکنش موفق ذخیره می‌کند", r.txOk === true);
  ok("health تعداد بررسی‌ها را برمی‌گرداند", r.health.checks >= 10, r.health);
  ok("بدون خطای صفحه", errs.length === 0, errs.slice(0, 2));

  console.log(`\n  ✅ موفق: ${pass}   ❌ ناموفق: ${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
