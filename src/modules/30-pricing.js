/* ==========================================================================
   30 — Pricing (قیمت‌گذاری)
   E11 — ماشین‌حساب قیمت پروژه: ساعت × نرخ → سرباز → سود → فوریت → تخفیف → مالیات
   + نرخ واقعی خودت (از داده‌های ثبت‌شده) + نرخ هدف + ذخیره برآورد + ساخت پیش‌فاکتور
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const DAY = 86400000;

  const num = (v) => { const n = Number(K.en(v)); return Number.isFinite(n) ? n : 0; };
  const faNum = (n, d) => K.fa(Number(n || 0).toFixed(d == null ? 0 : d));

  /* ------------------------------ engine --------------------------------- */
  /* محاسبه‌ی خالص و بی‌طرف — تست‌پذیر و بدون وابستگی به DOM */
  K.pricing = K.pricing || {};
  K.pricing.calc = function (o) {
    o = o || {};
    const rows = o.rows || [];
    const hours = K.sum(rows, (r) => num(r.h));
    const base = K.sum(rows, (r) => num(r.h) * num(r.rate));
    const avgRate = hours ? base / hours : 0;

    const cx = num(o.complexity) || 1;
    const revRounds = num(o.revRounds), revHours = num(o.revHours);
    const revH = revRounds * revHours;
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
    /* سود خالص = پولی که بعد از کسر هزینه‌ی کار و سربار می‌ماند (مالیات به دولت می‌رود) */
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

  /* نرخ واقعی — درآمد ثبت‌شده ÷ ساعت کارکرد در N روز گذشته */
  K.pricing.actualRate = function (days) {
    const since = new Date(Date.now() - (days || 90) * DAY);
    const logs = K.store.col("timeLogs").filter((l) => l.start && new Date(l.start) >= since);
    const mins = K.sum(logs, (l) => l.mins);
    const income = K.sum(K.store.col("transactions").filter((t) =>
      t.kind === "in" && t.date && K.fromKey(t.date) >= since), (t) => t.amount);
    return {
      days: days || 90, mins: mins, hours: mins / 60, income: income,
      rate: mins ? income / (mins / 60) : 0,
      projects: K.uniq(logs.map((l) => l.projectId).filter(Boolean)).length
    };
  };

  /* نرخ ساعتی لازم برای رسیدن به درآمد هدف ماهانه */
  K.pricing.targetRate = function (o) {
    o = o || {};
    const billable = num(o.hoursPerMonth);
    if (billable <= 0) return 0;
    const overhead = K.clamp(num(o.overheadPct), 0, 90);
    return num(o.targetIncome) / (billable * (1 - overhead / 100));
  };

  /* ------------------------------- state --------------------------------- */
  const DEF = () => ({
    title: "", projectId: "", contactId: "",
    rows: [{ t: "طراحی و اجرا", h: 20, rate: (K.store.profile() || {}).hourlyRate || 500000 }],
    complexity: 1, revRounds: 2, revHours: 2, sideCosts: 0,
    overhead: 15, profit: 30, rush: 0, buyout: 0, discount: 0, tax: 0,
    targetIncome: 60000000, hoursPerMonth: 100, overheadPct: 20
  });

  let P = null;

  function load() {
    if (P) return P;
    let saved = {};
    try { saved = K.store.ui().pricing || {}; } catch (e) { saved = {}; }
    P = Object.assign(DEF(), saved);
    if (!Array.isArray(P.rows) || !P.rows.length) P.rows = DEF().rows;
    return P;
  }

  const persist = K.debounce(() => {
    try { K.store.setUI("pricing", P); } catch (e) { }
  }, 600);

  /* ------------------------------ fragments ------------------------------ */
  const COMPLEXITY = [
    { v: 1, t: "۱ — ساده (کار تکراری، مسیر روشن)" },
    { v: 1.2, t: "۱٫۲ — معمول (کمی تصمیم‌گیری)" },
    { v: 1.4, t: "۱٫۴ — پیچیده (چند ذی‌نفع، ابهام)" },
    { v: 1.6, t: "۱٫۶ — سنگین (تحقیق و آزمون‌وخطا)" },
    { v: 2, t: "۲ — پرریسک (نتیجه تضمینی نیست)" }
  ];

  function rowHTML(r, i) {
    return '<div style="display:flex;gap:7px;margin-bottom:6px;align-items:center" data-row="' + i + '">' +
      '<input class="inp" data-rt="' + i + '" value="' + K.attr(r.t) + '" placeholder="شرح خدمت" style="flex:1">' +
      '<input class="inp" data-rh="' + i + '" type="number" min="0" step="1" value="' + (r.h || "") + '" style="width:74px;direction:ltr;text-align:end" title="ساعت">' +
      '<input class="inp" data-rr="' + i + '" type="number" min="0" step="10000" value="' + (r.rate || "") + '" style="width:130px;direction:ltr;text-align:end" title="نرخ ساعتی">' +
      '<b style="width:112px;text-align:end;font-size:12.5px" data-rsum="' + i + '">' + K.money(num(r.h) * num(r.rate)) + "</b>" +
      '<button type="button" class="btn btn-g btn-ico btn-s" data-rdel="' + i + '">' + K.icon("trash") + "</button></div>";
  }

  function money(n) { return K.money(n); }

  /* --------------------------- result panel ------------------------------ */
  function outHTML(c) {
    const line = (label, val, cls) => '<div style="display:flex;justify-content:space-between;gap:10px;padding:5px 0' + (cls ? ";border-top:1px solid var(--line);margin-top:4px;padding-top:8px" : "") + '">' +
      '<span style="color:var(--text-2);font-size:12.5px">' + label + "</span>" +
      '<b style="font-size:12.5px' + (cls === "total" ? ";font-size:15px;color:var(--brand)" : "") + '">' + val + "</b></div>";

    return '<div style="text-align:center;padding:6px 0 12px">' +
      '<div class="hint">قیمت پیشنهادی به مشتری</div>' +
      '<div style="font-size:27px;font-weight:800;letter-spacing:-.02em;margin-top:2px;color:var(--brand)">' + money(c.final) + "</div>" +
      '<div class="hint" style="margin-top:3px">' + faNum(c.billHours) + " ساعت · نرخ مؤثر " + money(Math.round(c.effRate)) + " در ساعت</div>" +
      "</div>" +
      line("دستمزد پایه", money(c.base)) +
      (c.cx !== 1 ? line("ضریب پیچیدگی ×" + faNum(c.cx, 1), money(c.baseCx - c.base)) : "") +
      (c.revCost ? line("دورهای بازبینی (" + faNum(c.revH) + " ساعت)", money(c.revCost)) : "") +
      line("هزینه‌ی مستقیم کار", money(c.direct), "sep") +
      (c.overhead ? line("سرباز " + faNum(P.overhead) + "٪", money(c.overhead)) : "") +
      (c.profitAmt ? line("سود " + faNum(P.profit) + "٪", money(c.profitAmt)) : "") +
      (c.rush ? line("فوریت " + faNum(P.rush) + "٪", money(c.rush)) : "") +
      (c.buyout ? line("واگذاری حق استفاده " + faNum(P.buyout) + "٪", money(c.buyout)) : "") +
      (c.discount ? line("تخفیف −" + faNum(P.discount) + "٪", "−" + money(c.discount)) : "") +
      (c.tax ? line("مالیات " + faNum(P.tax) + "٪", money(c.tax)) : "") +
      line("سود خالص تو", money(c.netProfit) + ' <span class="hint">(' + faNum(c.margin, 1) + "٪)</span>", "total") +
      '<div class="hint" style="margin-top:9px;line-height:1.9">' +
      "اگر قیمت را کم کنی، اول از <b>سود</b> کم می‌شود، بعد از <b>سرباز</b> — نه از دستمزدت." +
      "</div>";
  }

  function paint(root) {
    const c = K.pricing.calc(P);
    const box = root.querySelector("#pr-out");
    if (box) box.innerHTML = outHTML(c);
    const top = root.querySelector("#pr-top");
    if (top) top.textContent = money(c.final);
    root.querySelectorAll("[data-rsum]").forEach((el) => {
      const i = +el.dataset.rsum, r = P.rows[i];
      if (r) el.textContent = K.money(num(r.h) * num(r.rate));
    });
    return c;
  }

  /* ---------------------------- quote document --------------------------- */
  function quoteDoc(c) {
    const pr = P.projectId ? K.store.project(P.projectId) : null;
    const ct = P.contactId ? K.store.contact(P.contactId) : null;
    const prof = K.store.profile() || {};
    const t = K.today();
    return '<div class="inv-doc" style="color:var(--text);background:var(--surface)">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid var(--brand);padding-bottom:14px">' +
      "<div><h2 style='font-size:20px'>برآورد قیمت</h2>" +
      '<div class="hint">' + K.esc(prof.name || "") + (prof.brand ? " — " + K.esc(prof.brand) : "") + "</div></div>" +
      '<div style="text-align:end"><b>' + K.fmtJ(t, "long") + "</b><div class='hint'>" + K.fmtGl(t) + "</div></div></div>" +
      (P.title || pr ? "<h3 style='margin-top:16px'>" + K.esc(P.title || pr.title) + "</h3>" : "") +
      (ct ? '<div class="hint">مشتری: ' + K.esc(ct.name) + "</div>" : "") +
      '<table style="width:100%;margin-top:14px;border-collapse:collapse;font-size:13px">' +
      '<thead><tr style="border-bottom:1px solid var(--line)"><th style="text-align:start;padding:7px 4px">شرح</th>' +
      '<th style="text-align:end;padding:7px 4px">ساعت</th><th style="text-align:end;padding:7px 4px">نرخ</th>' +
      '<th style="text-align:end;padding:7px 4px">جمع</th></tr></thead><tbody>' +
      P.rows.filter((r) => num(r.h) || num(r.rate)).map((r) =>
        "<tr style='border-bottom:1px solid var(--line-2)'><td style='padding:7px 4px'>" + K.esc(r.t || "—") + "</td>" +
        "<td style='text-align:end;padding:7px 4px'>" + faNum(r.h) + "</td>" +
        "<td style='text-align:end;padding:7px 4px'>" + K.sep(num(r.rate)) + "</td>" +
        "<td style='text-align:end;padding:7px 4px'>" + K.sep(num(r.h) * num(r.rate)) + "</td></tr>").join("") +
      "</tbody></table>" +
      '<div style="margin-top:14px;max-width:320px;margin-inline-start:auto">' +
      '<div style="display:flex;justify-content:space-between;padding:3px 0"><span class="hint">دستمزد کار</span><b>' + money(c.direct) + "</b></div>" +
      (c.rush ? '<div style="display:flex;justify-content:space-between;padding:3px 0"><span class="hint">فوریت</span><b>' + money(c.rush) + "</b></div>" : "") +
      (c.buyout ? '<div style="display:flex;justify-content:space-between;padding:3px 0"><span class="hint">واگذاری حق استفاده</span><b>' + money(c.buyout) + "</b></div>" : "") +
      (c.discount ? '<div style="display:flex;justify-content:space-between;padding:3px 0"><span class="hint">تخفیف</span><b>−' + money(c.discount) + "</b></div>" : "") +
      (c.tax ? '<div style="display:flex;justify-content:space-between;padding:3px 0"><span class="hint">مالیات</span><b>' + money(c.tax) + "</b></div>" : "") +
      '<div style="display:flex;justify-content:space-between;padding:9px 0;border-top:2px solid var(--brand);margin-top:6px">' +
      "<b>مبلغ نهایی</b><b style='font-size:16px'>" + money(c.final) + "</b></div></div>" +
      '<p class="hint" style="margin-top:16px;line-height:1.9">' +
      "این برآورد بر پایه‌ی " + faNum(c.billHours) + " ساعت کار و " + faNum(P.revRounds) + " دور بازبینی است. " +
      "تغییر در دامنه‌ی کار یا تعداد بازبینی‌ها، قیمت را تغییر می‌دهد.</p>" +
      "</div>";
  }

  /* -------------------------------- page --------------------------------- */
  K.pages.pricing = {
    render: function (root) {
      const p = load();
      const c = K.pricing.calc(p);
      const actual = K.pricing.actualRate(90);
      const target = K.pricing.targetRate({ targetIncome: p.targetIncome, hoursPerMonth: p.hoursPerMonth, overheadPct: p.overheadPct });
      const quotes = K.store.col("quotes");

      const projects = [{ v: "", t: "— بدون پروژه —" }].concat(K.store.col("projects").map((x) => ({ v: x.id, t: x.title })));
      const contacts = [{ v: "", t: "— بدون مشتری —" }].concat(K.store.col("contacts").map((x) => ({ v: x.id, t: x.name })));

      /* ------------------------------ toolbar ----------------------------- */
      const baseRate = (K.store.profile() || {}).hourlyRate || 0;
      const bar = U.toolbar(
        (baseRate
          ? '<span class="chip b">' + K.icon("tag") + "نرخ پایه: " + money(baseRate) + "</span>"
          : '<span class="chip b-warn">' + K.icon("alert") + "نرخ پایه در پروفایل خالی است — در تنظیمات واردش کن</span>") +
        '<div class="sp"></div>' +
        '<button class="btn btn-s btn-g" id="pr-reset">' + K.icon("refresh") + "از نو</button>" +
        '<button class="btn btn-s" id="pr-print">' + K.icon("print") + "چاپ برآورد</button>" +
        '<button class="btn btn-s" id="pr-save">' + K.icon("save") + "ذخیره برآورد</button>" +
        '<button class="btn btn-p" id="pr-inv">' + K.icon("file") + "ساخت پیش‌فاکتور</button>"
      );

      /* ------------------------------ inputs ------------------------------ */
      const rowsHTML = p.rows.map(rowHTML).join("");

      const left =
        U.card({
          title: "خطوط کار", icon: "list",
          actions: '<span class="chip b" id="pr-top">' + money(c.final) + "</span>",
          body:
            '<div class="grid2" style="margin-bottom:12px">' +
            U.field({ label: "عنوان برآورد", control: '<input class="inp" data-p="title" value="' + K.attr(p.title) + '" placeholder="مثلاً: هویت بصری برند ایده">' }) +
            U.field({
              label: "پروژه", control: U.select({ id: "pr-proj", value: p.projectId, options: projects })
            }) +
            "</div>" +
            '<div style="display:flex;gap:7px;margin-bottom:5px;font-size:11px;color:var(--text-3);font-weight:600">' +
            '<span style="flex:1">شرح خدمت</span><span style="width:74px;text-align:center">ساعت</span>' +
            '<span style="width:130px;text-align:center">نرخ ساعتی</span><span style="width:112px;text-align:center">جمع</span><span style="width:30px"></span></div>' +
            '<div id="pr-rows">' + rowsHTML + "</div>" +
            '<button class="btn btn-s" id="pr-addrow" style="margin-top:2px">' + K.icon("plus") + "افزودن ردیف</button>" +
            '<div style="margin-top:14px">' +
            U.field({ label: "ضریب پیچیدگی", control: U.select({ id: "pr-cx", value: String(p.complexity), options: COMPLEXITY.map((x) => ({ v: String(x.v), t: x.t })) }) }) +
            "</div>"
        }) +
        U.card({
          title: "هزینه‌ها و حاشیه", icon: "percent",
          body: '<div class="grid3">' +
            U.field({ label: "دور بازبینی", hint: "هر دور = چند ساعت کار دوباره", control: '<input class="inp" data-p="revRounds" type="number" min="0" step="1" value="' + p.revRounds + '" style="direction:ltr;text-align:end">' }) +
            U.field({ label: "ساعت هر بازبینی", control: '<input class="inp" data-p="revHours" type="number" min="0" step="0.5" value="' + p.revHours + '" style="direction:ltr;text-align:end">' }) +
            U.field({ label: "هزینه‌ی جانبی (تومان)", hint: "فونت، استاک، پلاگین، ایاب‌وذهاب", control: '<input class="inp" data-p="sideCosts" type="number" min="0" step="10000" value="' + p.sideCosts + '" style="direction:ltr;text-align:end">' }) +
            U.field({ label: "سرباز ٪", hint: "مالیات، اینترنت، دفتر، وقت تلف‌شده", control: '<input class="inp" data-p="overhead" type="number" min="0" max="90" step="1" value="' + p.overhead + '" style="direction:ltr;text-align:end">' }) +
            U.field({ label: "سود ٪", control: '<input class="inp" data-p="profit" type="number" min="0" max="200" step="5" value="' + p.profit + '" style="direction:ltr;text-align:end">' }) +
            U.field({ label: "فوریت ٪", hint: "کار شبانه یا تعطیل", control: '<input class="inp" data-p="rush" type="number" min="0" max="200" step="5" value="' + p.rush + '" style="direction:ltr;text-align:end">' }) +
            U.field({ label: "واگذاری حق استفاده ٪", hint: "مشتری مالک کامل اثر می‌شود", control: '<input class="inp" data-p="buyout" type="number" min="0" max="200" step="5" value="' + p.buyout + '" style="direction:ltr;text-align:end">' }) +
            U.field({ label: "تخفیف ٪", control: '<input class="inp" data-p="discount" type="number" min="0" max="90" step="1" value="' + p.discount + '" style="direction:ltr;text-align:end">' }) +
            U.field({ label: "مالیات ٪", control: '<input class="inp" data-p="tax" type="number" min="0" max="50" step="1" value="' + p.tax + '" style="direction:ltr;text-align:end">' }) +
            "</div>"
        });

      /* ------------------------------ right ------------------------------- */
      const right =
        U.card({ title: "قیمت پیشنهادی", icon: "tag", body: '<div id="pr-out">' + outHTML(c) + "</div>" }) +
        U.card({
          title: "نرخ واقعی من", icon: "trend",
          actions: '<span class="chip b">۹۰ روز گذشته</span>',
          body: actual.hours > 0
            ? '<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">' +
              '<div><div class="hint">نرخ مؤثر</div><div style="font-size:19px;font-weight:700">' + money(Math.round(actual.rate)) + '<small class="hint"> /ساعت</small></div></div>' +
              '<div><div class="hint">درآمد</div><b>' + K.moneyShort(actual.income) + "</b></div>" +
              '<div><div class="hint">ساعت کارکرد</div><b>' + faNum(actual.hours, 1) + "</b></div>" +
              "</div>" +
              '<p class="hint" style="margin-top:9px">' +
              (!baseRate
                ? "نرخ اعلامی‌ات در پروفایل ثبت نشده — در تنظیمات واردش کن تا مقایسه معنا پیدا کند."
                : actual.rate < baseRate
                  ? "نرخ واقعی‌ات از نرخی که اعلام می‌کنی کمتر است — یعنی یا ساعت بیشتری می‌گذاری یا تخفیف پنهان می‌دهی."
                  : "نرخ واقعی‌ات از نرخ اعلامی بالاتر است. خوب است.") +
              "</p>"
            : U.empty("clock", "هنوز کارکردی ثبت نشده", "با کرنومتر صفحهٔ «زمان و تمرکز» چند ساعت ثبت کن تا نرخ واقعی‌ات محاسبه شود.")
        }) +
        U.card({
          title: "نرخ ساعتی هدف", icon: "target",
          body: '<div class="grid2" style="margin-bottom:10px">' +
            U.field({ label: "درآمد هدف ماهانه", control: '<input class="inp" data-p="targetIncome" type="number" min="0" step="1000000" value="' + p.targetIncome + '" style="direction:ltr;text-align:end">' }) +
            U.field({ label: "ساعت قابل فروش در ماه", control: '<input class="inp" data-p="hoursPerMonth" type="number" min="1" step="5" value="' + p.hoursPerMonth + '" style="direction:ltr;text-align:end">' }) +
            "</div>" +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--line)">' +
            '<span class="hint">با سرباز ' + faNum(p.overheadPct) + "٪ باید بگیری:</span>" +
            '<b style="font-size:16px">' + money(Math.round(target)) + "</b></div>" +
            '<button class="btn btn-s" id="pr-use-target" style="margin-top:6px">' + K.icon("check") + "همین نرخ را در ردیف‌ها بگذار</button>"
        });

      /* ---------------------------- saved quotes -------------------------- */
      const savedList = quotes.length ? U.card({
        title: "برآوردهای ذخیره‌شده", icon: "layers",
        body: quotes.slice(0, 10).map((q) =>
          '<div class="row" data-quote="' + q.id + '">' +
          '<span style="color:var(--violet)">' + K.icon("tag") + "</span>" +
          '<div class="row-main"><div class="row-t">' + K.esc(q.title || "بدون عنوان") + "</div>" +
          '<div class="row-s">' + K.moneyShort(q.final || 0) + " · " + faNum(q.hours || 0) + " ساعت · " + K.ago(q.createdAt) + "</div></div>" +
          '<button class="btn btn-s btn-g btn-ico" data-qinv="' + q.id + '" title="پیش‌فاکتور">' + K.icon("file") + "</button>" +
          '<button class="btn btn-s btn-g btn-ico" data-qdel="' + q.id + '" title="حذف">' + K.icon("trash") + "</button>" +
          "</div>").join("")
      }) : "";

      root.innerHTML = bar +
        '<div style="display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:14px" class="dash-grid">' +
        '<div style="display:flex;flex-direction:column;gap:14px;min-width:0">' + left + "</div>" +
        '<div style="display:flex;flex-direction:column;gap:14px;min-width:0">' + right + "</div>" +
        "</div>" +
        '<div style="margin-top:14px">' + savedList + "</div>";

      /* ------------------------------ events ------------------------------ */
      /* ورودی‌های عمومی (همه‌ی [data-p]) */
      const bindFields = () => {
        root.querySelectorAll("[data-p]").forEach((el) => {
          el.addEventListener("input", () => {
            const k = el.dataset.p;
            P[k] = (el.type === "number") ? num(el.value) : el.value;
            paint(root); persist();
          });
        });
        const proj = root.querySelector("#pr-proj");
        if (proj) proj.onchange = () => { P.projectId = proj.value; persist(); };
        const cx = root.querySelector("#pr-cx");
        if (cx) cx.onchange = () => { P.complexity = num(cx.value) || 1; paint(root); persist(); };
      };
      bindFields();

      /* ردیف‌ها */
      const rowsHost = root.querySelector("#pr-rows");
      const bindRows = () => {
        rowsHost.querySelectorAll("[data-rt]").forEach((el) => {
          el.addEventListener("input", () => { P.rows[+el.dataset.rt].t = el.value; persist(); });
        });
        rowsHost.querySelectorAll("[data-rh]").forEach((el) => {
          el.addEventListener("input", () => { P.rows[+el.dataset.rh].h = num(el.value); paint(root); persist(); });
        });
        rowsHost.querySelectorAll("[data-rr]").forEach((el) => {
          el.addEventListener("input", () => { P.rows[+el.dataset.rr].rate = num(el.value); paint(root); persist(); });
        });
        rowsHost.querySelectorAll("[data-rdel]").forEach((el) => {
          el.onclick = () => {
            P.rows.splice(+el.dataset.rdel, 1);
            if (!P.rows.length) P.rows.push({ t: "", h: 0, rate: 0 });
            rowsHost.innerHTML = P.rows.map(rowHTML).join("");
            bindRows(); paint(root); persist();
          };
        });
      };
      bindRows();

      const addRow = root.querySelector("#pr-addrow");
      if (addRow) addRow.onclick = () => {
        P.rows.push({ t: "", h: 0, rate: (K.store.profile() || {}).hourlyRate || 0 });
        rowsHost.innerHTML = P.rows.map(rowHTML).join("");
        bindRows(); paint(root); persist();
        const last = rowsHost.querySelector('[data-rt="' + (P.rows.length - 1) + '"]');
        if (last) last.focus();
      };

      const go = (id, fn) => { const el = root.querySelector(id); if (el) el.onclick = fn; };

      go("#pr-reset", () => {
        K.confirm({ title: "شروع از نو", body: "همه‌ی مقادیر برآورد به حالت پیش‌فرض برمی‌گردد.", ok: "بازنشانی" })
          .then((y) => { if (y) { P = DEF(); persist(); K.renderPage(); } });
      });

      go("#pr-print", () => {
        const cc = K.pricing.calc(P);
        K.ui.printNode(quoteDoc(cc), "برآورد قیمت");
      });

      go("#pr-save", () => {
        const cc = K.pricing.calc(P);
        if (!(P.title || P.projectId)) { K.toast("اول عنوان برآورد را بنویس", "err"); return; }
        const title = P.title || ((K.store.project(P.projectId) || {}).title || "برآورد");
        K.store.insert("quotes", {
          title: title, projectId: P.projectId, contactId: P.contactId,
          hours: cc.billHours, final: cc.final, effRate: cc.effRate,
          rows: K.clone(P.rows), breakdown: cc, inputs: K.clone(P)
        });
        K.toast("برآورد ذخیره شد", "ok");
        K.renderPage();
      });

      go("#pr-inv", () => {
        const cc = K.pricing.calc(P);
        const title = P.title || ((K.store.project(P.projectId) || {}).title || "خدمات");
        K.finance.newInvoice({
          projectId: P.projectId || "",
          contactId: P.contactId || "",
          items: [{ t: title + " — برآورد " + faNum(cc.billHours) + " ساعت", q: 1, p: Math.round(cc.final) }],
          note: "ساخته‌شده از ماشین‌حساب قیمت‌گذاری · " + faNum(cc.billHours) + " ساعت · نرخ مؤثر " + K.sep(Math.round(cc.effRate))
        });
      });

      go("#pr-use-target", () => {
        const tr = Math.round(K.pricing.targetRate({ targetIncome: P.targetIncome, hoursPerMonth: P.hoursPerMonth, overheadPct: P.overheadPct }));
        P.rows = P.rows.map((r) => ({ t: r.t, h: r.h, rate: tr }));
        rowsHost.innerHTML = P.rows.map(rowHTML).join("");
        bindRows(); paint(root); persist();
        K.toast("نرخ هدف روی همه‌ی ردیف‌ها گذاشته شد", "ok");
      });

      root.addEventListener("click", (e) => {
        const q = e.target.closest("[data-quote]");
        const qd = e.target.closest("[data-qdel]");
        if (qd) {
          e.stopPropagation();
          K.store.remove("quotes", qd.dataset.qdel);
          K.toast("به سطل بازیافت رفت", "ok"); K.renderPage(); return;
        }
        const qi = e.target.closest("[data-qinv]");
        if (qi) {
          e.stopPropagation();
          const rec = K.store.get("quotes", qi.dataset.qinv); if (!rec) return;
          K.finance.newInvoice({
            projectId: rec.projectId || "", contactId: rec.contactId || "",
            items: [{ t: (rec.title || "خدمات") + " — برآورد " + faNum(rec.hours) + " ساعت", q: 1, p: Math.round(rec.final || 0) }],
            note: "ساخته‌شده از برآورد ذخیره‌شده"
          });
          return;
        }
        if (q) {
          const rec = K.store.get("quotes", q.dataset.quote); if (!rec) return;
          P = Object.assign(DEF(), rec.inputs || {}, { rows: rec.rows && rec.rows.length ? rec.rows : DEF().rows });
          persist();
          K.renderPage();
          K.toast("برآورد باز شد", "info");
        }
      });
    }
  };
})(window.K);
