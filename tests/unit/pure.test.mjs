#!/usr/bin/env node
/* ==========================================================================
   فاز ۲ بند ۵ — تست واحد منطق خالص (K.pure) در برابر golden dataset
   مقایسهٔ خروجی توابع خالص با مقادیر مرجع و با لایهٔ سازگار K.* .
   Usage: node tests/unit/pure.test.mjs
   ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const HTML = path.join(ROOT, "dist", "KarYar.html");
const GOLDEN = JSON.parse(fs.readFileSync(path.join(ROOT, "tests", "fixtures", "golden-dataset.json"), "utf8"));
const FILE = "file:///" + HTML.replace(/\\/g, "/");
const CHROME = process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; }
  else { fail++; console.log("  ❌ " + name + (extra !== undefined ? "  → " + JSON.stringify(extra) : "")); }
};

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--allow-file-access-from-files"] });
const page = await browser.newPage();
await page.goto(FILE, { waitUntil: "load" });
await page.waitForTimeout(250);

const R = await page.evaluate((gold) => {
  const P = window.K.pure, K = window.K, d = gold.data;
  const out = {};

  /* --- numbers --- */
  out.fa = P.numbers.fa("1234567890");
  out.en = P.numbers.en("۱۲۳۴۵۶۷۸۹۰");
  out.sep = P.numbers.sep(-1234567);
  out.money = P.numbers.money(15000000);
  out.moneyNoCur = P.numbers.money(15000000, false);
  out.moneyShort = [P.numbers.moneyShort(2500), P.numbers.moneyShort(3500000), P.numbers.moneyShort(2200000000)];
  out.num = P.numbers.num(12.345, 1);
  out.pct = P.numbers.pct(3, 4);
  out.clamp = P.numbers.clamp(9, 1, 5);
  out.sum = P.numbers.sum([1, 2, 3], (x) => x * 2);

  /* --- dates: round-trip toJ/toG on golden dataset date strings --- */
  const dates = [];
  ["transactions", "invoices", "projects", "tasks", "events"].forEach((c) => {
    (d[c] || []).forEach((r) => {
      ["date", "due", "start", "deadline"].forEach((k) => {
        if (typeof r[k] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r[k])) dates.push(r[k]);
      });
    });
  });
  const uniq = Array.from(new Set(dates));
  out.dateCount = uniq.length;
  out.dateRoundTripOk = uniq.every((iso) => {
    const [y, m, day] = iso.split("-").map(Number);
    const j = P.dates.toJ(new Date(y, m - 1, day));
    const g = P.dates.toG(j.jy, j.jm, j.jd);
    return P.dates.fmtG(g) === iso;
  });
  out.fmtJ20260101 = P.dates.fmtJ(new Date(2026, 0, 1), "long");
  out.fmtG = P.dates.fmtG(new Date(2026, 0, 1));
  out.jKey = P.dates.jKey(new Date(2026, 0, 1));
  out.parseJOk = P.dates.fmtG(P.dates.parseJ(out.jKey)) === "2026-01-01";
  out.toH = P.dates.toH(new Date(2026, 0, 1));
  out.addDays = P.dates.fmtG(P.dates.addDays(new Date(2026, 0, 1), 31));
  out.daysLeft = P.dates.daysLeft("2026-01-10", new Date(2026, 0, 1));
  out.deadline = P.dates.deadlineLabel("2026-01-02", new Date(2026, 0, 1));

  /* --- finance on golden dataset --- */
  out.inv0 = P.finance.invoiceBalance((d.invoices || [])[0] || {});
  out.invTotal = P.finance.invoiceTotal([{ q: 2, p: 1000 }], 500, 100);
  out.pnl = P.finance.pnl(d.transactions || []);
  out.pnlExpected = (d.transactions || []).reduce((a, t) => {
    if (t.kind === "in") a.income += t.amount; else if (t.kind === "out") a.expense += t.amount;
    return a;
  }, { income: 0, expense: 0 });

  /* --- ideas --- */
  out.ideaHigh = P.ideas.score({ impact: 5, fit: 5, effort: 1 });
  out.ideaMid = P.ideas.score({ impact: 3, fit: 3, effort: 3 });

  /* --- pricing --- */
  out.price = P.pricing.calc({
    rows: [{ h: 10, rate: 500000 }], complexity: 1, overhead: 15, profit: 30, tax: 9
  });

  /* --- ICS --- */
  out.icsEsc = P.ics.esc("a;b,c\\d\ne");
  out.icsFold = P.ics.fold("SUMMARY:" + "ا".repeat(60));
  out.icsDtDate = P.ics.dtDate("2026-01-01");
  out.icsDtTime = P.ics.dtTime("2026-01-01", "17:30");
  out.icsStamp = P.ics.stampUTC(new Date(Date.UTC(2026, 0, 1, 12, 30, 0)));

  /* --- single source of truth: K.* === K.pure.* --- */
  out.aliases = {
    fa: K.fa === P.numbers.fa, en: K.en === P.numbers.en, sep: K.sep === P.numbers.sep,
    money: K.money === P.numbers.money, fmtJ: K.fmtJ === P.dates.fmtJ,
    toJ: K.toJ === P.dates.toJ, toG: K.toG === P.dates.toG,
    ideasScore: K.ideas.score === P.ideas.score, pricingCalc: K.pricing.calc === P.pricing.calc
  };
  return out;
}, GOLDEN);

