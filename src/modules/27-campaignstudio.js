/* ==========================================================================
   27 — Campaign Studio: brief, content calendar, budget mix, KPIs
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const C = { tab: "brief", view: "list", jy: 0, jm: 0 };

  const CHANNELS = ["اینستاگرام", "تلگرام", "لینکدین", "گوگل ادز", "سایت", "ایمیل", "یوتیوب", "توییتر/X", "کافه‌بازار", "استیم", "چاپی", "سایر"];
  const FORMATS = ["پست", "استوری", "ریلز", "ویدیو", "مقاله", "ایمیل", "تبلیغ متنی", "بنر", "پادکست", "لایو", "سایر"];
  const IST = {
    backlog: { t: "ایده", c: "#94a3b8" },
    todo: { t: "آمادهٔ تولید", c: "#0b8ce8" },
    inprogress: { t: "در حال تولید", c: "#d98400" },
    review: { t: "بازبینی", c: "#8b5cf6" },
    published: { t: "منتشر شد", c: "#12a150" }
  };
  const KPI_DEF = [
    { k: "impressions", t: "نمایش (Impressions)" },
    { k: "clicks", t: "کلیک" },
    { k: "leads", t: "سرنخ (Lead)" },
    { k: "sales", t: "فروش" }
  ];

  const items = (id) => K.store.col("campItems").filter((x) => x.campaignId === id);
  const chOf = (c, ch) => (c.alloc && c.alloc[ch]) || 0;
  const allocSum = (c) => K.sum(Object.keys(c.alloc || {}), (k) => Number(c.alloc[k]) || 0);
  const kpiOf = (c) => c.kpi || {}, actOf = (c) => c.actual || {};
  const pctOf = (a, b) => (b ? Math.min(999, Math.round((a / b) * 100)) : 0);

  K.pages.campaigns = {
    render: function (root) {
      const list = K.store.col("campaigns").slice().sort((a, b) => String(b.start).localeCompare(String(a.start)));
      const active = list.filter((c) => c.status === "active");
      const budget = K.sum(list, (c) => Number(c.budget) || 0);
      const spend = K.sum(list, (c) => Number(c.spend) || 0);
      const leads = K.sum(list, (c) => Number(actOf(c).leads) || 0);
      const sales = K.sum(list, (c) => Number(actOf(c).sales) || 0);

      root.innerHTML =
        '<div class="kpis" style="margin-bottom:14px">' +
        U.kpi({ label: "کمپین‌های فعال", icon: "target", value: K.fa(active.length), k: "k-info", foot: '<span class="hint">' + K.fa(list.length) + " کمپین در کل</span>" }) +
        U.kpi({ label: "بودجهٔ کل", icon: "wallet", value: K.moneyShort(budget), k: "k-violet" }) +
        U.kpi({ label: "مصرف‌شده", icon: "percent", value: K.moneyShort(spend), k: spend > budget ? "k-danger" : "k-ok", foot: U.bar(pctOf(spend, budget || 1), spend > budget ? "var(--danger)" : "var(--ok)") }) +
        U.kpi({ label: "سرنخ جذب‌شده", icon: "users", value: K.fa(leads), k: "k-ok", foot: '<span class="hint">هزینهٔ هر سرنخ: ' + (leads ? K.moneyShort(Math.round(spend / leads)) : "—") + "</span>" }) +
        U.kpi({ label: "فروش از کمپین", icon: "award", value: K.fa(sales), k: "k-ok", foot: '<span class="hint">نرخ تبدیل: ' + K.fa(leads ? Math.round((sales / leads) * 100) : 0) + "٪</span>" }) +
        "</div>" +
        U.toolbar(
          '<div class="sp"></div>' +
          '<span class="chip b">' + K.icon("file") + K.fa(K.store.col("campItems").length) + " محتوا</span>" +
          '<button class="btn" id="cs-cal">' + K.icon("calendar") + "تقویم محتوا</button>" +
          '<button class="btn btn-p" id="cs-new">' + K.icon("plus") + "کمپین جدید</button>"
        ) +
        (list.length ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:13px">' + list.map((c) => {
          const it = items(c.id);
          const pub = it.filter((x) => x.status === "published").length;
          const dl = K.deadlineLabel(c.end);
          const spent = pctOf(Number(c.spend) || 0, Number(c.budget) || 1);
          const kp = kpiOf(c), ac = actOf(c);
          const goalPct = K.sum(KPI_DEF, (d) => pctOf(Number(ac[d.k]) || 0, Number(kp[d.k]) || 0)) / KPI_DEF.length;
          return '<div class="card pad" data-c="' + c.id + '" style="cursor:pointer">' +
            '<div style="display:flex;align-items:flex-start;gap:10px">' +
            '<div class="side-mark" style="width:42px;height:42px;border-radius:13px;font-size:19px;background:linear-gradient(140deg,' + K.colorFor(c.title) + ",#7c5cff)\">" + K.icon("target") + "</div>" +
            '<div style="flex:1;min-width:0"><b style="display:block;line-height:1.7">' + K.esc(c.title) + "</b>" +
            '<div class="hint">' + K.fmtJ(K.fromKey(c.start), "mid") + " تا " + K.fmtJ(K.fromKey(c.end), "mid") + "</div></div>" +
            '<span class="badge ' + (c.status === "active" ? "b-ok" : c.status === "done" ? "b-mute" : c.status === "paused" ? "b-warn" : "b-info") + '">' + (c.status === "active" ? "فعال" : c.status === "done" ? "پایان‌یافته" : c.status === "paused" ? "متوقف" : "برنامه‌ریزی") + "</span></div>" +
            (c.goal ? '<p class="hint" style="margin-top:9px;line-height:1.9">' + K.esc(c.goal) + "</p>" : "") +
            '<div style="margin-top:11px"><div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:4px"><span class="hint">تحقق هدف کمپین</span><b>' + K.fa(Math.round(goalPct)) + "٪</b></div>" + U.bar(goalPct, "var(--brand)") + "</div>" +
            '<div style="margin-top:9px"><div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:4px"><span class="hint">مصرف بودجه</span><b>' + K.fa(spent) + "٪</b></div>" + U.bar(spent, spent > 90 ? "var(--danger)" : "var(--warn)") + "</div>" +
            '<div class="kb-meta" style="margin-top:11px">' +
            '<span class="chip b" style="height:22px">' + K.icon("file") + K.fa(it.length) + "</span>" +
            '<span class="chip b" style="height:22px;color:var(--ok)">' + K.icon("check") + K.fa(pub) + "</span>" +
            '<span class="chip b" style="height:22px">' + K.icon("wallet") + K.moneyShort(c.budget) + "</span>" +
            '<span class="badge ' + dl.c + '" style="height:22px">' + K.esc(dl.t) + "</span></div>" +
            '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:9px">' + (c.channels || []).map((ch) => '<span class="tag">' + K.esc(ch) + "</span>").join("") + "</div></div>";
        }).join("") + "</div>"
          : '<div class="card">' + U.empty("target", "کمپینی ثبت نشده", "اولین کمپین تبلیغاتی خود را با بریف، تقویم محتوا و شاخص‌های قابل اندازه‌گیری بسازید.") + "</div>");

      root.querySelector("#cs-new").onclick = () => K.campaigns.new();
      root.querySelector("#cs-cal").onclick = () => K.campaigns.contentCalendar();
      root.addEventListener("click", (e) => { const c = e.target.closest("[data-c]"); if (c) K.campaigns.open(c.dataset.c); });
    }
  };

  /* ------------------------------ studio detail -------------------------- */
  K.campaigns = K.campaigns || {};
  K.campaigns.open = function (id) {
    const c = K.store.get("campaigns", id); if (!c) return;
    C.tab = "brief";
    const m = K.modal({
      title: c.title, icon: "target", wide: true,
      head: '<span class="badge ' + (c.status === "active" ? "b-ok" : "b-info") + '">' + (c.status === "active" ? "فعال" : c.status === "done" ? "پایان‌یافته" : c.status === "paused" ? "متوقف" : "برنامه‌ریزی") + "</span>",
      body: '<div id="cs-body"></div>',
      foot: '<button class="btn btn-g" id="cs-edit">' + K.icon("edit") + "ویرایش کمپین</button>" +
        '<button class="btn btn-g" id="cs-additem">' + K.icon("plus") + "محتوای جدید</button>" +
        '<button class="btn btn-g" id="cs-copybrief">' + K.icon("copy") + "کپی بریف</button>" +
        '<div class="sp"></div><button class="btn btn-d btn-g" id="cs-del">' + K.icon("trash") + '</button><button class="btn" data-close>بستن</button>',
      after: (mm) => {
        const paint = () => {
          const host = mm.body.querySelector("#cs-body");
          host.innerHTML =
            '<div class="tabs" id="cs-tabs" style="margin-bottom:14px">' +
            [["brief", "بریف", "file"], ["cal", "تقویم محتوا", "calendar"], ["board", "تخته محتوا", "kanban"], ["budget", "بودجه و کانال‌ها", "wallet"], ["kpi", "شاخص‌ها", "trend"]]
              .map((t) => '<button class="tab' + (C.tab === t[0] ? " on" : "") + '" data-t="' + t[0] + '">' + K.icon(t[2]) + " " + t[1] + "</button>").join("") + "</div>" +
            '<div id="cs-panel"></div>';
          const panel = host.querySelector("#cs-panel");
          ({ brief: briefPanel, cal: calPanel, board: boardPanel, budget: budgetPanel, kpi: kpiPanel })[C.tab](panel, c);
          host.querySelector("#cs-tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (b) { C.tab = b.dataset.t; paint(); } });
        };
        paint();
        mm.body.__paint = paint;
        mm.foot.querySelector("#cs-edit").onclick = () => { mm.close(); K.campaigns.new({ id: id }); };
        mm.foot.querySelector("#cs-additem").onclick = () => K.campaigns.newItem({ campaignId: id }, () => { mm.close(); K.campaigns.open(id); });
        mm.foot.querySelector("#cs-copybrief").onclick = () => {
          const txt = briefText(c);
          K.copy(txt);
        };
        mm.foot.querySelector("#cs-del").onclick = async () => {
          if (await K.confirm({ body: "این کمپین و همهٔ محتوای آن حذف شود؟", danger: true, ok: "حذف" })) {
            K.store.col("campItems").filter((x) => x.campaignId === id).forEach((x) => K.store.remove("campItems", x.id));
            K.store.remove("campaigns", id); mm.close(); K.renderPage();
          }
        };
      }
    });
  };

  function briefText(c) {
    return "بریف کمپین: " + c.title + "\n" +
      "بازه: " + K.fmtJ(K.fromKey(c.start), "long") + " تا " + K.fmtJ(K.fromKey(c.end), "long") + "\n" +
      "بودجه: " + K.money(c.budget) + "\n\n" +
      "هدف: " + (c.goal || "—") + "\n" +
      "مخاطب هدف: " + (c.audience || "—") + "\n" +
      "پیام اصلی: " + (c.message || "—") + "\n" +
      "پیشنهاد: " + (c.offer || "—") + "\n" +
      "فراخوان: " + (c.cta || "—") + "\n" +
      "کانال‌ها: " + (c.channels || []).join("، ") + "\n";
  }

  /* --------------------------------- brief ------------------------------- */
  function briefPanel(host, c) {
    const rows = [
      ["هدف کمپین", c.goal], ["مخاطب هدف", c.audience], ["پیام اصلی", c.message],
      ["پیشنهاد ویژه", c.offer], ["فراخوان به اقدام (CTA)", c.cta]
    ];
    const it = items(c.id);
    host.innerHTML = '<div class="grid2">' +
      U.card({
        title: "بریف کمپین", icon: "file",
        actions: '<button class="btn btn-s btn-g" id="bp-edit">' + K.icon("edit") + "</button>",
        body: rows.map((r) => '<div class="row" style="cursor:default;align-items:flex-start"><div class="row-main">' +
          '<div class="row-s">' + K.esc(r[0]) + '</div><div class="row-t" style="font-weight:500;white-space:normal;line-height:1.95">' + K.esc(r[1] || "—") + "</div></div></div>").join("")
      }) +
      "<div style=\"display:flex;flex-direction:column;gap:14px;min-width:0\">" +
      U.card({
        title: "اطلاعات اجرا", icon: "info",
        body: '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">بازه</div><div class="row-t">' + K.fmtJ(K.fromKey(c.start), "long") + " تا " + K.fmtJ(K.fromKey(c.end), "long") + "</div></div></div>" +
          '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">بودجه / مصرف</div><div class="row-t">' + K.money(c.budget) + " / " + K.money(c.spend || 0) + "</div></div></div>" +
          '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">مشتری</div><div class="row-t">' + K.esc((K.store.contact(c.clientId) || {}).name || "—") + "</div></div></div>" +
          '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">محتوا</div><div class="row-t">' + K.fa(it.length) + " مورد — " + K.fa(it.filter((x) => x.status === "published").length) + " منتشرشده</div></div></div>" +
          (c.note ? '<div class="row" style="cursor:default;align-items:flex-start"><div class="row-main"><div class="row-s">یادداشت</div><div class="row-t" style="font-weight:500;white-space:normal;line-height:1.95">' + K.esc(c.note) + "</div></div></div>" : "")
      }) +
      U.card({
        title: "کانال‌ها", icon: "globe",
        body: (c.channels || []).length ? (c.channels || []).map((ch) => {
          const n = it.filter((x) => x.channel === ch).length;
          const a = chOf(c, ch);
          return '<div class="row" style="cursor:default"><i class="dot" style="background:' + K.colorFor(ch) + '"></i>' +
            '<div class="row-main"><div class="row-t">' + K.esc(ch) + '</div><div class="row-s">' + K.fa(n) + " محتوا" + (a ? " — بودجه " + K.moneyShort(a) : "") + "</div></div></div>";
        }).join("") : '<p class="hint">کانالی انتخاب نشده.</p>'
      }) + "</div></div>";
    const ed = host.querySelector("#bp-edit");
    if (ed) ed.onclick = () => K.campaigns.new({ id: c.id });
  }

  /* ------------------------------ content calendar ----------------------- */
  function calPanel(host, c) {
    if (!C.jy) { const j = K.toJ(K.fromKey(c.start) || K.today()); C.jy = j.jy; C.jm = j.jm; }
    const first = K.toG(C.jy, C.jm, 1);
    const len = K.jMonthLen(C.jy, C.jm);
    const startCol = (first.getDay() + 1) % 7;
    const mine = items(c.id);
    const todayKey = K.fmtG(K.today());
    let cells = "";
    for (let i = 0; i < startCol; i++) cells += '<div class="cal-cell out" style="min-height:80px"></div>';
    for (let d = 1; d <= len; d++) {
      const date = K.toG(C.jy, C.jm, d), key = K.fmtG(date);
      const dow = (date.getDay() + 1) % 7;
      const ms = mine.filter((x) => x.date === key);
      cells += '<div class="cal-cell' + (key === todayKey ? " today" : "") + '" data-day="' + key + '" style="min-height:80px;' + (dow === 6 ? "background:var(--danger-soft)" : "") + '">' +
        '<div class="cal-num"><span>' + K.fa(d) + "</span>" + (ms.length ? '<i>' + K.fa(ms.length) + "</i>" : "") + "</div>" +
        ms.slice(0, 2).map((x) => '<div class="ev" style="background:' + K.hex2rgba(IST[x.status].c, .16) + ";color:" + IST[x.status].c + '">' + K.esc(x.title) + "</div>").join("") +
        (ms.length > 2 ? '<div class="hint" style="font-size:9.5px">+' + K.fa(ms.length - 2) + "</div>" : "") + "</div>";
    }
    const tail = (7 - ((startCol + len) % 7)) % 7;
    for (let i = 0; i < tail; i++) cells += '<div class="cal-cell out" style="min-height:80px"></div>';

    const upcoming = mine.filter((x) => K.daysLeft(x.date) >= 0).sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(0, 10);

    host.innerHTML =
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:12px">' +
      '<button class="btn btn-ico" id="cc-prev">' + K.icon("chevronR") + "</button>" +
      '<b style="font-size:14px;min-width:130px;text-align:center">' + K.J_MONTHS[C.jm - 1] + " " + K.fa(C.jy) + "</b>" +
      '<button class="btn btn-ico" id="cc-next">' + K.icon("chevronL") + "</button>" +
      '<div class="sp" style="flex:1"></div>' +
      '<button class="btn btn-s btn-p" id="cc-add">' + K.icon("plus") + "افزودن محتوا</button></div>" +
      '<div style="display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:14px" class="cal-wrap">' +
      '<div class="card pad">' +
      '<div class="cal-grid" style="margin-bottom:6px">' + K.WD.map((w) => '<div class="cal-dow">' + K.esc(w) + "</div>").join("") + "</div>" +
      '<div class="cal-grid" id="cc-grid">' + cells + "</div></div>" +
      U.card({
        title: "محتوای پیش‌رو", icon: "clock",
        body: upcoming.length ? upcoming.map((x) => {
          const dl = K.deadlineLabel(x.date);
          return '<div class="row" data-i="' + x.id + '" style="align-items:flex-start"><i class="dot" style="background:' + IST[x.status].c + '"></i>' +
            '<div class="row-main"><div class="row-t" style="white-space:normal;line-height:1.7">' + K.esc(x.title) + '</div>' +
            '<div class="row-s">' + K.fmtJ(K.fromKey(x.date), "mid") + " — " + K.esc(x.channel || "") + " (" + K.esc(x.format || "") + ")</div></div>" +
            '<span class="badge ' + dl.c + '">' + K.esc(dl.t) + "</span></div>";
        }).join("") : '<p class="hint">محتوایی برنامه‌ریزی نشده.</p>'
      }) + "</div>";

    const go = (id, fn) => { const e = host.querySelector(id); if (e) e.onclick = fn; };
    go("#cc-prev", () => { C.jm--; if (C.jm < 1) { C.jm = 12; C.jy--; } calPanel(host, c); });
    go("#cc-next", () => { C.jm++; if (C.jm > 12) { C.jm = 1; C.jy++; } calPanel(host, c); });
    go("#cc-add", () => K.campaigns.newItem({ campaignId: c.id, date: K.fmtG(K.today()) }, () => calPanel(host, c)));
    host.addEventListener("click", (e) => {
      const day = e.target.closest("[data-day]");
      if (day) {
        const ms = mine.filter((x) => x.date === day.dataset.day);
        K.modal({
          title: "محتوای " + K.fmtJ(K.fromKey(day.dataset.day), "long"), icon: "calendar", slim: true,
          body: (ms.length ? ms.map((x) => '<div class="row" data-i="' + x.id + '"><i class="dot" style="background:' + IST[x.status].c + '"></i>' +
            '<div class="row-main"><div class="row-t">' + K.esc(x.title) + '</div><div class="row-s">' + K.esc(x.channel || "") + " — " + K.esc(IST[x.status].t) + "</div></div></div>").join("")
            : '<p class="hint">محتوایی نیست.</p>') +
            '<button class="btn btn-p btn-block" id="day-add" style="margin-top:10px">' + K.icon("plus") + "افزودن محتوا به این روز</button>",
          foot: '<div class="sp"></div><button class="btn" data-close>بستن</button>',
          after: (mm2) => {
            mm2.body.querySelector("#day-add").onclick = () => { mm2.close(); K.campaigns.newItem({ campaignId: c.id, date: day.dataset.day }, () => calPanel(host, c)); };
            mm2.body.addEventListener("click", (e2) => { const r = e2.target.closest("[data-i]"); if (r) { mm2.close(); K.campaigns.newItem({ id: r.dataset.i }, () => calPanel(host, c)); } });
          }
        });
      }
    });
  }

  /* ------------------------------ content board -------------------------- */
  function boardPanel(host, c) {
    host.innerHTML = '<div id="cb"></div>';
    const mine = items(c.id);
    U.kanban(host.querySelector("#cb"), {
      id: "cikb",
      cols: Object.keys(IST).map((k) => ({ id: k, name: IST[k].t, color: IST[k].c, items: mine.filter((x) => x.status === k) })),
      card: (x) => '<div style="display:flex;gap:5px;align-items:center;margin-bottom:5px"><span class="tag">' + K.esc(x.channel || "—") + '</span><div style="flex:1"></div><span class="hint">' + K.fmtJ(K.fromKey(x.date), "mid") + "</span></div>" +
        "<b>" + K.esc(x.title) + "</b>" +
        '<div class="kb-meta"><span class="tag">' + K.esc(x.format || "—") + "</span>" + (x.owner ? '<span class="hint">' + K.esc(x.owner) + "</span>" : "") + "</div>",
      onMove: (id, status) => { K.store.update("campItems", id, { status: status }); boardPanel(host, c); },
      onCard: (id) => K.campaigns.newItem({ id: id }, () => boardPanel(host, c)),
      onAdd: (status) => K.campaigns.newItem({ campaignId: c.id, status: status }, () => boardPanel(host, c))
    });
  }

  /* -------------------------------- budget ------------------------------- */
  function budgetPanel(host, c) {
    const chs = K.uniq((c.channels || []).concat(Object.keys(c.alloc || {})));
    const alloc = allocSum(c);
    const budget = Number(c.budget) || 0;
    const mine = items(c.id);
    host.innerHTML = '<div class="grid3" style="margin-bottom:14px">' +
      U.kpi({ label: "بودجهٔ کمپین", icon: "wallet", value: K.moneyShort(budget), k: "k-violet" }) +
      U.kpi({ label: "تخصیص‌یافته به کانال‌ها", icon: "globe", value: K.moneyShort(alloc), k: alloc > budget ? "k-danger" : "k-ok", foot: U.bar(pctOf(alloc, budget || 1), alloc > budget ? "var(--danger)" : "var(--ok)") }) +
      U.kpi({ label: "مصرف‌شده", icon: "percent", value: K.moneyShort(c.spend || 0), k: (c.spend || 0) > budget ? "k-danger" : "k-warn", foot: U.bar(pctOf(c.spend || 0, budget || 1), "var(--warn)") }) +
      "</div>" +
      U.card({
        title: "تخصیص بودجه به کانال‌ها", icon: "globe",
        actions: '<button class="btn btn-s btn-g" id="bl-edit">' + K.icon("edit") + "ویرایش تخصیص</button>",
        body: chs.length ? '<div style="display:flex;flex-direction:column;gap:14px">' + chs.map((ch) => {
          const a = chOf(c, ch);
          const n = mine.filter((x) => x.channel === ch).length;
          const pub = mine.filter((x) => x.channel === ch && x.status === "published").length;
          const col = K.colorFor(ch);
          return '<div><div style="display:flex;align-items:center;gap:8px;margin-bottom:5px">' +
            '<i class="dot" style="background:' + col + '"></i><b style="font-size:13px">' + K.esc(ch) + "</b>" +
            '<span class="hint">' + K.fa(n) + " محتوا — " + K.fa(pub) + " منتشرشده</span>" +
            '<div style="flex:1"></div><b style="color:' + col + '">' + K.money(a) + "</b>" +
            '<span class="hint">(' + K.fa(pctOf(a, alloc || 1)) + "٪)</span></div>" +
            U.bar(pctOf(a, alloc || 1), col) + "</div>";
        }).join("") + "</div>" : '<p class="hint">کانالی انتخاب نشده.</p>'
      }) +
      (alloc > budget ? '<div class="badge b-dang" style="margin-top:14px;height:auto;padding:10px 12px;line-height:1.9">' + K.icon("alert") + "<span>مجموع تخصیص کانال‌ها (" + K.money(alloc) + ") از بودجهٔ کمپین (" + K.money(budget) + ") بیشتر است.</span></div>" : "");

    const ed = host.querySelector("#bl-edit");
    if (ed) ed.onclick = () => K.campaigns.allocDialog(c, () => budgetPanel(host, c));
  }

  /* ---------------------------------- KPI -------------------------------- */
  function kpiPanel(host, c) {
    const kp = kpiOf(c), ac = actOf(c);
    const spend = Number(c.spend) || 0;
    const ctr = ac.impressions ? (ac.clicks / ac.impressions) * 100 : 0;
    const cpl = ac.leads ? spend / ac.leads : 0;
    const cpa = ac.sales ? spend / ac.sales : 0;
    const conv = ac.leads ? (ac.sales / ac.leads) * 100 : 0;

    host.innerHTML =
      U.card({
        title: "شاخص‌های کلیدی", icon: "trend",
        actions: '<button class="btn btn-s btn-g" id="kp-edit">' + K.icon("edit") + "به‌روزرسانی اعداد</button>",
        body: '<div style="display:flex;flex-direction:column;gap:16px">' + KPI_DEF.map((d) => {
          const t = Number(kp[d.k]) || 0, a = Number(ac[d.k]) || 0;
          const p = pctOf(a, t);
          const col = p >= 100 ? "var(--ok)" : p >= 60 ? "var(--brand)" : p > 0 ? "var(--warn)" : "var(--text-3)";
          return '<div><div style="display:flex;align-items:baseline;gap:8px;margin-bottom:5px">' +
            "<b style=\"font-size:13.5px\">" + K.esc(d.t) + "</b><div style=\"flex:1\"></div>" +
            '<span class="hint">هدف ' + K.fa(K.sep(t)) + "</span>" +
            '<b style="color:' + col + '">' + K.fa(K.sep(a)) + "</b>" +
            '<span class="hint">(' + K.fa(p) + "٪)</span></div>" +
            U.bar(Math.min(100, p), col) + "</div>";
        }).join("") + "</div>"
      }) +
      '<div class="grid4" style="margin-top:14px">' +
      U.kpi({ label: "نرخ کلیک (CTR)", icon: "percent", value: K.fa(ctr.toFixed(2)) + "٪", k: "k-info" }) +
      U.kpi({ label: "هزینهٔ هر سرنخ", icon: "wallet", value: cpl ? K.moneyShort(Math.round(cpl)) : "—", k: "k-warn" }) +
      U.kpi({ label: "هزینهٔ هر فروش", icon: "award", value: cpa ? K.moneyShort(Math.round(cpa)) : "—", k: "k-violet" }) +
      U.kpi({ label: "نرخ تبدیل سرنخ به فروش", icon: "trend", value: K.fa(conv.toFixed(1)) + "٪", k: conv >= 5 ? "k-ok" : "k-warn" }) +
      "</div>" +
      '<div class="card" style="margin-top:14px">' + U.card === undefined ? "" : "" +
      '<div class="card-head"><h3>' + K.icon("info") + " تحلیل سریع</h3></div><div class=\"card-body\">" +
      (function () {
        const tips = [];
        if (ctr && ctr < 1) tips.push("نرخ کلیک زیر ۱٪ است؛ تصویر شاخص و متن فراخوان را بازنویسی کنید.");
        else if (ctr) tips.push("نرخ کلیک " + K.fa(ctr.toFixed(2)) + "٪ است — قابل قبول. برای بهبود، تست A/B روی تصویر پیشنهاد می‌شود.");
        if (cpl && cpl > 500000) tips.push("هزینهٔ هر سرنخ بالاست؛ مخاطب هدف را باریک‌تر و پیام را دقیق‌تر کنید.");
        if (conv && conv < 5) tips.push("نرخ تبدیل سرنخ به فروش پایین است؛ مرحلهٔ پیگیری و پیشنهاد نهایی را بازبینی کنید.");
        const pub = items(c.id).filter((x) => x.status === "published").length;
        const total = items(c.id).length;
        if (total && pub / total < 0.5) tips.push("کمتر از نیمی از محتوای برنامه‌ریزی‌شده منتشر شده؛ تولید محتوا را جلو بیندازید.");
        if (!tips.length) tips.push("شاخص‌ها در محدودهٔ سالم هستند.");
        return '<ul style="line-height:2.2;font-size:13px;padding-inline-start:18px;list-style:disc;color:var(--text-2)">' +
          tips.map((t) => "<li>" + K.esc(t) + "</li>").join("") + "</ul>";
      })() + "</div></div>";

    const ed = host.querySelector("#kp-edit");
    if (ed) ed.onclick = () => K.campaigns.kpiDialog(c, () => kpiPanel(host, c));
  }

  /* ------------------------------- dialogs ------------------------------- */
  K.campaigns.kpiDialog = function (c, done) {
    const kp = kpiOf(c), ac = actOf(c);
    const m = U.formModal({
      title: "به‌روزرسانی شاخص‌ها", icon: "trend", ok: "ذخیره",
      body: '<p class="hint" style="margin-bottom:12px">هدف را از ابتدا تعیین کنید و عدد واقعی را هر هفته به‌روز کنید.</p>' +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>شاخص</th><th style="width:130px">هدف</th><th style="width:130px">واقعی</th></tr></thead><tbody>' +
        KPI_DEF.map((d) => "<tr><td>" + K.esc(d.t) + "</td>" +
          '<td><input class="inp" id="kp-' + d.k + '" type="number" value="' + (kp[d.k] || "") + '" style="direction:ltr;text-align:end"></td>' +
          '<td><input class="inp" id="ac-' + d.k + '" type="number" value="' + (ac[d.k] || "") + '" style="direction:ltr;text-align:end"></td></tr>').join("") +
        "</tbody></table></div>",
      onSubmit: () => {
        const nk = {}, na = {};
        KPI_DEF.forEach((d) => {
          nk[d.k] = Number(K.$("#kp-" + d.k).value) || 0;
          na[d.k] = Number(K.$("#ac-" + d.k).value) || 0;
        });
        K.store.update("campaigns", c.id, { kpi: nk, actual: na });
        K.toast("شاخص‌ها ذخیره شد", "ok");
        if (done) done();
      }
    });
  };

  K.campaigns.allocDialog = function (c, done) {
    const chs = K.uniq((c.channels || []).concat(Object.keys(c.alloc || {})));
    const m = U.formModal({
      title: "تخصیص بودجه به کانال‌ها", icon: "globe", ok: "ذخیره",
      body: '<p class="hint" style="margin-bottom:12px">بودجهٔ کل: <b>' + K.money(c.budget) + "</b> — مجموع تخصیص‌ها می‌تواند کمتر از بودجه باشد.</p>" +
        (chs.length ? chs.map((ch) => '<div style="display:flex;align-items:center;gap:9px;margin-bottom:8px"><span style="flex:1;font-size:13px">' + K.esc(ch) + "</span>" +
          '<input class="inp" id="al-' + K.attr(ch).replace(/[^A-Za-z0-9]/g, "_") + '" data-ch="' + K.attr(ch) + '" type="number" value="' + (chOf(c, ch) || "") + '" style="width:180px;direction:ltr;text-align:end"></div>').join("")
          : '<p class="hint">ابتدا در ویرایش کمپین کانال انتخاب کنید.</p>'),
      onSubmit: (fd, mm) => {
        const alloc = {};
        K.$$("[data-ch]", mm.body).forEach((el) => { const v = Number(el.value) || 0; if (v) alloc[el.dataset.ch] = v; });
        K.store.update("campaigns", c.id, { alloc: alloc });
        K.toast("تخصیص ذخیره شد", "ok");
        if (done) done();
      }
    });
  };

  /* ------------------------------ campaign form -------------------------- */
  K.campaigns.new = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("campaigns", pre.id) : null;
    const c = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش کمپین" : "کمپین جدید", icon: "target", wide: true, ok: edit ? "ذخیره" : "ساخت کمپین",
      body: '<div class="grid2">' +
        '<div class="span2">' + U.field({ label: "عنوان کمپین", req: true, control: '<input class="inp" data-name="title" value="' + K.attr(c.title || "") + '" placeholder="مثلاً: کمپین پاییز — اینستاگرام" autofocus>' }) + "</div>" +
        U.field({ label: "دسته‌بندی", control: U.select({ data: 'data-name="cat"', placeholder: "—", value: c.cat || "c_ads", options: K.store.col("categories").map((x) => ({ v: x.id, t: x.name })) }) }) +
        U.field({ label: "وضعیت", control: U.select({ data: 'data-name="status"', value: c.status || "planned", options: [{ v: "planned", t: "برنامه‌ریزی‌شده" }, { v: "active", t: "فعال" }, { v: "paused", t: "متوقف" }, { v: "done", t: "پایان‌یافته" }] }) }) +
        U.field({ label: "مشتری", control: U.select({ data: 'data-name="clientId"', placeholder: "— برای خودم —", value: c.clientId || "", options: K.store.col("contacts").map((x) => ({ v: x.id, t: x.name })) }) }) +
        U.field({ label: "پروژهٔ مرتبط", control: U.select({ data: 'data-name="projectId"', placeholder: "— هیچ —", value: c.projectId || "", options: K.store.col("projects").map((x) => ({ v: x.id, t: x.title })) }) }) +
        U.dateField({ id: "cp-s", label: "شروع", value: c.start || K.fmtG(K.today()) }) +
        U.dateField({ id: "cp-e", label: "پایان", value: c.end || K.fmtG(K.addDays(K.today(), 30)) }) +
        U.field({ label: "بودجه (تومان)", control: '<input class="inp" data-name="budget" type="number" value="' + (c.budget || "") + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "هزینهٔ انجام‌شده (تومان)", control: '<input class="inp" data-name="spend" type="number" value="' + (c.spend || "") + '" style="direction:ltr;text-align:end">' }) +
        '<div class="span2">' + U.field({ label: "هدف کمپین", control: '<input class="inp" data-name="goal" value="' + K.attr(c.goal || "") + '" placeholder="مثلاً: افزایش آگاهی از برند و جذب ۱۰۰ سرنخ">' }) + "</div>" +
        '<div class="span2">' + U.field({ label: "مخاطب هدف", control: '<input class="inp" data-name="audience" value="' + K.attr(c.audience || "") + '" placeholder="سن، شهر، علاقه‌مندی‌ها">' }) + "</div>" +
        '<div class="span2">' + U.field({ label: "پیام اصلی", control: '<input class="inp" data-name="message" value="' + K.attr(c.message || "") + '" placeholder="یک جمله‌ای که می‌خواهید بماند در ذهن">' }) + "</div>" +
        U.field({ label: "پیشنهاد ویژه", control: '<input class="inp" data-name="offer" value="' + K.attr(c.offer || "") + '" placeholder="تخفیف، هدیه، مشاورهٔ رایگان">' }) +
        U.field({ label: "فراخوان به اقدام (CTA)", control: '<input class="inp" data-name="cta" value="' + K.attr(c.cta || "") + '" placeholder="مثلاً: برای مشاوره پیام بدهید">' }) +
        '<div class="span2">' + U.checkList(CHANNELS.map((x) => ({ id: x, t: x })), c.channels || [], "ch") + "</div>" +
        '<div class="span2">' + U.field({ label: "یادداشت", control: '<textarea class="inp" data-name="note" style="min-height:70px">' + K.esc(c.note || "") + "</textarea>" }) + "</div>" +
        "</div>",
      after: (mm) => U.bindDates(mm.body),
      onSubmit: (fd, mm) => {
        if (!fd.title) { K.toast("عنوان لازم است", "err"); return false; }
        fd.start = U.dateValue("cp-s"); fd.end = U.dateValue("cp-e");
        fd.channels = U.multiValue(mm.body, "ch");
        fd.budget = Number(fd.budget) || 0; fd.spend = Number(fd.spend) || 0;
        const keep = { kpi: kpiOf(c), actual: actOf(c), alloc: c.alloc || {} };
        if (edit) K.store.update("campaigns", edit.id, Object.assign(fd, keep));
        else K.store.insert("campaigns", Object.assign({ kpi: {}, actual: {}, alloc: {} }, fd));
        K.toast("کمپین ذخیره شد", "ok"); K.renderPage();
      }
    });
  };

  /* ------------------------------ content item --------------------------- */
  K.campaigns.newItem = function (pre, done) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("campItems", pre.id) : null;
    const x = edit || pre;
    const camps = K.store.col("campaigns");
    const m = U.formModal({
      title: edit ? "ویرایش محتوا" : "محتوای جدید", icon: "file", ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        '<div class="span2">' + U.field({ label: "عنوان محتوا", req: true, control: '<input class="inp" data-name="title" value="' + K.attr(x.title || "") + '" placeholder="مثلاً: ریلز معرفی خدمات" autofocus>' }) + "</div>" +
        U.field({ label: "کمپین", control: U.select({ data: 'data-name="campaignId"', value: x.campaignId || (camps[0] ? camps[0].id : ""), options: camps.map((c) => ({ v: c.id, t: c.title })) }) }) +
        U.field({ label: "کانال", control: U.select({ data: 'data-name="channel"', value: x.channel || "اینستاگرام", options: CHANNELS.map((c) => ({ v: c, t: c })) }) }) +
        U.field({ label: "قالب", control: U.select({ data: 'data-name="format"', value: x.format || "پست", options: FORMATS.map((c) => ({ v: c, t: c })) }) }) +
        U.field({ label: "وضعیت", control: U.select({ data: 'data-name="status"', value: x.status || "backlog", options: Object.keys(IST).map((k) => ({ v: k, t: IST[k].t })) }) }) +
        U.dateField({ id: "ci-d", label: "تاریخ انتشار", value: x.date || K.fmtG(K.today()) }) +
        U.field({ label: "مسئول تولید", control: '<input class="inp" data-name="owner" value="' + K.attr(x.owner || "") + '" placeholder="نام یا «خودم»">' }) +
        U.field({ label: "لینک / فایل", control: '<input class="inp" data-name="link" value="' + K.attr(x.link || "") + '" style="direction:ltr;text-align:end" placeholder="https://…">' }) +
        '<div class="span2">' + U.field({ label: "یادداشت / کپشن", control: '<textarea class="inp" data-name="note" style="min-height:90px">' + K.esc(x.note || "") + "</textarea>" }) + "</div>" +
        "</div>",
      after: (mm) => U.bindDates(mm.body),
      onSubmit: (fd) => {
        if (!fd.title) { K.toast("عنوان لازم است", "err"); return false; }
        fd.date = U.dateValue("ci-d");
        if (edit) K.store.update("campItems", edit.id, fd); else K.store.insert("campItems", fd);
        K.toast("ذخیره شد", "ok");
        if (done) done(); else K.renderPage();
      }
    });
    if (edit) {
      m.foot.insertAdjacentHTML("afterbegin", '<button class="btn btn-g btn-d" id="ci-del">' + K.icon("trash") + "حذف</button>");
      m.foot.querySelector("#ci-del").onclick = async () => { if (await K.confirm({ body: "این محتوا حذف شود؟", danger: true, ok: "حذف" })) { K.store.remove("campItems", edit.id); m.close(); if (done) done(); else K.renderPage(); } };
    }
  };

  /* --------------------------- global content calendar ------------------- */
  K.campaigns.contentCalendar = function () {
    let jy = 0, jm = 0;
    const j = K.toJ(K.today()); jy = j.jy; jm = j.jm;
    const m = K.modal({
      title: "تقویم محتوای همهٔ کمپین‌ها", icon: "calendar", wide: true,
      body: '<div id="gcc"></div>',
      foot: '<div class="sp"></div><button class="btn" data-close>بستن</button>',
      after: (mm) => {
        const paint = () => {
          const host = mm.body.querySelector("#gcc");
          const all = K.store.col("campItems");
          const first = K.toG(jy, jm, 1);
          const len = K.jMonthLen(jy, jm);
          const startCol = (first.getDay() + 1) % 7;
          const todayKey = K.fmtG(K.today());
          let cells = "";
          for (let i = 0; i < startCol; i++) cells += '<div class="cal-cell out" style="min-height:88px"></div>';
          for (let d = 1; d <= len; d++) {
            const date = K.toG(jy, jm, d), key = K.fmtG(date);
            const dow = (date.getDay() + 1) % 7;
            const ms = all.filter((x) => x.date === key);
            cells += '<div class="cal-cell' + (key === todayKey ? " today" : "") + '" data-day="' + key + '" style="min-height:88px;' + (dow === 6 ? "background:var(--danger-soft)" : "") + '">' +
              '<div class="cal-num"><span>' + K.fa(d) + "</span></div>" +
              ms.slice(0, 3).map((x) => {
                const c = K.store.get("campaigns", x.campaignId);
                return '<div class="ev" style="background:' + K.hex2rgba(IST[x.status].c, .16) + ";color:" + IST[x.status].c + '" title="' + K.attr((c ? c.title + " — " : "") + x.channel) + '">' + K.esc(x.title) + "</div>";
              }).join("") +
              (ms.length > 3 ? '<div class="hint" style="font-size:9.5px">+' + K.fa(ms.length - 3) + "</div>" : "") + "</div>";
          }
          const tail = (7 - ((startCol + len) % 7)) % 7;
          for (let i = 0; i < tail; i++) cells += '<div class="cal-cell out" style="min-height:88px"></div>';
          host.innerHTML =
            '<div style="display:flex;align-items:center;gap:8px;margin-bottom:12px">' +
            '<button class="btn btn-ico" id="g-prev">' + K.icon("chevronR") + "</button>" +
            '<b style="font-size:14px;min-width:130px;text-align:center">' + K.J_MONTHS[jm - 1] + " " + K.fa(jy) + "</b>" +
            '<button class="btn btn-ico" id="g-next">' + K.icon("chevronL") + "</button>" +
            '<div style="flex:1"></div>' +
            '<button class="btn btn-s btn-p" id="g-add">' + K.icon("plus") + "محتوای جدید</button></div>" +
            '<div class="cal-grid" style="margin-bottom:6px">' + K.WD.map((w) => '<div class="cal-dow">' + K.esc(w) + "</div>").join("") + "</div>" +
            '<div class="cal-grid">' + cells + "</div>" +
            '<div class="legend" style="margin-top:12px">' + Object.keys(IST).map((k) => '<span><i style="background:' + IST[k].c + '"></i>' + K.esc(IST[k].t) + "</span>").join("") + "</div>";
          host.querySelector("#g-prev").onclick = () => { jm--; if (jm < 1) { jm = 12; jy--; } paint(); };
          host.querySelector("#g-next").onclick = () => { jm++; if (jm > 12) { jm = 1; jy++; } paint(); };
          host.querySelector("#g-add").onclick = () => K.campaigns.newItem({ date: K.fmtG(K.today()) }, paint);
          host.addEventListener("click", (e) => {
            const day = e.target.closest("[data-day]"); if (!day) return;
            const ms = all.filter((x) => x.date === day.dataset.day);
            if (!ms.length) { K.campaigns.newItem({ date: day.dataset.day }, paint); return; }
            K.campaigns.newItem({ id: ms[0].id }, paint);
          });
        };
        paint();
      }
    });
  };
})(window.K);
