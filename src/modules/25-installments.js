/* ==========================================================================
   25 — Installments, recurring expenses, budget
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const I = { tab: "inst", q: "" };

  /* n-th cycle step from a date */
  K.fin.addCycles = function (dateISO, cycle, n) {
    const d = K.fromKey(dateISO) || K.today();
    const x = new Date(d);
    const k = Number(n) || 0;
    if (cycle === "weekly") x.setDate(x.getDate() + 7 * k);
    else if (cycle === "monthly") x.setMonth(x.getMonth() + k);
    else if (cycle === "quarterly") x.setMonth(x.getMonth() + 3 * k);
    else if (cycle === "semiannual") x.setMonth(x.getMonth() + 6 * k);
    else if (cycle === "yearly") x.setFullYear(x.getFullYear() + k);
    return K.fmtG(x);
  };

  const DEF_BUDGET_CATS = ["نرم‌افزار", "تجهیزات", "تبلیغات و بازاریابی", "آموزش", "اجاره", "قبوض", "بیمه", "سفر", "شخصی", "سایر"];

  /* full schedule of an installment plan */
  function schedule(inst) {
    const n = Math.max(0, Number(inst.count) || 0);
    const each = Math.round(((Number(inst.total) || 0) - (Number(inst.down) || 0)) / Math.max(1, n));
    const rows = [];
    for (let i = 0; i < n; i++) {
      const due = i === 0 ? inst.start : K.fin.addCycles(inst.start, inst.cycle, i);
      const p = (inst.paid || []).find((x) => x.n === i + 1);
      rows.push({ n: i + 1, due: due, amount: p && p.amount != null ? p.amount : each, paidAt: p ? p.paidAt : null });
    }
    return rows;
  }
  K.fin.instSchedule = schedule;

  function instStats(inst) {
    const rows = schedule(inst);
    const paid = rows.filter((r) => r.paidAt);
    const paidSum = K.sum(paid, (r) => r.amount) + (Number(inst.down) || 0);
    const total = Number(inst.total) || 0;
    const nextRow = rows.find((r) => !r.paidAt);
    return {
      rows: rows, paidCount: paid.length, count: rows.length, paidSum: paidSum,
      remain: Math.max(0, total - paidSum), pct: K.pct(paidSum, total || 1),
      next: nextRow, overdue: rows.filter((r) => !r.paidAt && K.daysLeft(r.due) < 0)
    };
  }

  /* recurring expense monthly equivalent */
  function recMonthly(r) { return K.fin.monthlyEq(r.amount, r.cycle); }

  K.pages.installments = {
    render: function (root) {
      const tabs = [["inst", "اقساط", "clipboard"], ["rec", "هزینه‌های دوره‌ای", "repeat"], ["budget", "بودجه‌بندی", "target"]];
      const insts = K.store.col("installments");
      const recs = K.store.col("recurring");

      let totalDebt = 0, totalPaid = 0, totalRemain = 0, nextDue = null;
      insts.forEach((i2) => {
        const st = instStats(i2);
        totalDebt += Number(i2.total) || 0;
        totalPaid += st.paidSum;
        totalRemain += st.remain;
        if (st.next && (!nextDue || K.daysLeft(st.next.due) < K.daysLeft(nextDue.due))) nextDue = st.next;
      });
      const recMonthlySum = K.sum(recs, recMonthly);

      root.innerHTML =
        '<div class="kpis" style="margin-bottom:14px">' +
        U.kpi({ label: "کل بدهی اقساط", icon: "clipboard", value: K.moneyShort(totalDebt), k: "k-warn" }) +
        U.kpi({ label: "پرداخت‌شده", icon: "checkCircle", value: K.moneyShort(totalPaid), k: "k-ok", foot: U.bar(K.pct(totalPaid, totalDebt || 1), "var(--ok)") }) +
        U.kpi({ label: "ماندهٔ بدهی", icon: "alert", value: K.moneyShort(totalRemain), k: totalRemain ? "k-danger" : "k-ok" }) +
        U.kpi({ label: "قسط بعدی", icon: "calendar", value: nextDue ? K.moneyShort(nextDue.amount) : "—", foot: nextDue ? '<span class="badge ' + K.deadlineLabel(nextDue.due).c + '">' + K.esc(K.fmtJ(K.fromKey(nextDue.due), "mid")) + "</span>" : '<span class="hint">قسطی باقی نیست</span>' }) +
        U.kpi({ label: "هزینهٔ ثابت ماهانه", icon: "repeat", value: K.moneyShort(recMonthlySum), k: "k-violet", foot: '<span class="hint">' + K.fa(recs.length) + " مورد دوره‌ای</span>" }) +
        "</div>" +
        U.toolbar(
          '<div class="tabs" id="itabs">' + tabs.map((x) => '<button class="tab' + (I.tab === x[0] ? " on" : "") + '" data-t="' + x[0] + '">' + K.icon(x[2]) + " " + x[1] + "</button>").join("") + "</div>" +
          '<div class="sp"></div>' +
          '<button class="btn btn-p" id="i-new">' + K.icon("plus") + (I.tab === "inst" ? "قسط جدید" : I.tab === "rec" ? "هزینهٔ دوره‌ای جدید" : "دستهٔ بودجه") + "</button>"
        ) + '<div id="ibody"></div>';

      const body = root.querySelector("#ibody");
      if (I.tab === "inst") instView(body);
      else if (I.tab === "rec") recView(body);
      else budgetView(body);

      root.querySelector("#itabs").addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (b) { I.tab = b.dataset.t; K.renderPage(); } });
      root.querySelector("#i-new").onclick = () => I.tab === "inst" ? K.installments.newPlan() : I.tab === "rec" ? K.installments.newRec() : K.installments.newBudget();
    }
  };

  /* ------------------------------ installments --------------------------- */
  function instView(body) {
    const list = K.store.col("installments");
    body.innerHTML = list.length ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(370px,1fr));gap:14px">' + list.map((inst) => {
      const st = instStats(inst);
      const over = st.overdue.length;
      return '<div class="card"><div class="card-head">' +
        '<i class="dot" style="background:' + (over ? "var(--danger)" : st.remain ? "var(--warn)" : "var(--ok)") + '"></i>' +
        '<h3>' + K.esc(inst.title) + "</h3><div class=\"sp\"></div>" +
        (over ? '<span class="badge b-dang">' + K.fa(over) + " قسط معوق</span>" : st.remain === 0 ? '<span class="badge b-ok">تسویه</span>' : '<span class="badge b-warn">' + K.fa(st.count - st.paidCount) + " قسط مانده</span>") +
        '<button class="btn btn-s btn-g" data-edit="' + inst.id + '">' + K.icon("edit") + "</button>" +
        '<button class="btn btn-s btn-g" data-del="' + inst.id + '">' + K.icon("trash") + "</button></div>" +
        '<div class="card-body">' +
        '<div class="grid3" style="gap:9px;margin-bottom:12px">' +
        '<div><div class="hint">کل</div><b>' + K.moneyShort(inst.total) + "</b></div>" +
        '<div><div class="hint">پرداخت‌شده</div><b style="color:var(--ok)">' + K.moneyShort(st.paidSum) + "</b></div>" +
        '<div><div class="hint">مانده</div><b style="color:' + (st.remain ? "var(--danger)" : "var(--ok)") + '">' + K.moneyShort(st.remain) + "</b></div>" +
        "</div>" +
        '<div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:5px"><span class="hint">' + K.fa(st.paidCount) + " از " + K.fa(st.count) + " قسط</span><b>" + K.fa(st.pct) + "٪</b></div>" +
        U.bar(st.pct, over ? "var(--danger)" : "var(--ok)") +
        '<div class="hint" style="margin-top:8px">' + K.esc(inst.creditor || "—") + " — " + K.fin.cycleName(inst.cycle) + " — از " + K.fmtJ(K.fromKey(inst.start), "mid") + "</div>" +
        '<div style="margin-top:12px;max-height:236px;overflow-y:auto">' + st.rows.map((r) => {
          const dl = K.deadlineLabel(r.due);
          return '<div style="display:flex;align-items:center;gap:8px;padding:6px 3px;font-size:12.5px;border-bottom:1px solid var(--line-2)">' +
            '<span style="width:20px;color:var(--text-3);flex:none">' + K.fa(r.n) + "</span>" +
            '<span style="width:88px;flex:none;white-space:nowrap">' + K.fmtJ(K.fromKey(r.due), "mid") + "</span>" +
            '<b style="flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + K.money(r.amount) + "</b>" +
            (r.paidAt ? '<span class="badge b-ok" style="flex:none">پرداخت‌شده</span>' : '<span class="badge ' + dl.c + '" style="flex:none">' + K.esc(dl.t) + '</span><button class="btn btn-s btn-p" data-pay="' + inst.id + ':' + r.n + '" style="flex:none">پرداخت</button>') +
            "</div>";
        }).join("") + "</div></div></div>";
    }).join("") + "</div>"
      : '<div class="card">' + U.empty("clipboard", "قسطی ثبت نشده", "خریدهای اقساطی و بدهی‌های خود را با برنامهٔ پرداخت کامل ثبت کنید.") + "</div>";

    body.addEventListener("click", (e) => {
      const pay = e.target.closest("[data-pay]");
      if (pay) { const p = pay.dataset.pay.split(":"); K.installments.pay(p[0], Number(p[1])); return; }
      const ed = e.target.closest("[data-edit]"); if (ed) { K.installments.newPlan({ id: ed.dataset.edit }); return; }
      const dl = e.target.closest("[data-del]");
      if (dl) { K.confirm({ body: "این طرح اقساط حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("installments", dl.dataset.del); K.renderPage(); } }); }
    });
  }

  /* ------------------------------ recurring ------------------------------ */
  function recView(body) {
    const list = K.store.col("recurring").slice().sort((a, b) => (K.daysLeft(a.next) ?? 9999) - (K.daysLeft(b.next) ?? 9999));
    const mEq = K.sum(list, recMonthly);
    body.innerHTML = '<div class="grid2" style="margin-bottom:14px">' +
      U.card({
        title: "هزینه‌های ثابت", icon: "repeat",
        body: list.length ? U.table([{ t: "عنوان" }, { t: "دسته" }, { t: "دوره" }, { t: "مبلغ" }, { t: "معادل ماهانه", cls: "num" }, { t: "سررسید" }, { t: "" }],
          list.map((r) => {
            const dl = K.deadlineLabel(r.next);
            return '<tr data-r="' + r.id + '">' + U.td("<b>" + K.esc(r.title) + "</b>" + (r.auto ? ' <span class="badge b-info" style="height:19px">خودکار</span>' : "")) +
              U.td('<span class="tag">' + K.esc(r.cat || "سایر") + "</span>") + U.td(K.fin.cycleName(r.cycle)) +
              U.td(K.money(r.amount)) + U.td("<b>" + K.money(recMonthly(r)) + "</b>", "num") +
              U.td(K.fmtJ(K.fromKey(r.next), "mid") + ' <span class="badge ' + dl.c + '" style="height:19px">' + K.esc(dl.t) + "</span>") +
              U.td('<button class="btn btn-g btn-ico btn-s" data-pay="' + r.id + '" title="پرداخت شد">' + K.icon("check") + '</button><button class="btn btn-g btn-ico btn-s" data-del="' + r.id + '">' + K.icon("trash") + "</button>") + "</tr>";
          }), { empty: "موردی ثبت نشده" }) : U.empty("repeat", "هزینهٔ دوره‌ای ثبت نشده", "اجاره، قبوض، بیمه و اشتراک‌های ثابت را اینجا نگه دارید تا بار مالی ماهانه‌تان مشخص شود.")
      }) +
      U.card({
        title: "بار مالی سالانه", icon: "pie",
        body: (function () {
          const byCat = {};
          list.forEach((r) => { byCat[r.cat || "سایر"] = (byCat[r.cat || "سایر"] || 0) + recMonthly(r); });
          const data = Object.keys(byCat).map((k) => ({ label: k, value: Math.round(byCat[k]), color: K.colorFor(k) })).sort((a, b) => b.value - a.value);
          return data.length ? '<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">' + U.donut({ data: data, size: 148, thickness: 19 }) +
            '<div style="flex:1;min-width:130px">' + U.legend(data.map((d) => ({ label: d.label, color: d.color, extra: K.moneyShort(d.value) + "/ماه" }))) +
            '<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line)"><div class="hint">مجموع ماهانه</div><b style="font-size:16px">' + K.money(mEq) + '</b><div class="hint">سالانه: ' + K.money(mEq * 12) + "</div></div></div></div>"
            : '<p class="hint">داده‌ای نیست.</p>';
        })()
      }) + "</div>" +
      '<div class="card" style="margin-top:14px"><div class="card-head"><h3>' + K.icon("calendar") + " سررسیدهای پیش‌رو</h3></div><div class=\"card-body\">" +
      (function () {
        const up = list.filter((r) => K.daysLeft(r.next) !== null && K.daysLeft(r.next) <= 60);
        return up.length ? '<div class="tl">' + up.map((r) => {
          const n = K.daysLeft(r.next);
          return '<div class="tl-i ' + (n < 0 ? "danger" : n <= 5 ? "warn" : "ok") + '"><div class="row-t">' + K.esc(r.title) + " — " + K.money(r.amount) + "</div>" +
            '<div class="row-s">' + K.fmtJ(K.fromKey(r.next), "long") + " (" + K.fin.cycleName(r.cycle) + ")</div>" +
            '<div class="row-s"><span class="badge ' + (n < 0 ? "b-dang" : n <= 5 ? "b-warn" : "b-info") + '" style="height:20px">' + (n < 0 ? K.fa(-n) + " روز گذشته" : n === 0 ? "امروز" : K.fa(n) + " روز مانده") + "</span>" +
            '<button class="btn btn-s btn-p" data-pay="' + r.id + '" style="margin-inline-start:6px">پرداخت شد</button></div></div>';
        }).join("") + "</div>" : '<p class="hint">سررسیدی در ۶۰ روز آینده نیست.</p>';
      })() + "</div></div>";

    body.addEventListener("click", (e) => {
      const pay = e.target.closest("[data-pay]"); if (pay) { e.stopPropagation(); K.installments.payRec(pay.dataset.pay); return; }
      const dl = e.target.closest("[data-del]");
      if (dl) { e.stopPropagation(); K.confirm({ body: "این هزینهٔ دوره‌ای حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("recurring", dl.dataset.del); K.renderPage(); } }); return; }
      const r = e.target.closest("[data-r]"); if (r) K.installments.newRec({ id: r.dataset.r });
    });
  }

  /* -------------------------------- budget ------------------------------- */
  function budgetView(body) {
    const budgets = K.store.col("budgets");
    const j = K.toJ(K.today());
    const thisM = j.jy + "/" + j.jm;
    const txs = K.store.col("transactions").filter((x) => x.kind === "out" && (function () { const y = K.toJ(K.fromKey(x.date)); return y.jy + "/" + y.jm === thisM; })());

    function actualOf(catName) {
      return K.sum(txs.filter((x) => (x.bcat || "") === catName), (x) => x.amount);
    }
    const totalBudget = K.sum(budgets, (b) => b.amount);
    const totalActual = K.sum(budgets, (b) => actualOf(b.cat));
    const over = budgets.filter((b) => actualOf(b.cat) > b.amount);

    body.innerHTML =
      '<div class="kpis" style="margin-bottom:14px">' +
      U.kpi({ label: "بودجهٔ ماهانه", icon: "target", value: K.moneyShort(totalBudget), k: "k-info" }) +
      U.kpi({ label: "مصرف‌شده", icon: "percent", value: K.moneyShort(totalActual), k: totalActual > totalBudget ? "k-danger" : "k-ok", foot: U.bar(K.pct(totalActual, totalBudget || 1), totalActual > totalBudget ? "var(--danger)" : "var(--ok)") }) +
      U.kpi({ label: "باقی‌ماندهٔ بودجه", icon: "wallet", value: K.moneyShort(Math.max(0, totalBudget - totalActual)), k: "k-ok" }) +
      U.kpi({ label: "دسته‌های عبورکرده", icon: "alert", value: K.fa(over.length), k: over.length ? "k-danger" : "k-ok" }) +
      "</div>" +
      U.card({
        title: "عملکرد بودجه — " + K.J_MONTHS[j.jm - 1] + " " + K.fa(j.jy), icon: "bars",
        actions: '<button class="btn btn-s btn-g" id="bg-add">' + K.icon("plus") + "دستهٔ جدید</button>",
        body: budgets.length ? '<div style="display:flex;flex-direction:column;gap:15px">' + budgets.map((b) => {
          const act = actualOf(b.cat);
          const pct = K.pct(act, b.amount || 1);
          const c = pct > 100 ? "var(--danger)" : pct > 80 ? "var(--warn)" : "var(--ok)";
          return '<div data-bg="' + b.id + '">' +
            '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">' +
            "<b style=\"font-size:13.5px\">" + K.esc(b.cat) + "</b>" +
            '<b style="color:' + c + ';font-size:12.5px">' + K.fa(pct) + "٪</b>" +
            (pct > 100 ? '<span class="badge b-dang" style="height:20px">' + K.icon("alert") + "عبور از بودجه</span>" : "") +
            '<div style="flex:1"></div>' +
            '<button class="btn btn-g btn-ico btn-s" data-edit="' + b.id + '">' + K.icon("edit") + "</button>" +
            '<button class="btn btn-g btn-ico btn-s" data-del="' + b.id + '">' + K.icon("trash") + "</button></div>" +
            '<div class="hint" style="margin-bottom:5px">' + K.money(act) + " از " + K.money(b.amount) + "</div>" +
            U.bar(Math.min(100, pct), c) +
            (b.note ? '<div class="hint" style="margin-top:5px">' + K.esc(b.note) + "</div>" : "") +
            "</div>";
        }).join("") + "</div>" : U.empty("target", "بودجه‌ای تعریف نشده", "برای هر دستهٔ هزینه سقف ماهانه تعیین کنید تا کنترل مالی واقعی داشته باشید.")
      }) +
      '<div class="card" style="margin-top:14px"><div class="card-head"><h3>' + K.icon("info") + " چگونه کار می‌کند؟</h3></div><div class=\"card-body\">" +
      '<p class="hint" style="line-height:2.1">برای اینکه بودجه‌بندی دقیق کار کند، هنگام ثبت تراکنش هزینه در بخش مالی، فیلد «دستهٔ بودجه» را هم انتخاب کنید. ' +
      "پرداخت‌های اقساط، هزینه‌های دوره‌ای و تمدید اشتراک‌ها به‌صورت خودکار در همین دسته‌ها ثبت می‌شوند.</p></div></div>";

    const add = body.querySelector("#bg-add");
    if (add) add.onclick = () => K.installments.newBudget();
    body.addEventListener("click", (e) => {
      const ed = e.target.closest("[data-edit]"); if (ed) { K.installments.newBudget({ id: ed.dataset.edit }); return; }
      const dl = e.target.closest("[data-del]");
      if (dl) { K.confirm({ body: "این دستهٔ بودجه حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("budgets", dl.dataset.del); K.renderPage(); } }); }
    });
  }

  /* -------------------------------- forms -------------------------------- */
  K.installments = K.installments || {};

  K.installments.newPlan = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("installments", pre.id) : null;
    const x = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش طرح اقساط" : "طرح اقساط جدید", icon: "clipboard", wide: true, ok: edit ? "ذخیره" : "ساخت",
      body: '<div class="grid2">' +
        '<div class="span2">' + U.field({ label: "عنوان", req: true, control: '<input class="inp" data-name="title" value="' + K.attr(x.title || "") + '" placeholder="مثلاً: خرید لپ‌تاپ کاری" autofocus>' }) + "</div>" +
        U.field({ label: "طلبکار / فروشنده", control: '<input class="inp" data-name="creditor" value="' + K.attr(x.creditor || "") + '">' }) +
        U.field({ label: "دستهٔ بودجه", control: '<input class="inp" data-name="cat" list="bgc-l" value="' + K.attr(x.cat || "تجهیزات") + '"><datalist id="bgc-l">' + DEF_BUDGET_CATS.map((c) => "<option value=\"" + c + "\">").join("") + "</datalist>" }) +
        U.field({ label: "مبلغ کل (تومان)", req: true, control: '<input class="inp" data-name="total" type="number" value="' + (x.total || "") + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "پیش‌پرداخت (تومان)", control: '<input class="inp" data-name="down" type="number" value="' + (x.down || 0) + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "تعداد اقساط", req: true, control: '<input class="inp" data-name="count" type="number" min="1" value="' + (x.count || 12) + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "دورهٔ پرداخت", control: U.select({ data: 'data-name="cycle"', value: x.cycle || "monthly", options: K.fin.CYCLES.map((c) => ({ v: c.v, t: c.t })) }) }) +
        U.dateField({ id: "ip-start", label: "تاریخ اولین قسط", value: x.start || K.fmtG(K.today()) }) +
        U.field({ label: "وضعیت", control: U.select({ data: 'data-name="status"', value: x.status || "active", options: [{ v: "active", t: "در جریان" }, { v: "done", t: "تسویه‌شده" }, { v: "paused", t: "متوقف" }] }) }) +
        '<div class="span2">' + U.field({ label: "یادداشت", control: '<textarea class="inp" data-name="note" style="min-height:70px">' + K.esc(x.note || "") + "</textarea>" }) + "</div>" +
        '<div class="span2"><div class="badge b-info" style="height:auto;padding:9px 11px;line-height:1.9">' + K.icon("info") + "<span>مبلغ هر قسط به‌صورت خودکار محاسبه می‌شود. تاریخ‌ها با دورهٔ انتخابی ساخته می‌شوند.</span></div></div>" +
        "</div>",
      after: (mm) => U.bindDates(mm.body),
      onSubmit: (fd) => {
        if (!fd.title || !fd.total) { K.toast("عنوان و مبلغ کل لازم است", "err"); return false; }
        fd.start = U.dateValue("ip-start");
        fd.total = Number(fd.total) || 0; fd.down = Number(fd.down) || 0; fd.count = Math.max(1, Number(fd.count) || 1);
        if (edit) K.store.update("installments", edit.id, fd);
        else { fd.paid = []; K.store.insert("installments", fd); }
        K.toast("طرح اقساط ذخیره شد", "ok"); K.renderPage();
      }
    });
  };

  K.installments.pay = function (id, n) {
    const inst = K.store.get("installments", id); if (!inst) return;
    const st = instStats(inst);
    const row = st.rows.find((r) => r.n === n); if (!row) return;
    const m = K.modal({
      title: "پرداخت قسط " + K.fa(n) + " — " + inst.title, icon: "checkCircle", slim: true,
      body: '<div class="field" style="margin-bottom:10px"><label>مبلغ (تومان)</label><input class="inp" id="ip-a" type="number" value="' + row.amount + '" style="direction:ltr;text-align:end"></div>' +
        '<div class="field" style="margin-bottom:10px"><label>تاریخ پرداخت</label><input class="inp" id="ip-d" type="date" value="' + K.fmtG(K.today()) + '" style="direction:ltr"></div>' +
        '<label style="display:flex;gap:9px;align-items:center"><input type="checkbox" id="ip-tx" checked><span>ثبت به‌عنوان هزینه در بخش مالی</span></label>',
      foot: '<div class="sp"></div><button class="btn" data-close>انصراف</button><button class="btn btn-p" id="ip-ok">ثبت پرداخت</button>'
    });
    m.foot.querySelector("#ip-ok").onclick = () => {
      const amount = Number(m.body.querySelector("#ip-a").value) || 0;
      const date = m.body.querySelector("#ip-d").value || K.fmtG(K.today());
      const paid = (inst.paid || []).filter((p) => p.n !== n).concat([{ n: n, due: row.due, amount: amount, paidAt: date }]);
      K.store.update("installments", id, { paid: paid });
      if (m.body.querySelector("#ip-tx").checked) {
        K.store.insert("transactions", { kind: "out", amount: amount, date: date, cat: "", bcat: inst.cat || "", projectId: "", desc: "قسط " + K.fa(n) + " — " + inst.title, method: "انتقال بانکی" });
      }
      m.close(); K.renderPage(); K.renderNav(); K.toast("قسط پرداخت شد", "ok");
    };
  };

  K.installments.payRec = function (id) {
    const r = K.store.get("recurring", id); if (!r) return;
    const m = K.modal({
      title: "پرداخت — " + r.title, icon: "checkCircle", slim: true,
      body: '<div class="field" style="margin-bottom:10px"><label>مبلغ (تومان)</label><input class="inp" id="rc-a" type="number" value="' + r.amount + '" style="direction:ltr;text-align:end"></div>' +
        '<div class="field" style="margin-bottom:10px"><label>تاریخ پرداخت</label><input class="inp" id="rc-d" type="date" value="' + K.fmtG(K.today()) + '" style="direction:ltr"></div>' +
        '<label style="display:flex;gap:9px;align-items:center"><input type="checkbox" id="rc-tx" checked><span>ثبت به‌عنوان هزینه در بخش مالی</span></label>' +
        '<div class="hint" style="margin-top:10px">سررسید بعدی به‌صورت خودکار به دورهٔ بعد منتقل می‌شود.</div>',
      foot: '<div class="sp"></div><button class="btn" data-close>انصراف</button><button class="btn btn-p" id="rc-ok">ثبت پرداخت</button>'
    });
    m.foot.querySelector("#rc-ok").onclick = () => {
      const amount = Number(m.body.querySelector("#rc-a").value) || 0;
      const date = m.body.querySelector("#rc-d").value || K.fmtG(K.today());
      K.store.update("recurring", id, { next: K.fin.advance(r.next || date, r.cycle) });
      if (m.body.querySelector("#rc-tx").checked) {
        K.store.insert("transactions", { kind: "out", amount: amount, date: date, cat: "", bcat: r.cat || "", projectId: "", desc: r.title, method: r.method || "کارت" });
      }
      m.close(); K.renderPage(); K.toast("پرداخت ثبت شد", "ok");
    };
  };

  K.installments.newRec = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("recurring", pre.id) : null;
    const r = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش هزینهٔ دوره‌ای" : "هزینهٔ دوره‌ای جدید", icon: "repeat", ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        '<div class="span2">' + U.field({ label: "عنوان", req: true, control: '<input class="inp" data-name="title" value="' + K.attr(r.title || "") + '" placeholder="مثلاً: اجارهٔ محل کار" autofocus>' }) + "</div>" +
        U.field({ label: "مبلغ (تومان)", req: true, control: '<input class="inp" data-name="amount" type="number" value="' + (r.amount || "") + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "دوره", control: U.select({ data: 'data-name="cycle"', value: r.cycle || "monthly", options: K.fin.CYCLES.map((c) => ({ v: c.v, t: c.t })) }) }) +
        U.field({ label: "دستهٔ بودجه", control: '<input class="inp" data-name="cat" list="bgc-l2" value="' + K.attr(r.cat || "قبوض") + '"><datalist id="bgc-l2">' + DEF_BUDGET_CATS.map((c) => "<option value=\"" + c + "\">").join("") + "</datalist>" }) +
        U.dateField({ id: "rc-next", label: "سررسید بعدی", value: r.next || K.fin.nextFromNow(r.cycle || "monthly") }) +
        U.field({ label: "روش پرداخت", control: U.select({ data: 'data-name="method"', value: r.method || "کارت", options: ["کارت", "انتقال بانکی", "درگاه آنلاین", "نقدی", "چک"].map((x) => ({ v: x, t: x })) }) }) +
        '<div class="span2"><label style="display:flex;gap:9px;align-items:center"><input type="checkbox" id="rc-auto"' + (r.auto ? " checked" : "") + "><span>پرداخت خودکار</span></label></div>" +
        '<div class="span2">' + U.field({ label: "یادداشت", control: '<textarea class="inp" data-name="note" style="min-height:60px">' + K.esc(r.note || "") + "</textarea>" }) + "</div>" +
        "</div>",
      after: (mm) => {
        U.bindDates(mm.body);
        mm.body.querySelector('[data-name="cycle"]').addEventListener("change", (e) => { if (!edit) U.dateSet("rc-next", K.fin.nextFromNow(e.target.value)); });
      },
      onSubmit: (fd) => {
        if (!fd.title || !fd.amount) { K.toast("عنوان و مبلغ لازم است", "err"); return false; }
        fd.next = U.dateValue("rc-next"); fd.amount = Number(fd.amount) || 0; fd.auto = K.$("#rc-auto").checked;
        if (edit) K.store.update("recurring", edit.id, fd); else K.store.insert("recurring", fd);
        K.toast("ذخیره شد", "ok"); K.renderPage();
      }
    });
  };

  K.installments.newBudget = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("budgets", pre.id) : null;
    const b = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش دستهٔ بودجه" : "دستهٔ بودجهٔ جدید", icon: "target", ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        '<div class="span2">' + U.field({ label: "نام دسته", req: true, control: '<input class="inp" data-name="cat" list="bgc-l3" value="' + K.attr(b.cat || "") + '" autofocus><datalist id="bgc-l3">' + DEF_BUDGET_CATS.map((c) => "<option value=\"" + c + "\">").join("") + "</datalist>" }) + "</div>" +
        U.field({ label: "سقف ماهانه (تومان)", req: true, control: '<input class="inp" data-name="amount" type="number" value="' + (b.amount || "") + '" style="direction:ltr;text-align:end">' }) +
        '<div class="span2">' + U.field({ label: "یادداشت", control: '<input class="inp" data-name="note" value="' + K.attr(b.note || "") + '">' }) + "</div>" +
        "</div>",
      onSubmit: (fd) => {
        if (!fd.cat || !fd.amount) { K.toast("نام دسته و سقف لازم است", "err"); return false; }
        fd.amount = Number(fd.amount) || 0;
        if (edit) K.store.update("budgets", edit.id, fd); else K.store.insert("budgets", fd);
        K.toast("ذخیره شد", "ok"); K.renderPage();
      }
    });
  };
})(window.K);