console.log("\n=== فاز ۲: منطق خالص (K.pure) ===");
ok("fa digits", R.fa === "۱۲۳۴۵۶۷۸۹۰", R.fa);
ok("en digits", R.en === "1234567890", R.en);
ok("sep منفی", R.sep === "-1,234,567", R.sep);
ok("money با واحد", R.money === "۱۵,۰۰۰,۰۰۰ تومان", R.money);
ok("money بدون واحد", R.moneyNoCur === "۱۵,۰۰۰,۰۰۰", R.moneyNoCur);
ok("moneyShort", JSON.stringify(R.moneyShort) === JSON.stringify(["۳ هزار", "۳.۵ میلیون", "۲.۲ میلیارد"]), R.moneyShort);
ok("num", R.num === "۱۲.۳", R.num);
ok("pct", R.pct === 75, R.pct);
ok("clamp", R.clamp === 5, R.clamp);
ok("sum", R.sum === 12, R.sum);
ok(`round-trip Jalali/Gregorian روی ${R.dateCount} تاریخ golden`, R.dateCount > 20 && R.dateRoundTripOk);
ok("fmtJ(long)", R.fmtJ20260101 === "۱۱ دی ۱۴۰۴", R.fmtJ20260101);
ok("fmtG", R.fmtG === "2026-01-01", R.fmtG);
ok("jKey", R.jKey === "1404/10/11", R.jKey);
ok("parseJ", R.parseJOk);
ok("toH (قمری)", R.toH && R.toH.hy > 1400, R.toH);
ok("addDays", R.addDays === "2026-02-01", R.addDays);
ok("daysLeft", R.daysLeft === 9, R.daysLeft);
ok("deadlineLabel", R.deadline.t === "فردا" && R.deadline.c === "b-warn", R.deadline);
ok("invoiceTotal", R.invTotal.total === 1600 && R.invTotal.sub === 2000, R.invTotal);
ok("invoiceBalance golden", R.inv0.due >= 0 && R.inv0.total >= R.inv0.paid, R.inv0);
ok("pnl golden matches aggregation", R.pnl.income === R.pnlExpected.income && R.pnl.expense === R.pnlExpected.expense, R.pnl);
ok("ideasScore بالا", R.ideaHigh.raw === 23 && R.ideaHigh.pct === 100, R.ideaHigh);
ok("ideasScore میانه", R.ideaMid.raw === 9 && R.ideaMid.pct === 54, R.ideaMid);
ok("pricing.calc", R.price.hours === 10 && R.price.base === 5000000 && Math.abs(R.price.final - 8147750) < 1, R.price);
ok("ics.esc", R.icsEsc === "a\\;b\\,c\\\\d\\ne", R.icsEsc);
ok("ics.fold (RFC 5545)", R.icsFold.includes("\r\n "), R.icsFold.slice(0, 80));
ok("ics.dtDate", R.icsDtDate === "20260101", R.icsDtDate);
ok("ics.dtTime", R.icsDtTime === "20260101T173000", R.icsDtTime);
ok("ics.stampUTC", R.icsStamp === "20260101T123000Z", R.icsStamp);
ok("منبع واحد حقیقت: تمام K.* به K.pure واگذار شد", Object.values(R.aliases).every(Boolean), R.aliases);

console.log(`\n  ✅ موفق: ${pass}   ❌ ناموفق: ${fail}`);
await browser.close();
process.exit(fail ? 1 : 0);
