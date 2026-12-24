/* ==========================================================================
   23 — Subscriptions (recurring services) + shared money-cycle helpers
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;

  /* ------------------------- shared cycle helpers ------------------------ */
  K.fin = K.fin || {};
  K.fin.CYCLES = [
    { v: "weekly", t: "هفتگی", mo: 0.25, d: 7 },
    { v: "monthly", t: "ماهانه", mo: 1, d: 30 },
    { v: "quarterly", t: "سه‌ماهه", mo: 3, d: 91 },
    { v: "semiannual", t: "شش‌ماهه", mo: 6, d: 182 },
    { v: "yearly", t: "سالانه", mo: 12, d: 365 }
  ];
  K.fin.cycle = (v) => K.fin.CYCLES.find((x) => x.v === v) || K.fin.CYCLES[1];
  K.fin.cycleName = (v) => K.fin.cycle(v).t;
  K.fin.cycleMonths = (v) => K.fin.cycle(v).mo;
  K.fin.monthlyEq = (price, cycle) => (Number(price) || 0) / K.fin.cycleMonths(cycle);
  K.fin.yearlyEq = (price, cycle) => K.fin.monthlyEq(price, cycle) * 12;
  K.fin.advance = function (dateISO, cycle) {
    const d = K.fromKey(dateISO) || K.today();
    const c = cycle;
    const n = new Date(d);
    if (c === "weekly") n.setDate(n.getDate() + 7);
    else if (c === "monthly") n.setMonth(n.getMonth() + 1);
    else if (c === "quarterly") n.setMonth(n.getMonth() + 3);
    else if (c === "semiannual") n.setMonth(n.getMonth() + 6);
    else if (c === "yearly") n.setFullYear(n.getFullYear() + 1);
    return K.fmtG(n);
  };
  K.fin.nextFromNow = function (cycle) { return K.fin.advance(K.fmtG(K.today()), cycle); };

  const CATS = ["نرم‌افزار", "ابزار هوش مصنوعی", "میزبانی", "سرگرمی", "آموزش", "سلامت", "مالی", "ابری/ذخیره‌سازی", "بازی", "سایر"];

  const S = { q: "", status: "active", sort: "next", view: "list", jy: 0, jm: 0 };

  K.pages.subs = {
    render: function (root) {
      let list = K.store.col("subs").slice();
      if (S.status !== "all") list = list.filter((x) => (x.status || "active") === S.status);
      if (S.q) list = list.filter((x) => JSON.stringify(x).toLowerCase().includes(S.q.toLowerCase()));
      list.sort((a, b) => S.sort === "next" ? (K.daysLeft(a.next) ?? 9999) - (K.daysLeft(b.next) ?? 9999)
        : S.sort === "price" ? K.fin.monthlyEq(b.price, b.cycle) - K.fin.monthlyEq(a.price, a.cycle)
          : String(a.name).localeCompare(String(b.name)));

      const active = K.store.col("subs").filter((x) => (x.status || "active") === "active");
      const mEq = K.sum(active, (x) => K.fin.monthlyEq(x.price, x.cycle));
      const yEq = mEq * 12;
      const dueSoon = active.filter((x) => { const n = K.daysLeft(x.next); return n !== null && n <= 14; });
      const paused = K.store.col("subs").filter((x) => x.status === "paused" || x.status === "cancelled");

      /* projected 12-month cash outflow (only months that actually renew) */
      const idx = (d) => { const j = K.toJ(d); return j.jy * 12 + j.jm; };
      const months = [];
      for (let i = 0; i < 12; i++) {
        const d = new Date(K.today().getFullYear(), K.today().getMonth() + i, 1);
        const j = K.toJ(d);
        let cost = 0;
        active.forEach((s) => {
          const cyc = K.fin.cycle(s.cycle).d;
          let probe = K.fromKey(s.next) || K.today();
          let guard = 0;
          while (idx(probe) < j.jy * 12 + j.jm && guard++ < 400) probe = K.addDays(probe, cyc);
          if (idx(probe) === j.jy * 12 + j.jm) cost += Number(s.price) || 0;
        });
        months.push({ label: K.J_MONTHS_S[j.jm - 1], value: Math.round(cost) });
      }

      root.innerHTML =
        '<div class="kpis" style="margin-bottom:14px">' +
        U.kpi({ label: "اشتراک‌های فعال", icon: "repeat", value: K.fa(active.length), k: "k-info", foot: paused.length ? '<span class="hint">' + K.fa(paused.length) + " غیرفعال</span>" : "" }) +
        U.kpi({ label: "هزینهٔ ماهانه", icon: "wallet", value: K.moneyShort(mEq), k: "k-warn", foot: '<span class="hint">معادل‌سازی‌شده</span>' }) +
        U.kpi({ label: "هزینهٔ سالانه", icon: "trend", value: K.moneyShort(yEq), k: "k-danger", foot: '<span class="hint">بار مالی سال</span>' }) +
        U.kpi({ label: "تمدید نزدیک (۱۴ روز)", icon: "bell", value: K.fa(dueSoon.length), k: dueSoon.length ? "k-danger" : "k-ok" }) +
        "</div>" +

        '<div style="display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:14px;margin-bottom:14px" class="subs-grid">' +
        U.card({ title: "هزینهٔ نقدی ۱۲ ماه آینده", icon: "bars", body: U.barChart({ data: months.map((m) => ({ label: m.label, value: m.value, color: "var(--warn)" })), height: 180 }) }) +
        U.card({
          title: "تمدیدهای نزدیک", icon: "clock",
          body: (function () {
            const up = K.store.col("subs").filter((x) => (x.status || "active") === "active" && K.daysLeft(x.next) !== null && K.daysLeft(x.next) <= 45)
              .sort((a, b) => K.daysLeft(a.next) - K.daysLeft(b.next));
            return up.length ? '<div class="tl">' + up.map((s) => {
              const n = K.daysLeft(s.next);
              return '<div class="tl-i ' + (n < 0 ? "danger" : n <= 7 ? "warn" : "ok") + '"><div class="row-t">' + K.esc(s.name) + "</div>" +
                '<div class="row-s">' + K.fmtJ(K.fromKey(s.next), "long") + " — " + K.money(s.price) + " (" + K.fin.cycleName(s.cycle) + ")</div>" +
                '<div class="row-s"><span class="badge ' + (n < 0 ? "b-dang" : n <= 7 ? "b-warn" : "b-info") + '" style="height:20px">' + (n < 0 ? K.fa(-n) + " روز گذشته" : n === 0 ? "امروز" : K.fa(n) + " روز مانده") + "</span>" +
                '<button class="btn btn-s btn-p" data-renew="' + s.id + '" style="margin-inline-start:6px">تمدید شد</button></div></div>';
            }).join("") + "</div>" : '<p class="hint">تمدیدی در ۴۵ روز آینده نیست.</p>';
          })()
        }) +
        "</div>" +

        U.toolbar(
          '<div class="seg" id="svw"><button data-v="list" class="' + (S.view === "list" ? "on" : "") + '">' + K.icon("list") + " فهرست</button>" +
          '<button data-v="cal" class="' + (S.view === "cal" ? "on" : "") + '">' + K.icon("calendar") + " تقویم تمدید</button>" +
          '<button data-v="ana" class="' + (S.view === "ana" ? "on" : "") + '">' + K.icon("pie") + " تحلیل</button></div>" +
          '<div class="sp"></div>' +
          '<button class="btn" id="s-export">' + K.icon("download") + "خروجی CSV</button>" +
          '<button class="btn btn-p" id="s-new">' + K.icon("plus") + "اشتراک جدید</button>"
        ) + '<div id="svbody"></div>';

      const host = root.querySelector("#svbody");
      if (S.view === "cal") calView(host);
      else if (S.view === "ana") anaView(host);
      else listView(host, list);

      root.querySelector("#svw").addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b) { S.view = b.dataset.v; K.renderPage(); } });

      /* bindings */
      const q = root.querySelector("#sq");
      if (q) q.addEventListener("input", K.debounce(() => { S.q = q.value; K.renderPage(); setTimeout(() => { const n = K.$("#sq"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 10); }, 300));
      const stt = root.querySelector("#sstat"); if (stt) stt.onchange = (e) => { S.status = e.target.value; K.renderPage(); };
      const srt = root.querySelector("#ssort"); if (srt) srt.onchange = (e) => { S.sort = e.target.value; K.renderPage(); };
      root.querySelector("#s-new").onclick = () => K.subs.new();
      root.querySelector("#s-export").onclick = () => {
        const rows = [["نام", "فروشنده", "دسته", "دوره", "هزینه", "معادل ماهانه", "معادل سالانه", "تمدید بعدی", "روش پرداخت", "وضعیت"]];
        K.store.col("subs").forEach((s) => rows.push([s.name, s.provider || "", s.cat || "", K.fin.cycleName(s.cycle), s.price, Math.round(K.fin.monthlyEq(s.price, s.cycle)), Math.round(K.fin.yearlyEq(s.price, s.cycle)), s.next || "", s.method || "", s.status || "active"]));
        const csv = "\ufeff" + rows.map((r) => r.map((x) => '"' + String(x).replace(/"/g, '""') + '"').join(",")).join("\r\n");
        K.dl("karyar-subscriptions-" + K.fmtG(new Date()) + ".csv", csv, "text/csv;charset=utf-8");
        K.toast("خروجی ساخته شد", "ok");
      };
      root.addEventListener("click", (e) => {
        const rn = e.target.closest("[data-renew]");
        if (rn) { e.stopPropagation(); K.subs.renew(rn.dataset.renew); return; }
        const tg = e.target.closest("[data-toggle]");
        if (tg) {
          e.stopPropagation();
          const s = K.store.get("subs", tg.dataset.toggle);
          K.store.update("subs", tg.dataset.toggle, { status: (s.status || "active") === "active" ? "paused" : "active" });
          K.renderPage(); K.toast("وضعیت تغییر کرد", "ok"); return;
        }
        const dl = e.target.closest("[data-del]");
        if (dl) { e.stopPropagation(); K.confirm({ body: "این اشتراک حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("subs", dl.dataset.del); K.renderPage(); K.renderNav(); } }); return; }
        const r = e.target.closest("[data-s]"); if (r) K.subs.new({ id: r.dataset.s });
      });
    }
  };

  /* ------------------------------- list view ----------------------------- */
  function listView(host, list) {
    host.innerHTML = U.toolbar(
      '<div class="search-box"><span>' + K.icon("search") + '</span><input class="inp" id="sq" value="' + K.attr(S.q) + '" placeholder="جست‌وجوی اشتراک…"></div>' +
      U.select({ id: "sstat", value: S.status, options: [{ v: "active", t: "فعال" }, { v: "paused", t: "متوقف" }, { v: "cancelled", t: "لغوشده" }, { v: "all", t: "همه" }] }) +
      U.select({ id: "ssort", value: S.sort, options: [{ v: "next", t: "مرتب: نزدیک‌ترین تمدید" }, { v: "price", t: "مرتب: هزینهٔ ماهانه" }, { v: "name", t: "مرتب: نام" }] }) +
      '<div class="sp"></div><span class="chip b">' + K.fa(list.length) + " اشتراک</span>"
    ) +
      '<div class="card">' + U.table(
        [{ t: "سرویس" }, { t: "دسته" }, { t: "دوره" }, { t: "هزینه" }, { t: "معادل ماهانه", cls: "num" }, { t: "تمدید بعدی" }, { t: "مانده" }, { t: "وضعیت" }, { t: "" }],
        list.map((s) => {
          const n = K.daysLeft(s.next);
          const st = s.status || "active";
          return '<tr data-s="' + s.id + '">' +
            U.td('<b>' + K.esc(s.name) + "</b>" + (s.account ? '<div class="row-s" style="direction:ltr;text-align:start">' + K.esc(s.account) + "</div>" : "")) +
            U.td('<span class="tag">' + K.esc(s.cat || "سایر") + "</span>") +
            U.td(K.fin.cycleName(s.cycle)) +
            U.td(K.money(s.price)) +
            U.td("<b>" + K.money(K.fin.monthlyEq(s.price, s.cycle)) + "</b>", "num") +
            U.td(s.next ? K.fmtJ(K.fromKey(s.next), "mid") : "—") +
            U.td(s.next ? '<span class="badge ' + (n < 0 ? "b-dang" : n <= (s.remind || 5) ? "b-warn" : "b-mute") + '" style="height:20px">' + (n < 0 ? K.fa(-n) + " روز تأخیر" : K.fa(n) + " روز") + "</span>" : "—") +
            U.td('<span class="badge ' + (st === "active" ? "b-ok" : st === "paused" ? "b-warn" : "b-mute") + '">' + (st === "active" ? "فعال" : st === "paused" ? "متوقف" : "لغو") + "</span>") +
            U.td('<button class="btn btn-g btn-ico btn-s" data-toggle="' + s.id + '" title="فعال/توقف">' + K.icon(st === "active" ? "pause" : "play") + "</button>" +
              '<button class="btn btn-g btn-ico btn-s" data-renew="' + s.id + '" title="تمدید شد">' + K.icon("refresh") + "</button>" +
              '<button class="btn btn-g btn-ico btn-s" data-del="' + s.id + '">' + K.icon("trash") + "</button>") + "</tr>";
        }), { empty: "اشتراکی ثبت نشده", emptyIcon: "repeat" }) + "</div>";
  }

  /* ------------------------------ renewal calendar ----------------------- */
  function calView(host) {
    const active = K.store.col("subs").filter((x) => (x.status || "active") === "active");
    if (!S.jy) { const j = K.toJ(K.today()); S.jy = j.jy; S.jm = j.jm; }
    const first = K.toG(S.jy, S.jm, 1);
    const len = K.jMonthLen(S.jy, S.jm);
    const startCol = (first.getDay() + 1) % 7;
    const todayKey = K.fmtG(K.today());

    /* expand every subscription into concrete renewal dates for this month */
    const marks = {};
    active.forEach((s) => {
      const cyc = K.fin.cycle(s.cycle).d;
      let probe = K.fromKey(s.next) || K.today();
      let guard = 0;
      while (K.toJ(probe).jy * 12 + K.toJ(probe).jm < S.jy * 12 + S.jm && guard++ < 400) probe = K.addDays(probe, cyc);
      if (K.toJ(probe).jy === S.jy && K.toJ(probe).jm === S.jm) {
        const k = K.fmtG(probe);
        (marks[k] = marks[k] || []).push(s);
      }
    });
    const monthTotal = K.sum(Object.keys(marks), (k) => K.sum(marks[k], (s) => Number(s.price) || 0));
    const count = K.sum(Object.keys(marks), (k) => marks[k].length);

    let cells = "";
    for (let i = 0; i < startCol; i++) cells += '<div class="cal-cell out" style="min-height:74px"></div>';
    for (let d = 1; d <= len; d++) {
      const date = K.toG(S.jy, S.jm, d), key = K.fmtG(date);
      const dow = (date.getDay() + 1) % 7;
      const ms = marks[key] || [];
      const sum = K.sum(ms, (s) => Number(s.price) || 0);
      cells += '<div class="cal-cell' + (key === todayKey ? " today" : "") + '" data-day="' + key + '" style="min-height:74px;' + (dow === 6 ? "background:var(--danger-soft)" : "") + '">' +
        '<div class="cal-num"><span>' + K.fa(d) + '</span>' + (sum ? '<i>' + K.moneyShort(sum) + "</i>" : "") + "</div>" +
        ms.slice(0, 2).map((s) => '<div class="ev w">' + K.esc(s.name) + "</div>").join("") +
        (ms.length > 2 ? '<div class="hint" style="font-size:9.5px">+' + K.fa(ms.length - 2) + " مورد</div>" : "") +
        "</div>";
    }
    const tail = (7 - ((startCol + len) % 7)) % 7;
    for (let i = 0; i < tail; i++) cells += '<div class="cal-cell out" style="min-height:74px"></div>';

    const upcoming = active.filter((s) => K.daysLeft(s.next) !== null && K.daysLeft(s.next) >= 0)
      .sort((a, b) => K.daysLeft(a.next) - K.daysLeft(b.next)).slice(0, 8);

    host.innerHTML =
      U.toolbar(
        '<button class="btn btn-ico" id="sc-prev">' + K.icon("chevronR") + "</button>" +
        '<b style="font-size:15px;min-width:140px;text-align:center">' + K.J_MONTHS[S.jm - 1] + " " + K.fa(S.jy) + "</b>" +
        '<button class="btn btn-ico" id="sc-next">' + K.icon("chevronL") + "</button>" +
        '<button class="btn" id="sc-today">امروز</button>' +
        '<div class="sp"></div>' +
        '<span class="chip b">' + K.icon("repeat") + K.fa(count) + " تمدید در این ماه</span>" +
        '<span class="chip b">' + K.moneyShort(monthTotal) + " تومان</span>"
      ) +
      '<div style="display:grid;grid-template-columns:minmax(0,1fr) 296px;gap:14px" class="cal-wrap">' +
      '<div class="card pad">' +
      '<div class="cal-grid" style="margin-bottom:6px">' + K.WD.map((w) => '<div class="cal-dow">' + K.esc(w) + "</div>").join("") + "</div>" +
      '<div class="cal-grid" id="scgrid">' + cells + "</div>" +
      '<div class="legend" style="margin-top:12px"><span><i style="background:var(--warn)"></i>تمدید اشتراک</span><span><i style="background:var(--danger)"></i>جمعه</span></div>' +
      "</div>" +
      '<div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
      U.card({
        title: "تمدیدهای پیش‌رو", icon: "clock",
        body: upcoming.length ? upcoming.map((s) => {
          const n = K.daysLeft(s.next);
          return '<div class="row" data-s="' + s.id + '" style="cursor:pointer;align-items:flex-start">' +
            '<i class="dot" style="background:' + (n <= 3 ? "var(--danger)" : n <= 10 ? "var(--warn)" : "var(--brand)") + '"></i>' +
            '<div class="row-main"><div class="row-t" style="white-space:normal;line-height:1.7">' + K.esc(s.name) + "</div>" +
            '<div class="row-s">' + K.fmtJ(K.fromKey(s.next), "mid") + " — " + K.money(s.price) + " (" + K.fin.cycleName(s.cycle) + ")</div></div>" +
            '<span class="badge ' + K.deadlineLabel(s.next).c + '">' + K.esc(K.deadlineLabel(s.next).t) + "</span></div>";
        }).join("") : '<p class="hint">تمدیدی در پیش نیست.</p>'
      }) +
      U.card({
        title: "این ماه", icon: "bars",
        body: (function () {
          const rows = Object.keys(marks).sort().map((k) => ({ k: k, ms: marks[k] }));
          if (!rows.length) return '<p class="hint">در این ماه تمدیدی ثبت نشده.</p>';
          return rows.map((r) => '<div class="row" style="cursor:default"><span class="hint" style="width:66px;flex:none">' + K.fmtJ(K.fromKey(r.k), "mid") + "</span>" +
            '<div class="row-main"><div class="row-t" style="font-size:12.5px;font-weight:500;white-space:normal">' + r.ms.map((s) => K.esc(s.name)).join("، ") + "</div></div>" +
            '<b style="font-size:12px">' + K.moneyShort(K.sum(r.ms, (s) => Number(s.price) || 0)) + "</b></div>").join("");
        })()
      }) +
      "</div></div>";

    const go = (id, fn) => { const e = host.querySelector(id); if (e) e.onclick = fn; };
    go("#sc-prev", () => { S.jm--; if (S.jm < 1) { S.jm = 12; S.jy--; } K.renderPage(); });
    go("#sc-next", () => { S.jm++; if (S.jm > 12) { S.jm = 1; S.jy++; } K.renderPage(); });
    go("#sc-today", () => { const j = K.toJ(K.today()); S.jy = j.jy; S.jm = j.jm; K.renderPage(); });
    host.addEventListener("click", (e) => {
      const day = e.target.closest("[data-day]");
      if (day) {
        const ms = marks[day.dataset.day] || [];
        if (!ms.length) { K.toast("در این روز تمدیدی نیست", "warn"); return; }
        K.modal({
          title: "تمدیدهای " + K.fmtJ(K.fromKey(day.dataset.day), "long"), icon: "repeat", slim: true,
          body: ms.map((s) => '<div class="row" data-s="' + s.id + '"><i class="dot" style="background:var(--warn)"></i>' +
            '<div class="row-main"><div class="row-t">' + K.esc(s.name) + '</div><div class="row-s">' + K.money(s.price) + " — " + K.fin.cycleName(s.cycle) + "</div></div>" +
            '<button class="btn btn-s btn-p" data-renew="' + s.id + '">تمدید شد</button></div>').join(""),
          foot: '<div class="sp"></div><button class="btn" data-close>بستن</button>'
        });
      }
    });
  }

  /* -------------------------------- analysis ----------------------------- */
  function anaView(host) {
    const all = K.store.col("subs");
    const active = all.filter((x) => (x.status || "active") === "active");
    const byCat = {};
    active.forEach((s) => { byCat[s.cat || "سایر"] = (byCat[s.cat || "سایر"] || 0) + K.fin.monthlyEq(s.price, s.cycle); });
    const catData = Object.keys(byCat).map((k) => ({ label: k, value: Math.round(byCat[k]), color: K.colorFor(k) })).sort((a, b) => b.value - a.value);

    const byCycle = {};
    active.forEach((s) => { byCycle[K.fin.cycleName(s.cycle)] = (byCycle[K.fin.cycleName(s.cycle)] || 0) + 1; });

    const mEq = K.sum(active, (s) => K.fin.monthlyEq(s.price, s.cycle));
    const cheapest = active.slice().sort((a, b) => K.fin.monthlyEq(a.price, a.cycle) - K.fin.monthlyEq(b.price, b.cycle))[0];
    const dearest = active.slice().sort((a, b) => K.fin.monthlyEq(b.price, b.cycle) - K.fin.monthlyEq(a.price, a.cycle))[0];
    const yearly = mEq * 12;
    const wasted = K.sum(all.filter((x) => x.status === "paused" || x.status === "cancelled"), (s) => K.fin.yearlyEq(s.price, s.cycle));

    /* 12-month cash schedule */
    const ms = [];
    for (let i = 0; i < 12; i++) {
      const d = new Date(K.today().getFullYear(), K.today().getMonth() + i, 1);
      const j = K.toJ(d);
      let cost = 0;
      active.forEach((s) => {
        const cyc = K.fin.cycle(s.cycle).d;
        let probe = K.fromKey(s.next) || K.today();
        let guard = 0;
        while (K.toJ(probe).jy * 12 + K.toJ(probe).jm < j.jy * 12 + j.jm && guard++ < 400) probe = K.addDays(probe, cyc);
        if (K.toJ(probe).jy === j.jy && K.toJ(probe).jm === j.jm) cost += Number(s.price) || 0;
      });
      ms.push({ label: K.J_MONTHS_S[j.jm - 1], value: Math.round(cost) });
    }

    host.innerHTML =
      '<div class="grid2" style="margin-bottom:14px">' +
      U.card({
        title: "هزینهٔ ماهانه به تفکیک دسته", icon: "pie",
        body: catData.length ? '<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">' + U.donut({ data: catData, size: 150, thickness: 19 }) +
          '<div style="flex:1;min-width:140px">' + U.legend(catData.map((c) => ({ label: c.label, color: c.color, extra: K.moneyShort(c.value) + "/ماه" }))) +
          '<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line)"><div class="hint">مجموع ماهانه</div><b style="font-size:16px">' + K.money(mEq) + "</b>" +
          '<div class="hint">سالانه: ' + K.money(yearly) + "</div></div></div></div>" : '<p class="hint">اشتراک فعالی نیست.</p>'
      }) +
      U.card({
        title: "برنامهٔ پرداخت ۱۲ ماه آینده", icon: "bars",
        body: U.barChart({ data: ms.map((m) => ({ label: m.label, value: m.value, color: "var(--warn)" })), height: 200 })
      }) +
      "</div>" +
      '<div class="grid3">' +
      U.card({
        title: "خلاصهٔ هزینه", icon: "wallet",
        body: '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">معادل ماهانه</div><div class="row-t">' + K.money(mEq) + "</div></div></div>" +
          '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">معادل سالانه</div><div class="row-t">' + K.money(yearly) + "</div></div></div>" +
          '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">گران‌ترین اشتراک</div><div class="row-t">' + (dearest ? K.esc(dearest.name) + " — " + K.money(K.fin.monthlyEq(dearest.price, dearest.cycle)) : "—") + "</div></div></div>" +
          '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">ارزان‌ترین اشتراک</div><div class="row-t">' + (cheapest ? K.esc(cheapest.name) + " — " + K.money(K.fin.monthlyEq(cheapest.price, cheapest.cycle)) : "—") + "</div></div></div>" +
          '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">هزینهٔ اشتراک‌های غیرفعال</div><div class="row-t" style="color:var(--warn)">' + K.money(wasted) + " در سال</div></div></div>"
      }) +
      U.card({
        title: "پراکندگی دوره‌های پرداخت", icon: "repeat",
        body: Object.keys(byCycle).length ? Object.keys(byCycle).map((k) => '<div class="row" style="cursor:default"><div class="row-main"><div class="row-t">' + K.esc(k) + "</div></div>" +
          '<span class="chip b">' + K.fa(byCycle[k]) + " سرویس</span></div>").join("") : '<p class="hint">—</p>'
      }) +
      U.card({
        title: "پیشنهاد کاهش هزینه", icon: "zap",
        body: (function () {
          const tips = [];
          const yearlySubs = active.filter((s) => s.cycle !== "yearly");
          const potSave = K.sum(yearlySubs, (s) => K.fin.yearlyEq(s.price, s.cycle) * 0.16);
          if (potSave > 0) tips.push({ t: "تبدیل به پرداخت سالانه", s: "با تخفیف معمول سالانه، حدود " + K.money(Math.round(potSave)) + " در سال صرفه‌جویی می‌شود." });
          if (wasted > 0) tips.push({ t: "اشتراک‌های غیرفعال", s: "با لغو سرویس‌های متوقف، سالانه " + K.money(Math.round(wasted)) + " آزاد می‌شود." });
          const big = active.filter((s) => K.fin.monthlyEq(s.price, s.cycle) > mEq * 0.3);
          if (big.length) tips.push({ t: "بازبینی گران‌ترین سرویس", s: "«" + big[0].name + "» بیش از ۳۰٪ هزینهٔ ماهانهٔ شماست؛ گزینهٔ رایگان یا جایگزین را بررسی کنید." });
          if (!tips.length) tips.push({ t: "وضعیت مناسب", s: "هزینهٔ اشتراک‌های شما بهینه است." });
          return tips.map((x) => '<div class="row" style="cursor:default;align-items:flex-start"><span style="color:var(--brand)">' + K.icon("zap") + "</span>" +
            '<div class="row-main"><div class="row-t">' + K.esc(x.t) + '</div><div class="row-s" style="white-space:normal;line-height:1.9">' + K.esc(x.s) + "</div></div></div>").join("");
        })()
      }) +
      "</div>";
  }


  K.subs = K.subs || {};
  K.subs.new = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("subs", pre.id) : null;
    const s = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش اشتراک" : "اشتراک جدید", icon: "repeat", ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        U.field({ label: "نام سرویس", req: true, control: '<input class="inp" data-name="name" value="' + K.attr(s.name || "") + '" placeholder="مثلاً: Adobe Creative Cloud" autofocus>' }) +
        U.field({ label: "ارائه‌دهنده", control: '<input class="inp" data-name="provider" value="' + K.attr(s.provider || "") + '">' }) +
        U.field({ label: "دسته", control: U.select({ data: 'data-name="cat"', value: s.cat || "نرم‌افزار", options: CATS.map((c) => ({ v: c, t: c })) }) }) +
        U.field({ label: "دورهٔ پرداخت", control: U.select({ data: 'data-name="cycle"', value: s.cycle || "monthly", options: K.fin.CYCLES.map((c) => ({ v: c.v, t: c.t })) }) }) +
        U.field({ label: "هزینهٔ هر دوره (تومان)", control: '<input class="inp" data-name="price" type="number" value="' + (s.price || "") + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "روش پرداخت", control: U.select({ data: 'data-name="method"', value: s.method || "کارت", options: ["کارت", "انتقال بانکی", "درگاه آنلاین", "کیف پول", "ارز دیجیتال"].map((x) => ({ v: x, t: x })) }) }) +
        U.dateField({ id: "sb-start", label: "تاریخ شروع", value: s.start || K.fmtG(K.today()) }) +
        U.dateField({ id: "sb-next", label: "تاریخ تمدید بعدی", value: s.next || K.fin.nextFromNow(s.cycle || "monthly") }) +
        U.field({ label: "یادآور چند روز قبل", control: '<input class="inp" data-name="remind" type="number" value="' + (s.remind == null ? 5 : s.remind) + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "وضعیت", control: U.select({ data: 'data-name="status"', value: s.status || "active", options: [{ v: "active", t: "فعال" }, { v: "paused", t: "متوقف" }, { v: "cancelled", t: "لغوشده" }] }) }) +
        '<div class="span2">' + U.field({ label: "حساب / ایمیل", control: '<input class="inp" data-name="account" value="' + K.attr(s.account || "") + '" style="direction:ltr;text-align:end" placeholder="sina@example.com">' }) + "</div>" +
        '<div class="span2"><label style="display:flex;gap:9px;align-items:center"><input type="checkbox" id="sb-auto"' + (s.auto ? " checked" : "") + "><span>پرداخت خودکار (تمدید بی‌وقفه)</span></label></div>" +
        '<div class="span2">' + U.field({ label: "یادداشت", control: '<textarea class="inp" data-name="note" style="min-height:60px">' + K.esc(s.note || "") + "</textarea>" }) + "</div>" +
        "</div>",
      after: (mm) => {
        U.bindDates(mm.body);
        mm.body.querySelector('[data-name="cycle"]').addEventListener("change", (e) => {
          if (!edit) U.dateSet("sb-next", K.fin.nextFromNow(e.target.value));
        });
      },
      onSubmit: (fd) => {
        if (!fd.name) { K.toast("نام سرویس لازم است", "err"); return false; }
        fd.start = U.dateValue("sb-start"); fd.next = U.dateValue("sb-next");
        fd.auto = K.$("#sb-auto").checked;
        if (edit) K.store.update("subs", edit.id, fd); else K.store.insert("subs", fd);
        K.toast("اشتراک ذخیره شد", "ok"); K.renderPage(); K.renderNav();
      }
    });
    if (edit) {
      m.foot.insertAdjacentHTML("afterbegin", '<button class="btn btn-g" id="sb-log">' + K.icon("wallet") + "ثبت هزینه</button>");
      m.foot.querySelector("#sb-log").onclick = () => { m.close(); K.subs.logExpense(edit.id); };
    }
  };

  K.subs.renew = function (id) {
    const s = K.store.get("subs", id); if (!s) return;
    const m = K.modal({
      title: "تمدید — " + s.name, icon: "refresh", slim: true,
      body: '<p class="hint" style="margin-bottom:12px">تاریخ تمدید به دورهٔ بعد منتقل می‌شود و در صورت تمایل، هزینه به‌عنوان تراکنش ثبت خواهد شد.</p>' +
        '<div class="field" style="margin-bottom:10px"><label>تاریخ تمدید بعدی</label><div class="inp" style="display:flex;align-items:center;font-weight:600">' + K.fmtJ(K.fromKey(K.fin.advance(s.next || K.fmtG(K.today()), s.cycle)), "long") + "</div></div>" +
        '<div class="field" style="margin-bottom:10px"><label>مبلغ پرداختی (تومان)</label><input class="inp" id="rn-a" type="number" value="' + (s.price || 0) + '" style="direction:ltr;text-align:end"></div>' +
        '<label style="display:flex;gap:9px;align-items:center"><input type="checkbox" id="rn-tx" checked><span>ثبت به‌عنوان هزینه در بخش مالی</span></label>',
      foot: '<div class="sp"></div><button class="btn" data-close>انصراف</button><button class="btn btn-p" id="rn-ok">ثبت تمدید</button>'
    });
    m.foot.querySelector("#rn-ok").onclick = () => {
      const next = K.fin.advance(s.next || K.fmtG(K.today()), s.cycle);
      K.store.update("subs", id, { next: next });
      if (m.body.querySelector("#rn-tx").checked) {
        K.store.insert("transactions", {
          kind: "out", amount: Number(m.body.querySelector("#rn-a").value) || 0, date: K.fmtG(K.today()),
          cat: "", projectId: "", desc: "تمدید اشتراک — " + s.name, method: s.method || "کارت"
        });
      }
      m.close(); K.renderPage(); K.toast("تمدید ثبت شد", "ok");
    };
  };

  K.subs.logExpense = function (id) {
    const s = K.store.get("subs", id); if (!s) return;
    K.store.insert("transactions", { kind: "out", amount: s.price || 0, date: K.fmtG(K.today()), cat: "", projectId: "", desc: "اشتراک — " + s.name, method: s.method || "کارت" });
    K.toast("هزینه ثبت شد", "ok");
  };
})(window.K);
