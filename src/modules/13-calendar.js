/* ==========================================================================
   13 — Calendar (Jalali / Hijri / Gregorian)
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const C = { mode: "j", view: "month", jy: 0, jm: 0, anchor: "" };
  /* نمای تقویم (روز / هفته / ماه) در حافظهٔ محلی می‌ماند */
  try {
    const v = K.store.ui().calView;
    if (v === "day" || v === "week" || v === "month") C.view = v;
  } catch (e) { }

  /* toggleable calendar layers (persisted in UI prefs) */
  const LAYERS = [
    { k: "ev", t: "رویدادها", i: "calendar" },
    { k: "task", t: "کارها", i: "checkSquare" },
    { k: "dl", t: "مهلت پروژه", i: "flag" },
    { k: "cls", t: "کلاس‌ها", i: "cap" },
    { k: "sub", t: "تمدید اشتراک", i: "repeat" },
    { k: "inst", t: "اقساط", i: "percent" },
    { k: "job", t: "تحویل خدمات", i: "clipboard" }
  ];
  const DEFAULT_LAYERS = { ev: true, task: true, dl: true, cls: true, sub: true, inst: true, job: true };
  const LAYER_COLORS = {
    ev: "var(--brand)", task: "var(--warn)", dl: "var(--danger)", cls: "var(--ok)",
    sub: "var(--violet)", inst: "var(--amber)", job: "var(--info)"
  };
  function layers() {
    const saved = (K.store.ui().calLayers) || {};
    const out = {};
    LAYERS.forEach((l) => { out[l.k] = saved[l.k] === undefined ? DEFAULT_LAYERS[l.k] : !!saved[l.k]; });
    return out;
  }
  function toggleLayer(k) {
    const cur = layers();
    cur[k] = !cur[k];
    K.store.setUI("calLayers", cur);
    K.renderPage();
  }

  /* everything that lands on a specific day, per layer */
  function layerMarks(cells) {
    const out = { ev: {}, task: {}, dl: {}, cls: {}, sub: {}, inst: {}, job: {} };
    const first = cells[0].date, last = cells[cells.length - 1].date;
    const push = (bucket, key, obj) => { (out[bucket][key] = out[bucket][key] || []).push(obj); };

    K.store.col("events").forEach((e) => push("ev", e.date, { t: e.title, k: e.kind || "event", id: e.id }));
    K.store.col("tasks").forEach((x) => { if (!x.done && x.due) push("task", x.due, { t: x.title, id: x.id }); });
    K.store.col("projects").forEach((p) => { if (p.deadline && p.stage !== "s8") push("dl", p.deadline, { t: p.title, id: p.id }); });
    K.store.col("classes").forEach((c) => {
      for (let d = new Date(first); d <= last; d = K.addDays(d, 1)) {
        if (((d.getDay() + 1) % 7) === c.weekday) push("cls", K.fmtG(d), { t: c.title, time: c.time, id: c.id });
      }
    });
    K.store.col("subs").forEach((s) => {
      if ((s.status || "active") !== "active") return;
      const cyc = K.fin.cycle(s.cycle).d;
      let probe = K.fromKey(s.next) || K.today(), guard = 0;
      while (probe < first && guard++ < 600) probe = K.addDays(probe, cyc);
      while (probe <= last && guard++ < 600) { push("sub", K.fmtG(probe), { t: s.name, price: s.price, id: s.id }); probe = K.addDays(probe, cyc); }
    });
    if (K.fin && K.fin.instSchedule) {
      K.store.col("installments").forEach((p) => K.fin.instSchedule(p).filter((r) => !r.paidAt).forEach((r) => push("inst", r.due, { t: p.title + " — قسط " + K.fa(r.n), price: r.amount, id: p.id })));
    }
    K.store.col("jobs").forEach((j) => { if (j.due && j.status !== "delivered" && j.status !== "canceled") push("job", j.due, { t: j.no + " — " + (j.customer || ""), id: j.id }); });
    return out;
  }

  function initCursor() {
    if (C.jy) return;
    const j = K.toJ(K.today()); C.jy = j.jy; C.jm = j.jm; C.anchor = K.fmtG(K.today());
  }

  function monthCells() {
    const out = [];
    if (C.mode === "h") {
      const days = K.hMonthDays(K.fromKey(C.anchor));
      const first = days.length ? days[0].date : K.today();
      const startCol = (first.getDay() + 1) % 7;
      for (let i = 0; i < startCol; i++) out.push({ out: true, date: K.addDays(first, -(startCol - i)) });
      days.forEach((d) => out.push({ out: false, date: d.date, num: d.d }));
      const last = days.length ? days[days.length - 1].date : first;
      let k = 1;
      while (out.length % 7 !== 0) out.push({ out: true, date: K.addDays(last, k++) });
      return out;
    }
    const first = C.mode === "j" ? K.toG(C.jy, C.jm, 1) : new Date(Number(C.anchor.slice(0, 4)), Number(C.anchor.slice(5, 7)) - 1, 1);
    const len = C.mode === "j" ? K.jMonthLen(C.jy, C.jm) : new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const startCol = (first.getDay() + 1) % 7;
    for (let i = 0; i < startCol; i++) out.push({ out: true, date: K.addDays(first, -(startCol - i)) });
    for (let i = 1; i <= len; i++) out.push({ out: false, date: C.mode === "j" ? K.toG(C.jy, C.jm, i) : new Date(first.getFullYear(), first.getMonth(), i), num: i });
    const last = out[out.length - 1].date;
    let k = 1;
    while (out.length % 7 !== 0) out.push({ out: true, date: K.addDays(last, k++) });
    return out;
  }

  function title() {
    if (C.view === "week") {
      const s = K.startOfWeek(K.fromKey(C.anchor || K.fmtG(K.today())));
      const e = K.addDays(s, 6);
      return K.fmtJ(s, "md") + " تا " + K.fmtJ(e, "md") + " " + K.fa(K.toJ(e).jy);
    }
    if (C.view === "day") {
      const d = K.fromKey(C.anchor || K.fmtG(K.today()));
      return K.fmtJw(d) + " " + K.fmtJ(d, "long");
    }
    if (C.mode === "h") {
      const h = K.toH(K.fromKey(C.anchor));
      return h ? K.H_MONTHS[h.hm - 1] + " " + K.fa(h.hy) : "—";
    }
    if (C.mode === "g") {
      const d = K.fromKey(C.anchor);
      return K.G_MONTHS[d.getMonth()] + " " + K.fa(d.getFullYear());
    }
    return K.J_MONTHS[C.jm - 1] + " " + K.fa(C.jy);
  }

  K.pages.calendar = {
    render: function (root) {
      initCursor();
      if (!C.anchor) C.anchor = K.fmtG(K.today());
      if (C.view === "week") return renderWeek(root);
      if (C.view === "day") return renderDay(root);
      const cells = monthCells();
      const todayKey = K.fmtG(K.today());
      const upcoming = upcomingEvents();

      const marks = layerMarks(cells);
      const lay = layers();
      const inMonth = cells.filter((c) => !c.out);
      const nEv = K.sum(inMonth, (c) => (marks.ev[K.fmtG(c.date)] || []).length);
      const nDl = K.sum(inMonth, (c) => (marks.dl[K.fmtG(c.date)] || []).length);
      const nCls = K.sum(inMonth, (c) => (marks.cls[K.fmtG(c.date)] || []).length);

      root.innerHTML = chrome() +
        '<div style="display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:14px" class="cal-wrap">' +
        '<div class="card pad">' +
        '<div class="cal-hero">' +
        '<div><div class="cal-hero-m">' + K.esc(title()) + "</div>" +
        '<div class="cal-hero-s">' + K.esc(K.fmtJw(K.today())) + " " + K.esc(K.fmtJ(K.today(), "long")) + "</div></div>" +
        '<div class="cal-hero-stats">' +
        '<span class="cal-stat"><i style="background:var(--brand)"></i>' + K.fa(nEv) + " رویداد</span>" +
        '<span class="cal-stat"><i style="background:var(--ok)"></i>' + K.fa(nCls) + " کلاس</span>" +
        '<span class="cal-stat"><i style="background:var(--danger)"></i>' + K.fa(nDl) + " مهلت</span>" +
        "</div></div>" +
        '<div class="cal-dows">' + K.WD.map((w, i) => '<div class="cal-dow' + (i === 6 ? " fri" : "") + '">' + K.esc(w) + "</div>").join("") + "</div>" +
        '<div class="cal-grid" id="cgrid">' +
        cells.map((c) => cell(c, todayKey, marks, lay)).join("") +
        "</div>" +
        '<div class="cal-layers">' + LAYERS.map((l) =>
          '<button class="cal-layer' + (lay[l.k] ? " on" : "") + '" data-layer="' + l.k + '">' +
          '<i class="cl-dot" style="background:' + LAYER_COLORS[l.k] + '"></i>' + K.esc(l.t) + "</button>").join("") +
        "</div>" +
        "</div>" +
        '<div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
        U.card({
          title: "پیش‌رو", icon: "clock",
          body: upcoming.length ? upcoming.map((e) =>
            '<div class="row" data-jump="' + e.date + '"><i class="dot" style="background:' + e.color + '"></i>' +
            '<div class="row-main"><div class="row-t" style="white-space:normal;line-height:1.7">' + K.esc(e.title) + '</div><div class="row-s">' + K.fmtJ(K.fromKey(e.date), "mid") + (e.time ? " — " + K.fa(e.time) : "") + "</div></div>" +
            (e.days === 0 ? '<span class="badge b-dang">امروز</span>' : '<span class="badge b-mute">' + K.fa(e.days) + " روز</span>") + "</div>").join("")
            : '<p class="hint">رویدادی در پیش نیست.</p>'
        }) +
        U.card({
          title: "خلاصهٔ ماه", icon: "bars",
          body: monthSummary()
        }) +
        "</div></div>";

      /* bindings */
      bindChrome(root);
      root.querySelector("#cgrid").addEventListener("click", (e) => {
        const c = e.target.closest("[data-day]"); if (c) K.calendar.day(K.fromKey(c.dataset.day));
      });
      root.querySelectorAll("[data-layer]").forEach((b) => { b.onclick = () => toggleLayer(b.dataset.layer); });
      root.addEventListener("click", (e) => {
        const j = e.target.closest("[data-jump]"); if (j) K.calendar.day(K.fromKey(j.dataset.jump));
      });
    }
  };

  /* ------------------------- toolbar bindings (shared) -------------------- */
  function bindChrome(root) {
    const vm = root.querySelector("#cview");
    if (vm) vm.addEventListener("click", (e) => {
      const b = e.target.closest("[data-v]"); if (!b) return;
      C.view = b.dataset.v;
      if (C.view === "month" && C.anchor) { const j = K.toJ(K.fromKey(C.anchor)); C.jy = j.jy; C.jm = j.jm; }
      if (!C.anchor) C.anchor = K.fmtG(K.today());
      try { K.store.setUI("calView", C.view); } catch (e2) { }
      K.renderPage();
    });
    const mm = root.querySelector("#cmode");
    if (mm) mm.addEventListener("click", (e) => {
      const b = e.target.closest("[data-m]"); if (!b) return;
      C.mode = b.dataset.m;
      if (C.mode === "h") C.anchor = C.anchor || K.fmtG(K.today());
      K.renderPage();
    });
    const on = (sel, fn) => { const el = root.querySelector(sel); if (el) el.onclick = fn; };
    on("#c-prev", () => shift(-1));
    on("#c-next", () => shift(1));
    on("#c-today", () => { C.anchor = K.fmtG(K.today()); const j = K.toJ(K.today()); C.jy = j.jy; C.jm = j.jm; K.renderPage(); });
    on("#c-new", () => K.calendar.newEvent(C.view === "day" ? { date: C.anchor } : undefined));
    on("#c-hol", () => K.calendar.holidays());
    on("#c-ics", () => K.ics.dialog());
  }

  /* --------------------------- shared toolbar ---------------------------- */
  function chrome() {
    return U.toolbar(
      '<div class="seg" id="cview">' +
      '<button data-v="day" class="' + (C.view === "day" ? "on" : "") + '">روز</button>' +
      '<button data-v="week" class="' + (C.view === "week" ? "on" : "") + '">هفته</button>' +
      '<button data-v="month" class="' + (C.view === "month" ? "on" : "") + '">ماه</button></div>' +
      (C.view === "month"
        ? '<div class="seg" id="cmode"><button data-m="j" class="' + (C.mode === "j" ? "on" : "") + '">شمسی</button>' +
          '<button data-m="h" class="' + (C.mode === "h" ? "on" : "") + '">قمری</button>' +
          '<button data-m="g" class="' + (C.mode === "g" ? "on" : "") + '">میلادی</button></div>'
        : "") +
      '<button class="btn btn-ico" id="c-prev" title="قبلی">' + K.icon("chevronR") + "</button>" +
      '<b style="font-size:15px;min-width:180px;text-align:center">' + K.esc(title()) + "</b>" +
      '<button class="btn btn-ico" id="c-next" title="بعدی">' + K.icon("chevronL") + "</button>" +
      '<button class="btn" id="c-today">امروز</button>' +
      '<div class="sp"></div>' +
      '<span class="chip b">' + K.icon("calendar") + K.fa(K.store.col("events").length) + " رویداد</span>" +
      '<button class="btn" id="c-ics">' + K.icon("download") + "خروجی ICS</button>" +
      '<button class="btn" id="c-hol">' + K.icon("star") + "تعطیلات</button>" +
      '<button class="btn btn-p" id="c-new">' + K.icon("plus") + "رویداد جدید</button>"
    );
  }

  /* ----------------------------- items of a day --------------------------- */
  const KIND = {
    event: { c: "var(--brand)", i: "calendar", t: "رویداد" },
    class: { c: "var(--ok)", i: "cap", t: "کلاس" },
    deadline: { c: "var(--danger)", i: "flag", t: "مهلت" },
    task: { c: "var(--warn)", i: "checkSquare", t: "کار" },
    job: { c: "var(--info)", i: "clipboard", t: "تحویل" }
  };

  function dayItems(date) {
    const key = K.fmtG(date);
    const out = [];
    K.store.col("events").forEach((e) => {
      if (e.date === key) out.push({ t: e.title, time: e.time || "", kind: e.kind === "class" ? "class" : "event", id: e.id, ref: "event" });
    });
    K.store.col("tasks").forEach((x) => { if (!x.done && x.due === key) out.push({ t: x.title, time: "", kind: "task", id: x.id, ref: "task" }); });
    K.store.col("projects").forEach((p) => { if (p.deadline === key && p.stage !== "s8") out.push({ t: "مهلت: " + p.title, time: "", kind: "deadline", id: p.id, ref: "project" }); });
    K.store.col("jobs").forEach((j) => { if (j.due === key && j.status !== "delivered" && j.status !== "canceled") out.push({ t: (j.no || "") + " — " + (j.customer || ""), time: "", kind: "job", id: j.id, ref: "job" }); });
    const wd = (date.getDay() + 1) % 7;
    K.store.col("classes").forEach((c) => { if (c.weekday === wd) out.push({ t: c.title, time: c.time || "", kind: "class", id: c.id, ref: "class" }); });
    out.sort((a, b) => String(a.time || "99:99").localeCompare(String(b.time || "99:99")));
    return out;
  }

  /* ------------------------------- week view ------------------------------ */
  function renderWeek(root) {
    const start = K.startOfWeek(K.fromKey(C.anchor || K.fmtG(K.today())));
    const todayKey = K.fmtG(K.today());
    const cols = [];
    for (let i = 0; i < 7; i++) {
      const d = K.addDays(start, i);
      const key = K.fmtG(d);
      const j = K.toJ(d);
      const items = dayItems(d);
      const hol = K.holidayOf(d);
      const isToday = key === todayKey;
      cols.push('<div class="cw-col' + (isToday ? " today" : "") + '" data-day="' + key + '">' +
        '<div class="cw-head">' +
        '<span class="cw-dow">' + K.WD[(d.getDay() + 1) % 7] + "</span>" +
        '<span class="cw-num">' + K.fa(j.jd) + "<small>" + K.J_MONTHS_S[j.jm - 1] + "</small></span>" +
        "</div>" +
        (hol ? '<div class="cw-hol">' + K.esc(hol.title) + "</div>" : "") +
        '<div class="cw-body">' +
        (items.length
          ? items.slice(0, 8).map((x) => {
            const k = KIND[x.kind] || KIND.event;
            return '<div class="cw-ev" style="border-inline-start-color:' + k.c + '" title="' + K.attr(k.t + " — " + x.t) + '">' +
              (x.time ? "<b>" + K.fa(x.time) + "</b>" : "") +
              "<span>" + K.esc(x.t) + "</span></div>";
          }).join("")
          : '<div class="cw-empty">—</div>') +
        (items.length > 8 ? '<div class="hint" style="padding:2px 4px">+' + K.fa(items.length - 8) + " مورد</div>" : "") +
        "</div></div>");
    }

    root.innerHTML = chrome() +
      '<div class="card"><div class="card-body" style="padding:10px">' +
      '<div class="cal-week">' + cols.join("") + "</div>" +
      '<div class="legend" style="margin-top:10px;padding:0 4px"><span><i style="background:var(--brand)"></i>رویداد</span>' +
      '<span><i style="background:var(--ok)"></i>کلاس</span><span><i style="background:var(--danger)"></i>مهلت</span>' +
      '<span><i style="background:var(--warn)"></i>کار</span><span><i style="background:var(--info)"></i>تحویل</span></div>' +
      "</div></div>";

    bindChrome(root);
    const host = root.querySelector(".cal-week");
    if (host) host.addEventListener("click", (e) => {
      const c = e.target.closest("[data-day]");
      if (c) K.calendar.day(K.fromKey(c.dataset.day));
    });
  }

  /* -------------------------------- day view ------------------------------ */
  function renderDay(root) {
    const d = K.fromKey(C.anchor || K.fmtG(K.today()));
    const key = K.fmtG(d);
    const items = dayItems(d);
    const hol = K.holidayOf(d);

    const rows = items.map((x) => {
      const k = KIND[x.kind] || KIND.event;
      return '<div class="row" data-item="' + K.attr(x.ref) + ":" + K.attr(x.id) + '">' +
        '<span class="cd-time">' + (x.time ? K.fa(x.time) : "—") + "</span>" +
        '<span style="color:' + k.c + '">' + K.icon(k.i) + "</span>" +
        '<div class="row-main"><div class="row-t">' + K.esc(x.t) + "</div>" +
        '<div class="row-s">' + K.esc(k.t) + "</div></div></div>";
    }).join("");

    root.innerHTML = chrome() +
      '<div class="card"><div class="card-head">' +
      "<h3>" + K.esc(K.fmtJw(d) + " — " + K.fmtJ(d, "long")) + "</h3>" +
      '<span class="chip b">' + K.fa(items.length) + " مورد</span>" +
      '<div class="sp"></div>' +
      '<button class="btn btn-s btn-g" id="cd-add">' + K.icon("plus") + "رویداد این روز</button>" +
      "</div>" +
      '<div class="card-body">' +
      (hol ? '<div class="cw-hol" style="margin-bottom:10px">' + K.esc(hol.title) + "</div>" : "") +
      (items.length ? rows : U.empty("coffee", "این روز خالی است", "رویداد، کار یا مهلتی برای این روز ثبت نشده.")) +
      "</div></div>";

    bindChrome(root);
    const add = root.querySelector("#cd-add");
    if (add) add.onclick = () => K.calendar.newEvent({ date: key });
    root.addEventListener("click", (e) => {
      const it = e.target.closest("[data-item]"); if (!it) return;
      const parts = it.dataset.item.split(":");
      const ref = parts[0], id = parts.slice(1).join(":");
      if (ref === "event") K.calendar.day(d);
      else if (ref === "task") K.tasks.open(id);
      else if (ref === "project") { K.go("projects"); setTimeout(() => K.projects.open(id), 110); }
      else if (ref === "job") { K.go("services"); setTimeout(() => K.services.open(id), 110); }
    });
  }

  function shift(d) {
    if (C.view === "week") { C.anchor = K.fmtG(K.addDays(K.fromKey(C.anchor || K.fmtG(K.today())), d * 7)); K.renderPage(); return; }
    if (C.view === "day") { C.anchor = K.fmtG(K.addDays(K.fromKey(C.anchor || K.fmtG(K.today())), d)); K.renderPage(); return; }
    if (C.mode === "j") { C.jm += d; if (C.jm > 12) { C.jm = 1; C.jy++; } if (C.jm < 1) { C.jm = 12; C.jy--; } C.anchor = K.fmtG(K.toG(C.jy, C.jm, 1)); }
    else if (C.mode === "g") { const dt = K.fromKey(C.anchor); const nd = new Date(dt.getFullYear(), dt.getMonth() + d, 1); C.anchor = K.fmtG(nd); }
    else { C.anchor = K.fmtG(K.addDays(K.fromKey(C.anchor), d * 30)); }
    K.renderPage();
  }

  function cell(c, todayKey, marks, lay) {
    const key = K.fmtG(c.date);
    const isToday = key === todayKey;
    const dow = (c.date.getDay() + 1) % 7;
    const j = K.toJ(c.date), h = K.toH(c.date);
    const hol = K.holidayOf(c.date);
    const main = C.mode === "j" ? j.jd : C.mode === "g" ? c.date.getDate() : (c.num || 0);
    const alt = C.mode === "j" ? (h ? K.fa(h.hd) : "") : K.fa(j.jd);

    /* آیتم‌های روز از marks می‌آید تا لایه‌های خاموش حذف شوند */
    const items = [];
    const push = (bucket, cls, ico, withTime) => {
      if (!lay[bucket]) return;
      (marks[bucket][key] || []).forEach((x) => items.push({ t: x.t, c: cls, i: ico, time: withTime ? x.time : "" }));
    };
    push("ev", "i", "calendar", true);
    push("cls", "g", "cap", true);
    push("dl", "d", "flag", false);
    push("task", "w", "checkSquare", false);
    push("job", "j", "clipboard", false);
    push("inst", "a", "percent", false);
    push("sub", "v", "repeat", false);
    items.sort((a, b) => String(a.time || "99:99").localeCompare(String(b.time || "99:99")));

    return '<div class="cal-cell' + (isToday ? " today" : "") + (c.out ? " out" : "") + (dow === 6 ? " fri" : "") + '" data-day="' + key + '">' +
      '<div class="cal-top"><span class="cal-d">' + K.fa(main) + "</span>" +
      (alt ? '<span class="cal-h">' + alt + "</span>" : "") +
      (isToday ? '<span class="cal-today">امروز</span>' : "") + "</div>" +
      (hol ? '<div class="cal-hol">' + K.esc(hol.title) + "</div>" : "") +
      '<div class="cal-evs">' +
      items.slice(0, 3).map((x) =>
        '<div class="ev ' + x.c + '">' + (x.time ? "<b>" + K.fa(x.time) + "</b>" : "") + "<span>" + K.esc(x.t) + "</span></div>").join("") +
      "</div>" +
      (items.length > 3 ? '<div class="cal-more">+' + K.fa(items.length - 3) + " مورد</div>" : "") +
      "</div>";
  }


  function upcomingEvents() {
    const t = K.today(), out = [];
    K.store.col("events").forEach((e) => {
      const n = K.daysLeft(e.date);
      if (n !== null && n >= 0 && n <= 45) out.push({ title: e.title, date: e.date, time: e.time, days: n, color: e.kind === "deadline" ? "var(--danger)" : e.kind === "meeting" ? "var(--info)" : "var(--brand)" });
    });
    K.store.col("projects").forEach((p) => {
      const n = K.daysLeft(p.deadline);
      if (n !== null && n >= 0 && n <= 45 && p.stage !== "s8") out.push({ title: "مهلت: " + p.title, date: p.deadline, days: n, color: "var(--danger)" });
    });
    K.store.col("licenses").forEach((l) => {
      const n = K.daysLeft(l.end);
      if (n !== null && n >= 0 && n <= 45) out.push({ title: "انقضای لایسنس: " + l.name, date: l.end, days: n, color: "var(--warn)" });
    });
    return out.sort((a, b) => a.days - b.days).slice(0, 12);
  }

  function monthSummary() {
    const cells = monthCells();
    const inMonth = cells.filter((c) => !c.out);
    const evs = K.sum(inMonth, (c) => K.store.col("events").filter((e) => e.date === K.fmtG(c.date)).length);
    const dl = K.sum(inMonth, (c) => K.store.col("projects").filter((p) => p.deadline === K.fmtG(c.date)).length);
    const hol = K.sum(inMonth, (c) => K.holidayOf(c.date) ? 1 : 0);
    const fri = K.sum(inMonth, (c) => ((c.date.getDay() + 1) % 7) === 6 ? 1 : 0);
    return '<div class="grid2" style="gap:9px">' +
      '<div class="kpi" style="padding:10px"><div class="kpi-top">' + K.ico("calendar") + "رویدادها</div><div class='kpi-val' style='font-size:18px'>" + K.fa(evs) + "</div></div>" +
      '<div class="kpi" style="padding:10px"><div class="kpi-top">' + K.ico("flag") + "مهلت‌ها</div><div class='kpi-val' style='font-size:18px'>" + K.fa(dl) + "</div></div>" +
      '<div class="kpi" style="padding:10px"><div class="kpi-top">' + K.ico("star") + "تعطیلات</div><div class='kpi-val' style='font-size:18px'>" + K.fa(hol) + "</div></div>" +
      '<div class="kpi" style="padding:10px"><div class="kpi-top">' + K.ico("coffee") + "جمعه‌ها</div><div class='kpi-val' style='font-size:18px'>" + K.fa(fri) + "</div></div>" +
      "</div>";
  }

  /* ------------------------------ day panel ------------------------------ */
  K.calendar = K.calendar || {};
  K.calendar.day = function (date) {
    const key = K.fmtG(date);
    const j = K.toJ(date), h = K.toH(date);
    const hol = K.holidayOf(date);
    const evs = K.store.col("events").filter((e) => e.date === key);
    const wd = (date.getDay() + 1) % 7;
    const cls = K.store.col("classes").filter((c) => c.weekday === wd);
    const tasks = K.store.col("tasks").filter((x) => x.due === key);
    const projs = K.store.col("projects").filter((p) => p.deadline === key);
    const logs = K.store.col("timeLogs").filter((l) => K.fmtG(new Date(l.start)) === key);

    const m = K.modal({
      title: K.fmtJ(date, "long"), icon: "calendar", wide: true, focus: false,
      head: '<span class="badge b-brand">' + K.esc(K.WD[wd]) + "</span>" + (hol ? '<span class="badge b-warn">' + K.esc(hol.title) + "</span>" : ""),
      body:
        '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px">' +
        '<span class="chip b">' + K.icon("sun") + K.fmtJ(date, "long") + "</span>" +
        '<span class="chip b">' + K.icon("moonStar") + K.fmtH(date) + "</span>" +
        '<span class="chip b">' + K.icon("globe") + K.fmtGl(date) + "</span>" +
        '<div style="flex:1"></div><button class="btn btn-s btn-p" id="cd-add">' + K.icon("plus") + "رویداد</button></div>" +

        '<div class="grid2">' +
        '<div>' +
        U.card({
          title: "رویدادها", icon: "calendar",
          body: evs.length ? evs.map((e) => '<div class="row"><i class="dot" style="background:' + (e.kind === "deadline" ? "var(--danger)" : e.kind === "meeting" ? "var(--info)" : "var(--brand)") + '"></i>' +
            '<div class="row-main"><div class="row-t">' + K.esc(e.title) + '</div><div class="row-s">' + K.fa(e.time || "") + (e.note ? " — " + K.esc(e.note) : "") + "</div></div>" +
            '<button class="btn btn-s btn-g" data-ee="' + e.id + '">' + K.icon("edit") + '</button><button class="btn btn-s btn-g" data-de="' + e.id + '">' + K.icon("trash") + "</button></div>").join("")
            : '<p class="hint">رویدادی نیست.</p>'
        }) +
        (cls.length ? '<div style="margin-top:12px">' + U.card({
          title: "کلاس‌ها", icon: "cap",
          body: cls.map((c) => '<div class="row"><i class="dot" style="background:' + (c.color || "var(--ok)") + '"></i><div class="row-main"><div class="row-t">' + K.esc(c.title) + '</div>' +
            '<div class="row-s">' + K.fa(c.time) + " — " + K.fa(c.dur) + " دقیقه — " + K.esc(c.place || "") + "</div></div>" +
            '<span class="badge b-ok">' + K.fa((c.students || []).length) + " شاگرد</span></div>").join("")
        }) + "</div>" : "") +
        "</div>" +
        "<div>" +
        U.card({
          title: "کارها", icon: "checkSquare",
          body: tasks.length ? tasks.map((x) => '<div class="row" data-dt="' + x.id + '"><button class="btn btn-g btn-ico btn-s" data-ddone="' + x.id + '">' + K.icon(x.done ? "checkCircle" : "check") + '</button><div class="row-main"><div class="row-t" style="' + (x.done ? "text-decoration:line-through;opacity:.6" : "") + '">' + K.esc(x.title) + "</div></div>" + U.priorityBadge(x.prio) + "</div>").join("")
            : '<p class="hint">کاری برای این روز نیست.</p>'
        }) +
        (projs.length ? '<div style="margin-top:12px">' + U.card({
          title: "مهلت پروژه‌ها", icon: "flag",
          body: projs.map((p) => '<div class="row" data-dp="' + p.id + '"><i class="dot" style="background:var(--danger)"></i><div class="row-main"><div class="row-t">' + K.esc(p.title) + '</div><div class="row-s">' + K.esc((K.store.stage(p.stage) || {}).name || "") + "</div></div></div>").join("")
        }) + "</div>" : "") +
        (logs.length ? '<div style="margin-top:12px">' + U.card({
          title: "زمان کارکرد", icon: "clock",
          body: '<p><b>' + K.fa(Math.floor(K.sum(logs, (l) => l.mins) / 60)) + " ساعت و " + K.fa(K.sum(logs, (l) => l.mins) % 60) + "</b> دقیقه</p>" +
            logs.map((l) => '<div class="row" style="cursor:default"><i class="dot" style="background:var(--brand)"></i><div class="row-main"><div class="row-t">' + K.esc((K.store.project(l.projectId) || {}).title || "بدون پروژه") + '</div><div class="row-s">' + K.fa(l.mins) + " دقیقه</div></div></div>").join("")
        }) + "</div>" : "") +
        "</div></div>",
      foot: '<button class="btn btn-g" id="cd-task">' + K.icon("plus") + "افزودن کار به این روز</button><div class='sp'></div><button class='btn' data-close>بستن</button>"
    });

    m.body.querySelector("#cd-add").onclick = () => { m.close(); K.calendar.newEvent({ date: key }); };
    m.foot.querySelector("#cd-task").onclick = () => { m.close(); K.tasks.new({ due: key }); };
    m.body.addEventListener("click", (e) => {
      const de = e.target.closest("[data-de]");
      if (de) { K.store.remove("events", de.dataset.de); m.close(); K.calendar.day(date); return; }
      const ee = e.target.closest("[data-ee]");
      if (ee) { m.close(); K.calendar.newEvent({ id: ee.dataset.ee }); return; }
      const dd = e.target.closest("[data-ddone]"); if (dd) { K.tasks.toggle(dd.dataset.ddone); m.close(); return; }
      const dp = e.target.closest("[data-dp]"); if (dp) { m.close(); K.go("projects"); setTimeout(() => K.projects.open(dp.dataset.dp), 110); return; }
      const dt = e.target.closest("[data-dt]"); if (dt) { m.close(); K.tasks.open(dt.dataset.dt); }
    });
  };

  K.calendar.goto = function (key) {
    const d = K.fromKey(key); const j = K.toJ(d);
    C.jy = j.jy; C.jm = j.jm; C.anchor = key;
    K.calendar.day(d);
  };

  K.calendar.newEvent = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("events", pre.id) : null;
    const e = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش رویداد" : "رویداد جدید", icon: "calendar", ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        '<div class="span2">' + U.field({ label: "عنوان", req: true, control: '<input class="inp" data-name="title" value="' + K.attr(e.title || "") + '" placeholder="مثلاً: جلسهٔ بازبینی با مشتری" autofocus>' }) + "</div>" +
        U.dateField({ id: "ev-date", label: "تاریخ", value: e.date || K.fmtG(K.today()) }) +
        U.field({ label: "ساعت", control: '<input class="inp" data-name="time" value="' + K.attr(e.time || "") + '" placeholder="۱۴:۳۰" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "نوع", control: U.select({ data: 'data-name="kind"', value: e.kind || "event", options: [{ v: "event", t: "رویداد" }, { v: "meeting", t: "جلسه" }, { v: "deadline", t: "مهلت" }, { v: "class", t: "کلاس" }, { v: "personal", t: "شخصی" }] }) }) +
        U.field({ label: "پروژهٔ مرتبط", control: U.select({ data: 'data-name="projectId"', placeholder: "— هیچ —", value: e.projectId || "", options: K.store.col("projects").map((p) => ({ v: p.id, t: p.title })) }) }) +
        '<div class="span2">' + U.field({ label: "یادداشت", control: '<textarea class="inp" data-name="note">' + K.esc(e.note || "") + "</textarea>" }) + "</div>" +
        "</div>",
      after: (mm) => U.bindDates(mm.body),
      onSubmit: (fd) => {
        if (!fd.title) { K.toast("عنوان لازم است", "err"); return false; }
        fd.date = U.dateValue("ev-date");
        if (edit) K.store.update("events", edit.id, fd); else K.store.insert("events", fd);
        K.toast("رویداد ذخیره شد", "ok"); K.renderPage();
      }
    });
  };

  K.calendar.holidays = function () {
    function draw(list) {
      return list.map((h, i) => '<div style="display:flex;gap:8px;align-items:center;margin-bottom:6px" data-h="' + i + '">' +
        '<input class="inp" data-hm="' + i + '" type="number" min="1" max="12" value="' + h.jm + '" style="width:64px;direction:ltr;text-align:end" title="ماه شمسی">' +
        '<input class="inp" data-hd="' + i + '" type="number" min="1" max="31" value="' + h.jd + '" style="width:64px;direction:ltr;text-align:end" title="روز">' +
        '<input class="inp" data-ht="' + i + '" value="' + K.attr(h.title) + '">' +
        '<button class="btn btn-g btn-ico btn-s" data-hrm="' + i + '">' + K.icon("trash") + "</button></div>").join("");
    }
    const m = K.modal({
      title: "مدیریت تعطیلات", icon: "star", wide: true, focus: false,
      body: '<p class="hint" style="margin-bottom:12px">تعطیلات ثابت شمسی در تقویم نمایش داده می‌شوند. تعطیلات قمری (مناسبتی) هر سال تغییر می‌کند؛ می‌توانید آن‌ها را دستی اضافه کنید.</p>' +
        '<div id="hl">' + draw(K.store.col("holidays")) + "</div>" +
        '<button class="btn btn-s" id="hl-add" style="margin-top:6px">' + K.icon("plus") + "افزودن تعطیلی</button>",
      foot: '<div class="sp"></div><button class="btn" data-close>انصراف</button><button class="btn btn-p" id="hl-ok">ذخیره</button>'
    });
    const host = m.body.querySelector("#hl");
    function read() {
      const out = [];
      K.$$("[data-h]", host).forEach((r) => {
        const i = r.dataset.h, t = r.querySelector('[data-ht="' + i + '"]').value.trim();
        if (!t) return;
        out.push({ id: "h" + i + "_" + Date.now(), jm: Number(r.querySelector('[data-hm="' + i + '"]').value), jd: Number(r.querySelector('[data-hd="' + i + '"]').value), title: t, kind: "solar" });
      });
      return out;
    }
    host.addEventListener("click", (e) => { const r = e.target.closest("[data-hrm]"); if (r) { const l = read(); l.splice(+r.dataset.hrm, 1); host.innerHTML = draw(l); } });
    m.body.querySelector("#hl-add").onclick = () => { const l = read(); l.push({ jm: 1, jd: 1, title: "تعطیلی جدید", kind: "solar" }); host.innerHTML = draw(l); };
    m.foot.querySelector("#hl-ok").onclick = () => { K.store.data.holidays = read(); K.store.touch(); m.close(); K.renderPage(); K.toast("تعطیلات ذخیره شد", "ok"); };
  };
})(window.K);
