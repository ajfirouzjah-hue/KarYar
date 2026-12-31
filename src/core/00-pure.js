/* ==========================================================================
   00-pure — لایهٔ منطق خالص (فاز ۲ طرح جامع، بند ۴ و ۷)
   توابع کاملاً خالص، بدون DOM، بدون وضعیت جهانی و بدون وابستگی به K:
   اعداد و پول · تاریخ شمسی/قمری/میلادی · مالی · امتیاز ایده ·
   قیمت‌گذاری · ریسک ددلاین · ICS.
   قابل تست واحد با golden dataset و قابل انتقال به Web Worker.
   ========================================================================== */
(function (K) {
  "use strict";

  /* ------------------------------- numbers ------------------------------- */
  const FA = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  const pad = (n) => (n < 10 ? "0" : "") + n;
  const num = (v) => Number(v) || 0;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const sum = (arr, fn) => arr.reduce((s, x) => s + num(fn ? fn(x) : x), 0);

  const fa = (s) => String(s == null ? "" : s).replace(/\d/g, (d) => FA[+d]);
  const en = (s) => String(s == null ? "" : s)
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const sep = (n) => {
    const p = String(Math.round(Math.abs(n))).split("");
    let o = "";
    for (let i = 0; i < p.length; i++) { if (i && (p.length - i) % 3 === 0) o += ","; o += p[i]; }
    return (n < 0 ? "-" : "") + o;
  };
  const money = (n, cur) => {
    const v = num(n), s = fa(sep(v));
    if (cur === false) return s;
    return s + " " + (typeof cur === "string" ? cur : "تومان");
  };
  const moneyShort = (n) => {
    const v = Math.abs(num(n));
    if (v >= 1e9) return fa((v / 1e9).toFixed(1).replace(/\.0$/, "")) + " میلیارد";
    if (v >= 1e6) return fa((v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace(/\.0$/, "")) + " میلیون";
    if (v >= 1e3) return fa(Math.round(v / 1e3)) + " هزار";
    return fa(sep(v));
  };
  const fmtNum = (v, d) => fa(num(v).toFixed(d == null ? 0 : d));
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

  /* ------------------------- Jalali (Shamsi) core ------------------------ */
  /* NOTE: integer division truncates toward zero (reference jalaali algorithm). */
  const div = (a, b) => ~~(a / b), mod = (a, b) => a - ~~(a / b) * b;
  const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
  function jalCal(jy) {
    const bl = BREAKS.length, gy = jy + 621;
    let leapJ = -14, jp = BREAKS[0], jm, jump = 0, n;
    if (jy < jp || jy >= BREAKS[bl - 1]) throw new Error("سال شمسی نامعتبر: " + jy);
    for (let i = 1; i < bl; i++) { jm = BREAKS[i]; jump = jm - jp; if (jy < jm) break; leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4); jp = jm; }
    n = jy - jp;
    leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
    if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
    const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
    const march = 20 + leapJ - leapG;
    if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
    let leap = mod(mod(n + 1, 33) - 1, 4);
    if (leap === -1) leap = 4;
    return { leap: leap, gy: gy, march: march };
  }
  function g2d(gy, gm, gd) {
    let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
    return d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  }
  function d2g(jdn) {
    let j = 4 * jdn + 139361631;
    j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
    const i = div(mod(j, 1461), 4) * 5 + 308;
    const gd = div(mod(i, 153), 5) + 1;
    const gm = mod(div(i, 153), 12) + 1;
    const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
    return { gy: gy, gm: gm, gd: gd };
  }
  function j2d(jy, jm, jd) { const r = jalCal(jy); return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1; }
  function d2j(jdn) {
    const gy = d2g(jdn).gy; let jy = gy - 621;
    const r = jalCal(jy), jdn1f = g2d(gy, 3, r.march);
    let k = jdn - jdn1f, jm, jd;
    if (k >= 0) { if (k <= 185) { jm = 1 + div(k, 31); jd = mod(k, 31) + 1; return { jy: jy, jm: jm, jd: jd }; } k -= 186; }
    else { jy -= 1; k += 179; if (r.leap === 1) k += 1; }
    jm = 7 + div(k, 30); jd = mod(k, 30) + 1;
    return { jy: jy, jm: jm, jd: jd };
  }
  const jalaaliLeap = (jy) => jalCal(jy).leap === 0;
  const jMonthLen = (jy, jm) => (jm <= 6 ? 31 : jm <= 11 ? 30 : (jalCal(jy).leap === 0 ? 30 : 29));
  const toJ = (date) => d2j(g2d(date.getFullYear(), date.getMonth() + 1, date.getDate()));
  const toG = (jy, jm, jd) => { const g = d2g(j2d(jy, jm, jd)); return new Date(g.gy, g.gm - 1, g.gd); };

  const J_MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
  const J_MONTHS_S = ["فرو", "ارد", "خرد", "تیر", "مرد", "شهر", "مهر", "آبا", "آذر", "دی", "بهم", "اسف"];
  const H_MONTHS = ["محرم", "صفر", "ربیع‌الاول", "ربیع‌الثانی", "جمادی‌الاول", "جمادی‌الثانی", "رجب", "شعبان", "رمضان", "شوال", "ذی‌القعده", "ذی‌الحجه"];
  const WD = ["شنبه", "یک‌شنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنج‌شنبه", "جمعه"];
  const WD_S = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
  const G_MONTHS = ["ژانویه", "فوریه", "مارس", "آپریل", "مه", "ژوئن", "ژوئیه", "آگوست", "سپتامبر", "اکتبر", "نوامبر", "دسامبر"];

  let hFmt = null;
  try { hFmt = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC" }); } catch (e) { hFmt = null; }
  const toH = function (date) {
    if (!hFmt) return null;
    const u = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12);
    const parts = hFmt.formatToParts(new Date(u));
    const o = {};
    parts.forEach((p) => { if (p.type === "year" || p.type === "month" || p.type === "day") o[p.type] = parseInt(p.value, 10); });
    if (!o.year) return null;
    return { hy: o.year, hm: o.month, hd: o.day };
  };

  /* ---------------------------- date formatting -------------------------- */
  const dayKey = (d) => { const x = d instanceof Date ? d : new Date(d); return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate()); };
  const fromKey = (s) => { if (!s) return null; const p = String(s).split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); };
  const jKey = (d) => { const j = toJ(d instanceof Date ? d : new Date(d)); return j.jy + "/" + pad(j.jm) + "/" + pad(j.jd); };
  const parseJ = (s) => {
    const t = en(String(s || "")).replace(/[.\-\s]/g, "/").split("/").filter(Boolean);
    if (t.length < 3) return null;
    const jy = +t[0], jm = +t[1], jd = +t[2];
    if (!jy || !jm || !jd || jm > 12 || jd > 31) return null;
    try { return toG(jy, jm, Math.min(jd, jMonthLen(jy, jm))); } catch (e) { return null; }
  };
  const fmtJ = (d, style) => {
    if (!d) return "—";
    const j = toJ(d instanceof Date ? d : new Date(d));
    if (style === "long") return fa(j.jd) + " " + J_MONTHS[j.jm - 1] + " " + fa(j.jy);
    if (style === "mid") return fa(j.jd) + " " + J_MONTHS_S[j.jm - 1] + " " + fa(j.jy);
    if (style === "day") return fa(j.jd);
    if (style === "md") return fa(j.jd) + " " + J_MONTHS[j.jm - 1];
    return fa(j.jy) + "/" + fa(pad(j.jm)) + "/" + fa(pad(j.jd));
  };
  const fmtJw = (d) => WD[((d instanceof Date ? d : new Date(d)).getDay() + 1) % 7];
  const fmtG = (d) => { const x = d instanceof Date ? d : new Date(d); return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate()); };
  const fmtGl = (d) => { const x = d instanceof Date ? d : new Date(d); return fa(x.getDate()) + " " + G_MONTHS[x.getMonth()] + " " + fa(x.getFullYear()); };
  const fmtH = (d) => { const h = toH(d instanceof Date ? d : new Date(d)); return h ? fa(h.hd) + " " + H_MONTHS[h.hm - 1] + " " + fa(h.hy) : "—"; };
  const fmtT = (d) => { const x = d instanceof Date ? d : new Date(d); return fa(pad(x.getHours())) + ":" + fa(pad(x.getMinutes())); };
  const fmtDT = (d) => fmtJ(d, "long") + " — " + fmtT(d);
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const startOfWeek = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 1) % 7)); return x; };
  const daysLeft = (d, today) => {
    if (!d) return null;
    const t = today instanceof Date ? today : new Date(); t.setHours(0, 0, 0, 0);
    const x = new Date(d); x.setHours(0, 0, 0, 0);
    return Math.round((x - t) / 86400000);
  };
  const deadlineLabel = (d, today) => {
    const n = daysLeft(d, today);
    if (n === null) return { t: "بدون مهلت", c: "b-mute", n: 9999 };
    if (n < 0) return { t: fa(-n) + " روز تأخیر", c: "b-dang", n: n };
    if (n === 0) return { t: "امروز", c: "b-dang", n: n };
    if (n === 1) return { t: "فردا", c: "b-warn", n: n };
    if (n <= 3) return { t: fa(n) + " روز مانده", c: "b-warn", n: n };
    if (n <= 14) return { t: fa(n) + " روز مانده", c: "b-info", n: n };
    return { t: fa(n) + " روز مانده", c: "b-mute", n: n };
  };
  const ago = (d, now) => {
    if (!d) return "—";
    const diff = ((now == null ? Date.now() : now) - new Date(d).getTime()) / 1000;
    const a = Math.abs(diff), f = diff >= 0 ? "پیش" : "دیگر";
    if (a < 60) return "همین حالا";
    if (a < 3600) return fa(Math.round(a / 60)) + " دقیقه " + f;
    if (a < 86400) return fa(Math.round(a / 3600)) + " ساعت " + f;
    if (a < 2592000) return fa(Math.round(a / 86400)) + " روز " + f;
    if (a < 31536000) return fa(Math.round(a / 2592000)) + " ماه " + f;
    return fa(Math.round(a / 31536000)) + " سال " + f;
  };

  /* ------------------------------- finance ------------------------------- */
  const invoiceTotal = (items, discount, tax) => {
    const sub = sum(items || [], (it) => num(it.q == null ? 1 : it.q) * num(it.p));
    return { sub: sub, discount: num(discount), tax: num(tax), total: sub - num(discount) + num(tax) };
  };
  const invoiceBalance = (inv) => {
    const items = (inv && (inv.items || inv.rows)) || [];
    const t = invoiceTotal(items, inv && inv.discount, inv && inv.tax);
    return { total: t.total, paid: num(inv && inv.paid), due: Math.max(0, t.total - num(inv && inv.paid)) };
  };
  const pnl = (transactions) => {
    let income = 0, expense = 0;
    (transactions || []).forEach((t) => { if (t.kind === "in") income += num(t.amount); else if (t.kind === "out") expense += num(t.amount); });
    return { income: income, expense: expense, net: income - expense };
  };

  /* --------------------------- idea scoring ------------------------------ */
  const ideasScore = (i) => {
    const impact = clamp(Math.round(num(i && i.impact)) || 3, 1, 5);
    const effort = clamp(Math.round(num(i && i.effort)) || 3, 1, 5);
    const fit = clamp(Math.round(num(i && i.fit)) || 3, 1, 5);
    const raw = impact * 3 + fit * 2 - effort * 2;
    const percentage = clamp(Math.round(((raw + 5) / 26) * 100), 0, 100);
    return { raw: raw, pct: percentage, impact: impact, effort: effort, fit: fit };
  };

  /* ------------------------------ pricing -------------------------------- */
  const pricingCalc = function (o) {
    o = o || {};
    const rows = o.rows || [];
    const hours = sum(rows, (r) => num(r.h));
    const base = sum(rows, (r) => num(r.h) * num(r.rate));
    const avgRate = hours ? base / hours : 0;
    const cx = num(o.complexity) || 1;
    const revH = num(o.revRounds) * num(o.revHours);
    const revCost = revH * avgRate;
    const baseCx = base * cx;
    const direct = baseCx + revCost + num(o.sideCosts);
    const overhead = direct * num(o.overhead) / 100;
    const withOverhead = direct + overhead;
    const profitAmt = withOverhead * num(o.profit) / 100;
    const withProfit = withOverhead + profitAmt;
    const rush = withProfit * num(o.rush) / 100;
    const buyout = withProfit * num(o.buyout) / 100;
    const subtotal = withProfit + rush + buyout;
    const discount = subtotal * num(o.discount) / 100;
    const afterDisc = subtotal - discount;
    const tax = afterDisc * num(o.tax) / 100;
    const final = afterDisc + tax;
    const billHours = hours + revH;
    const effRate = billHours ? final / billHours : 0;
    const netProfit = afterDisc - direct - overhead - tax;
    const margin = final ? (netProfit / final) * 100 : 0;
    return {
      hours: hours, billHours: billHours, base: base, avgRate: avgRate, cx: cx,
      revH: revH, revCost: revCost, baseCx: baseCx, direct: direct,
      overhead: overhead, withOverhead: withOverhead,
      profitAmt: profitAmt, withProfit: withProfit,
      rush: rush, buyout: buyout, subtotal: subtotal,
      discount: discount, afterDisc: afterDisc, tax: tax, final: final,
      effRate: effRate, netProfit: netProfit, margin: margin
    };
  };

  /* --------------------------------- ICS --------------------------------- */
  const icsEsc = (s) => String(s == null ? "" : s)
    .replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  const icsFold = (line) => {
    let enc = null;
    try { enc = new TextEncoder(); } catch (e) { enc = null; }
    const bytes = (s) => (enc ? enc.encode(s).length : s.length);
    if (bytes(line) <= 75) return line;
    let out = "", cur = "", curLen = 0;
    for (const ch of line) {
      const l = bytes(ch);
      if (curLen + l > 74) { out += cur + "\r\n "; cur = ""; curLen = 1; }
      cur += ch; curLen += l;
    }
    return out + cur;
  };
  const icsDtDate = (iso) => String(iso || "").replace(/-/g, "");
  const icsDtTime = (iso, time) => {
    const t = String(time || "").trim();
    if (!/^\d{1,2}:\d{2}/.test(t)) return null;
    const p = t.split(":");
    return icsDtDate(iso) + "T" + pad(p[0]) + pad(p[1]) + "00";
  };
  const icsStampUTC = (d) => {
    const x = d || new Date();
    return x.getUTCFullYear() + pad(x.getUTCMonth() + 1) + pad(x.getUTCDate()) + "T" +
      pad(x.getUTCHours()) + pad(x.getUTCMinutes()) + pad(x.getUTCSeconds()) + "Z";
  };

  /* --------------------------- validation (فاز ۳) ------------------------ */
  /* اعتبارسنجی سبک و خالص در مرز ورودی — بدون وابستگی اجرایی (تک‌فایلی) */
  const BAD_KEYS = new Set(["__proto__", "constructor", "prototype"]);
  const isPlain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  const safeKey = (k) => typeof k === "string" && !BAD_KEYS.has(k);
  const clean = function (v, depth) {
    depth = depth || 0;
    if (depth > 32) return undefined;
    if (Array.isArray(v)) return v.slice(0, 200000).map((x) => clean(x, depth + 1));
    if (isPlain(v)) {
      const o = {};
      Object.keys(v).forEach((k) => { if (safeKey(k)) o[k] = clean(v[k], depth + 1); });
      return o;
    }
    if (typeof v === "string") return v.length > 200000 ? v.slice(0, 200000) : v;
    if (typeof v === "number") return Number.isFinite(v) ? v : 0;
    return v;
  };
  const str = (v, max) => { const s = v == null ? "" : String(v); return max ? s.slice(0, max) : s; };
  const int = (v, min, max, def) => {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n)) return def == null ? 0 : def;
    return clamp(n, min == null ? -1e15 : min, max == null ? 1e15 : max);
  };
  const isoDate = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const importData = (obj) => {
    if (!isPlain(obj)) return { ok: false, error: "ساختار فایل درست نیست." };
    const data = obj.data;
    if (!isPlain(data)) return { ok: false, error: "داده‌ای در فایل نیست." };
    const cols = Object.keys(data).filter((k) => Array.isArray(data[k]));
    if (!cols.length) return { ok: false, error: "هیچ مجموعهٔ داده‌ای در فایل نیست." };
    let records = 0;
    for (const c of cols) {
      for (const r of data[c]) {
        /* رکورد شیئی باید ساده باشد؛ آرایه‌های مقادیر ساده (مثل tags) هم مجازند */
        if (r && typeof r === "object") { if (!isPlain(r)) return { ok: false, error: "رکورد نامعتبر در فایل." }; }
        else if (typeof r !== "string" && typeof r !== "number" && typeof r !== "boolean") return { ok: false, error: "رکورد نامعتبر در فایل." };
        records++;
        if (records > 500000) return { ok: false, error: "حجم داده بیش از حد مجاز است." };
      }
    }
    return { ok: true, data: clean(data), collections: cols.length, records: records };
  };

  /* ------------------------------ UUID v7 (فاز ۴) ------------------------ */
  const uuidv7 = function (now) {
    const ms = now == null ? Date.now() : now;
    const b = new Uint8Array(16);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(b);
    else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
    b[0] = Math.floor(ms / 2 ** 40) & 0xff; b[1] = Math.floor(ms / 2 ** 32) & 0xff;
    b[2] = Math.floor(ms / 2 ** 24) & 0xff; b[3] = Math.floor(ms / 2 ** 16) & 0xff;
    b[4] = Math.floor(ms / 2 ** 8) & 0xff; b[5] = ms & 0xff;
    b[6] = (b[6] & 0x0f) | 0x70; b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  };

  K.pure = {
    ids: { uuidv7 },
    numbers: { fa, en, sep, money, moneyShort, num: fmtNum, pct, clamp, sum },
    dates: {
      toJ, toG, toH, jalaaliLeap, jMonthLen, dayKey, fromKey, jKey, parseJ,
      fmtJ, fmtJw, fmtG, fmtGl, fmtH, fmtT, fmtDT, daysLeft, deadlineLabel, ago,
      addDays, startOfWeek,
      J_MONTHS, J_MONTHS_S, H_MONTHS, WD, WD_S, G_MONTHS
    },
    finance: { invoiceTotal, invoiceBalance, pnl },
    ideas: { score: ideasScore },
    pricing: { calc: pricingCalc },
    ics: { esc: icsEsc, fold: icsFold, dtDate: icsDtDate, dtTime: icsDtTime, stampUTC: icsStampUTC },
    validate: { isPlain, safeKey, clean, str, int, isoDate, importData, BAD_KEYS: Array.from(BAD_KEYS) }
  };
})(window.K = window.K || {});
