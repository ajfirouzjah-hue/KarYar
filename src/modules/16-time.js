/* ==========================================================================
   16 — Time tracking & Pomodoro
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;

  const T = { running: false, start: 0, acc: 0, projectId: "", taskId: "", note: "", tick: null, pomo: null };

  function beep(times, freq) {
    if (!K.store.settings().sound) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
      const ctx = new Ctx();
      let t = ctx.currentTime;
      for (let i = 0; i < (times || 2); i++) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sine"; o.frequency.value = freq || 880;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
        o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.3);
        t += 0.34;
      }
      setTimeout(() => { try { ctx.close(); } catch (e) { } }, 2000);
    } catch (e) { }
  }
  K.beep = beep;

  function elapsedMs() { return T.acc + (T.running ? Date.now() - T.start : 0); }
  function hms(ms) {
    const s = Math.floor(ms / 1000);
    return { h: Math.floor(s / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
  }
  function fmtHMS(ms) { const x = hms(ms); return K.fa(String(x.h).padStart(2, "0") + ":" + String(x.m).padStart(2, "0") + ":" + String(x.s).padStart(2, "0")); }
  /* same time, but with visible separators so it reads as a clock */
  function fmtHMSHtml(ms) {
    const x = hms(ms);
    const p = (n) => K.fa(String(n).padStart(2, "0"));
    return '<span class="tgrp">' + p(x.h) + '</span><i class="tsep">:</i><span class="tgrp">' + p(x.m) + '</span><i class="tsep">:</i><span class="tgrp">' + p(x.s) + "</span>";
  }

  K.time = {
    startTimer(pre) {
      pre = pre || {};
      if (pre.projectId) T.projectId = pre.projectId;
      if (pre.taskId) T.taskId = pre.taskId;
      T.running = true; T.start = Date.now();
      if (K.currentRoute() !== "time") K.go("time"); else K.renderPage();
      K.toast("زمان‌گیری آغاز شد", "ok");
    },
    isRunning: () => T.running,
    stopTimer() { stop(true); }
  };

  function stop(save) {
    if (!T.running && T.acc === 0) return;
    T.acc = elapsedMs();
    T.running = false;
    clearInterval(T.tick); T.tick = null;
    if (save) {
      const mins = Math.max(1, Math.round(T.acc / 60000));
      if (mins >= 1) {
        K.store.insert("timeLogs", {
          projectId: T.projectId, taskId: T.taskId, start: new Date(Date.now() - T.acc).toISOString(),
          end: K.nowISO(), mins: mins, note: T.note || ""
        });
        if (T.taskId) {
          const t = K.store.get("tasks", T.taskId);
          if (t) K.store.update("tasks", T.taskId, { spent: (t.spent || 0) + Math.round((mins / 60) * 100) / 100 });
        }
        K.toast("ثبت شد: " + K.fa(mins) + " دقیقه", "ok");
      }
      T.acc = 0; T.note = "";
    }
    K.renderPage();
  }

  K.pages.time = {
    render: function (root) {
      const d = K.store.data, s = d.settings;
      const logs = d.timeLogs || [];
      const t = K.today(), ws = K.startOfWeek(t);
      const todayMins = K.sum(logs.filter((l) => new Date(l.start) >= t), (l) => l.mins);
      const weekMins = K.sum(logs.filter((l) => new Date(l.start) >= ws), (l) => l.mins);
      const monthKey = (() => { const j = K.toJ(t); return j.jy + "/" + j.jm; })();
      const monthMins = K.sum(logs.filter((l) => { const j = K.toJ(new Date(l.start)); return j.jy + "/" + j.jm === monthKey; }), (l) => l.mins);
      const projects = K.store.col("projects");
      const rate = K.store.profile().hourlyRate || 0;

      // per project this month
      const byProj = {};
      logs.filter((l) => { const j = K.toJ(new Date(l.start)); return j.jy + "/" + j.jm === monthKey; })
        .forEach((l) => { const k = l.projectId || "none"; byProj[k] = (byProj[k] || 0) + l.mins; });
      const projRows = Object.keys(byProj).map((k) => ({ id: k, name: (K.store.project(k) || {}).title || "بدون پروژه", mins: byProj[k] })).sort((a, b) => b.mins - a.mins);

      // last 7 days
      const days = [];
      for (let i = 6; i >= 0; i--) {
        const dt = K.addDays(t, -i);
        const m = K.sum(logs.filter((l) => K.fmtG(new Date(l.start)) === K.fmtG(dt)), (l) => l.mins);
        days.push({ label: K.WD_S[(dt.getDay() + 1) % 7], value: Math.round((m / 60) * 10) / 10, mins: m });
      }

      root.innerHTML =
        '<div style="display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:14px" class="time-grid">' +
        "<div style='display:flex;flex-direction:column;gap:14px;min-width:0'>" +

        /* timer */
        U.card({
          title: "کرنومتر کار", icon: "play",
          body: '<div style="text-align:center;padding:6px 0 14px">' +
            '<div id="tm-display" style="font-size:52px;font-weight:700;letter-spacing:.03em;line-height:1.2;font-variant-numeric:tabular-nums;color:' + (T.running ? "var(--brand)" : "var(--text)") + '">' + fmtHMSHtml(elapsedMs()) + "</div>" +
            '<div class="hint" id="tm-hint">' + (T.running ? "در حال ثبت زمان…" : "برای شروع، پروژه را انتخاب و دکمهٔ شروع را بزنید") + "</div></div>" +
            '<div class="grid2" style="margin-bottom:12px">' +
            U.field({ label: "پروژه", control: U.select({ id: "tm-proj", placeholder: "— بدون پروژه —", value: T.projectId, options: projects.map((p) => ({ v: p.id, t: p.title })) }) }) +
            U.field({ label: "کار مرتبط", control: U.select({ id: "tm-task", placeholder: "— بدون کار —", value: T.taskId, options: K.store.col("tasks").filter((x) => !x.done).map((x) => ({ v: x.id, t: x.title })) }) }) +
            '<div class="span2">' + U.field({ label: "توضیح جلسه", control: '<input class="inp" id="tm-note" value="' + K.attr(T.note) + '" placeholder="روی چه چیزی کار می‌کنید؟">' }) + "</div>" +
            "</div>" +
            '<div style="display:flex;gap:9px;justify-content:center;flex-wrap:wrap">' +
            (T.running
              ? '<button class="btn" id="tm-pause">' + K.icon("pause") + "توقف موقت</button><button class='btn btn-p' id='tm-stop'>" + K.icon("stop") + "پایان و ثبت</button>"
              : '<button class="btn btn-p" id="tm-start" style="min-width:150px">' + K.icon("play") + (T.acc ? "ادامه" : "شروع") + "</button>" + (T.acc ? '<button class="btn btn-d" id="tm-cancel">' + K.icon("x") + "لغو</button>" : "")) +
            '<button class="btn" id="tm-manual">' + K.icon("plus") + "ثبت دستی</button></div>"
        }) +

        /* pomodoro */
        U.card({
          title: "پومودورو", icon: "coffee",
          actions: '<button class="btn btn-s btn-g" id="pm-cfg">' + K.icon("settings") + "تنظیمات</button>",
          body: '<div style="display:flex;gap:20px;align-items:center;justify-content:center;flex-wrap:wrap">' +
            '<div style="text-align:center">' + U.ring(T.pomo ? (1 - T.pomo.left / T.pomo.total) * 100 : 0, 128, 10, T.pomo && T.pomo.mode === "break" ? "var(--ok)" : "var(--brand)", T.pomo ? K.fa(Math.floor(T.pomo.left / 60)) + ":" + K.fa(String(T.pomo.left % 60).padStart(2, "0")) : K.fa(s.pomW) + ":۰۰") +
            '<div class="hint" style="margin-top:8px" id="pm-lbl">' + (T.pomo ? (T.pomo.mode === "break" ? "زمان استراحت" : "دورهٔ " + K.fa(T.pomo.round)) : "آماده") + "</div></div>" +
            '<div style="flex:1;min-width:180px">' +
            '<div class="hint" style="line-height:2.2">• کار: <b>' + K.fa(s.pomW) + " دقیقه</b><br>• استراحت کوتاه: <b>" + K.fa(s.pomS) + " دقیقه</b><br>• استراحت بلند: <b>" + K.fa(s.pomL) + " دقیقه</b><br>• تعداد دوره‌ها: <b>" + K.fa(s.pomRounds) + "</b></div>" +
            '<div style="display:flex;gap:8px;margin-top:12px">' +
            (T.pomo ? '<button class="btn btn-d" id="pm-stop">' + K.icon("stop") + "پایان</button>" : '<button class="btn btn-p" id="pm-start">' + K.icon("play") + "شروع پومودورو</button>") +
            '<button class="btn" id="pm-skip">' + K.icon("chevronL") + "رد کردن</button></div></div></div>" +
            '<div style="margin-top:14px">' + U.bar(K.pct(K.sum(logs.filter((l) => new Date(l.start) >= t), (l) => l.mins), 480), "var(--brand)") +
            '<div class="hint" style="margin-top:5px">پیشرفت امروز نسبت به هدف ۸ ساعت — ' + K.fa(Math.floor(todayMins / 60)) + " ساعت</div></div>"
        }) +

        /* chart */
        U.card({ title: "کارکرد ۷ روز اخیر (ساعت)", icon: "bars", body: U.barChart({ data: days.map((x) => ({ label: x.label, value: x.value, color: "var(--brand)" })), height: 170 }) }) +

        /* log table */
        '<div class="card"><div class="card-head"><h3>' + K.icon("clock") + " رکوردهای زمان</h3><div class='sp'></div>" +
        '<span class="chip b">' + K.fa(logs.length) + " رکورد</span></div>" +
        U.table([{ t: "تاریخ" }, { t: "پروژه" }, { t: "کار" }, { t: "مدت" }, { t: "توضیح" }, { t: "ارزش", cls: "num" }, { t: "" }],
          logs.slice().sort((a, b) => String(b.start).localeCompare(String(a.start))).slice(0, 40).map((l) => {
            const p = K.store.project(l.projectId);
            const val = rate ? (l.mins / 60) * rate : (p && p.price && l.mins ? (p.price / Math.max(1, K.sum(logs.filter((x) => x.projectId === p.id), (x) => x.mins))) * l.mins : 0);
            return '<tr data-log="' + l.id + '">' +
              U.td(K.fmtJ(new Date(l.start), "mid") + ' <span class="hint">' + K.fmtT(new Date(l.start)) + "</span>") +
              U.td(p ? K.esc(p.title) : '<span class="hint">—</span>') +
              U.td(K.esc((K.store.get("tasks", l.taskId) || {}).title || "—")) +
              U.td("<b>" + K.fa(Math.floor(l.mins / 60)) + ":" + K.fa(String(l.mins % 60).padStart(2, "0")) + "</b>") +
              U.td(K.esc(l.note || "—")) +
              U.td(val ? K.money(Math.round(val)) : "—", "num") +
              U.td('<button class="btn btn-g btn-ico btn-s" data-del="' + l.id + '">' + K.icon("trash") + "</button>") + "</tr>";
          }), { empty: "رکوردی ثبت نشده" }) + "</div>" +
        "</div>" +

        /* right column */
        '<div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
        '<div class="kpis" style="grid-template-columns:1fr 1fr">' +
        U.kpi({ label: "امروز", icon: "sun", value: K.fa(Math.floor(todayMins / 60)) + ":" + K.fa(String(todayMins % 60).padStart(2, "0")), k: "k-info" }) +
        U.kpi({ label: "این هفته", icon: "calendar", value: K.fa(Math.floor(weekMins / 60)) + ":" + K.fa(String(weekMins % 60).padStart(2, "0")), k: "k-violet" }) +
        U.kpi({ label: "این ماه", icon: "trend", value: K.fa(Math.floor(monthMins / 60)) + ":" + K.fa(String(monthMins % 60).padStart(2, "0")), k: "k-ok" }) +
        U.kpi({ label: "ارزش تخمینی ماه", icon: "wallet", value: K.moneyShort(rate ? (monthMins / 60) * rate : K.sum(projRows.map((r) => (K.store.project(r.id) || {}).price || 0))) }) +
        "</div>" +
        U.card({
          title: "توزیع زمان بر پروژه (این ماه)", icon: "pie",
          body: projRows.length ? '<div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">' +
            U.donut({ data: projRows.slice(0, 7).map((r) => ({ label: r.name, value: r.mins, color: K.colorFor(r.name) })), size: 140, thickness: 18 }) +
            '<div style="flex:1;min-width:130px">' + U.legend(projRows.slice(0, 7).map((r) => ({ label: r.name, color: K.colorFor(r.name), extra: K.fa(Math.floor(r.mins / 60)) + ":" + K.fa(String(r.mins % 60).padStart(2, "0")) }))) + "</div></div>"
            : '<p class="hint">داده‌ای برای این ماه نیست.</p>'
        }) +
        U.card({
          title: "بهره‌وری", icon: "activity",
          body: (function () {
            const avg = days.filter((x) => x.value > 0);
            const mean = avg.length ? K.sum(avg, (x) => x.value) / avg.length : 0;
            const best = days.slice().sort((a, b) => b.value - a.value)[0];
            const projCount = K.uniq(logs.filter((l) => new Date(l.start) >= ws).map((l) => l.projectId)).length;
            return '<div class="row" style="cursor:default"><span style="color:var(--brand)">' + K.icon("trend") + '</span><div class="row-main"><div class="row-s">میانگین روزانهٔ فعال</div><div class="row-t">' + K.fa(mean.toFixed(1)) + " ساعت</div></div></div>" +
              '<div class="row" style="cursor:default"><span style="color:var(--ok)">' + K.icon("award") + '</span><div class="row-main"><div class="row-s">پربارترین روز هفته</div><div class="row-t">' + K.esc(best.label) + " — " + K.fa(best.value) + " ساعت</div></div></div>" +
              '<div class="row" style="cursor:default"><span style="color:var(--violet)">' + K.icon("layers") + '</span><div class="row-main"><div class="row-s">پروژه‌های در جریان این هفته</div><div class="row-t">' + K.fa(projCount) + " پروژه</div></div></div>" +
              '<div class="row" style="cursor:default"><span style="color:var(--warn)">' + K.icon("coffee") + '</span><div class="row-main"><div class="row-s">جلسات پومودورو امروز</div><div class="row-t">' + K.fa((d.focus || []).filter((f) => K.fmtG(new Date(f.at)) === K.fmtG(t)).length) + " دوره</div></div></div>";
          })()
        }) +
        "</div></div>";

      /* ---------------- bindings ---------------- */
      const disp = root.querySelector("#tm-display");
      if (T.tick) clearInterval(T.tick);
      T.tick = setInterval(() => {
        if (!K.$("#tm-display")) { clearInterval(T.tick); T.tick = null; return; }
        if (T.running) K.$("#tm-display").innerHTML = fmtHMSHtml(elapsedMs());
      }, 1000);

      const go = (id, fn) => { const e = root.querySelector(id); if (e) e.onclick = fn; };
      go("#tm-start", () => { T.running = true; T.start = Date.now(); T.projectId = K.$("#tm-proj").value; T.taskId = K.$("#tm-task").value; T.note = K.$("#tm-note").value; K.renderPage(); });
      go("#tm-pause", () => { T.acc = elapsedMs(); T.running = false; K.renderPage(); });
      go("#tm-stop", () => { T.note = K.$("#tm-note").value || T.note; stop(true); });
      go("#tm-cancel", () => { T.acc = 0; T.running = false; K.renderPage(); });
      go("#tm-manual", () => K.time.manual());
      go("#pm-start", () => startPomo(root));
      go("#pm-stop", () => { T.pomo = null; K.toast("پومودورو پایان یافت", "ok"); K.renderPage(); });
      go("#pm-skip", () => { if (T.pomo) { T.pomo.left = 0; pomoTick(root); } });
      go("#pm-cfg", () => pomoCfg());
      const pj = root.querySelector("#tm-proj"), tk = root.querySelector("#tm-task"), nt = root.querySelector("#tm-note");
      if (pj) pj.onchange = (e) => { T.projectId = e.target.value; };
      if (tk) tk.onchange = (e) => { T.taskId = e.target.value; };
      if (nt) nt.oninput = (e) => { T.note = e.target.value; };

      root.addEventListener("click", (e) => {
        const del = e.target.closest("[data-del]");
        if (del) { K.confirm({ body: "این رکورد زمان حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("timeLogs", del.dataset.del); K.renderPage(); } }); return; }
        const r = e.target.closest("[data-log]");
        if (r) {
          const l = K.store.get("timeLogs", r.dataset.log);
          K.time.manual(l);
        }
      });
    }
  };

  /* ------------------------------ pomodoro ------------------------------- */
  let pomoTimer = null;
  function startPomo(root) {
    const s = K.store.settings();
    T.pomo = { mode: "work", left: s.pomW * 60, total: s.pomW * 60, round: 1 };
    clearInterval(pomoTimer);
    pomoTimer = setInterval(() => pomoTick(root), 1000);
    K.renderPage();
  }
  function pomoTick(root) {
    if (!T.pomo) { clearInterval(pomoTimer); return; }
    T.pomo.left--;
    if (T.pomo.left <= 0) {
      const s = K.store.settings();
      if (T.pomo.mode === "work") {
        beep(3, 880);
        K.store.insert("focus", { at: K.nowISO(), mins: s.pomW, projectId: T.projectId || "", round: T.pomo.round });
        const isLong = T.pomo.round % (s.pomRounds || 4) === 0;
        T.pomo = { mode: "break", left: (isLong ? s.pomL : s.pomS) * 60, total: (isLong ? s.pomL : s.pomS) * 60, round: T.pomo.round };
        K.toast(isLong ? "دورهٔ کار تمام شد — استراحت بلند" : "دورهٔ کار تمام شد — استراحت کوتاه", "ok", 6000);
        K.remindersCheck();
      } else {
        beep(2, 660);
        T.pomo = { mode: "work", left: s.pomW * 60, total: s.pomW * 60, round: T.pomo.round + 1 };
        K.toast("استراحت تمام شد — دورهٔ " + K.fa(T.pomo.round), "ok", 6000);
      }
      K.renderPage();
      return;
    }
    const lbl = K.$("#pm-lbl");
    if (lbl) {
      const mm = Math.floor(T.pomo.left / 60), ss = T.pomo.left % 60;
      const ring = K.$(".ring");
      if (ring) {
        const circles = ring.querySelectorAll("circle");
        const r = +circles[0].getAttribute("r"), c = 2 * Math.PI * r;
        circles[1].setAttribute("stroke-dashoffset", c - (1 - T.pomo.left / T.pomo.total) * c);
        const txt = ring.querySelector("text"); if (txt) txt.textContent = K.fa(mm) + ":" + K.fa(String(ss).padStart(2, "0"));
      }
    }
  }
  function pomoCfg() {
    const s = K.store.settings();
    const m = U.formModal({
      title: "تنظیمات پومودورو", icon: "settings", slim: true, ok: "ذخیره",
      body: '<div class="grid2">' +
        U.field({ label: "کار (دقیقه)", control: '<input class="inp" id="pc-w" type="number" value="' + s.pomW + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "استراحت کوتاه", control: '<input class="inp" id="pc-s" type="number" value="' + s.pomS + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "استراحت بلند", control: '<input class="inp" id="pc-l" type="number" value="' + s.pomL + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "دوره تا استراحت بلند", control: '<input class="inp" id="pc-r" type="number" value="' + s.pomRounds + '" style="direction:ltr;text-align:end">' }) +
        "</div>" +
        '<label style="display:flex;gap:8px;align-items:center;margin-top:12px"><input type="checkbox" id="pc-snd"' + (s.sound ? " checked" : "") + "><span>پخش صدای اعلان</span></label>",
      onSubmit: () => {
        s.pomW = K.clamp(Number(K.$("#pc-w").value) || 25, 1, 180);
        s.pomS = K.clamp(Number(K.$("#pc-s").value) || 5, 1, 60);
        s.pomL = K.clamp(Number(K.$("#pc-l").value) || 15, 1, 90);
        s.pomRounds = K.clamp(Number(K.$("#pc-r").value) || 4, 1, 12);
        s.sound = K.$("#pc-snd").checked;
        K.store.touch(); K.renderPage(); K.toast("تنظیمات ذخیره شد", "ok");
      }
    });
  }

  /* ---------------------------- manual entry ----------------------------- */
  K.time.manual = function (log) {
    const edit = log && log.id ? log : null;
    const l = edit || log || {};
    const m = U.formModal({
      title: edit ? "ویرایش رکورد زمان" : "ثبت دستی زمان", icon: "clock", ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        U.field({ label: "پروژه", control: U.select({ id: "ml-p", placeholder: "— بدون پروژه —", value: l.projectId || "", options: K.store.col("projects").map((p) => ({ v: p.id, t: p.title })) }) }) +
        U.field({ label: "کار", control: U.select({ id: "ml-t", placeholder: "— بدون کار —", value: l.taskId || "", options: K.store.col("tasks").map((x) => ({ v: x.id, t: x.title })) }) }) +
        U.field({ label: "مدت (دقیقه)", control: '<input class="inp" id="ml-m" type="number" value="' + (l.mins || 60) + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "تاریخ", control: '<input class="inp" id="ml-d" type="date" value="' + (l.start ? K.fmtG(new Date(l.start)) : K.fmtG(K.today())) + '" style="direction:ltr">' }) +
        '<div class="span2">' + U.field({ label: "توضیح", control: '<input class="inp" id="ml-n" value="' + K.attr(l.note || "") + '" placeholder="شرح کار انجام‌شده">' }) + "</div>" +
        "</div>",
      onSubmit: () => {
        const mins = Number(K.$("#ml-m").value) || 0;
        if (mins <= 0) { K.toast("مدت را وارد کنید", "err"); return false; }
        const day = K.fromKey(K.$("#ml-d").value) || K.today();
        const start = new Date(day); start.setHours(9, 0, 0, 0);
        const data = {
          projectId: K.$("#ml-p").value, taskId: K.$("#ml-t").value, mins: mins,
          start: (edit ? new Date(edit.start) : start).toISOString(),
          end: new Date((edit ? new Date(edit.start) : start).getTime() + mins * 60000).toISOString(),
          note: K.$("#ml-n").value.trim()
        };
        if (edit) K.store.update("timeLogs", edit.id, data); else K.store.insert("timeLogs", data);
        K.toast("ثبت شد", "ok"); K.renderPage();
      }
    });
  };
})(window.K);
