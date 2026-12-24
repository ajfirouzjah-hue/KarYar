/* ==========================================================================
   17 — Teaching: weekly schedule, venues, students, payments, attendance
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const T = { tab: "week", q: "" };

  const VKIND = ["مدرسه", "آموزشگاه", "دانشگاه", "آنلاین", "خانهٔ هنرجو", "سایر"];
  const VICON = { "مدرسه": "cap", "آموزشگاه": "briefcase", "دانشگاه": "cap", "آنلاین": "globe", "خانهٔ هنرجو": "home", "سایر": "pin" };

  const venue = (id) => K.store.get("venues", id);
  const vname = (id) => { const v = venue(id); return v ? v.name : "—"; };

  /* money actually received for a student (the payments ledger wins) */
  function studentPaid(sid) {
    const ps = K.store.col("payments").filter((p) => p.studentId === sid);
    if (ps.length) return K.sum(ps, (p) => p.amount);
    const s = K.store.get("students", sid);
    return Number(s && s.paid) || 0;
  }
  function studentFee(sid) { const s = K.store.get("students", sid); return Number(s && s.fee) || 0; }
  function classStats(c) {
    const ids = c.students || [];
    const fee = K.sum(ids, studentFee);
    const got = K.sum(ids, studentPaid);
    return { n: ids.length, fee: fee, got: got, rem: Math.max(0, fee - got) };
  }
  K.teaching = { studentPaid: studentPaid, studentFee: studentFee, classStats: classStats, venue: venue };

  K.pages.classes = {
    render: function (root) {
      const classes = K.store.col("classes");
      const students = K.store.col("students");
      const venues = K.store.col("venues");
      const payments = K.store.col("payments");
      const t = K.today();
      const j = K.toJ(t);
      const thisM = j.jy + "/" + j.jm;
      const inM = (d) => { const x = K.toJ(K.fromKey(d)); return x.jy + "/" + x.jm === thisM; };
      const gotM = K.sum(payments.filter((p) => inM(p.date)), (p) => p.amount);
      const feeTotal = K.sum(students, (s) => Number(s.fee) || 0);
      const gotTotal = K.sum(students, (s) => studentPaid(s.id));
      const weeklyMins = K.sum(classes, (c) => Number(c.dur) || 0);

      const tabs = [["week", "برنامهٔ هفتگی", "calendar"], ["list", "کلاس‌ها", "list"], ["students", "شاگردان", "users"],
        ["pay", "دریافت‌ها", "wallet"], ["att", "حضور و غیاب", "checkSquare"], ["venues", "مکان‌های تدریس", "pin"]];

      root.innerHTML =
        '<div class="kpis" style="margin-bottom:14px">' +
        U.kpi({ label: "کلاس‌های هفتگی", icon: "cap", value: K.fa(classes.length), k: "k-info", foot: '<span class="hint">' + K.fa(Math.round(weeklyMins / 6) / 10) + " ساعت در هفته</span>" }) +
        U.kpi({ label: "شاگردان", icon: "users", value: K.fa(students.length), k: "k-violet", foot: '<span class="hint">در ' + K.fa(venues.length) + " مکان</span>" }) +
        U.kpi({ label: "دریافتی این ماه", icon: "trend", value: K.moneyShort(gotM), k: "k-ok", foot: '<span class="hint">' + K.fa(payments.filter((p) => inM(p.date)).length) + " پرداخت</span>" }) +
        U.kpi({ label: "دریافت‌شدهٔ کل", icon: "checkCircle", value: K.moneyShort(gotTotal), k: "k-ok", foot: U.bar(K.pct(gotTotal, feeTotal || 1), "var(--ok)") }) +
        U.kpi({ label: "ماندهٔ شهریه", icon: "alert", value: K.moneyShort(Math.max(0, feeTotal - gotTotal)), k: feeTotal - gotTotal > 0 ? "k-danger" : "k-ok" }) +
        U.kpi({ label: "مکان‌های تدریس", icon: "pin", value: K.fa(venues.length), k: "k-info", foot: '<span class="hint">مدرسه، آموزشگاه و آنلاین</span>' }) +
        "</div>" +
        U.toolbar(
          '<div class="tabs" id="ltabs">' + tabs.map((x) => '<button class="tab' + (T.tab === x[0] ? " on" : "") + '" data-t="' + x[0] + '">' + K.icon(x[2]) + " " + x[1] + "</button>").join("") + "</div>" +
          '<div class="sp"></div>' +
          (T.tab === "venues" ? '<button class="btn btn-p" id="l-newvenue">' + K.icon("plus") + "مکان جدید</button>"
            : T.tab === "pay" ? '<button class="btn btn-p" id="l-newpay">' + K.icon("plus") + "ثبت دریافت</button>"
              : '<button class="btn" id="l-newstu">' + K.icon("userPlus") + "شاگرد جدید</button><button class=\"btn btn-p\" id=\"l-new\">" + K.icon("plus") + "کلاس جدید</button>")
        ) + '<div id="lbody"></div>';

      const body = root.querySelector("#lbody");
      ({ week: weekView, list: listView, students: studentsView, pay: payView, att: attView, venues: venuesView })[T.tab](body);

      root.querySelector("#ltabs").addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (b) { T.tab = b.dataset.t; K.renderPage(); } });
      const a = root.querySelector("#l-new"); if (a) a.onclick = () => K.classes.newClass();
      const b = root.querySelector("#l-newstu"); if (b) b.onclick = () => K.classes.newStudent();
      const c = root.querySelector("#l-newpay"); if (c) c.onclick = () => K.classes.newPayment();
      const d = root.querySelector("#l-newvenue"); if (d) d.onclick = () => K.classes.newVenue();
    }
  };

  /* ------------------------------- week ---------------------------------- */
  function weekView(body) {
    const classes = K.store.col("classes");
    const todayWd = (K.today().getDay() + 1) % 7;
    body.innerHTML = '<div style="display:grid;grid-template-columns:repeat(7,minmax(158px,1fr));gap:9px;overflow-x:auto" id="wk">' +
      K.WD.map((w, i) => {
        const list = classes.filter((c) => c.weekday === i).sort((a, b) => String(a.time).localeCompare(String(b.time)));
        const mins = K.sum(list, (c) => Number(c.dur) || 0);
        return '<div class="card" style="' + (i === todayWd ? "border-color:var(--brand);box-shadow:0 0 0 2px color-mix(in srgb,var(--brand) 18%,transparent)" : "") + '">' +
          '<div style="padding:9px 11px;border-bottom:1px solid var(--line-2)">' +
          '<div style="display:flex;align-items:center;gap:7px"><b style="font-size:12.5px">' + K.esc(w) + "</b>" +
          (i === 6 ? '<span class="badge b-dang" style="height:19px">تعطیل</span>' : "") +
          '<div style="flex:1"></div><span class="hint">' + K.fa(list.length) + "</span></div>" +
          (mins ? '<div class="hint" style="margin-top:2px">' + K.fa(Math.round(mins / 6) / 10) + " ساعت</div>" : "") + "</div>" +
          '<div style="padding:8px;display:flex;flex-direction:column;gap:7px;min-height:104px">' +
          (list.length ? list.map((c) => {
            const v = venue(c.venueId);
            return '<div data-cl="' + c.id + '" style="padding:8px;border-radius:9px;background:' + K.hex2rgba(c.color || "#0d9488", .13) + ";border-inline-start:3px solid " + (c.color || "#0d9488") + ';cursor:pointer">' +
              '<b style="font-size:12px;display:block;line-height:1.6">' + K.esc(c.title) + "</b>" +
              '<div class="hint" style="font-size:10.5px">' + K.fa(c.time) + " — " + K.fa(c.dur) + " دقیقه</div>" +
              (v ? '<div class="hint" style="font-size:10.5px">' + K.icon(v.kind === "آنلاین" ? "globe" : "pin") + " " + K.esc(v.name) + "</div>" : "") +
              '<div class="hint" style="font-size:10.5px">' + K.icon("users") + " " + K.fa((c.students || []).length) + " نفر</div></div>";
          }).join("") : '<div class="hint" style="text-align:center;padding:12px 0">—</div>') +
          "</div></div>";
      }).join("") + "</div>";
    body.addEventListener("click", (e) => { const c = e.target.closest("[data-cl]"); if (c) K.classes.newClass({ id: c.dataset.cl }); });
  }

  /* ------------------------------- classes ------------------------------- */
  function listView(body) {
    const classes = K.store.col("classes");
    body.innerHTML = U.table([{ t: "کلاس" }, { t: "مکان" }, { t: "روز" }, { t: "ساعت" }, { t: "شاگرد" }, { t: "شهریهٔ کل", cls: "num" }, { t: "دریافت‌شده", cls: "num" }, { t: "مانده", cls: "num" }, { t: "" }],
      classes.map((c) => {
        const st = classStats(c), v = venue(c.venueId);
        return '<tr data-cl="' + c.id + '">' +
          U.td('<b>' + K.esc(c.title) + "</b>" + (c.note ? '<div class="row-s">' + K.esc(c.note) + "</div>" : "")) +
          U.td(v ? '<span class="chip" style="background:' + K.hex2rgba(K.colorFor(v.kind), .13) + ";color:" + K.colorFor(v.kind) + '">' + K.icon(VICON[v.kind] || "pin") + K.esc(v.name) + "</span>" : '<span class="hint">—</span>') +
          U.td(K.esc(K.WD[c.weekday] || "—")) +
          U.td(K.fa(c.time || "—")) +
          U.td(K.fa(st.n) + " نفر") +
          U.td(K.money(st.fee), "num") +
          U.td('<b style="color:var(--ok)">' + K.money(st.got) + "</b>", "num") +
          U.td(st.rem ? '<b style="color:var(--danger)">' + K.money(st.rem) + "</b>" : '<span style="color:var(--ok)">تسویه</span>', "num") +
          U.td('<button class="btn btn-g btn-ico btn-s" data-del="' + c.id + '">' + K.icon("trash") + "</button>") + "</tr>";
      }), { empty: "کلاسی ثبت نشده" });
    body.addEventListener("click", (e) => {
      const del = e.target.closest("[data-del]");
      if (del) { e.stopPropagation(); K.confirm({ body: "این کلاس حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("classes", del.dataset.del); K.renderPage(); } }); return; }
      const r = e.target.closest("[data-cl]"); if (r) K.classes.newClass({ id: r.dataset.cl });
    });
  }

  /* ------------------------------ students ------------------------------- */
  function studentsView(body) {
    let list = K.store.col("students").slice();
    if (T.q) list = list.filter((x) => JSON.stringify(x).toLowerCase().includes(T.q.toLowerCase()));
    body.innerHTML = U.toolbar(
      '<div class="search-box"><span>' + K.icon("search") + '</span><input class="inp" id="stq" value="' + K.attr(T.q) + '" placeholder="جست‌وجوی شاگرد…"></div>' +
      '<div class="sp"></div><span class="chip b">' + K.fa(list.length) + " شاگرد</span>"
    ) + U.table([{ t: "شاگرد" }, { t: "کلاس" }, { t: "مکان" }, { t: "تلفن" }, { t: "شهریه", cls: "num" }, { t: "دریافت‌شده", cls: "num" }, { t: "مانده", cls: "num" }, { t: "وضعیت" }, { t: "" }],
      list.map((s) => {
        const c = K.store.get("classes", s.classId);
        const v = c ? venue(c.venueId) : null;
        const got = studentPaid(s.id);
        const rem = Math.max(0, (Number(s.fee) || 0) - got);
        return '<tr data-s="' + s.id + '">' +
          U.td('<div style="display:flex;align-items:center;gap:8px">' + U.avatar(s.name, "s") + "<b>" + K.esc(s.name) + "</b></div>") +
          U.td(c ? K.esc(c.title) : '<span class="hint">—</span>') +
          U.td(v ? K.esc(v.name) : '<span class="hint">—</span>') +
          U.td('<span style="direction:ltr;display:inline-block;font-size:12px">' + K.esc(s.phone || "—") + "</span>") +
          U.td(K.money(s.fee), "num") +
          U.td('<b style="color:var(--ok)">' + K.money(got) + "</b>", "num") +
          U.td(rem ? '<b style="color:var(--danger)">' + K.money(rem) + "</b>" : "—", "num") +
          U.td('<span class="badge ' + (rem <= 0 ? "b-ok" : got > 0 ? "b-warn" : "b-dang") + '">' + (rem <= 0 ? "تسویه" : got > 0 ? "قسطی" : "پرداخت‌نشده") + "</span>") +
          U.td('<button class="btn btn-g btn-ico btn-s" data-pay="' + s.id + '" title="ثبت دریافت">' + K.icon("wallet") + '</button><button class="btn btn-g btn-ico btn-s" data-del="' + s.id + '">' + K.icon("trash") + "</button>") + "</tr>";
      }), { empty: "شاگردی ثبت نشده", emptyIcon: "users" });
    const q = body.querySelector("#stq");
    q.addEventListener("input", K.debounce(() => { T.q = q.value; K.renderPage(); setTimeout(() => { const n = K.$("#stq"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 10); }, 300));
    body.addEventListener("click", (e) => {
      const del = e.target.closest("[data-del]");
      if (del) { e.stopPropagation(); K.confirm({ body: "این شاگرد حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("students", del.dataset.del); K.renderPage(); } }); return; }
      const pay = e.target.closest("[data-pay]"); if (pay) { e.stopPropagation(); K.classes.newPayment({ studentId: pay.dataset.pay }); return; }
      const r = e.target.closest("[data-s]"); if (r) K.classes.studentDetail(r.dataset.s);
    });
  }

  K.classes = K.classes || {};
  K.classes.studentDetail = function (id) {
    const s = K.store.get("students", id); if (!s) return;
    const c = K.store.get("classes", s.classId);
    const v = c ? venue(c.venueId) : null;
    const pays = K.store.col("payments").filter((p) => p.studentId === id).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const got = studentPaid(id), rem = Math.max(0, (Number(s.fee) || 0) - got);
    const atts = c ? K.store.col("attendance").filter((a) => a.classId === c.id) : [];
    const present = atts.filter((a) => (a.present || []).includes(id)).length;
    const m = K.modal({
      title: s.name, icon: "users", wide: true,
      head: '<span class="badge ' + (rem <= 0 ? "b-ok" : "b-warn") + '">' + (rem <= 0 ? "تسویه" : "مانده " + K.moneyShort(rem)) + "</span>",
      body: '<div class="grid4" style="margin-bottom:14px">' +
        '<div class="kpi" style="padding:11px"><div class="kpi-top">' + K.ico("cap") + "کلاس</div><div class=\"kpi-val\" style=\"font-size:15px\">" + K.esc(c ? c.title : "—") + "</div></div>" +
        '<div class="kpi" style="padding:11px"><div class="kpi-top">' + K.ico("wallet") + "شهریه</div><div class=\"kpi-val\" style=\"font-size:19px\">" + K.moneyShort(s.fee) + "</div></div>" +
        '<div class="kpi" style="padding:11px"><div class="kpi-top">' + K.ico("checkCircle") + "دریافت‌شده</div><div class=\"kpi-val\" style=\"font-size:19px;color:var(--ok)\">" + K.moneyShort(got) + "</div></div>" +
        '<div class="kpi" style="padding:11px"><div class="kpi-top">' + K.ico("checkSquare") + "جلسات حاضر</div><div class=\"kpi-val\" style=\"font-size:19px\">" + K.fa(present) + "/" + K.fa(atts.length) + "</div></div>" +
        "</div>" +
        '<div class="grid2"><div>' + U.card({
          title: "تاریخچهٔ پرداخت", icon: "wallet",
          actions: '<button class="btn btn-s btn-g" id="sd-pay">' + K.icon("plus") + "ثبت دریافت</button>",
          body: pays.length ? pays.map((p) => '<div class="row" style="cursor:default"><i class="dot" style="background:var(--ok)"></i>' +
            '<div class="row-main"><div class="row-t">' + K.money(p.amount) + '</div><div class="row-s">' + K.fmtJ(K.fromKey(p.date), "mid") + " — " + K.esc(p.method || "") + (p.note ? " — " + K.esc(p.note) : "") + "</div></div>" +
            '<button class="btn btn-g btn-ico btn-s" data-dp="' + p.id + '">' + K.icon("trash") + "</button></div>").join("") : '<p class="hint">پرداختی ثبت نشده.</p>'
        }) + "</div><div>" + U.card({
          title: "اطلاعات", icon: "info",
          body: '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">مکان تدریس</div><div class="row-t">' + K.esc(v ? v.name + " (" + v.kind + ")" : "—") + "</div></div></div>" +
            '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">تلفن</div><div class="row-t" style="direction:ltr;text-align:start">' + K.esc(s.phone || "—") + "</div></div></div>" +
            '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">تاریخ شروع</div><div class="row-t">' + (s.start ? K.fmtJ(K.fromKey(s.start), "long") : "—") + "</div></div></div>" +
            '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">مانده</div><div class="row-t" style="color:' + (rem ? "var(--danger)" : "var(--ok)") + '">' + K.money(rem) + "</div></div></div>" +
            (s.note ? '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">یادداشت</div><div class="row-t">' + K.esc(s.note) + "</div></div></div>" : "") +
            '<button class="btn btn-block" id="sd-edit" style="margin-top:10px">' + K.icon("edit") + "ویرایش شاگرد</button>"
        }) + "</div></div>",
      foot: (rem > 0 ? '<button class="btn btn-p" id="sd-pay2">' + K.icon("wallet") + "ثبت دریافت " + K.money(rem) + "</button>" : "") +
        '<div class="sp"></div><button class="btn" data-close>بستن</button>',
      after: (mm) => {
        const go = () => { mm.close(); K.classes.newPayment({ studentId: id }); };
        mm.body.querySelector("#sd-pay").onclick = go;
        mm.body.querySelector("#sd-edit").onclick = () => { mm.close(); K.classes.newStudent({ id: id }); };
        const p2 = mm.foot.querySelector("#sd-pay2"); if (p2) p2.onclick = go;
        mm.body.addEventListener("click", (e) => {
          const d = e.target.closest("[data-dp]");
          if (d) { K.store.remove("payments", d.dataset.dp); K.classes.syncPaid(id); mm.close(); K.classes.studentDetail(id); }
        });
      }
    });
  };

  /* ------------------------------ payments ------------------------------- */
  function payView(body) {
    let list = K.store.col("payments").slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const t = K.today(), j = K.toJ(t), thisM = j.jy + "/" + j.jm;
    const inM = (d) => { const x = K.toJ(K.fromKey(d)); return x.jy + "/" + x.jm === thisM; };
    const ms = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(t.getFullYear(), t.getMonth() - i, 1);
      const jj = K.toJ(d);
      ms.push({ key: jj.jy + "/" + jj.jm, label: K.J_MONTHS_S[jj.jm - 1] });
    }
    const series = ms.map((m) => K.sum(K.store.col("payments").filter((p) => { const x = K.toJ(K.fromKey(p.date)); return x.jy + "/" + x.jm === m.key; }), (p) => p.amount));

    const byVenue = {};
    K.store.col("payments").forEach((p) => {
      const st = K.store.get("students", p.studentId);
      const c = st ? K.store.get("classes", st.classId) : null;
      const v = c ? venue(c.venueId) : null;
      const k = v ? v.name : "نامشخص";
      byVenue[k] = (byVenue[k] || 0) + p.amount;
    });
    const vData = Object.keys(byVenue).map((k) => ({ label: k, value: byVenue[k], color: K.colorFor(k) })).sort((a, b) => b.value - a.value);

    body.innerHTML =
      '<div class="grid2" style="margin-bottom:14px">' +
      U.card({ title: "دریافتی ۶ ماه اخیر", icon: "trend", body: U.lineChart({ labels: ms.map((m) => m.label), height: 200, series: [{ name: "شهریهٔ دریافتی", color: "var(--ok)", points: series }] }) }) +
      U.card({
        title: "درآمد به تفکیک مکان تدریس", icon: "pie",
        body: vData.length ? '<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">' + U.donut({ data: vData, size: 140, thickness: 18 }) +
          '<div style="flex:1;min-width:130px">' + U.legend(vData.map((x) => ({ label: x.label, color: x.color, extra: K.moneyShort(x.value) }))) + "</div></div>"
          : '<p class="hint">پرداختی ثبت نشده.</p>'
      }) + "</div>" +
      U.card({
        title: "دفتر دریافت‌ها", icon: "wallet",
        actions: '<span class="chip b">این ماه: ' + K.moneyShort(K.sum(list.filter((p) => inM(p.date)), (p) => p.amount)) + "</span>",
        body: U.table([{ t: "تاریخ" }, { t: "شاگرد" }, { t: "کلاس" }, { t: "مکان" }, { t: "روش" }, { t: "یادداشت" }, { t: "مبلغ", cls: "num" }, { t: "" }],
          list.map((p) => {
            const st = K.store.get("students", p.studentId);
            const c = st ? K.store.get("classes", st.classId) : null;
            const v = c ? venue(c.venueId) : null;
            return '<tr data-p="' + p.id + '">' +
              U.td(K.fmtJ(K.fromKey(p.date), "mid")) +
              U.td("<b>" + K.esc(st ? st.name : "—") + "</b>") +
              U.td(K.esc(c ? c.title : "—")) +
              U.td(K.esc(v ? v.name : "—")) +
              U.td(K.esc(p.method || "—")) +
              U.td(K.esc(p.note || "—")) +
              U.td('<b style="color:var(--ok)">' + K.money(p.amount) + "</b>", "num") +
              U.td('<button class="btn btn-g btn-ico btn-s" data-del="' + p.id + '">' + K.icon("trash") + "</button>") + "</tr>";
          }), { empty: "دریافتی ثبت نشده" })
      });

    body.addEventListener("click", (e) => {
      const del = e.target.closest("[data-del]");
      if (del) { K.confirm({ body: "این دریافت حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { const p = K.store.get("payments", del.dataset.del); K.store.remove("payments", del.dataset.del); if (p) K.classes.syncPaid(p.studentId); K.renderPage(); } }); return; }
      const r = e.target.closest("[data-p]"); if (r) K.classes.newPayment({ id: r.dataset.p });
    });
  }

  K.classes.syncPaid = function (studentId) {
    const total = K.sum(K.store.col("payments").filter((p) => p.studentId === studentId), (p) => p.amount);
    K.store.update("students", studentId, { paid: total });
  };

  K.classes.newPayment = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("payments", pre.id) : null;
    const p = edit || pre;
    const students = K.store.col("students");
    const m = U.formModal({
      title: edit ? "ویرایش دریافت" : "ثبت دریافت شهریه", icon: "wallet", ok: edit ? "ذخیره" : "ثبت",
      body: '<div class="grid2">' +
        '<div class="span2">' + U.field({ label: "شاگرد", req: true, control: U.select({ id: "py-s", value: p.studentId || (students[0] ? students[0].id : ""), placeholder: "— انتخاب کنید —", options: students.map((s) => ({ v: s.id, t: s.name + " — " + (K.store.get("classes", s.classId) || {}).title })) }) }) + "</div>" +
        U.field({ label: "مبلغ (تومان)", req: true, control: '<input class="inp" id="py-a" type="number" value="' + (p.amount || "") + '" style="direction:ltr;text-align:end" autofocus>' }) +
        U.field({ label: "تاریخ", control: '<input class="inp" id="py-d" type="date" value="' + (p.date || K.fmtG(K.today())) + '" style="direction:ltr">' }) +
        U.field({ label: "روش پرداخت", control: U.select({ id: "py-m", value: p.method || "کارت", options: ["کارت", "نقدی", "انتقال بانکی", "درگاه آنلاین"].map((x) => ({ v: x, t: x })) }) }) +
        U.field({ label: "بابت", control: U.select({ id: "py-k", value: p.kind || "شهریه", options: ["شهریه", "پیش‌پرداخت", "قسط", "کلاس جبرانی", "سایر"].map((x) => ({ v: x, t: x })) }) }) +
        '<div class="span2">' + U.field({ label: "یادداشت", control: '<input class="inp" id="py-n" value="' + K.attr(p.note || "") + '">' }) + "</div>" +
        '<div class="span2"><label style="display:flex;gap:9px;align-items:center"><input type="checkbox" id="py-tx" checked><span>ثبت به‌عنوان درآمد در بخش مالی</span></label></div>' +
        "</div>",
      onSubmit: () => {
        const sid = K.$("#py-s").value;
        const amount = Number(K.$("#py-a").value) || 0;
        if (!sid) { K.toast("شاگرد را انتخاب کنید", "err"); return false; }
        if (amount <= 0) { K.toast("مبلغ را وارد کنید", "err"); return false; }
        const data = { studentId: sid, amount: amount, date: K.$("#py-d").value, method: K.$("#py-m").value, kind: K.$("#py-k").value, note: K.$("#py-n").value.trim() };
        const st = K.store.get("students", sid);
        data.classId = st ? st.classId : "";
        if (edit) K.store.update("payments", edit.id, data); else K.store.insert("payments", data);
        if (K.$("#py-tx").checked && !edit) {
          const cls = st ? K.store.get("classes", st.classId) : null;
          K.store.insert("transactions", { kind: "in", amount: amount, date: data.date, cat: "c_teach", bcat: "", projectId: "", desc: "شهریهٔ " + (st ? st.name : "") + (cls ? " — " + cls.title : ""), method: data.method });
        }
        K.classes.syncPaid(sid);
        K.toast("دریافت ثبت شد", "ok"); K.renderPage();
      }
    });
  };

  /* ------------------------------ attendance ----------------------------- */
  function attView(body) {
    const classes = K.store.col("classes");
    const atts = K.store.col("attendance").slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    body.innerHTML = '<div class="card" style="margin-bottom:14px"><div class="card-head"><h3>' + K.icon("checkSquare") + " ثبت حضور و غیاب</h3><div class=\"sp\"></div>" +
      '<button class="btn btn-s btn-p" id="at-new">' + K.icon("plus") + "جلسهٔ جدید</button></div>" +
      U.table([{ t: "تاریخ" }, { t: "کلاس" }, { t: "مکان" }, { t: "حاضر" }, { t: "غایب" }, { t: "یادداشت" }, { t: "" }],
        atts.map((a) => {
          const c = K.store.get("classes", a.classId);
          const v = c ? venue(c.venueId) : null;
          const total = c ? (c.students || []).length : 0;
          const pres = (a.present || []).length;
          return '<tr data-at="' + a.id + '">' + U.td(K.fmtJ(K.fromKey(a.date), "long")) + U.td(K.esc(c ? c.title : "—")) +
            U.td(K.esc(v ? v.name : "—")) +
            U.td('<span class="badge b-ok">' + K.fa(pres) + "</span>") +
            U.td('<span class="badge ' + (total - pres > 0 ? "b-dang" : "b-mute") + '">' + K.fa(Math.max(0, total - pres)) + "</span>") +
            U.td(K.esc(a.note || "—")) + U.td('<button class="btn btn-g btn-ico btn-s" data-del="' + a.id + '">' + K.icon("trash") + "</button></tr>");
        }), { empty: "جلسه‌ای ثبت نشده" }) + "</div>" +
      (classes.length ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:13px">' + classes.map((c) => {
        const cAtt = atts.filter((a) => a.classId === c.id);
        const rate = cAtt.length ? Math.round((K.sum(cAtt, (a) => (a.present || []).length) / (cAtt.length * Math.max(1, (c.students || []).length))) * 100) : 0;
        const v = venue(c.venueId);
        return U.card({
          title: c.title, icon: "cap",
          body: '<div style="display:flex;gap:16px;align-items:center">' + U.ring(rate, 76, 8, c.color || "var(--brand)") +
            '<div><div class="hint">جلسات برگزارشده</div><b>' + K.fa(cAtt.length) + "</b>" +
            '<div class="hint" style="margin-top:6px">شاگردان</div><b>' + K.fa((c.students || []).length) + "</b>" +
            '<div class="hint" style="margin-top:6px">مکان</div><b style="font-size:12px">' + K.esc(v ? v.name : "—") + "</b></div></div>"
        });
      }).join("") + "</div>" : "");

    const nw = body.querySelector("#at-new");
    if (nw) nw.onclick = () => newAttendance();
    body.addEventListener("click", (e) => {
      const del = e.target.closest("[data-del]");
      if (del) { e.stopPropagation(); K.store.remove("attendance", del.dataset.del); K.renderPage(); return; }
      const r = e.target.closest("[data-at]"); if (r) newAttendance(K.store.get("attendance", r.dataset.at));
    });
  }

  function newAttendance(edit) {
    const classes = K.store.col("classes");
    if (!classes.length) { K.toast("ابتدا یک کلاس بسازید", "warn"); return; }
    const a = edit || { classId: classes[0].id, date: K.fmtG(K.today()), present: [] };
    const c = K.store.get("classes", a.classId);
    const m = U.formModal({
      title: edit ? "ویرایش جلسه" : "ثبت جلسه", icon: "checkSquare", ok: "ذخیره",
      body: U.field({ label: "کلاس", control: U.select({ id: "at-c", value: a.classId, options: classes.map((x) => ({ v: x.id, t: x.title + " — " + vname(x.venueId) })) }) }) +
        U.field({ label: "تاریخ", control: '<input class="inp" id="at-d" type="date" value="' + a.date + '" style="direction:ltr;margin-bottom:10px">' }) +
        U.checkList((c ? (c.students || []) : []).map((sid) => ({ id: sid, t: (K.store.get("students", sid) || {}).name || "?" })), a.present, "att") +
        U.field({ label: "یادداشت", control: '<textarea class="inp" id="at-n" style="min-height:60px">' + K.esc(a.note || "") + "</textarea>" }),
      after: (mm) => {
        mm.body.querySelector("#at-c").onchange = (e) => {
          const cc = K.store.get("classes", e.target.value);
          const host = mm.body.querySelector('[data-multi="att"]').closest(".field");
          host.outerHTML = U.checkList((cc ? (cc.students || []) : []).map((sid) => ({ id: sid, t: (K.store.get("students", sid) || {}).name || "?" })), [], "att");
        };
      },
      onSubmit: () => {
        const data = { classId: K.$("#at-c").value, date: K.$("#at-d").value, present: U.multiValue(m.body, "att"), note: K.$("#at-n").value.trim() };
        if (edit) K.store.update("attendance", edit.id, data); else K.store.insert("attendance", data);
        K.toast("جلسه ذخیره شد", "ok"); K.renderPage();
      }
    });
  }

  /* -------------------------------- venues ------------------------------- */
  function venuesView(body) {
    const venues = K.store.col("venues");
    const payments = K.store.col("payments");
    body.innerHTML = venues.length ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:13px">' + venues.map((v) => {
      const cls = K.store.col("classes").filter((c) => c.venueId === v.id);
      const stIds = K.uniq(cls.reduce((a, c) => a.concat(c.students || []), []));
      const got = K.sum(payments.filter((p) => cls.some((c) => c.id === p.classId)), (p) => p.amount);
      const mins = K.sum(cls, (c) => Number(c.dur) || 0);
      const col = K.colorFor(v.kind);
      return '<div class="card pad" data-v="' + v.id + '" style="cursor:pointer">' +
        '<div style="display:flex;gap:11px;align-items:flex-start">' +
        '<div class="side-mark" style="width:42px;height:42px;border-radius:13px;background:linear-gradient(140deg,' + col + "," + K.colorFor(v.name) + ')">' + K.icon(VICON[v.kind] || "pin") + "</div>" +
        '<div style="flex:1;min-width:0"><b style="display:block;line-height:1.7">' + K.esc(v.name) + '</b>' +
        '<span class="chip" style="background:' + K.hex2rgba(col, .14) + ";color:" + col + ';height:20px;font-size:10.5px">' + K.esc(v.kind || "سایر") + "</span></div>" +
        '<button class="btn btn-g btn-ico btn-s" data-del="' + v.id + '">' + K.icon("trash") + "</button></div>" +
        (v.address ? '<div class="hint" style="margin-top:9px">' + K.icon("pin") + " " + K.esc(v.address) + "</div>" : "") +
        (v.contact && v.contact !== "—" ? '<div class="hint">' + K.icon("users") + " " + K.esc(v.contact) + "</div>" : "") +
        (v.phone ? '<div class="hint" style="direction:ltr;text-align:start">' + K.icon("call") + " " + K.esc(v.phone) + "</div>" : "") +
        '<div class="grid3" style="gap:8px;margin-top:11px">' +
        '<div><div class="hint">کلاس</div><b>' + K.fa(cls.length) + "</b></div>" +
        '<div><div class="hint">شاگرد</div><b>' + K.fa(stIds.length) + "</b></div>" +
        '<div><div class="hint">ساعت/هفته</div><b>' + K.fa(Math.round(mins / 6) / 10) + "</b></div></div>" +
        '<div style="margin-top:10px;padding-top:9px;border-top:1px solid var(--line-2);display:flex;justify-content:space-between;align-items:center">' +
        '<span class="hint">درآمد از این مکان</span><b style="color:var(--ok)">' + K.money(got) + "</b></div>" +
        (v.rate ? '<div class="hint" style="margin-top:4px">قرارداد: ' + K.money(v.rate) + " " + K.esc(v.rateKind || "") + "</div>" : "") +
        (v.note ? '<p class="hint" style="margin-top:6px">' + K.esc(v.note) + "</p>" : "") +
        "</div>";
    }).join("") + "</div>"
      : '<div class="card">' + U.empty("pin", "مکانی ثبت نشده", "مدرسه‌ها، آموزشگاه و کلاس‌های آنلاین خود را اینجا اضافه کنید تا درآمد و برنامهٔ هر مکان مشخص شود.") + "</div>";

    body.addEventListener("click", (e) => {
      const del = e.target.closest("[data-del]");
      if (del) { e.stopPropagation(); K.confirm({ body: "این مکان حذف شود؟ کلاس‌های مرتبط بدون مکان می‌شوند.", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("venues", del.dataset.del); K.renderPage(); } }); return; }
      const r = e.target.closest("[data-v]"); if (r) K.classes.newVenue({ id: r.dataset.v });
    });
  }

  K.classes.newVenue = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("venues", pre.id) : null;
    const v = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش مکان تدریس" : "مکان تدریس جدید", icon: "pin", ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        '<div class="span2">' + U.field({ label: "نام مکان", req: true, control: '<input class="inp" data-name="name" value="' + K.attr(v.name || "") + '" placeholder="مثلاً: دبیرستان نمونهٔ شهید بهشتی" autofocus>' }) + "</div>" +
        U.field({ label: "نوع", control: U.select({ data: 'data-name="kind"', value: v.kind || "مدرسه", options: VKIND.map((x) => ({ v: x, t: x })) }) }) +
        U.field({ label: "مسئول / رابط", control: '<input class="inp" data-name="contact" value="' + K.attr(v.contact || "") + '" placeholder="نام معاون یا مدیر">' }) +
        '<div class="span2">' + U.field({ label: "نشانی", control: '<input class="inp" data-name="address" value="' + K.attr(v.address || "") + '">' }) + "</div>" +
        U.field({ label: "تلفن", control: '<input class="inp" data-name="phone" value="' + K.attr(v.phone || "") + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "قرارداد / نرخ", control: '<input class="inp" data-name="rate" type="number" value="' + (v.rate || "") + '" style="direction:ltr;text-align:end" placeholder="۰">' }) +
        U.field({ label: "نوع نرخ", control: U.select({ data: 'data-name="rateKind"', value: v.rateKind || "ساعتی", options: ["ساعتی", "ماهانه", "جلسه‌ای", "درصدی", "—"].map((x) => ({ v: x, t: x })) }) }) +
        '<div class="span2">' + U.field({ label: "یادداشت", control: '<textarea class="inp" data-name="note" style="min-height:70px">' + K.esc(v.note || "") + "</textarea>" }) + "</div>" +
        "</div>",
      onSubmit: (fd) => {
        if (!fd.name) { K.toast("نام مکان لازم است", "err"); return false; }
        fd.rate = Number(fd.rate) || 0;
        if (edit) K.store.update("venues", edit.id, fd); else K.store.insert("venues", fd);
        K.toast("ذخیره شد", "ok"); K.renderPage();
      }
    });
  };

  /* -------------------------------- forms -------------------------------- */
  K.classes.newClass = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("classes", pre.id) : null;
    const c = edit || pre;
    const students = K.store.col("students");
    const venues = K.store.col("venues");
    const m = U.formModal({
      title: edit ? "ویرایش کلاس" : "کلاس جدید", icon: "cap", ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        '<div class="span2">' + U.field({ label: "عنوان کلاس", req: true, control: '<input class="inp" data-name="title" value="' + K.attr(c.title || "") + '" placeholder="مثلاً: طراحی کاراکتر — مقدماتی" autofocus>' }) + "</div>" +
        U.field({ label: "مکان تدریس", control: U.select({ data: 'data-name="venueId"', placeholder: "— انتخاب کنید —", value: c.venueId || "", options: venues.map((v) => ({ v: v.id, t: v.name + " (" + v.kind + ")" })) }) }) +
        U.field({ label: "روز هفته", control: U.select({ data: 'data-name="weekday"', value: c.weekday == null ? 1 : c.weekday, options: K.WD.map((w, i) => ({ v: i, t: w })) }) }) +
        U.field({ label: "ساعت شروع", control: '<input class="inp" data-name="time" value="' + K.attr(c.time || "17:00") + '" placeholder="۱۷:۰۰" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "مدت (دقیقه)", control: '<input class="inp" data-name="dur" type="number" value="' + (c.dur || 90) + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "شهریه هر نفر (تومان)", control: '<input class="inp" data-name="price" type="number" value="' + (c.price || "") + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "رنگ کلاس", control: '<input class="inp" data-name="color" type="color" value="' + (c.color || "#0d9488") + '" style="height:36px;padding:3px">' }) +
        '<div class="span2">' + U.checkList(students.map((s) => ({ id: s.id, t: s.name })), c.students || [], "cls") + "</div>" +
        '<div class="span2">' + U.field({ label: "یادداشت", control: '<textarea class="inp" data-name="note" style="min-height:60px">' + K.esc(c.note || "") + "</textarea>" }) + "</div>" +
        "</div>",
      onSubmit: (fd, mm) => {
        if (!fd.title) { K.toast("عنوان لازم است", "err"); return false; }
        fd.students = U.multiValue(mm.body, "cls");
        fd.weekday = Number(fd.weekday);
        fd.dur = Number(fd.dur) || 0; fd.price = Number(fd.price) || 0;
        if (edit) K.store.update("classes", edit.id, fd); else K.store.insert("classes", fd);
        K.toast("کلاس ذخیره شد", "ok"); K.renderPage();
      }
    });
  };

  K.classes.newStudent = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("students", pre.id) : null;
    const s = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش شاگرد" : "شاگرد جدید", icon: "userPlus", ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        U.field({ label: "نام و نام خانوادگی", req: true, control: '<input class="inp" data-name="name" value="' + K.attr(s.name || "") + '" autofocus>' }) +
        U.field({ label: "کلاس", control: U.select({ data: 'data-name="classId"', placeholder: "— انتخاب —", value: s.classId || "", options: K.store.col("classes").map((c) => ({ v: c.id, t: c.title + " — " + vname(c.venueId) })) }) }) +
        U.field({ label: "تلفن", control: '<input class="inp" data-name="phone" value="' + K.attr(s.phone || "") + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "تاریخ شروع", control: '<input class="inp" id="st-d" type="date" value="' + (s.start || K.fmtG(K.today())) + '" style="direction:ltr">' }) +
        U.field({ label: "شهریهٔ کل (تومان)", control: '<input class="inp" data-name="fee" type="number" value="' + (s.fee || "") + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "دریافت‌شدهٔ اولیه (تومان)", control: '<input class="inp" id="st-paid" type="number" value="' + (edit ? "" : (s.paid || "")) + '" style="direction:ltr;text-align:end" placeholder="۰">' }) +
        '<div class="span2">' + U.field({ label: "یادداشت", control: '<textarea class="inp" data-name="note" style="min-height:60px">' + K.esc(s.note || "") + "</textarea>" }) + "</div>" +
        "</div>",
      onSubmit: (fd) => {
        if (!fd.name) { K.toast("نام لازم است", "err"); return false; }
        fd.start = K.$("#st-d").value;
        fd.fee = Number(fd.fee) || 0;
        let sid;
        if (edit) { K.store.update("students", edit.id, fd); sid = edit.id; }
        else {
          const obj = K.store.insert("students", Object.assign({ paid: 0 }, fd));
          sid = obj.id;
          const init = Number(K.$("#st-paid").value) || 0;
          if (init > 0) K.store.insert("payments", { studentId: sid, classId: fd.classId, amount: init, date: fd.start || K.fmtG(K.today()), method: "کارت", kind: "پیش‌پرداخت", note: "دریافت اولیه" });
        }
        const cls = K.store.get("classes", fd.classId);
        if (cls && !(cls.students || []).includes(sid)) K.store.update("classes", cls.id, { students: (cls.students || []).concat([sid]) });
        K.classes.syncPaid(sid);
        K.toast("شاگرد ذخیره شد", "ok"); K.renderPage();
      }
    });
  };
})(window.K);
