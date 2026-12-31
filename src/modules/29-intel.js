/* ==========================================================================
   29 — Work intelligence (هوش کاری)
   ★1 رادار ریسک ددلاین — بر اساس سرعت واقعی، تأخیر را پیش‌بینی می‌کند
   ★2 دستیار شروع روز — می‌گوید امروز اول چه کاری را انجام بده
   ★7 مرور هفتگی + ژورنال — ۱۵ دقیقه آخر هفته، جهت‌دهی کل هفته
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const DAY = 86400000;

  const clampP = (n) => K.clamp(Math.round(Number(n) || 0), 0, 100);
  const todayISO = () => K.fmtG(K.today());
  const faNum = (n, d) => K.fa(Number(n).toFixed(d == null ? 0 : d));

  /* فاصله‌ی دو تاریخ YYYY-MM-DD به روز (b - a) */
  function span(a, b) {
    const x = K.fromKey(a), y = K.fromKey(b);
    if (!x || !y) return null;
    return Math.round((y - x) / DAY);
  }
  /* روزهای مانده — اگر تاریخ خراب بود null */
  function leftOf(iso) {
    if (!iso) return null;
    const n = K.daysLeft(iso);
    return Number.isFinite(n) ? n : null;
  }
  /* آیا در N روز گذشته کاری روی این رکورد ثبت شده؟ */
  function touchedRecently(id, days) {
    const since = new Date(Date.now() - (days || 7) * DAY);
    const logged = K.store.col("timeLogs").some((l) => l.projectId === id && l.start && new Date(l.start) >= since);
    if (logged) return true;
    return K.store.col("tasks").some((t) => t.projectId === id && t.done && t.doneAt && new Date(t.doneAt) >= since);
  }

  /* ================================ RISKS =================================
     مدل: سرعت واقعی = پیشرفت ÷ روزهای گذشته.
     روزهای لازم = کار باقی‌مانده ÷ سرعت. اختلاف با روزهای مانده = تأخیر.
     ======================================================================== */
  const LEVELS = {
    late: { rank: 3, cls: "b-dang", label: "گذشته از موعد", color: "var(--danger)" },
    high: { rank: 3, cls: "b-dang", label: "ریسک بالا", color: "var(--danger)" },
    med: { rank: 2, cls: "b-warn", label: "ریسک متوسط", color: "var(--warn)" },
    low: { rank: 1, cls: "b-info", label: "در مرز", color: "var(--info)" },
    ok: { rank: 0, cls: "b-ok", label: "روی ریل", color: "var(--ok)" }
  };

  function velocityRisk(o) {
    const left = leftOf(o.due);
    if (left === null) return null;
    const prog = clampP(o.progress);
    if (prog >= 100) return null;

    const elapsed = o.start ? span(o.start, todayISO()) : null;
    const total = o.start ? span(o.start, o.due) : null;
    const base = {
      kind: o.kind, id: o.id, title: o.title, progress: prog,
      due: o.due, left: left, elapsed: elapsed, total: total,
      velocity: null, delay: 0, predicted: ""
    };

    /* ۱) موعد گذشته و هنوز تمام نشده */
    if (left < 0) {
      return Object.assign(base, {
        level: "late", delay: -left,
        reason: "از موعد " + faNum(-left) + " روز گذشته و " + faNum(prog) + "٪ پیش رفته",
        note: "باقی‌مانده: " + faNum(100 - prog) + "٪"
      });
    }

    /* ۲) سرعت واقعی — فقط وقتی داده کافی باشد (≥۵ روز و ≥۳٪ پیشرفت) */
    if (elapsed !== null && elapsed >= 5 && prog >= 3 && total !== null && total >= 5) {
      const vel = prog / elapsed;
      let need = (100 - prog) / vel;
      if (!Number.isFinite(need)) need = 999;
      let delay = Math.round(need - left);
      if (delay > 365) delay = 365;
      const conf = elapsed >= 21 ? "بالا" : elapsed >= 10 ? "متوسط" : "کم";
      const note = "سرعت " + faNum(vel, 1) + "٪ در روز · " + faNum(prog) + "٪ انجام‌شده · " + faNum(left) + " روز مانده";
      const pred = K.fmtJ(K.fromKey(K.fmtG(new Date(Date.now() + need * DAY))), "md");
      let level = "ok";
      if (delay >= 7) level = "high";
      else if (delay >= 2) level = "med";
      else if (delay >= 0) level = "low";
      const reason = delay > 0
        ? "با سرعت فعلی حدود " + faNum(delay) + " روز دیر می‌رسد (پیش‌بینی: " + pred + ")"
        : "با سرعت فعلی " + faNum(Math.abs(delay)) + " روز زودتر تمام می‌شود";
      return Object.assign(base, {
        level: level, delay: delay, velocity: vel, predicted: pred, reason: reason,
        note: note + " · اطمینان: " + conf
      });
    }

    /* ۳) راکد — چند روز است هیچ کاری ثبت نشده */
    if (elapsed !== null && elapsed >= 7 && o.trackable !== false && !touchedRecently(o.id, 7)) {
      return Object.assign(base, {
        level: left <= 10 ? "high" : "med", delay: 0,
        reason: "۷ روز است هیچ کارکردی برایش ثبت نشده",
        note: faNum(prog) + "٪ پیشرفته · " + faNum(left) + " روز تا موعد"
      });
    }

    /* ۴) موعد خیلی نزدیک و پیشرفت کم */
    if (left <= 3 && prog < 60) {
      return Object.assign(base, {
        level: left <= 1 ? "high" : "med", delay: 0,
        reason: "تا موعد " + faNum(left) + " روز مانده و فقط " + faNum(prog) + "٪ پیش رفته",
        note: "برای رسیدن، روزی " + faNum((100 - prog) / Math.max(1, left), 1) + "٪ باید پیش برود"
      });
    }

    return Object.assign(base, { level: "ok", reason: "طبق برنامه پیش می‌رود" });
  }

  function projectRisk(p) {
    if (!p.deadline) return null;
    /* فقط پروژه‌های بسته‌شده و در حال اجرا — سرنخ‌های اولیه پیشرفت معناداری ندارند */
    if (["s1", "s2", "s3", "s8"].indexOf(p.stage) >= 0) return null;
    return velocityRisk({
      kind: "project", id: p.id, title: p.title,
      start: p.start, due: p.deadline, progress: p.progress
    });
  }

  function gameRisk(g) {
    if (!g.target) return null;
    return velocityRisk({
      kind: "game", id: g.id, title: g.title,
      start: g.start, due: g.target, progress: g.progress
    });
  }

  function jobRisk(j) {
    if (!j.due) return null;
    if (j.status === "delivered" || j.status === "canceled") return null;
    const left = leftOf(j.due);
    if (left === null) return null;
    if (left < 0) {
      return {
        kind: "job", id: j.id, title: j.title, progress: 0, due: j.due, left: left,
        level: "late", delay: -left, velocity: null,
        reason: "پذیرش کار از موعد " + faNum(-left) + " روز گذشته و تحویل نشده",
        note: j.customer ? "مشتری: " + j.customer : ""
      };
    }
    if (left <= 1) {
      return {
        kind: "job", id: j.id, title: j.title, progress: 0, due: j.due, left: left,
        level: "low", delay: 0, velocity: null,
        reason: "موعد تحویل " + (left === 0 ? "امروز است" : "فردا است"),
        note: j.customer ? "مشتری: " + j.customer : ""
      };
    }
    return null;
  }

  K.intel = K.intel || {};

  /* همه‌ی ریسک‌ها — مرتب‌شده از بدترین */
  K.intel.risks = function () {
    const out = [];
    const projIds = {};
    try {
      K.store.col("projects").forEach((p) => {
        const r = projectRisk(p);
        if (r) { out.push(r); projIds[r.id] = true; }
      });
      /* اگر همان کار به‌عنوان بازی هم ثبت شده، دوباره گزارش نشود */
      K.store.col("games").forEach((g) => {
        if (g.projectId && projIds[g.projectId]) return;
        const r = gameRisk(g);
        if (r) out.push(r);
      });
      K.store.col("jobs").forEach((j) => { const r = jobRisk(j); if (r) out.push(r); });
    } catch (e) { K.safeLog("module", e); }
    return out.sort((a, b) => (LEVELS[b.level].rank - LEVELS[a.level].rank) || (b.delay - a.delay));
  };

  /* فقط موارد نیازمند اقدام */
  K.intel.hot = function () {
    return K.intel.risks().filter((r) => r.level === "late" || r.level === "high" || r.level === "med");
  };
  K.intel.hotCount = function () { return K.intel.hot().length; };
  K.intel.levelOf = (lv) => LEVELS[lv] || LEVELS.ok;

  /* ============================== START DAY ===============================
     امتیازدهی: عقب‌افتادگی > موعد امروز > اولویت > ریسک پروژه > کار کوتاه
     ======================================================================== */
  K.intel.startDay = function (n) {
    const riskBy = {};
    K.intel.risks().forEach((r) => { if (r.level !== "ok" && r.kind === "project") riskBy[r.id] = r; });

    const items = [];
    K.store.col("tasks").forEach((t) => {
      if (t.done) return;
      let score = 0;
      const why = [];
      const d = t.due ? leftOf(t.due) : null;
      if (d !== null) {
        if (d < 0) { score += 45 + Math.min(25, -d * 4); why.push("عقب‌افتاده " + faNum(-d) + " روز"); }
        else if (d === 0) { score += 35; why.push("موعدش امروز"); }
        else if (d === 1) { score += 22; why.push("موعدش فردا"); }
        else if (d <= 3) { score += 12; why.push("تا موعد " + faNum(d) + " روز"); }
      }
      if (t.prio === "high") { score += 20; why.push("اولویت بالا"); }
      else if (t.prio === "med") score += 8;
      else if (t.prio === "low") score -= 4;

      const pr = t.projectId ? K.store.project(t.projectId) : null;
      if (pr && riskBy[pr.id]) {
        score += 14;
        why.push("پروژه‌اش " + (riskBy[pr.id].level === "late" ? "از موعد گذشته" : "ریسک تأخیر دارد"));
      }
      if (t.est && t.est <= 1) { score += 5; why.push("کار کوتاه"); }
      if (t.est && t.est >= 6) score -= 5;
      if (!t.due && !pr) score -= 8;

      if (score > 0) items.push({ task: t, project: pr, score: score, why: why });
    });

    items.sort((a, b) => b.score - a.score);
    return items.slice(0, n || 3);
  };

  /* =============================== WEEK =================================== */
  K.intel.week = function (offset) {
    offset = offset || 0;
    const ws = K.startOfWeek(K.today());
    ws.setDate(ws.getDate() + offset * 7);
    const from = new Date(ws);
    const to = new Date(ws.getTime() + 6 * DAY);
    const endEx = new Date(ws.getTime() + 7 * DAY);
    const fromKey = K.fmtG(from), toKey = K.fmtG(to);

    const inRange = (iso) => { if (!iso) return false; const d = new Date(iso); return d >= from && d < endEx; };
    const dayInRange = (d) => !!d && d >= fromKey && d <= toKey;

    const tasks = K.store.col("tasks");
    const doneList = tasks.filter((t) => t.done && inRange(t.doneAt));
    const openList = tasks.filter((t) => !t.done);
    const overdue = openList.filter((t) => t.due && leftOf(t.due) < 0);
    const created = tasks.filter((t) => inRange(t.createdAt));

    const logs = K.store.col("timeLogs").filter((l) => inRange(l.start));
    const mins = K.sum(logs, (l) => l.mins);

    const prevFrom = new Date(from.getTime() - 7 * DAY), prevEnd = from;
    const prevMins = K.sum(K.store.col("timeLogs").filter((l) => {
      if (!l.start) return false;
      const d = new Date(l.start);
      return d >= prevFrom && d < prevEnd;
    }), (l) => l.mins);

    const tx = K.store.col("transactions");
    const income = K.sum(tx.filter((x) => x.kind === "in" && dayInRange(x.date)), (x) => x.amount);
    const expense = K.sum(tx.filter((x) => x.kind === "out" && dayInRange(x.date)), (x) => x.amount);

    /* پروژه‌هایی که این هفته واقعاً رویشان کار شده */
    const touched = {};
    doneList.forEach((t) => { if (t.projectId) touched[t.projectId] = true; });
    logs.forEach((l) => { if (l.projectId) touched[l.projectId] = true; });

    /* راکدها — فقط برای هفته‌ی جاری معنا دارد */
    const stalled = K.store.col("projects").filter((p) =>
      ["s4", "s5", "s6", "s7"].indexOf(p.stage) >= 0 && (p.progress || 0) < 100 && !touchedRecently(p.id, 7));

    const nextFrom = new Date(endEx), nextTo = new Date(endEx.getTime() + 7 * DAY);
    const nextFromKey = K.fmtG(nextFrom), nextToKey = K.fmtG(new Date(nextTo.getTime() - DAY));
    const nextTasks = openList.filter((t) => t.due && t.due >= nextFromKey && t.due <= nextToKey);
    const nextDeadlines = K.store.col("projects").filter((p) =>
      p.deadline && p.stage !== "s8" && p.deadline >= nextFromKey && p.deadline <= nextToKey);

    return {
      offset: offset, key: K.jKey(from), from: fromKey, to: toKey,
      fromDate: from, toDate: to,
      label: K.fmtJ(from, "long") + " تا " + K.fmtJ(to, "long"),
      isCurrent: offset === 0,
      doneList: doneList, doneCount: doneList.length,
      createdCount: created.length,
      openCount: openList.length,
      overdue: overdue,
      mins: mins, prevMins: prevMins,
      hours: Math.round((mins / 60) * 10) / 10,
      prevHours: Math.round((prevMins / 60) * 10) / 10,
      income: income, expense: expense,
      touchedCount: Object.keys(touched).length,
      touchedIds: Object.keys(touched),
      stalled: stalled,
      nextTasks: nextTasks, nextDeadlines: nextDeadlines
    };
  };

  /* ============================== JOURNAL ================================= */
  K.intel.journalFor = function (weekKey) {
    return K.store.col("journal").find((j) => j.week === weekKey) || null;
  };

  K.intel.saveJournal = function (weekKey, patch, fromISO) {
    const cur = K.intel.journalFor(weekKey);
    const data = Object.assign({}, patch);
    if (cur) return K.store.update("journal", cur.id, data);
    /* weekKey شمسی است (۱۴۰۵/۰۸/۱۰) — برای عنوان، تاریخ میلادی هفته لازم است */
    const label = fromISO ? K.fmtJ(K.fromKey(fromISO), "long") : weekKey;
    return K.store.insert("journal", Object.assign({
      week: weekKey,
      from: fromISO || "",
      title: "ژورنال هفتهٔ " + label,
      date: weekKey
    }, data));
  };

  /* ============================= REVIEW PAGE ============================== */
  const S = { off: 0 };

  function riskRow(r, compact) {
    const lv = LEVELS[r.level] || LEVELS.ok;
    const go = r.kind === "project" ? "project" : r.kind === "game" ? "game" : "job";
    return '<div class="row" data-risk="' + K.attr(r.id) + '" data-kind="' + r.kind + '">' +
      '<i class="dot" style="background:' + lv.color + '"></i>' +
      '<div class="row-main">' +
      '<div class="row-t">' + K.esc(r.title) + "</div>" +
      '<div class="row-s">' + K.esc(r.reason) + "</div>" +
      (compact ? "" : (r.note ? '<div class="hint" style="margin-top:3px">' + K.esc(r.note) + "</div>" : "")) +
      "</div>" +
      (r.delay > 0 ? '<span class="badge ' + lv.cls + '">' + faNum(r.delay) + " روز دیر</span>" : '<span class="badge ' + lv.cls + '">' + K.esc(lv.label) + "</span>") +
      "</div>";
  }

  K.pages.review = {
    render: function (root) {
      const w = K.intel.week(S.off);
      const jr = K.intel.journalFor(w.key);
      const risks = K.intel.risks();
      const hot = risks.filter((r) => r.level === "late" || r.level === "high" || r.level === "med");
      /* پروژه‌هایی که همین حالا در ریسک آمده‌اند، دوباره به‌عنوان «راکد» تکرار نشوند */
      const seenProj = {};
      hot.forEach((r) => { if (r.kind === "project") seenProj[r.id] = true; });
      const stalled = (w.stalled || []).filter((p) => !seenProj[p.id]);

      /* ------------------------------ toolbar ----------------------------- */
      const bar = U.toolbar(
        '<button class="btn btn-s" id="w-prev">' + K.icon("chevronR") + "هفتهٔ قبل</button>" +
        '<button class="btn btn-s" id="w-next">' + "هفتهٔ بعد" + K.icon("chevronL") + "</button>" +
        (S.off ? '<button class="btn btn-s btn-g" id="w-now">هفتهٔ جاری</button>' : "") +
        '<div class="sp"></div>' +
        '<span class="chip b">' + K.icon("calendar") + K.esc(w.label) + "</span>" +
        (w.isCurrent ? '<span class="chip b-info">این هفته</span>' : "") +
        '<button class="btn btn-s btn-g" id="w-print">' + K.icon("print") + "چاپ</button>"
      );

      /* -------------------------------- KPIs ------------------------------ */
      const diffH = w.hours - w.prevHours;
      const kpis = '<div class="kpis" style="margin-bottom:14px">' +
        U.kpi({
          label: "کارهای انجام‌شده", icon: "checkCircle", value: K.fa(w.doneCount), k: "k-ok",
          foot: '<span class="hint">' + K.fa(w.createdCount) + " کار جدید ثبت شد</span>"
        }) +
        U.kpi({
          label: "ساعت کارکرد", icon: "clock", value: K.fa(w.hours), unit: "ساعت",
          k: diffH >= 0 ? "k-info" : "k-warn",
          foot: '<span class="hint">' + (w.prevHours ? (diffH >= 0 ? "+" : "−") + K.fa(Math.abs(Math.round(diffH * 10) / 10)) + " ساعت نسبت به هفتهٔ قبل" : "هفتهٔ قبل ثبت نشده") + "</span>"
        }) +
        U.kpi({
          label: "درآمد هفته", icon: "wallet", value: K.moneyShort(w.income), k: "k-ok",
          foot: '<span class="hint">هزینه: ' + K.moneyShort(w.expense) + "</span>"
        }) +
        U.kpi({
          label: "ریسک‌های باز", icon: "alert", value: K.fa(hot.length), k: hot.length ? "k-danger" : "",
          foot: '<span class="hint">' + K.fa(w.overdue.length) + " کار عقب‌افتاده</span>"
        }) +
        "</div>";

      /* --------------------------- summary line --------------------------- */
      const summary = "این هفته " + K.fa(w.doneCount) + " کار بسته شد، " + K.fa(w.hours) +
        " ساعت کار ثبت شد و روی " + K.fa(w.touchedCount) + " پروژه کار شد." +
        (hot.length ? " " + K.fa(hot.length) + " مورد ریسک تأخیر باز است." : " هیچ ریسک تأخیری باز نیست.") +
        (stalled.length ? " " + K.fa(stalled.length) + " پروژه راکد مانده." : "");

      /* ------------------------- three columns ---------------------------- */
      const c1 = U.card({
        title: "چه چیزی پیش رفت", icon: "trend",
        actions: '<span class="chip b-ok">' + K.fa(w.doneCount) + "</span>",
        body: w.doneCount
          ? w.doneList.slice(0, 10).map((t) => {
            const pr = t.projectId ? K.store.project(t.projectId) : null;
            return '<div class="row" data-task="' + t.id + '">' +
              '<span style="color:var(--ok)">' + K.icon("checkCircle") + "</span>" +
              '<div class="row-main"><div class="row-t">' + K.esc(t.title) + "</div>" +
              '<div class="row-s">' + (pr ? K.esc(pr.title) + " · " : "") + K.ago(t.doneAt) + "</div></div></div>";
          }).join("") + (w.doneCount > 10 ? '<div class="hint" style="padding:8px 14px">و ' + K.fa(w.doneCount - 10) + " مورد دیگر…</div>" : "")
          : U.empty("coffee", "این هفته کاری بسته نشده", "اگر کاری انجام دادی و تیک نزدی، از صفحهٔ کارها تیکش بزن.")
      });

      const c2 = U.card({
        title: "کجا گیر کردی", icon: "alert",
        actions: '<span class="chip ' + (hot.length ? "b-warn" : "b") + '">' + K.fa(hot.length + stalled.length) + "</span>",
        body: (hot.length || stalled.length || w.overdue.length)
          ? hot.slice(0, 4).map((r) => riskRow(r, true)).join("") +
            stalled.slice(0, 3).map((p) => '<div class="row" data-proj="' + p.id + '">' +
              '<i class="dot" style="background:var(--warn)"></i>' +
              '<div class="row-main"><div class="row-t">' + K.esc(p.title) + "</div>" +
              '<div class="row-s">۷ روز است رویش کاری ثبت نشده</div></div>' +
              '<span class="badge b-warn">راکد</span></div>').join("") +
            (w.overdue.length ? '<div class="hint" style="padding:9px 14px;border-top:1px solid var(--line)">' +
              K.fa(w.overdue.length) + " کار عقب‌افتاده: " +
              w.overdue.slice(0, 3).map((t) => K.esc(t.title)).join("، ") +
              (w.overdue.length > 3 ? " و…" : "") + "</div>" : "")
          : U.empty("checkCircle", "هیچ گلوگاهی پیدا نشد", "نه ریسک تأخیری، نه پروژه‌ی راکدی.")
      });

      const c3 = U.card({
        title: "هفتهٔ بعد", icon: "flag",
        actions: '<span class="chip b-info">' + K.fa(w.nextTasks.length + w.nextDeadlines.length) + "</span>",
        body: (w.nextTasks.length || w.nextDeadlines.length)
          ? w.nextDeadlines.slice(0, 4).map((p) => '<div class="row" data-proj="' + p.id + '">' +
              '<span style="color:var(--danger)">' + K.icon("flag") + "</span>" +
              '<div class="row-main"><div class="row-t">' + K.esc(p.title) + "</div>" +
              '<div class="row-s">مهلت ' + K.fmtJ(K.fromKey(p.deadline), "mid") + " — " + K.esc((K.store.stage(p.stage) || {}).name || "") + "</div></div></div>").join("") +
            w.nextTasks.slice(0, 8).map((t) => '<div class="row" data-task="' + t.id + '">' +
              '<span style="color:var(--info)">' + K.icon("checkSquare") + "</span>" +
              '<div class="row-main"><div class="row-t">' + K.esc(t.title) + "</div>" +
              '<div class="row-s">' + K.fmtJ(K.fromKey(t.due), "mid") + "</div></div></div>").join("")
          : U.empty("coffee", "هفتهٔ بعد خالی است", "می‌توانی از همین حالا چند کار برای هفتهٔ بعد بگذاری.")
      });

      /* ------------------------------ journal ----------------------------- */
      const moodOpts = [
        { v: "5", t: "۵ — پرانرژی و رو به جلو" },
        { v: "4", t: "۴ — خوب" },
        { v: "3", t: "۳ — معمولی" },
        { v: "2", t: "۲ — خسته" },
        { v: "1", t: "۱ — سخت" }
      ];

      const journal = U.card({
        title: "ژورنال این هفته", icon: "book",
        actions: jr ? '<span class="chip b-ok">' + K.icon("checkCircle") + "ذخیره شده</span>" : '<span class="chip b-warn">نوشته نشده</span>',
        body:
          '<div class="grid2" style="gap:12px">' +
          U.field({
            label: "چه چیزی خوب پیش رفت؟",
            control: '<textarea class="inp" id="jr-wins" rows="3" placeholder="مثلاً: کاراکتر اصلی تحویل مشتری شد و تأیید گرفت">' + K.esc(jr ? jr.wins : "") + "</textarea>"
          }) +
          U.field({
            label: "کجا گیر کردم؟",
            control: '<textarea class="inp" id="jr-block" rows="3" placeholder="مثلاً: منتظر فیدبک مشتری ماند و دو روز سوخت">' + K.esc(jr ? jr.blockers : "") + "</textarea>"
          }) +
          "</div>" +
          U.field({
            label: "هفتهٔ بعد چه کاری مهم‌تر است؟",
            control: '<textarea class="inp" id="jr-next" rows="2" placeholder="حداکثر سه مورد — چیزی که اگر فقط یکی انجام شود، هفته موفق بوده">' + K.esc(jr ? jr.next : "") + "</textarea>"
          }) +
          '<div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap">' +
          '<div style="flex:0 0 240px;max-width:100%">' +
          U.field({ label: "حال کلی هفته", control: U.select({ id: "jr-mood", value: jr ? String(jr.mood || 3) : "3", options: moodOpts }) }) +
          "</div>" +
          '<button class="btn btn-p" id="jr-save">' + K.icon("save") + (jr ? "به‌روزرسانی ژورنال" : "ذخیرهٔ ژورنال") + "</button>" +
          "</div>" +
          (jr ? '<p class="hint" style="margin-top:8px">آخرین ذخیره: ' + K.esc(K.ago(jr.updatedAt || jr.createdAt)) + "</p>" : "")
      });

      /* ---------------------------- history ------------------------------- */
      const all = K.store.col("journal").slice().sort((a, b) => (b.week || "").localeCompare(a.week || ""));
      const hist = all.length ? U.card({
        title: "ژورنال‌های گذشته", icon: "layers",
        body: all.slice(0, 12).map((j) => {
          const lv = j.mood ? ["", "سخت", "خسته", "معمولی", "خوب", "پرانرژی"][Number(j.mood)] : "";
          return '<div class="row" data-journal="' + j.id + '" style="align-items:flex-start">' +
            '<span style="color:var(--violet);margin-top:2px">' + K.icon("book") + "</span>" +
            '<div class="row-main">' +
            '<div class="row-t">' + K.esc(j.title || j.week) + "</div>" +
            (j.wins ? '<div class="row-s" style="display:block;margin-top:3px">' + K.esc(String(j.wins).slice(0, 110)) + "</div>" : "") +
            (j.blockers ? '<div class="hint" style="margin-top:2px">گیر: ' + K.esc(String(j.blockers).slice(0, 90)) + "</div>" : "") +
            "</div>" +
            (lv ? '<span class="chip b">' + K.esc(lv) + "</span>" : "") +
            '<button class="btn btn-s btn-g btn-ico" data-jdel="' + j.id + '" title="حذف">' + K.icon("trash") + "</button>" +
            "</div>";
        }).join("")
      }) : "";

      root.innerHTML = bar + kpis +
        '<div class="card" style="margin-bottom:14px"><div class="card-body" style="padding:11px 14px;display:flex;gap:9px;align-items:center">' +
        '<span style="color:var(--brand)">' + K.icon("sparkle") + "</span>" +
        '<span class="hint">' + K.esc(summary) + "</span></div></div>" +
        '<div class="grid3" style="margin-bottom:14px;align-items:start">' + c1 + c2 + c3 + "</div>" +
        '<div style="margin-bottom:14px">' + journal + "</div>" +
        hist;

      /* ------------------------------ events ------------------------------ */
      const go = (id, fn) => { const el = root.querySelector(id); if (el) el.onclick = fn; };
      go("#w-prev", () => { S.off -= 1; K.renderPage(); });
      go("#w-next", () => { S.off += 1; K.renderPage(); });
      go("#w-now", () => { S.off = 0; K.renderPage(); });
      go("#w-print", () => {
        const node = root.querySelector(".grid3");
        K.ui.printNode('<h2 style="font-size:18px;margin-bottom:10px">مرور هفته — ' + K.esc(w.label) + "</h2>" +
          '<p style="line-height:2">' + K.esc(summary) + "</p>" + (node ? node.innerHTML : ""), "مرور هفته");
      });

      go("#jr-save", () => {
        const val = (id) => { const el = root.querySelector(id); return el ? el.value.trim() : ""; };
        K.intel.saveJournal(w.key, {
          wins: val("#jr-wins"), blockers: val("#jr-block"), next: val("#jr-next"),
          mood: Number(val("#jr-mood")) || 3
        }, w.from);
        K.toast("ژورنال هفته ذخیره شد", "ok");
        K.renderPage();
      });

      root.addEventListener("click", (e) => {
        const del = e.target.closest("[data-jdel]");
        if (del) {
          e.stopPropagation();
          K.confirm({ title: "حذف ژورنال", body: "این ژورنال به سطل بازیافت می‌رود و قابل بازگردانی است.", ok: "حذف" })
            .then((y) => { if (y) { K.store.remove("journal", del.dataset.jdel); K.toast("به سطل بازیافت رفت", "ok"); K.renderPage(); } });
          return;
        }
        const jr2 = e.target.closest("[data-journal]");
        if (jr2) { S.off = 0; K.renderPage(); return; }
        const r = e.target.closest("[data-risk]");
        if (r) {
          const id = r.dataset.risk;
          if (r.dataset.kind === "project") { K.go("projects"); setTimeout(() => K.projects.open(id), 110); }
          else if (r.dataset.kind === "game") { K.go("games"); setTimeout(() => K.games.open(id), 110); }
          else { K.go("services"); }
          return;
        }
        const p = e.target.closest("[data-proj]");
        if (p) { K.go("projects"); setTimeout(() => K.projects.open(p.dataset.proj), 110); return; }
        const t = e.target.closest("[data-task]");
        if (t) K.tasks.open(t.dataset.task);
      });
    }
  };
})(window.K);
