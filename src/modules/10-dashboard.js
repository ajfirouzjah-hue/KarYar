/* ==========================================================================
   10 — Dashboard
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;

  K.navCounts = function () {
    const d = K.store.data; if (!d) return {};
    /* فقط رکوردهای زنده — حذف‌شده‌ها نباید در شمارش بیایند */
    const live = (name) => K.store.col(name);
    const t = K.today();
    const openTasks = live("tasks").filter((x) => !x.done).length;
    const todayTasks = live("tasks").filter((x) => !x.done && x.due === K.fmtG(t)).length;
    const near = live("projects").filter((p) => { const n = K.daysLeft(p.deadline); return n !== null && n <= 3 && p.stage !== "s8"; }).length;
    const bugs = live("bugs").filter((b) => b.status !== "closed").length;
    const inbox = live("inbox").filter((x) => !x.done).length;
    const subsDue = live("subs").filter((s) => (s.status || "active") === "active" && K.daysLeft(s.next) !== null && K.daysLeft(s.next) <= (s.remind == null ? 5 : s.remind)).length;
    let instOver = 0;
    live("installments").forEach((p) => {
      if (!K.fin || !K.fin.instSchedule) return;
      instOver += K.fin.instSchedule(p).filter((r) => !r.paidAt && K.daysLeft(r.due) <= 5).length;
    });
    const learn = live("courses").filter((c) => c.status === "active").length + live("books").filter((b) => b.status === "active").length;
    const openJobs = live("jobs").filter((x) => x.status !== "delivered" && x.status !== "canceled").length;
    const readyJobs = live("jobs").filter((x) => x.status === "ready").length;
    const lateJobs = live("jobs").filter((x) => x.status !== "delivered" && x.status !== "canceled" && x.due && K.daysLeft(x.due) < 0).length;
    const trashN = K.store.trashCount ? K.store.trashCount() : 0;
    /* ریسک‌های تأخیر — از موتور هوش کاری (ماژول ۲۹) */
    let riskHot = 0;
    try { riskHot = K.intel && K.intel.hotCount ? K.intel.hotCount() : 0; } catch (e) { riskHot = 0; }
    /* پشتیبانی در حال انقضا / منقضی — از ماژول ۳۲ */
    let supDue = 0, supExpired = 0;
    try {
      if (K.support && K.support.list) {
        K.support.list().forEach((p) => {
          const st = K.support.status(p);
          if (st.state === "soon") supDue++;
          else if (st.state === "expired") supExpired++;
        });
      }
    } catch (e) { supDue = 0; supExpired = 0; }
    return {
      tasks: { n: openTasks }, projects: { n: near, hot: near > 0 }, bugs: { n: bugs, hot: bugs > 2 },
      inbox: { n: inbox }, calendar: { n: live("events").filter((e) => e.date === K.fmtG(t)).length },
      subs: { n: subsDue, hot: subsDue > 1 }, installments: { n: instOver, hot: instOver > 1 }, learning: { n: learn },
      services: { n: openJobs, hot: lateJobs > 0 }, trash: { n: trashN },
      review: { n: riskHot, hot: riskHot > 0 },
      support: { n: supDue + supExpired, hot: supExpired > 0 }
    };
  };

  /* ------------------------------- ticker -------------------------------- */
  let ticker = null;
  K.startTicker = function () {
    if (ticker) clearInterval(ticker);
    ticker = setInterval(() => {
      K.$$("[data-clock]").forEach((el) => {
        const p = K.tzParts(el.dataset.clock);
        if (!p) return;
        const h = el.querySelector(".ch"), s = el.querySelector(".cs");
        if (h) h.textContent = K.fa(p.h + ":" + p.m);
        if (s) s.textContent = K.fa(p.s);
      });
      const big = K.$("#bigclock");
      if (big) {
        const bt = big.querySelector(".bt");
        if (bt) { const now = new Date(); bt.textContent = K.fa(K.fmtT(now) + ":" + String(now.getSeconds()).padStart(2, "0")); }
      }
    }, 1000);
  };

  /* ---------------------------- world clocks ----------------------------- */
  function clocksCard() {
    const zones = K.store.settings().tz || [];
    const all = K.ZONES;
    return U.card({
      title: "ساعت جهانی", icon: "globe",
      actions: '<button class="btn btn-s btn-g" id="add-tz">' + K.icon("plus") + "افزودن شهر</button>",
      body: '<div class="clock-grid" id="clocks">' +
        zones.map((z) => {
          const info = all.find((x) => x.z === z) || { c: z, z: z, f: "🌐" };
          const p = K.tzParts(z) || { h: "--", m: "--", s: "--", day: "1", mon: "1", yr: "2000" };
          const diff = Math.round((K.tzOffsetMin(z) - K.tzOffsetMin("Asia/Tehran")) / 60);
          const date = new Date(+p.yr, +p.mon - 1, +p.day);
          return '<div class="clock" data-clock="' + K.attr(z) + '">' +
            '<button class="btn btn-g btn-ico btn-s cx" data-rm="' + K.attr(z) + '">' + K.icon("x") + "</button>" +
            "<b>" + info.f + " " + K.esc(info.c) + "</b>" +
            '<div class="ct"><span class="ch">' + K.fa(p.h + ":" + p.m) + '</span><span class="cs" style="font-size:12px;color:var(--text-3)">' + K.fa(p.s) + "</span></div>" +
            '<div class="cd">' + K.fmtJ(date, "mid") + " — " + K.esc(K.WD[(date.getDay() + 1) % 7]) + "</div>" +
            '<div class="zone">' + (diff === 0 ? "هم‌زمان با تهران" : (diff > 0 ? K.fa("+" + diff) + " ساعت جلوتر" : K.fa(String(diff)) + " ساعت عقب‌تر")) + "</div>" +
            "</div>";
        }).join("") + "</div>"
    });
  }

  function bindClocks(root) {
    const add = root.querySelector("#add-tz");
    if (add) add.onclick = () => {
      const cur = K.store.settings().tz || [];
      const rest = K.ZONES.filter((z) => !cur.includes(z.z));
      const m = K.modal({
        title: "افزودن شهر به ساعت جهانی", icon: "globe", slim: true, focus: false,
        body: rest.length ? '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">' + rest.map((z) =>
          '<button class="btn btn-s" data-z="' + K.attr(z.z) + '" style="justify-content:flex-start">' + z.f + " " + K.esc(z.c) + "</button>").join("") + "</div>"
          : '<p class="hint">همهٔ شهرها اضافه شده‌اند.</p>'
      });
      m.body.addEventListener("click", (e) => {
        const b = e.target.closest("[data-z]"); if (!b) return;
        const tz = (K.store.settings().tz || []).concat([b.dataset.z]);
        K.store.setSetting("tz", tz); m.close(); K.refresh();
      });
    };
    root.addEventListener("click", (e) => {
      const rm = e.target.closest("[data-rm]"); if (!rm) return;
      K.store.setSetting("tz", (K.store.settings().tz || []).filter((z) => z !== rm.dataset.rm));
      K.refresh();
    });
  }

  /* ---------------------------- triple calendar -------------------------- */
  function calendarCard() {
    const t = K.today();
    const j = K.toJ(t), h = K.toH(t);
    const hol = holidayOf(t);
    const first = K.toG(j.jy, j.jm, 1);
    const len = K.jMonthLen(j.jy, j.jm);
    const startCol = (first.getDay() + 1) % 7;
    let grid = '<div class="cal-grid" style="gap:3px">' + K.WD_S.map((w) => '<div class="cal-dow" style="padding:2px 0;font-size:10.5px">' + w + "</div>").join("");
    for (let i = 0; i < startCol; i++) grid += '<div class="cal-cell out" style="min-height:30px;padding:0;align-items:center;justify-content:center;cursor:default"></div>';
    for (let i = 1; i <= len; i++) {
      const date = K.toG(j.jy, j.jm, i), key = K.fmtG(date);
      const isT = key === K.fmtG(t);
      const dow = (date.getDay() + 1) % 7;
      const evs = eventsOf(key);
      const isH = !!holidayOf(date);
      grid += '<div class="cal-cell' + (isT ? " today" : "") + '" data-day="' + key + '" style="min-height:30px;padding:0;align-items:center;justify-content:center;' +
        (dow === 6 ? ";background:var(--danger-soft)" : "") + (isH ? ";background:var(--warn-soft)" : "") + '">' +
        '<span style="font-size:11.5px;font-weight:600">' + K.fa(i) + "</span>" +
        (evs.length ? '<span style="width:4px;height:4px;border-radius:50%;background:var(--brand);position:absolute"></span>' : "") + "</div>";
    }
    grid += "</div>";

    return U.card({
      title: "تقویم سه‌گانه", icon: "calendar",
      actions: '<button class="btn btn-s btn-g" id="go-cal">' + K.icon("chevronL") + "تقویم کامل</button>",
      body:
        '<div style="display:grid;grid-template-columns:1fr auto;gap:14px;align-items:center;margin-bottom:12px">' +
        "<div>" +
        '<div style="font-size:26px;font-weight:700;line-height:1.4">' + K.fa(j.jd) + " " + K.J_MONTHS[j.jm - 1] + " " + K.fa(j.jy) + "</div>" +
        '<div style="color:var(--text-2);font-size:12.5px">' + K.fmtJw(t) + " — " + (h ? K.fa(h.hd) + " " + K.H_MONTHS[h.hm - 1] + " " + K.fa(h.hy) : "") + "</div>" +
        '<div class="hint">' + K.fmtGl(t) + "</div>" +
        (hol ? '<div class="badge b-warn" style="margin-top:6px">' + K.icon("star") + "<span>" + K.esc(hol.title) + "</span></div>" : "") +
        "</div>" +
        '<div id="bigclock" style="text-align:center"><div class="bt" style="font-size:24px;font-weight:700;letter-spacing:.02em">' + K.fa(K.fmtT(t)) + '</div><div class="hint">ساعت محلی</div></div>' +
        "</div>" +
        '<div style="position:relative">' + grid + "</div>" +
        '<div class="hint" style="margin-top:10px;text-align:center">' + K.J_MONTHS[j.jm - 1] + " " + K.fa(j.jy) + " — " + K.fa(len) + " روز</div>"
    });
  }

  function holidayOf(date) {
    const j = K.toJ(date);
    return (K.store.data.holidays || []).find((h) => h.jm === j.jm && h.jd === j.jd) || null;
  }
  function eventsOf(key) {
    const d = K.store.data;
    const out = (d.events || []).filter((e) => e.date === key);
    const date = K.fromKey(key);
    const wd = (date.getDay() + 1) % 7;
    (d.classes || []).forEach((c) => { if (c.weekday === wd) out.push({ title: c.title, time: c.time, kind: "class" }); });
    return out;
  }
  K.holidayOf = holidayOf;
  K.eventsOf = eventsOf;

  /* ------------------------------- dashboard ----------------------------- */
  K.pages.dashboard = {
    render: function (root) {
      const d = K.store.data, s = d.settings, t = K.today();
      const todayKey = K.fmtG(t);
      const projects = d.projects || [];
      const active = projects.filter((p) => p.stage !== "s8" && p.stage !== "s7");
      const tasks = (d.tasks || []).filter((x) => !x.done);
      const todayTasks = tasks.filter((x) => x.due === todayKey);
      const overdueTasks = tasks.filter((x) => x.due && K.daysLeft(x.due) < 0);
      const soonProj = projects.filter((p) => { const n = K.daysLeft(p.deadline); return n !== null && n <= 7 && p.stage !== "s8"; });
      const unpaid = (d.invoices || []).filter((v) => K.fin.isOpen(v));
      const unpaidSum = K.sum(unpaid, (v) => K.fin.invRemain(v));

      // this month revenue / expense
      const j = K.toJ(t);
      const monthKey = (dt) => { const x = K.toJ(dt); return x.jy + "/" + x.jm; };
      const thisM = monthKey(t);
      const incomeM = K.sum((d.transactions || []).filter((x) => x.kind === "in" && monthKey(K.fromKey(x.date)) === thisM), (x) => x.amount);
      const expenseM = K.sum((d.transactions || []).filter((x) => x.kind === "out" && monthKey(K.fromKey(x.date)) === thisM), (x) => x.amount);
      // week hours
      const ws = K.startOfWeek(t);
      const weekMins = K.sum((d.timeLogs || []).filter((l) => new Date(l.start) >= ws), (l) => l.mins);
      const overdueInv = unpaid.filter((v) => K.daysLeft(v.due) < 0).length;
      const expiringLic = (d.licenses || []).filter((l) => { const n = K.daysLeft(l.end); return n !== null && n <= 30; });
      const openBugs = (d.bugs || []).filter((b) => b.status !== "closed");
      const profile = d.profile;

      const html = [];

      /* greeting */
      const hr = new Date().getHours();
      const greet = hr < 5 ? "شب بخیر" : hr < 12 ? "صبح بخیر" : hr < 17 ? "وقت بخیر" : hr < 20 ? "عصر بخیر" : "شب بخیر";
      html.push('<div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;flex-wrap:wrap">' +
        U.avatar(profile.name || "کاریار", "l") +
        "<div><h2 style='font-size:19px'>" + K.esc(greet) + (profile.name ? "، " + K.esc(profile.name.split(" ")[0]) : "") + " 👋</h2>" +
        '<div class="hint">' + K.fmtJw(t) + " " + K.fmtJ(t, "long") + " — " + K.fmtGl(t) + (K.toH(t) ? " — " + K.fmtH(t) : "") + "</div></div>" +
        '<div style="flex:1"></div>' +
        '<button class="btn" id="d-review">' + K.icon("trend") + "مرور هفته</button>" +
        '<button class="btn" id="d-report">' + K.icon("file") + "گزارش روز</button>" +
        '<button class="btn btn-p" id="d-focus">' + K.icon("play") + "شروع تمرکز</button></div>");

      /* KPIs */
      const jm = K.toJ(t);
      html.push('<div class="kpis" style="margin-bottom:14px">' +
        U.kpi({ label: "پروژه‌های فعال", icon: "kanban", value: K.fa(active.length), k: "", foot: '<span class="hint">' + K.fa(projects.length) + " پروژه در کل</span>" }) +
        U.kpi({ label: "کارهای امروز", icon: "checkSquare", value: K.fa(todayTasks.length), k: todayTasks.length > 4 ? "k-warn" : "k-info", foot: overdueTasks.length ? '<span class="badge b-dang">' + K.fa(overdueTasks.length) + " عقب‌افتاده</span>" : '<span class="hint">بدون تأخیر</span>' }) +
        U.kpi({ label: "مهلت‌های نزدیک", icon: "alert", value: K.fa(soonProj.length), k: soonProj.some((p) => K.daysLeft(p.deadline) <= 1) ? "k-danger" : "k-warn", foot: '<span class="hint">در ۷ روز آینده</span>' }) +
        U.kpi({ label: "درآمد " + K.J_MONTHS[jm.jm - 1], icon: "wallet", value: K.moneyShort(incomeM), k: "k-ok", foot: '<span class="hint">هزینه: ' + K.moneyShort(expenseM) + "</span>" }) +
        U.kpi({ label: "کارکرد این هفته", icon: "clock", value: K.fa(Math.round(weekMins / 60)) + ":" + K.fa(String(weekMins % 60).padStart(2, "0")), k: "k-violet", foot: '<span class="hint">' + K.fa((d.timeLogs || []).length) + " رکورد زمان</span>" }) +
        U.kpi({ label: "صورت‌حساب معوق", icon: "percent", value: K.moneyShort(unpaidSum), k: overdueInv ? "k-danger" : "", foot: overdueInv ? '<span class="badge b-dang">' + K.fa(overdueInv) + " معوق</span>" : '<span class="hint">همه پرداخت شده</span>' }) +
        "</div>");

      /* main grid */
      html.push('<div style="display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:14px" class="dash-grid">');

      /* left column */
      const left = [];

      // ★2 start-of-day assistant — اول چه کاری؟
      const picks = (K.intel && K.intel.startDay) ? K.intel.startDay(3) : [];
      if (picks.length) {
        left.push(U.card({
          title: "دستیار شروع روز", icon: "sparkle",
          actions: '<span class="hint">۳ کار اول امروز</span>',
          body: picks.map((p, i) => '<div class="row" data-task="' + p.task.id + '">' +
            '<span class="badge b-info" style="min-width:24px;justify-content:center">' + K.fa(i + 1) + "</span>" +
            '<div class="row-main"><div class="row-t">' + K.esc(p.task.title) + "</div>" +
            '<div class="row-s">' + p.why.slice(0, 3).map((x) => K.esc(x)).join(" · ") +
            (p.project ? " · " + K.esc(p.project.title) : "") + "</div></div>" +
            '<button class="btn btn-s btn-g btn-ico" data-done="' + p.task.id + '" title="انجام شد">' + K.icon("check") + "</button>" +
            "</div>").join("")
        }));
      }

      // today agenda
      const tEvents = eventsOf(todayKey);
      left.push(U.card({
        title: "برنامهٔ امروز", icon: "target",
        actions: '<button class="btn btn-s btn-g" id="d-add-task">' + K.icon("plus") + "کار</button>",
        body: (todayTasks.length || tEvents.length || overdueTasks.length) ?
          '<div>' +
          overdueTasks.slice(0, 3).map((x) => taskRow(x, true)).join("") +
          todayTasks.map((x) => taskRow(x, false)).join("") +
          tEvents.map((e) => '<div class="row"><span style="color:' + (e.kind === "class" ? "var(--ok)" : e.kind === "deadline" ? "var(--danger)" : "var(--info)") + '">' + K.icon(e.kind === "class" ? "cap" : e.kind === "deadline" ? "flag" : "calendar") + "</span>" +
            '<div class="row-main"><div class="row-t">' + K.esc(e.title) + '</div><div class="row-s">' + K.esc(e.kind === "class" ? "کلاس" : e.kind === "deadline" ? "مهلت" : "رویداد") + (e.time ? " — " + K.fa(e.time) : "") + "</div></div></div>").join("") +
          "</div>"
          : U.empty("coffee", "امروز کار خاصی ثبت نشده", "یک کار یا رویداد اضافه کنید تا روزتان سازمان بگیرد.", '<button class="btn btn-p btn-s" id="d-add-task2">' + K.icon("plus") + "افزودن کار</button>")
      }));

      // deadline radar
      const sorted = projects.filter((p) => p.stage !== "s8").sort((a, b) => (K.daysLeft(a.deadline) ?? 9999) - (K.daysLeft(b.deadline) ?? 9999)).slice(0, 6);
      left.push(U.card({
        title: "رادار مهلت‌ها", icon: "alert",
        actions: '<button class="btn btn-s btn-g" id="d-projects">' + K.icon("kanban") + "همهٔ پروژه‌ها</button>",
        body: sorted.length ? sorted.map((p) => {
          const dl = K.deadlineLabel(p.deadline);
          const c = K.store.cat(p.category) || {};
          return '<div class="row" data-proj="' + p.id + '">' +
            '<i class="dot" style="background:' + (c.color || "var(--brand)") + '"></i>' +
            '<div class="row-main"><div class="row-t">' + K.esc(p.title) + "</div>" +
            '<div class="row-s">' + K.esc(c.name || "—") + " — " + K.esc((K.store.stage(p.stage) || {}).name || "") + " — " + K.fmtJ(K.fromKey(p.deadline), "mid") + "</div>" +
            U.bar(p.progress || 0) + "</div>" +
            '<span class="badge ' + dl.c + '">' + K.esc(dl.t) + "</span></div>";
        }).join("") : U.empty("checkCircle", "مهلت فعالی نیست")
      }));

      // ★1 deadline risk — پیش‌بینی تأخیر بر اساس سرعت واقعی
      const hotRisks = (K.intel && K.intel.hot) ? K.intel.hot().slice(0, 4) : [];
      if (hotRisks.length) {
        left.push(U.card({
          title: "پیش‌بینی تأخیر", icon: "alert",
          actions: '<button class="btn btn-s btn-g" id="d-review2">' + K.icon("trend") + "مرور هفته</button>",
          body: hotRisks.map((r) => {
            const lv = K.intel.levelOf(r.level);
            return '<div class="row" data-risk="' + K.attr(r.id) + '" data-kind="' + K.attr(r.kind) + '">' +
              '<i class="dot" style="background:' + lv.color + '"></i>' +
              '<div class="row-main"><div class="row-t">' + K.esc(r.title) + "</div>" +
              '<div class="row-s">' + K.esc(r.reason) + "</div></div>" +
              (r.delay > 0 ? '<span class="badge ' + lv.cls + '">' + K.fa(r.delay) + " روز دیر</span>"
                : '<span class="badge ' + lv.cls + '">' + K.esc(lv.label) + "</span>") +
              "</div>";
          }).join("")
        }));
      }

      // revenue chart
      const months = [];
      for (let i = 5; i >= 0; i--) {
        const dt = new Date(t.getFullYear(), t.getMonth() - i, 1);
        const k = K.toJ(dt);
        months.push({ key: k.jy + "/" + k.jm, label: K.J_MONTHS_S[k.jm - 1] });
      }
      const incSeries = months.map((m) => K.sum((d.transactions || []).filter((x) => x.kind === "in" && monthKey(K.fromKey(x.date)) === m.key), (x) => x.amount));
      const expSeries = months.map((m) => K.sum((d.transactions || []).filter((x) => x.kind === "out" && monthKey(K.fromKey(x.date)) === m.key), (x) => x.amount));
      left.push(U.card({
        title: "روند مالی ۶ ماه اخیر", icon: "trend",
        actions: '<button class="btn btn-s btn-g" id="d-fin">' + K.icon("wallet") + "مالی</button>",
        body: (K.sum(incSeries) + K.sum(expSeries)) ? U.lineChart({
          labels: months.map((m) => m.label), height: 210,
          series: [{ name: "درآمد", color: "var(--ok)", points: incSeries }, { name: "هزینه", color: "var(--danger)", points: expSeries }]
        }) + '<div class="legend"><span><i style="background:var(--ok)"></i>درآمد</span><span><i style="background:var(--danger)"></i>هزینه</span></div>'
          : U.empty("trend", "هنوز تراکنشی ثبت نشده", "در بخش مالی اولین درآمد یا هزینه را اضافه کنید.")
      }));

      html.push('<div style="display:flex;flex-direction:column;gap:14px;min-width:0">' + left.join("") + "</div>");

      /* right column */
      const right = [];
      /* اوقات شرعی (ماژول ۰۸) — بالای ستون کنار، چون زمان‌محور است */
      try { if (K.prayer && K.prayer.settings().show) right.push(K.prayer.card()); } catch (e) { }
      right.push(calendarCard());
      right.push(clocksCard());

      // pipeline mini
      const byStage = K.store.col("stages").map((st) => ({ st: st, items: projects.filter((p) => p.stage === st.id) }));
      const maxN = Math.max(1, ...byStage.map((x) => x.items.length));
      right.push(U.card({
        title: "نمای پایپ‌لاین", icon: "kanban",
        actions: '<button class="btn btn-s btn-g" id="d-pipe">' + K.icon("chevronL") + "</button>",
        body: byStage.map((x) => '<div style="display:flex;align-items:center;gap:9px;margin-bottom:7px;cursor:pointer" data-stage="' + x.st.id + '">' +
          '<span style="width:96px;font-size:11.5px;color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + K.esc(x.st.name) + "</span>" +
          '<div style="flex:1;height:16px;background:var(--surface-3);border-radius:7px;overflow:hidden"><div style="height:100%;width:' + ((x.items.length / maxN) * 100 || 2) + "%;background:" + x.st.color + ';border-radius:7px"></div></div>' +
          '<b style="font-size:12px;width:18px;text-align:center">' + K.fa(x.items.length) + "</b></div>").join("")
      }));

      // games mini
      const games = d.games || [];
      if (games.length) {
        right.push(U.card({
          title: "استودیو بازی", icon: "gamepad",
          actions: '<button class="btn btn-s btn-g" id="d-games">' + K.icon("chevronL") + "</button>",
          body: games.slice(0, 3).map((g) => {
            const st = (K.GAME_STAGES.find((x) => x.id === g.stage) || {});
            return '<div class="row" data-game="' + g.id + '"><span style="color:var(--brand)">' + K.icon("gamepad") + "</span>" +
              '<div class="row-main"><div class="row-t">' + K.esc(g.title) + '</div><div class="row-s">' + K.esc(st.name || "") + " — " + K.esc(g.engine || "") + "</div>" + U.bar(g.progress || 0) + "</div>" +
              '<b style="font-size:12px">' + K.fa(g.progress || 0) + "٪</b></div>";
          }).join("")
        }));
      }

      // obligations: subscriptions + installments + recurring
      const obl = [];
      (d.subs || []).forEach((s) => {
        if ((s.status || "active") !== "active") return;
        const n = K.daysLeft(s.next);
        if (n !== null && n <= 45) obl.push({ d: s.next, n: n, t: "تمدید " + s.name, a: s.price, i: "repeat", go: () => K.go("subs") });
      });
      (d.installments || []).forEach((p) => {
        if (!K.fin || !K.fin.instSchedule) return;
        const r = K.fin.instSchedule(p).filter((x) => !x.paidAt)[0];
        if (r && K.daysLeft(r.due) <= 45) obl.push({ d: r.due, n: K.daysLeft(r.due), t: "قسط " + K.fa(r.n) + " — " + p.title, a: r.amount, i: "clipboard", go: () => K.go("installments") });
      });
      (d.recurring || []).forEach((r) => {
        const n = K.daysLeft(r.next);
        if (n !== null && n <= 45) obl.push({ d: r.next, n: n, t: r.title, a: r.amount, i: "repeat", go: () => K.go("installments") });
      });
      obl.sort((a, b) => a.n - b.n);
      const oblSum = K.sum(obl.filter((x) => x.n <= 30), (x) => x.a);
      if (obl.length) right.push(U.card({
        title: "تعهدات مالی پیش‌رو", icon: "clipboard",
        actions: '<span class="chip b">۳۰ روز: ' + K.moneyShort(oblSum) + "</span>",
        body: obl.slice(0, 6).map((x) => '<div class="row" data-obl="1" style="cursor:pointer" data-go="' + (x.i === "repeat" ? "subs" : "installments") + '">' +
          '<i class="dot" style="background:' + (x.n < 0 ? "var(--danger)" : x.n <= 5 ? "var(--warn)" : "var(--info)") + '"></i>' +
          '<div class="row-main"><div class="row-t">' + K.esc(x.t) + '</div><div class="row-s">' + K.fmtJ(K.fromKey(x.d), "mid") + "</div></div>" +
          '<b style="font-size:12px">' + K.moneyShort(x.a) + '</b><span class="badge ' + K.deadlineLabel(x.d).c + '">' + K.esc(K.deadlineLabel(x.d).t) + "</span></div>").join("")
      }));

      // learning summary
      const activeCourses = (d.courses || []).filter((c) => c.status === "active");
      const activeBooks = (d.books || []).filter((b) => b.status === "active");
      if (activeCourses.length || activeBooks.length) right.push(U.card({
        title: "در حال یادگیری", icon: "cap",
        actions: '<button class="btn btn-s btn-g" id="d-learn">' + K.icon("chevronL") + "</button>",
        body: activeCourses.slice(0, 3).map((c) => '<div class="row" data-learn="1" style="cursor:pointer"><span style="color:var(--brand)">' + K.icon("cap") + "</span>" +
          '<div class="row-main"><div class="row-t">' + K.esc(c.title) + '</div><div class="row-s">' + K.fa(c.done || 0) + " از " + K.fa(c.hours || 0) + " ساعت</div>" + U.bar(K.pct(c.done, c.hours || 1), "var(--brand)") + "</div></div>").join("") +
          activeBooks.slice(0, 3).map((b) => '<div class="row" data-learn="1" style="cursor:pointer"><span style="color:var(--violet)">' + K.icon("book") + "</span>" +
            '<div class="row-main"><div class="row-t">' + K.esc(b.title) + '</div><div class="row-s">صفحهٔ ' + K.fa(b.current || 0) + " از " + K.fa(b.pages || 0) + "</div>" + U.bar(K.pct(b.current, b.pages || 1), "var(--violet)") + "</div></div>").join("")
      }));

      // alerts
      const alerts = [];
      expiringLic.forEach((l) => alerts.push({ k: "warn", i: "key", t: "لایسنس " + l.name, s: K.daysLeft(l.end) < 0 ? "منقضی شده" : K.fa(K.daysLeft(l.end)) + " روز تا انقضا" }));
      /* پشتیبانی در حال انقضا — حداکثر ۲ مورد تا فهرست شلوغ نشود */
      try {
        if (K.support && K.support.list) {
          K.support.list()
            .map((p) => ({ p: p, st: K.support.status(p) }))
            .filter((x) => x.st.state === "soon" || x.st.state === "expired")
            .slice(0, 2)
            .forEach((x) => alerts.push({
              k: x.st.state === "expired" ? "info" : "warn", i: "shield",
              t: "پشتیبانی " + x.p.title,
              s: x.st.state === "expired" ? "منقضی — فرصت تمدید" : K.fa(x.st.days) + " روز تا پایان"
            }));
        }
      } catch (e) { }
      if (openBugs.length) alerts.push({ k: "danger", i: "bug", t: K.fa(openBugs.length) + " باگ باز", s: "در استودیوی بازی" });
      unpaid.slice(0, 3).forEach((v) => alerts.push({ k: "warn", i: "wallet", t: "صورت‌حساب " + v.no, s: K.money(K.sum(v.items || [], (i) => (i.q || 1) * (i.p || 0)) - (v.paid || 0)) + " مانده" }));
      (d.deals || []).filter((x) => K.daysLeft(x.next) <= 0).forEach((x) => alerts.push({ k: "info", i: "target", t: "پیگیری: " + x.title, s: "موعد پیگیری رسید" }));
      if (alerts.length) right.push(U.card({
        title: "نیازمند توجه", icon: "bell",
        body: alerts.slice(0, 6).map((a) => '<div class="row"><span style="color:var(--' + (a.k === "danger" ? "danger" : a.k === "warn" ? "warn" : "info") + ')">' + K.icon(a.i) + "</span>" +
          '<div class="row-main"><div class="row-t">' + K.esc(a.t) + '</div><div class="row-s">' + K.esc(a.s) + "</div></div></div>").join("")
      }));

      html.push('<div style="display:flex;flex-direction:column;gap:14px;min-width:0">' + right.join("") + "</div>");
      html.push("</div>");

      // activity
      html.push('<div style="margin-top:14px">' + U.card({
        title: "آخرین فعالیت‌ها", icon: "activity",
        body: (d.activity || []).slice(0, 8).length ? (d.activity || []).slice(0, 8).map((a) =>
          '<div class="row" style="cursor:default"><i class="dot" style="background:var(--brand)"></i><div class="row-main"><div class="row-t">' + K.esc(a.title || a.col) + '</div>' +
          '<div class="row-s">' + K.esc(a.action) + " — " + K.ago(a.at) + "</div></div></div>").join("")
          : U.empty("activity", "فعالیتی ثبت نشده")
      }) + "</div>");

      root.innerHTML = html.join("");

      /* ------------------------------ events ----------------------------- */
      bindClocks(root);
      const go = (id, fn) => { const el = root.querySelector(id); if (el) el.onclick = fn; };
      go("#go-cal", () => K.go("calendar"));
      go("#d-projects", () => K.go("projects"));
      go("#d-pipe", () => K.go("projects"));
      go("#pt-set", () => K.prayer.dialog());
      go("#d-games", () => K.go("games"));
      go("#d-fin", () => K.go("finance"));
      go("#d-focus", () => K.go("time"));
      go("#d-add-task", () => K.tasks.new({ due: todayKey }));
      go("#d-add-task2", () => K.tasks.new({ due: todayKey }));
      go("#d-report", () => K.dailyReport());
      go("#d-review", () => K.go("review"));
      go("#d-review2", () => K.go("review"));
      go("#d-learn", () => K.go("learning"));

      root.addEventListener("click", (e) => {
        const ob = e.target.closest("[data-go]"); if (ob) { K.go(ob.dataset.go); return; }
        const ln = e.target.closest("[data-learn]"); if (ln) { K.go("learning"); return; }
        const p = e.target.closest("[data-proj]"); if (p) { K.go("projects"); setTimeout(() => K.projects.open(p.dataset.proj), 110); return; }
        const rk = e.target.closest("[data-risk]");
        if (rk) {
          const id = rk.dataset.risk;
          if (rk.dataset.kind === "project") { K.go("projects"); setTimeout(() => K.projects.open(id), 110); }
          else if (rk.dataset.kind === "game") { K.go("games"); setTimeout(() => K.games.open(id), 110); }
          else { K.go("services"); }
          return;
        }
        const g = e.target.closest("[data-game]"); if (g) { K.go("games"); setTimeout(() => K.games.open(g.dataset.game), 110); return; }
        const st = e.target.closest("[data-stage]"); if (st) { K.go("projects"); setTimeout(() => K.projects.filterStage(st.dataset.stage), 110); return; }
        const c = e.target.closest("[data-day]"); if (c) { K.go("calendar"); setTimeout(() => K.calendar.goto(c.dataset.day), 110); return; }
        const tk = e.target.closest("[data-task]");
        if (tk) {
          const id = tk.dataset.task;
          const t2 = K.store.get("tasks", id);
          if (e.target.closest("[data-done]")) { K.tasks.toggle(id); return; }
          if (t2) K.tasks.open(id);
        }
      });
      K.startTicker();
    }
  };

  function taskRow(x, overdue) {
    const pr = K.store.project(x.projectId);
    return '<div class="row" data-task="' + x.id + '">' +
      '<button class="btn btn-g btn-ico btn-s" data-done="' + x.id + '" title="علامت انجام‌شده" style="color:' + (overdue ? "var(--danger)" : "var(--text-3)") + '">' + K.icon("check") + "</button>" +
      '<div class="row-main"><div class="row-t">' + K.esc(x.title) + "</div>" +
      '<div class="row-s">' + (overdue ? '<span class="badge b-dang">' + K.esc(K.deadlineLabel(x.due).t) + "</span>" : "") +
      (pr ? "<span>" + K.esc(pr.title) + "</span>" : "") + (x.est ? "<span>" + K.fa(x.est) + " ساعت</span>" : "") + "</div></div>" +
      K.ui.priorityBadge(x.prio) + "</div>";
  }

  /* ---------------------------- daily report ----------------------------- */
  K.dailyReport = function () {
    const d = K.store.data, t = K.today(), key = K.fmtG(t);
    const tasks = (d.tasks || []).filter((x) => x.due === key || (x.doneAt && x.doneAt.slice(0, 10) === key));
    const evs = eventsOf(key);
    const logs = (d.timeLogs || []).filter((l) => new Date(l.start) >= t);
    const mins = K.sum(logs, (l) => l.mins);
    const body = '<div class="inv-doc" style="color:var(--text);background:var(--surface)">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid var(--brand);padding-bottom:14px">' +
      "<div><h2 style='font-size:20px'>گزارش روزانه</h2><div class='hint'>" + K.esc(K.store.profile().name || "") + " — " + K.esc(K.store.profile().brand || "") + "</div></div>" +
      '<div style="text-align:end"><b>' + K.fmtJ(t, "long") + "</b><div class='hint'>" + K.fmtJw(t) + " — " + K.fmtGl(t) + "</div><div class='hint'>" + K.fmtH(t) + "</div></div></div>" +
      "<h3 style='margin-top:18px'>کارها</h3>" +
      (tasks.length ? "<ul style='line-height:2.2'>" + tasks.map((x) => "<li>" + (x.done ? "✅ " : "⬜ ") + K.esc(x.title) + "</li>").join("") + "</ul>" : '<p class="hint">کاری ثبت نشده.</p>') +
      "<h3 style='margin-top:16px'>رویدادها و کلاس‌ها</h3>" +
      (evs.length ? "<ul style='line-height:2.2'>" + evs.map((e) => "<li>" + K.fa(e.time || "") + " — " + K.esc(e.title) + "</li>").join("") + "</ul>" : '<p class="hint">رویدادی نیست.</p>') +
      "<h3 style='margin-top:16px'>زمان کارکرد</h3><p>" + K.fa(Math.floor(mins / 60)) + " ساعت و " + K.fa(mins % 60) + " دقیقه</p>" +
      (logs.length ? "<ul style='line-height:2.1'>" + logs.map((l) => "<li>" + K.esc((K.store.project(l.projectId) || {}).title || "—") + " — " + K.fa(l.mins) + " دقیقه" + (l.note ? " — " + K.esc(l.note) : "") + "</li>").join("") + "</ul>" : "") +
      "</div>";
    const m = K.modal({
      title: "گزارش روزانه", icon: "file", wide: true, body: body,
      foot: '<div class="sp"></div><button class="btn" data-close>بستن</button><button class="btn btn-p" id="rp-print">' + K.icon("print") + "چاپ / PDF</button>"
    });
    m.foot.querySelector("#rp-print").onclick = () => K.ui.printNode(body, "گزارش روزانه");
  };
})(window.K);
