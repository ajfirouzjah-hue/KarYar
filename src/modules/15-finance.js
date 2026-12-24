/* ==========================================================================
   15 — Finance: transactions, invoices, reports
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const F = { tab: "overview", q: "", kind: "", range: "12" };

  const invTotal = (v) => K.sum(v.items || [], (i) => (i.q || 1) * (i.p || 0));
  const invNet = (v) => Math.max(0, invTotal(v) - (v.discount || 0)) + (v.tax || 0);
  const invRemain = (v) => Math.max(0, invNet(v) - (v.paid || 0));
  K.fin = K.fin || {};
  /* an invoice only counts as outstanding while money is actually left on it */
  const isOpen = (v) => v.status !== "paid" && invRemain(v) > 0;
  K.fin.isOpen = isOpen;
  const STATUS = { unpaid: ["پرداخت‌نشده", "b-dang"], partial: ["پرداخت جزئی", "b-warn"], paid: ["تسویه‌شده", "b-ok"], draft: ["پیش‌نویس", "b-mute"] };
  K.finance = { invTotal: invTotal, invNet: invNet, invRemain: invRemain };
  K.fin.invTotal = invTotal; K.fin.invNet = invNet; K.fin.invRemain = invRemain;

  function months(n) {
    const t = K.today(), out = [];
    for (let i = n - 1; i >= 0; i--) {
      const dt = new Date(t.getFullYear(), t.getMonth() - i, 1);
      const j = K.toJ(dt);
      out.push({ key: j.jy + "/" + j.jm, label: K.J_MONTHS_S[j.jm - 1], full: K.J_MONTHS[j.jm - 1] + " " + K.fa(j.jy) });
    }
    return out;
  }
  const mkey = (d) => { const j = K.toJ(K.fromKey(d)); return j.jy + "/" + j.jm; };

  K.pages.finance = {
    render: function (root) {
      const d = K.store.data;
      const tabs = [["overview", "نمای کلی", "pie"], ["tx", "تراکنش‌ها", "percent"], ["invoices", "صورت‌حساب‌ها", "file"],
        ["ledger", "دفتر روزنامه", "clipboard"], ["pnl", "سود و زیان", "trend"], ["cash", "جریان نقدی", "activity"], ["debt", "بدهی و مطالبات", "alert"]];
      root.innerHTML = U.toolbar(
        '<div class="tabs" id="ftabs">' + tabs.map((t) => '<button class="tab' + (F.tab === t[0] ? " on" : "") + '" data-t="' + t[0] + '">' + K.icon(t[2]) + " " + t[1] + "</button>").join("") + "</div>" +
        '<div class="sp"></div>' +
        '<button class="btn" id="f-exp">' + K.icon("download") + "خروجی CSV</button>" +
        (F.tab === "invoices" ? '<button class="btn btn-p" id="f-newinv">' + K.icon("plus") + "فاکتور جدید</button>"
          : '<button class="btn" id="f-newtx">' + K.icon("plus") + "تراکنش</button><button class='btn btn-p' id='f-newinv'>" + K.icon("plus") + "فاکتور جدید</button>")
      ) + '<div id="fbody"></div>';

      const body = root.querySelector("#fbody");
      if (F.tab === "overview") overview(body);
      else if (F.tab === "tx") txList(body);
      else if (F.tab === "invoices") invList(body);
      else if (F.tab === "ledger") ledgerView(body);
      else if (F.tab === "pnl") pnlView(body);
      else if (F.tab === "cash") cashView(body);
      else debtView(body);

      root.querySelector("#ftabs").addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (b) { F.tab = b.dataset.t; K.renderPage(); } });
      root.querySelector("#f-newinv").onclick = () => K.finance.newInvoice();
      const ntx = root.querySelector("#f-newtx"); if (ntx) ntx.onclick = () => K.finance.newTx();
      root.querySelector("#f-exp").onclick = () => exportFinance();
    }
  };

  /* ------------------------------ overview ------------------------------- */
  function overview(body) {
    const d = K.store.data, txs = d.transactions || [];
    const ms = months(12);
    const inc = ms.map((m) => K.sum(txs.filter((x) => x.kind === "in" && mkey(x.date) === m.key), (x) => x.amount));
    const exp = ms.map((m) => K.sum(txs.filter((x) => x.kind === "out" && mkey(x.date) === m.key), (x) => x.amount));
    const thisM = ms[ms.length - 1], prevM = ms[ms.length - 2];
    const iNow = inc[inc.length - 1], iPrev = inc[inc.length - 2] || 0;
    const eNow = exp[exp.length - 1];
    const growth = iPrev ? Math.round(((iNow - iPrev) / iPrev) * 100) : 0;
    const unpaid = (d.invoices || []).filter(isOpen);
    const unpaidSum = K.sum(unpaid, invRemain);
    const yTotal = K.sum(inc, (x) => x);

    // category breakdown
    const byCat = {};
    txs.filter((x) => x.kind === "in").forEach((x) => { const c = K.store.cat(x.cat); const k = c ? c.name : "سایر"; byCat[k] = (byCat[k] || 0) + x.amount; });
    const catData = Object.keys(byCat).map((k) => ({ label: k, value: byCat[k], color: (K.store.col("categories").find((c) => c.name === k) || {}).color || K.colorFor(k) })).sort((a, b) => b.value - a.value);

    // top clients
    const byClient = {};
    (d.projects || []).forEach((p) => { const c = K.store.contact(p.clientId); const k = c ? c.name : "—"; byClient[k] = (byClient[k] || 0) + (p.paid || 0); });
    const topClients = Object.keys(byClient).filter((k) => byClient[k] > 0).map((k) => ({ k: k, v: byClient[k] })).sort((a, b) => b.v - a.v).slice(0, 6);

    // hourly rate
    const mins = K.sum(K.store.col("timeLogs").filter((l) => mkey(K.fmtG(new Date(l.start))) === thisM.key), (l) => l.mins);
    const effRate = mins ? iNow / (mins / 60) : 0;

    body.innerHTML =
      '<div class="kpis" style="margin-bottom:14px">' +
      U.kpi({ label: "درآمد " + thisM.full, icon: "trend", value: K.moneyShort(iNow), k: "k-ok", foot: growth ? '<span class="badge ' + (growth >= 0 ? "b-ok" : "b-dang") + '">' + K.fa(growth >= 0 ? "+" + growth : growth) + "٪ نسبت به ماه قبل</span>" : '<span class="hint">—</span>' }) +
      U.kpi({ label: "هزینهٔ این ماه", icon: "percent", value: K.moneyShort(eNow), k: "k-danger" }) +
      U.kpi({ label: "سود خالص ماه", icon: "wallet", value: K.moneyShort(iNow - eNow), k: iNow - eNow >= 0 ? "k-ok" : "k-danger" }) +
      U.kpi({ label: "ماندهٔ وصول‌نشده", icon: "alert", value: K.moneyShort(unpaidSum), k: unpaidSum ? "k-warn" : "", foot: '<span class="hint">' + K.fa(unpaid.length) + " فاکتور باز</span>" }) +
      U.kpi({ label: "درآمد ۱۲ ماه", icon: "bars", value: K.moneyShort(yTotal), k: "k-violet" }) +
      U.kpi({ label: "نرخ ساعتی مؤثر", icon: "clock", value: K.moneyShort(effRate), foot: '<span class="hint">' + K.fa(Math.round(mins / 60)) + " ساعت این ماه</span>" }) +
      "</div>" +

      '<div style="display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:14px" class="fin-grid">' +
      U.card({ title: "روند ۱۲ ماهه", icon: "activity", body: (K.sum(inc) + K.sum(exp)) ? U.lineChart({ labels: ms.map((m) => m.label), height: 240, series: [{ name: "درآمد", color: "var(--ok)", points: inc }, { name: "هزینه", color: "var(--danger)", points: exp }] }) : U.empty("trend", "داده‌ای برای نمایش نیست") }) +
      '<div style="display:flex;flex-direction:column;gap:14px;min-width:0">' +
      U.card({ title: "ترکیب درآمد بر پایهٔ خدمات", icon: "pie", body: catData.length ?
        '<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><div style="flex:0 0 auto">' + U.donut({ data: catData, size: 150, thickness: 19 }) + "</div>" +
        '<div style="flex:1;min-width:130px">' + U.legend(catData.map((c) => ({ label: c.label, color: c.color, extra: K.moneyShort(c.value) }))) + "</div></div>"
        : '<p class="hint">داده‌ای ثبت نشده.</p>' }) +
      U.card({ title: "بهترین مشتریان", icon: "award", body: topClients.length ? topClients.map((c, i) =>
        '<div class="row" style="cursor:default"><b style="width:18px;color:var(--text-3)">' + K.fa(i + 1) + "</b>" + U.avatar(c.k, "s") +
        '<div class="row-main"><div class="row-t">' + K.esc(c.k) + "</div>" + U.bar((c.v / topClients[0].v) * 100, "var(--ok)") + "</div>" +
        '<b style="font-size:12px">' + K.moneyShort(c.v) + "</b></div>").join("") : '<p class="hint">—</p>' }) +
      "</div></div>" +

      (unpaid.length ? '<div style="margin-top:14px">' + U.card({
        title: "صورت‌حساب‌های در انتظار پرداخت", icon: "alert",
        body: U.table([{ t: "شماره" }, { t: "مشتری" }, { t: "مبلغ کل", cls: "num" }, { t: "مانده", cls: "num" }, { t: "سررسید" }, { t: "وضعیت" }, { t: "" }],
          unpaid.map((v) => '<tr data-inv="' + v.id + '">' + U.td("<b>" + K.esc(v.no) + "</b>") + U.td(K.esc((K.store.contact(v.contactId) || {}).name || "—")) +
            U.td(K.money(invNet(v)), "num") + U.td('<b style="color:var(--danger)">' + K.money(invRemain(v)) + "</b>", "num") +
            U.td(K.fmtJ(K.fromKey(v.due), "mid") + ' <span class="badge ' + K.deadlineLabel(v.due).c + '" style="height:19px">' + K.esc(K.deadlineLabel(v.due).t) + "</span>") +
            U.td('<span class="badge ' + STATUS[v.status][1] + '">' + STATUS[v.status][0] + "</span>") +
            U.td('<button class="btn btn-s btn-p" data-pay="' + v.id + '">ثبت پرداخت</button>') + "</tr>"))
        }) + "</div>" : "");

    body.addEventListener("click", (e) => {
      const iv = e.target.closest("[data-inv]"); if (iv) { if (e.target.closest("[data-pay]")) { K.finance.payInvoice(iv.dataset.inv); return; } K.finance.openInvoice(iv.dataset.inv); }
    });
  }

  /* ---------------------------- transactions ----------------------------- */
  function txList(body) {
    let list = K.store.col("transactions").slice();
    if (F.kind) list = list.filter((x) => x.kind === F.kind);
    if (F.q) list = list.filter((x) => JSON.stringify(x).toLowerCase().includes(F.q.toLowerCase()));
    list.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const inc = K.sum(list.filter((x) => x.kind === "in"), (x) => x.amount);
    const exp = K.sum(list.filter((x) => x.kind === "out"), (x) => x.amount);

    body.innerHTML = '<div class="kpis" style="margin-bottom:14px">' +
      U.kpi({ label: "مجموع درآمد", icon: "up", value: K.moneyShort(inc), k: "k-ok" }) +
      U.kpi({ label: "مجموع هزینه", icon: "down", value: K.moneyShort(exp), k: "k-danger" }) +
      U.kpi({ label: "مانده", icon: "wallet", value: K.moneyShort(inc - exp), k: inc - exp >= 0 ? "k-ok" : "k-danger" }) +
      "</div>" +
      '<div class="card"><div class="card-head"><h3>' + K.icon("percent") + " تراکنش‌ها</h3><div class='sp'></div>" +
      '<div class="search-box" style="max-width:230px"><span>' + K.icon("search") + '</span><input class="inp" id="tx-q" placeholder="جست‌وجو…"></div>' +
      U.select({ id: "tx-k", value: F.kind, placeholder: "همه", options: [{ v: "in", t: "درآمد" }, { v: "out", t: "هزینه" }], cls: "inp" }) +
      '<button class="btn btn-s btn-p" id="tx-add">' + K.icon("plus") + "</button></div>" +
      U.table([{ t: "تاریخ" }, { t: "شرح" }, { t: "دسته" }, { t: "پروژه" }, { t: "روش" }, { t: "مبلغ", cls: "num" }, { t: "" }],
        list.map((x) => '<tr data-tx="' + x.id + '">' +
          U.td(K.fmtJ(K.fromKey(x.date), "mid")) +
          U.td('<b>' + K.esc(x.desc || "—") + "</b>") +
          U.td(K.esc((K.store.cat(x.cat) || {}).name || "—")) +
          U.td(K.esc((K.store.project(x.projectId) || {}).title || "—")) +
          U.td(K.esc(x.method || "—")) +
          U.td('<b style="color:var(--' + (x.kind === "in" ? "ok" : "danger") + ')">' + (x.kind === "in" ? "+" : "−") + " " + K.money(x.amount) + "</b>", "num") +
          U.td('<button class="btn btn-g btn-ico btn-s" data-del="' + x.id + '">' + K.icon("trash") + "</button>") + "</tr>"),
        { empty: "تراکنشی ثبت نشده" }) + "</div>";

    body.querySelector("#tx-add").onclick = () => K.finance.newTx();
    body.querySelector("#tx-k").onchange = (e) => { F.kind = e.target.value; K.renderPage(); };
    const q = body.querySelector("#tx-q");
    q.addEventListener("input", K.debounce(() => { F.q = q.value; K.renderPage(); setTimeout(() => { const n = K.$("#tx-q"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 10); }, 300));
    body.addEventListener("click", (e) => {
      const del = e.target.closest("[data-del]");
      if (del) { K.confirm({ body: "این تراکنش حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("transactions", del.dataset.del); K.renderPage(); } }); return; }
      const r = e.target.closest("[data-tx]"); if (r) K.finance.newTx({ id: r.dataset.tx });
    });
  }

  /* ------------------------------ invoices ------------------------------- */
  function invList(body) {
    let list = K.store.col("invoices").slice();
    if (F.q) list = list.filter((x) => JSON.stringify(x).toLowerCase().includes(F.q.toLowerCase()));
    list.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const total = K.sum(list, invNet), paid = K.sum(list, (v) => v.paid || 0), remain = K.sum(list, invRemain);
    body.innerHTML = '<div class="kpis" style="margin-bottom:14px">' +
      U.kpi({ label: "مجموع صورت‌حساب‌ها", icon: "file", value: K.moneyShort(total) }) +
      U.kpi({ label: "وصول‌شده", icon: "checkCircle", value: K.moneyShort(paid), k: "k-ok" }) +
      U.kpi({ label: "مانده", icon: "alert", value: K.moneyShort(remain), k: remain ? "k-danger" : "" }) +
      U.kpi({ label: "تعداد فاکتورها", icon: "clipboard", value: K.fa(list.length), k: "k-info" }) +
      "</div>" +
      '<div class="card"><div class="card-head"><h3>' + K.icon("file") + ' صورت‌حساب‌ها</h3><div class="sp"></div>' +
      '<div class="search-box" style="max-width:230px"><span>' + K.icon("search") + '</span><input class="inp" id="iv-q" placeholder="جست‌وجو…"></div></div>' +
      U.table([{ t: "شماره" }, { t: "مشتری" }, { t: "پروژه" }, { t: "تاریخ" }, { t: "سررسید" }, { t: "مبلغ", cls: "num" }, { t: "مانده", cls: "num" }, { t: "وضعیت" }, { t: "" }],
        list.map((v) => '<tr data-inv="' + v.id + '">' +
          U.td("<b>" + K.esc(v.no) + "</b>") +
          U.td(K.esc((K.store.contact(v.contactId) || {}).name || "—")) +
          U.td(K.esc((K.store.project(v.projectId) || {}).title || "—")) +
          U.td(K.fmtJ(K.fromKey(v.date), "mid")) +
          U.td(K.fmtJ(K.fromKey(v.due), "mid")) +
          U.td(K.money(invNet(v)), "num") +
          U.td(K.money(invRemain(v)), "num") +
          U.td('<span class="badge ' + STATUS[v.status][1] + '">' + STATUS[v.status][0] + "</span>") +
          U.td('<button class="btn btn-g btn-ico btn-s" data-print="' + v.id + '">' + K.icon("print") + '</button><button class="btn btn-g btn-ico btn-s" data-del="' + v.id + '">' + K.icon("trash") + "</button>") + "</tr>"),
        { empty: "صورت‌حسابی صادر نشده" }) + "</div>";

    const q = body.querySelector("#iv-q");
    q.addEventListener("input", K.debounce(() => { F.q = q.value; K.renderPage(); setTimeout(() => { const n = K.$("#iv-q"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 10); }, 300));
    body.addEventListener("click", (e) => {
      const pr = e.target.closest("[data-print]"); if (pr) { e.stopPropagation(); K.finance.printInvoice(pr.dataset.print); return; }
      const del = e.target.closest("[data-del]");
      if (del) { e.stopPropagation(); K.confirm({ body: "این صورت‌حساب حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("invoices", del.dataset.del); K.renderPage(); } }); return; }
      const r = e.target.closest("[data-inv]"); if (r) K.finance.openInvoice(r.dataset.inv);
    });
  }

  /* ------------------------------- forms --------------------------------- */
  K.finance.newTx = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("transactions", pre.id) : null;
    const x = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش تراکنش" : "تراکنش جدید", icon: "percent", ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        U.field({ label: "نوع", control: U.select({ data: 'data-name="kind"', value: x.kind || "in", options: [{ v: "in", t: "درآمد" }, { v: "out", t: "هزینه" }] }) }) +
        U.field({ label: "مبلغ (تومان)", req: true, control: '<input class="inp" data-name="amount" type="number" value="' + (x.amount || "") + '" style="direction:ltr;text-align:end" autofocus>' }) +
        U.dateField({ id: "tx-date", label: "تاریخ", value: x.date || K.fmtG(K.today()) }) +
        U.field({ label: "روش", control: U.select({ data: 'data-name="method"', placeholder: "—", value: x.method || "کارت", options: ["کارت", "نقدی", "انتقال بانکی", "درگاه آنلاین", "چک"].map((s) => ({ v: s, t: s })) }) }) +
        U.field({ label: "دسته‌بندی", control: U.select({ data: 'data-name="cat"', placeholder: "— بدون دسته —", value: x.cat || "", options: K.store.col("categories").map((c) => ({ v: c.id, t: c.name })) }) }) +
        U.field({ label: "پروژه", control: U.select({ data: 'data-name="projectId"', placeholder: "— بدون پروژه —", value: x.projectId || "", options: K.store.col("projects").map((p) => ({ v: p.id, t: p.title })) }) }) +
        '<div class="span2">' + U.field({ label: "شرح", control: '<input class="inp" data-name="desc" value="' + K.attr(x.desc || "") + '" placeholder="بابت چه چیزی؟">' }) + "</div>" +
        '<div class="span2">' + U.field({ label: "دستهٔ بودجه (برای بودجه‌بندی)", control: '<input class="inp" data-name="bcat" list="bcat-l" value="' + K.attr(x.bcat || "") + '" placeholder="مثلاً: نرم‌افزار، تجهیزات، قبوض"><datalist id="bcat-l">' + K.uniq(["نرم‌افزار", "تجهیزات", "تبلیغات و بازاریابی", "آموزش", "اجاره", "قبوض", "بیمه", "سفر", "شخصی", "سایر"].concat(K.store.col("budgets").map((b) => b.cat))).map((c) => '<option value="' + K.attr(c) + '">').join("") + "</datalist>" }) + "</div>" +
        "</div>",
      after: (mm) => U.bindDates(mm.body),
      onSubmit: (fd) => {
        if (!fd.amount) { K.toast("مبلغ لازم است", "err"); return false; }
        fd.date = U.dateValue("tx-date");
        if (edit) K.store.update("transactions", edit.id, fd); else K.store.insert("transactions", fd);
        K.toast("تراکنش ثبت شد", "ok"); K.renderPage();
      }
    });
  };

  K.finance.newInvoice = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("invoices", pre.id) : null;
    const v = edit || pre;
    const items = v.items && v.items.length ? K.clone(v.items) : [{ t: "", q: 1, p: "" }];
    let rows = items;

    function rowsHTML() {
      return rows.map((it, i) =>
        '<div style="display:flex;gap:7px;margin-bottom:6px;align-items:center" data-row="' + i + '">' +
        '<input class="inp" data-it="' + i + '" value="' + K.attr(it.t) + '" placeholder="شرح خدمت" style="flex:1">' +
        '<input class="inp" data-iq="' + i + '" type="number" min="0" step="1" value="' + (it.q || 1) + '" style="width:66px;direction:ltr;text-align:end" title="تعداد">' +
        '<input class="inp" data-ip="' + i + '" type="number" min="0" step="1000" value="' + (it.p || "") + '" style="width:150px;direction:ltr;text-align:end" placeholder="قیمت واحد">' +
        '<b style="width:118px;text-align:end;font-size:12.5px" data-sum="' + i + '">' + K.money((it.q || 1) * (it.p || 0)) + "</b>" +
        '<button type="button" class="btn btn-g btn-ico btn-s" data-del="' + i + '">' + K.icon("trash") + "</button></div>").join("");
    }
    function totals() {
      const sub = K.sum(rows, (it) => (it.q || 1) * (it.p || 0));
      const disc = Number(K.$("#iv-disc") ? K.$("#iv-disc").value : 0) || 0;
      const tax = Number(K.$("#iv-tax") ? K.$("#iv-tax").value : 0) || 0;
      const el = K.$("#iv-total");
      if (el) el.textContent = K.money(sub - disc + tax);
      return sub;
    }

    const m = U.formModal({
      title: edit ? "ویرایش صورت‌حساب" : "صورت‌حساب جدید", icon: "file", wide: true, ok: edit ? "ذخیره" : "صدور فاکتور",
      body: '<div class="grid2">' +
        U.field({ label: "شمارهٔ فاکتور", control: '<input class="inp" id="iv-no" value="' + K.attr(v.no || K.store.nextNo()) + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "وضعیت", control: U.select({ id: "iv-status", value: v.status || "unpaid", options: Object.keys(STATUS).map((s) => ({ v: s, t: STATUS[s][0] })) }) }) +
        U.field({ label: "مشتری", control: U.select({ id: "iv-c", placeholder: "— انتخاب —", value: v.contactId || "", options: K.store.col("contacts").map((c) => ({ v: c.id, t: c.name })) }) }) +
        U.field({ label: "پروژه", control: U.select({ id: "iv-p", placeholder: "— انتخاب —", value: v.projectId || "", options: K.store.col("projects").map((p) => ({ v: p.id, t: p.title })) }) }) +
        U.dateField({ id: "iv-date", label: "تاریخ صدور", value: v.date || K.fmtG(K.today()) }) +
        U.dateField({ id: "iv-due", label: "تاریخ سررسید", value: v.due || K.fmtG(K.addDays(K.today(), 14)) }) +
        '<div class="span2"><div class="field"><label>اقلام</label><div id="iv-items">' + rowsHTML() + "</div>" +
        '<button type="button" class="btn btn-s" id="iv-add">' + K.icon("plus") + "افزودن ردیف</button></div></div>" +
        U.field({ label: "تخفیف (تومان)", control: '<input class="inp" id="iv-disc" type="number" value="' + (v.discount || 0) + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "مالیات / عوارض (تومان)", control: '<input class="inp" id="iv-tax" type="number" value="' + (v.tax || 0) + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "پرداخت‌شده (تومان)", control: '<input class="inp" id="iv-paid" type="number" value="' + (v.paid || 0) + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "مبلغ نهایی", control: '<div class="inp" style="display:flex;align-items:center;font-weight:700" id="iv-total">—</div>' }) +
        '<div class="span2">' + U.field({ label: "توضیحات", control: '<textarea class="inp" id="iv-note" style="min-height:60px">' + K.esc(v.note || "") + "</textarea>" }) + "</div>" +
        "</div>",
      after: (mm) => {
        U.bindDates(mm.body);
        const host = mm.body.querySelector("#iv-items");
        host.addEventListener("input", () => { sync(); });
        host.addEventListener("click", (e) => {
          const d = e.target.closest("[data-del]"); if (!d) return;
          sync(); rows.splice(+d.dataset.del, 1);
          if (!rows.length) rows.push({ t: "", q: 1, p: "" });
          host.innerHTML = rowsHTML(); totals();
        });
        mm.body.querySelector("#iv-add").onclick = () => { sync(); rows.push({ t: "", q: 1, p: "" }); host.innerHTML = rowsHTML(); totals(); };
        mm.body.querySelector("#iv-disc").addEventListener("input", totals);
        mm.body.querySelector("#iv-tax").addEventListener("input", totals);
        function sync() {
          rows.forEach((it, i) => {
            const t = host.querySelector('[data-it="' + i + '"]'), q = host.querySelector('[data-iq="' + i + '"]'), p = host.querySelector('[data-ip="' + i + '"]');
            if (t) it.t = t.value;
            if (q) it.q = Number(q.value) || 0;
            if (p) it.p = Number(p.value) || 0;
            const s = host.querySelector('[data-sum="' + i + '"]'); if (s) s.textContent = K.money((it.q || 0) * (it.p || 0));
          });
          totals();
        }
        mm.body.__sync = sync;
        sync();
      },
      onSubmit: (fd, mm) => {
        if (mm.body.__sync) mm.body.__sync();
        const clean = rows.filter((r) => r.t || r.p);
        if (!clean.length) { K.toast("حداقل یک قلم لازم است", "err"); return false; }
        const data = {
          no: K.$("#iv-no").value.trim(), status: K.$("#iv-status").value, contactId: K.$("#iv-c").value,
          projectId: K.$("#iv-p").value, date: U.dateValue("iv-date"), due: U.dateValue("iv-due"),
          items: clean, discount: Number(K.$("#iv-disc").value) || 0, tax: Number(K.$("#iv-tax").value) || 0,
          paid: Number(K.$("#iv-paid").value) || 0, note: K.$("#iv-note").value.trim()
        };
        const total = invNet(data);
        if (data.paid >= total && total > 0) data.status = "paid";
        else if (data.paid > 0) data.status = "partial";
        if (edit) K.store.update("invoices", edit.id, data); else K.store.insert("invoices", data);
        K.toast("صورت‌حساب ذخیره شد", "ok"); K.renderPage();
        if (!edit) setTimeout(() => K.finance.printInvoice(K.store.col("invoices")[0].id), 250);
      }
    });
  };

  /* ------------------------------ invoice view --------------------------- */
  K.finance.openInvoice = function (id) {
    const v = K.store.get("invoices", id); if (!v) return;
    const c = K.store.contact(v.contactId), p = K.store.project(v.projectId);
    const sub = invTotal(v), net = invNet(v), rem = invRemain(v);
    const m = K.modal({
      title: "صورت‌حساب " + v.no, icon: "file", wide: true,
      head: '<span class="badge ' + STATUS[v.status][1] + '">' + STATUS[v.status][0] + "</span>",
      body: invoiceDoc(v),
      foot: '<button class="btn" id="iv-edit">' + K.icon("edit") + "ویرایش</button>" +
        '<button class="btn" id="iv-print">' + K.icon("print") + "چاپ / PDF</button>" +
        (rem > 0 ? '<button class="btn btn-p" id="iv-pay">' + K.icon("checkCircle") + "ثبت پرداخت</button>" : "") +
        '<div class="sp"></div><button class="btn" data-close>بستن</button>',
      after: (mm) => {
        mm.foot.querySelector("#iv-print").onclick = () => K.finance.printInvoice(id);
        mm.foot.querySelector("#iv-edit").onclick = () => { mm.close(); K.finance.newInvoice({ id: id }); };
        const pay = mm.foot.querySelector("#iv-pay"); if (pay) pay.onclick = () => { mm.close(); K.finance.payInvoice(id); };
      }
    });
  };

  function invoiceDoc(v) {
    const c = K.store.contact(v.contactId), pr = K.store.project(v.projectId), prof = K.store.profile();
    const sub = invTotal(v), disc = v.discount || 0, tax = v.tax || 0, net = invNet(v), rem = invRemain(v);
    return '<div class="inv-doc" style="color:var(--text);background:var(--surface)">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:20px;border-bottom:2.5px solid var(--brand);padding-bottom:16px">' +
      "<div>" +
      '<div style="display:flex;align-items:center;gap:10px"><div class="side-mark" style="width:40px;height:40px;font-size:19px">' + K.esc((prof.brand || prof.name || "ک").slice(0, 1)) + "</div>" +
      "<div><b style='font-size:16px'>" + K.esc(prof.brand || prof.name || "—") + "</b>" +
      '<div class="hint">' + K.esc(prof.title || "") + "</div></div></div>" +
      '<div class="hint" style="margin-top:8px;line-height:1.95">' + (prof.phone ? K.esc(prof.phone) + "<br>" : "") + (prof.email ? K.esc(prof.email) + "<br>" : "") + (prof.website ? K.esc(prof.website) : "") + "</div>" +
      "</div>" +
      '<div style="text-align:end">' +
      '<h2 style="font-size:21px;letter-spacing:.02em">صورت‌حساب</h2>' +
      '<div class="hint" style="line-height:2">شماره: <b style="direction:ltr;display:inline-block">' + K.esc(v.no) + "</b><br>" +
      "تاریخ صدور: " + K.fmtJ(K.fromKey(v.date), "long") + "<br>" +
      "سررسید: " + K.fmtJ(K.fromKey(v.due), "long") + "</div>" +
      "</div></div>" +

      '<div style="display:flex;gap:24px;margin-top:16px;flex-wrap:wrap">' +
      "<div><div class='hint'>صادر شده برای</div><b>" + K.esc(c ? c.name : "—") + "</b>" +
      (c && c.phone ? '<div class="hint">' + K.esc(c.phone) + "</div>" : "") +
      (c && c.email ? '<div class="hint" style="direction:ltr;text-align:start">' + K.esc(c.email) + "</div>" : "") + "</div>" +
      (pr ? "<div><div class='hint'>پروژه</div><b>" + K.esc(pr.title) + "</b></div>" : "") +
      "</div>" +

      '<table><thead><tr><th style="width:34px">#</th><th>شرح خدمت</th><th style="width:70px">تعداد</th><th style="width:150px">قیمت واحد</th><th style="width:160px">جمع</th></tr></thead><tbody>' +
      (v.items || []).map((it, i) => "<tr><td>" + K.fa(i + 1) + "</td><td>" + K.esc(it.t) + "</td><td>" + K.fa(it.q || 1) + "</td><td>" + K.money(it.p) + '</td><td><b>' + K.money((it.q || 1) * (it.p || 0)) + "</b></td></tr>").join("") +
      "</tbody></table>" +

      '<div style="display:flex;justify-content:flex-start;margin-top:14px">' +
      '<div style="min-width:300px;margin-inline-start:auto">' +
      '<div style="display:flex;justify-content:space-between;padding:5px 0"><span>جمع اقلام</span><b>' + K.money(sub) + "</b></div>" +
      (disc ? '<div style="display:flex;justify-content:space-between;padding:5px 0;color:#c0392b"><span>تخفیف</span><b>− ' + K.money(disc) + "</b></div>" : "") +
      (tax ? '<div style="display:flex;justify-content:space-between;padding:5px 0"><span>مالیات و عوارض</span><b>' + K.money(tax) + "</b></div>" : "") +
      '<div style="display:flex;justify-content:space-between;padding:9px 0;border-top:2px solid var(--brand);margin-top:5px;font-size:15px"><b>مبلغ قابل پرداخت</b><b>' + K.money(net) + "</b></div>" +
      '<div style="display:flex;justify-content:space-between;padding:5px 0;color:#0a7d3c"><span>پرداخت‌شده</span><b>' + K.money(v.paid || 0) + "</b></div>" +
      (rem > 0 ? '<div style="display:flex;justify-content:space-between;padding:6px 0;border-top:1px dashed #ccc;color:#c0392b"><b>مانده</b><b>' + K.money(rem) + "</b></div>" : '<div style="text-align:center;margin-top:8px;color:#0a7d3c;font-weight:700">تسویه شده ✓</div>') +
      "</div></div>" +

      (v.note ? '<div style="margin-top:20px;padding:11px 13px;background:rgba(127,127,127,.08);border-radius:10px"><div class="hint">توضیحات</div><div style="font-size:12.5px;line-height:1.95;white-space:pre-wrap">' + K.esc(v.note) + "</div></div>" : "") +
      '<div style="margin-top:24px;padding-top:12px;border-top:1px solid rgba(127,127,127,.25);display:flex;justify-content:space-between;align-items:flex-end">' +
      '<div class="hint" style="line-height:1.9">این صورت‌حساب با نرم‌افزار کاریار صادر شده است.</div>' +
      '<div style="text-align:center;min-width:150px"><div class="hint">مهر و امضا</div><div style="height:44px"></div></div>' +
      "</div></div>";
  }

  K.finance.printInvoice = function (id) {
    const v = K.store.get("invoices", id); if (!v) return;
    U.printNode(invoiceDoc(v), "صورت‌حساب " + v.no);
  };

  K.finance.payInvoice = function (id) {
    const v = K.store.get("invoices", id); if (!v) return;
    const rem = invRemain(v);
    const m = K.modal({
      title: "ثبت پرداخت — " + v.no, icon: "checkCircle", slim: true,
      body: '<div class="field" style="margin-bottom:10px"><label>مبلغ پرداختی (تومان)</label><input class="inp" id="pay-a" type="number" value="' + rem + '" style="direction:ltr;text-align:end"></div>' +
        '<div class="field" style="margin-bottom:10px"><label>تاریخ</label><input class="inp" id="pay-d" type="date" value="' + K.fmtG(K.today()) + '" style="direction:ltr"></div>' +
        '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="pay-tx" checked><span>ثبت خودکار به‌عنوان تراکنش درآمدی</span></label>',
      foot: '<div class="sp"></div><button class="btn" data-close>انصراف</button><button class="btn btn-p" id="pay-ok">ثبت</button>'
    });
    m.foot.querySelector("#pay-ok").onclick = () => {
      const amt = Number(m.body.querySelector("#pay-a").value) || 0;
      if (amt <= 0) { K.toast("مبلغ را وارد کنید", "err"); return; }
      const paid = (v.paid || 0) + amt;
      const status = paid >= invNet(v) ? "paid" : "partial";
      K.store.update("invoices", id, { paid: paid, status: status });
      if (m.body.querySelector("#pay-tx").checked) {
        K.store.insert("transactions", {
          kind: "in", amount: amt, date: m.body.querySelector("#pay-d").value || K.fmtG(K.today()),
          cat: (K.store.project(v.projectId) || {}).category || "", projectId: v.projectId || "",
          desc: "پرداخت صورت‌حساب " + v.no, method: "کارت"
        });
      }
      m.close(); K.renderPage(); K.toast("پرداخت ثبت شد", "ok");
    };
  };

  function exportFinance() {
    const rows = [["تاریخ", "نوع", "شرح", "دسته", "دستهٔ بودجه", "پروژه", "روش", "مبلغ"]];
    K.store.col("transactions").forEach((x) => rows.push([
      K.fmtJ(K.fromKey(x.date), "long"), x.kind === "in" ? "درآمد" : "هزینه", x.desc || "",
      (K.store.cat(x.cat) || {}).name || "", x.bcat || "", (K.store.project(x.projectId) || {}).title || "", x.method || "", x.amount
    ]));
    const csv = "\ufeff" + rows.map((r) => r.map((x) => '"' + String(x).replace(/"/g, '""') + '"').join(",")).join("\r\n");
    K.dl("karyar-finance-" + K.fmtG(new Date()) + ".csv", csv, "text/csv;charset=utf-8");
    K.toast("خروجی CSV ساخته شد", "ok");
  }

  /* ======================= accounting: journal / P&L ====================== */

  /* Build one chronological journal of every money event. */
  function journal(range) {
    const d = K.store.data;
    const ev = [];
    (d.transactions || []).forEach((x) => ev.push({
      date: x.date, kind: x.kind, amount: x.amount, title: x.desc || "تراکنش",
      src: "تراکنش", ref: x.id, cat: x.bcat || (K.store.cat(x.cat) || {}).name || "", method: x.method || ""
    }));
    (d.invoices || []).forEach((v) => {
      if ((v.paid || 0) > 0) ev.push({ date: v.date, kind: "in", amount: v.paid, title: "دریافت صورت‌حساب " + v.no, src: "فاکتور", ref: v.id, cat: "فروش خدمات", method: "" });
      const rem = invRemain(v);
      if (rem > 0) ev.push({ date: v.due, kind: "due", amount: rem, title: "مطالبهٔ صورت‌حساب " + v.no, src: "فاکتور", ref: v.id, cat: "مطالبات", method: "" });
    });
    (d.installments || []).forEach((p) => {
      (p.paid || []).forEach((x) => ev.push({ date: x.paidAt || x.due, kind: "out", amount: x.amount, title: "قسط " + K.fa(x.n) + " — " + p.title, src: "اقساط", ref: p.id, cat: p.cat || "", method: "" }));
      const st = K.fin.instSchedule(p).filter((r) => !r.paidAt);
      st.forEach((r) => ev.push({ date: r.due, kind: "due", amount: r.amount, title: "قسط " + K.fa(r.n) + " — " + p.title, src: "اقساط", ref: p.id, cat: p.cat || "", method: "" }));
    });
    (d.recurring || []).forEach((r) => ev.push({ date: r.next, kind: "due", amount: r.amount, title: r.title, src: "دوره‌ای", ref: r.id, cat: r.cat || "", method: r.method || "" }));
    (d.subs || []).forEach((s) => { if ((s.status || "active") === "active") ev.push({ date: s.next, kind: "due", amount: s.price, title: "تمدید " + s.name, src: "اشتراک", ref: s.id, cat: s.cat || "", method: s.method || "" }); });
    return ev.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }
  K.fin.journal = journal;

  function ledgerView(body) {
    const ev = journal();
    const inc = K.sum(ev.filter((x) => x.kind === "in"), (x) => x.amount);
    const out = K.sum(ev.filter((x) => x.kind === "out"), (x) => x.amount);
    const due = K.sum(ev.filter((x) => x.kind === "due"), (x) => x.amount);
    const kd = { in: ["درآمد", "b-ok", "up"], out: ["هزینه", "b-dang", "down"], due: ["سررسید آینده", "b-warn", "clock"] };
    body.innerHTML = '<div class="kpis" style="margin-bottom:14px">' +
      U.kpi({ label: "مجموع ورودی", icon: "up", value: K.moneyShort(inc), k: "k-ok" }) +
      U.kpi({ label: "مجموع خروجی", icon: "down", value: K.moneyShort(out), k: "k-danger" }) +
      U.kpi({ label: "ماندهٔ نقدی", icon: "wallet", value: K.moneyShort(inc - out), k: inc - out >= 0 ? "k-ok" : "k-danger" }) +
      U.kpi({ label: "تعهدات آینده", icon: "clock", value: K.moneyShort(due), k: "k-warn", foot: '<span class="hint">' + K.fa(ev.filter((x) => x.kind === "due").length) + " مورد</span>" }) +
      "</div>" +
      U.card({
        title: "دفتر روزنامهٔ مالی", icon: "clipboard",
        actions: '<span class="hint">' + K.fa(ev.length) + " رکورد</span>",
        body: U.table([{ t: "تاریخ" }, { t: "نوع" }, { t: "شرح" }, { t: "منبع" }, { t: "دسته" }, { t: "روش" }, { t: "مبلغ", cls: "num" }],
          ev.slice(0, 300).map((x) => '<tr>' +
            U.td(K.fmtJ(K.fromKey(x.date), "mid")) +
            U.td('<span class="badge ' + kd[x.kind][1] + '">' + kd[x.kind][0] + "</span>") +
            U.td("<b>" + K.esc(x.title) + "</b>") +
            U.td('<span class="tag">' + K.esc(x.src) + "</span>") +
            U.td(K.esc(x.cat || "—")) +
            U.td(K.esc(x.method || "—")) +
            U.td('<b style="color:var(--' + (x.kind === "in" ? "ok" : x.kind === "out" ? "danger" : "warn") + ')">' + (x.kind === "in" ? "+" : x.kind === "out" ? "−" : "◷") + " " + K.money(x.amount) + "</b>", "num") + "</tr>"),
          { empty: "رکوردی برای نمایش نیست" })
      }) + "</div>";
  }

  function pnlView(body) {
    const ms = months(12);
    const txs = K.store.col("transactions");
    const inc = ms.map((m) => K.sum(txs.filter((x) => x.kind === "in" && mkey(x.date) === m.key), (x) => x.amount));
    const exp = ms.map((m) => K.sum(txs.filter((x) => x.kind === "out" && mkey(x.date) === m.key), (x) => x.amount));
    const profit = ms.map((m, i) => inc[i] - exp[i]);
    const cur = ms[ms.length - 1];
    const tInc = inc[inc.length - 1], tExp = exp[exp.length - 1];
    const margin = tInc ? Math.round(((tInc - tExp) / tInc) * 100) : 0;

    /* breakdown of the current month by budget category */
    const j = K.toJ(K.today());
    const thisM = j.jy + "/" + j.jm;
    const byBcat = {};
    txs.filter((x) => x.kind === "out" && mkey(x.date) === thisM).forEach((x) => { const k = x.bcat || "سایر"; byBcat[k] = (byBcat[k] || 0) + x.amount; });
    const expRows = Object.keys(byBcat).map((k) => ({ k: k, v: byBcat[k] })).sort((a, b) => b.v - a.v);

    const incByCat = {};
    txs.filter((x) => x.kind === "in" && mkey(x.date) === thisM).forEach((x) => { const k = (K.store.cat(x.cat) || {}).name || "سایر"; incByCat[k] = (incByCat[k] || 0) + x.amount; });
    const incRows = Object.keys(incByCat).map((k) => ({ k: k, v: incByCat[k] })).sort((a, b) => b.v - a.v);

    body.innerHTML = '<div class="kpis" style="margin-bottom:14px">' +
      U.kpi({ label: "درآمد " + cur.full, icon: "trend", value: K.moneyShort(tInc), k: "k-ok" }) +
      U.kpi({ label: "هزینه " + cur.full, icon: "percent", value: K.moneyShort(tExp), k: "k-danger" }) +
      U.kpi({ label: "سود عملیاتی", icon: "wallet", value: K.moneyShort(tInc - tExp), k: tInc - tExp >= 0 ? "k-ok" : "k-danger" }) +
      U.kpi({ label: "حاشیهٔ سود", icon: "activity", value: K.fa(margin) + "٪", k: margin >= 30 ? "k-ok" : margin > 0 ? "k-warn" : "k-danger" }) +
      "</div>" +
      U.card({ title: "سود و زیان ۱۲ ماه", icon: "trend", body: U.lineChart({ labels: ms.map((m) => m.label), height: 240, series: [{ name: "درآمد", color: "var(--ok)", points: inc }, { name: "هزینه", color: "var(--danger)", points: exp }, { name: "سود", color: "var(--brand)", points: profit }] }) }) +
      '<div class="grid2" style="margin-top:14px">' +
      U.card({
        title: "ترکیب هزینه‌های این ماه", icon: "pie",
        body: expRows.length ? '<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">' + U.donut({ data: expRows.map((r) => ({ label: r.k, value: r.v, color: K.colorFor(r.k) })), size: 146, thickness: 19 }) +
          '<div style="flex:1;min-width:130px">' + U.legend(expRows.map((r) => ({ label: r.k, color: K.colorFor(r.k), extra: K.moneyShort(r.v) }))) + "</div></div>" : '<p class="hint">هزینه‌ای ثبت نشده.</p>'
      }) +
      U.card({
        title: "ترکیب درآمد این ماه", icon: "award",
        body: incRows.length ? incRows.map((r) => '<div class="row" style="cursor:default"><i class="dot" style="background:var(--ok)"></i>' +
          '<div class="row-main"><div class="row-t">' + K.esc(r.k) + "</div>" + U.bar(K.pct(r.v, incRows[0].v), "var(--ok)") + "</div>" +
          '<b style="font-size:12px">' + K.moneyShort(r.v) + "</b></div>").join("") : '<p class="hint">درآمدی ثبت نشده.</p>'
      }) + "</div>" +
      '<div style="margin-top:14px">' + U.card({
        title: "صورت سود و زیان — " + cur.full, icon: "file",
        body: '<div class="tbl-wrap"><table class="tbl"><tbody>' +
          '<tr><td><b>درآمدها</b></td><td class="num"><b>' + K.money(tInc) + "</b></td></tr>" +
          incRows.map((r) => '<tr><td style="padding-inline-start:26px;color:var(--text-2)">' + K.esc(r.k) + '</td><td class="num" style="color:var(--text-2)">' + K.money(r.v) + "</td></tr>").join("") +
          '<tr><td><b>هزینه‌ها</b></td><td class="num"><b style="color:var(--danger)">− ' + K.money(tExp) + "</b></td></tr>" +
          expRows.map((r) => '<tr><td style="padding-inline-start:26px;color:var(--text-2)">' + K.esc(r.k) + '</td><td class="num" style="color:var(--text-2)">' + K.money(r.v) + "</td></tr>").join("") +
          '<tr style="background:var(--surface-2)"><td><b style="font-size:14px">سود / زیان خالص</b></td><td class="num"><b style="font-size:15px;color:' + (tInc - tExp >= 0 ? "var(--ok)" : "var(--danger)") + '">' + K.money(tInc - tExp) + "</b></td></tr>" +
          "</tbody></table></div>"
      }) + "</div>";
  }

  function cashView(body) {
    const ms = months(12);
    const txs = K.store.col("transactions");
    const inc = ms.map((m) => K.sum(txs.filter((x) => x.kind === "in" && mkey(x.date) === m.key), (x) => x.amount));
    const exp = ms.map((m) => K.sum(txs.filter((x) => x.kind === "out" && mkey(x.date) === m.key), (x) => x.amount));
    let run = 0;
    const bal = ms.map((m, i) => { run += inc[i] - exp[i]; return run; });
    const net = ms.map((m, i) => inc[i] - exp[i]);

    /* forward projection: next 6 months committed costs */
    const j = K.toJ(K.today());
    const proj = [];
    for (let i = 1; i <= 6; i++) {
      const d = new Date(K.today().getFullYear(), K.today().getMonth() + i, 1);
      const jj = K.toJ(d);
      let cost = 0;
      (K.store.col("recurring") || []).forEach((r) => { cost += K.fin.monthlyEq(r.amount, r.cycle); });
      (K.store.col("subs") || []).forEach((s) => { if ((s.status || "active") === "active") cost += K.fin.monthlyEq(s.price, s.cycle); });
      (K.store.col("installments") || []).forEach((p) => {
        const st = K.fin.instSchedule(p);
        st.forEach((r) => { if (!r.paidAt) { const x = K.toJ(K.fromKey(r.due)); if (x.jy === jj.jy && x.jm === jj.jm) cost += r.amount; } });
      });
      proj.push({ label: K.J_MONTHS_S[jj.jm - 1], value: Math.round(cost) });
    }
    const avgCost = proj.length ? K.sum(proj, (p) => p.value) / proj.length : 0;
    const avgNet = K.sum(net.slice(-3), (x) => x) / 3;

    body.innerHTML = '<div class="kpis" style="margin-bottom:14px">' +
      U.kpi({ label: "ماندهٔ تجمعی", icon: "wallet", value: K.moneyShort(bal[bal.length - 1] || 0), k: (bal[bal.length - 1] || 0) >= 0 ? "k-ok" : "k-danger" }) +
      U.kpi({ label: "میانگین جریان ماهانه", icon: "activity", value: K.moneyShort(avgNet), k: avgNet >= 0 ? "k-ok" : "k-danger", foot: '<span class="hint">۳ ماه اخیر</span>' }) +
      U.kpi({ label: "تعهد ثابت ماهانه", icon: "repeat", value: K.moneyShort(avgCost), k: "k-warn", foot: '<span class="hint">اجاره، قسط، اشتراک</span>' }) +
      U.kpi({ label: "نقطهٔ سربه‌سر ماهانه", icon: "target", value: K.moneyShort(avgCost), k: "k-info", foot: '<span class="hint">حداقل درآمد لازم</span>' }) +
      "</div>" +
      U.card({ title: "ماندهٔ تجمعی نقدی (۱۲ ماه)", icon: "trend", body: U.lineChart({ labels: ms.map((m) => m.label), height: 230, series: [{ name: "مانده", color: "var(--brand)", points: bal }] }) }) +
      '<div class="grid2" style="margin-top:14px">' +
      U.card({ title: "جریان خالص ماهانه", icon: "bars", body: U.barChart({ data: ms.map((m, i) => ({ label: m.label, value: Math.abs(net[i]), color: net[i] >= 0 ? "var(--ok)" : "var(--danger)" })), height: 180 }) }) +
      U.card({
        title: "پیش‌بینی تعهدات ۶ ماه آینده", icon: "clock",
        body: '<p class="hint" style="margin-bottom:10px">مبلغی که صرف‌نظر از فروش، هر ماه باید پرداخت شود.</p>' +
          U.barChart({ data: proj.map((p) => ({ label: p.label, value: p.value, color: "var(--warn)" })), height: 160 }) +
          '<div class="badge b-info" style="margin-top:12px;height:auto;padding:9px 11px;line-height:1.9">' + K.icon("info") +
          "<span>برای پوشش این تعهدات، ماهانه حداقل " + K.money(avgCost) + " درآمد لازم دارید.</span></div>"
      }) + "</div>";
  }

  function debtView(body) {
    const d = K.store.data;
    const unpaid = (d.invoices || []).filter(isOpen);
    const receivable = K.sum(unpaid, invRemain);
    const overdueR = K.sum(unpaid.filter((v) => K.daysLeft(v.due) < 0), invRemain);

    const insts = d.installments || [];
    let payable = 0, overdueP = 0;
    const instRows = [];
    insts.forEach((p) => {
      const st = K.fin.instSchedule(p).filter((r) => !r.paidAt);
      st.forEach((r) => {
        payable += r.amount;
        if (K.daysLeft(r.due) < 0) overdueP += r.amount;
        instRows.push({ title: p.title, n: r.n, due: r.due, amount: r.amount, creditor: p.creditor || "—", kind: "قسط" });
      });
    });
    (d.recurring || []).forEach((r) => {
      if (K.daysLeft(r.next) !== null && K.daysLeft(r.next) <= 45) {
        payable += r.amount;
        instRows.push({ title: r.title, n: 0, due: r.next, amount: r.amount, creditor: "—", kind: "دوره‌ای" });
      }
    });
    (d.subs || []).forEach((s) => {
      if ((s.status || "active") === "active" && K.daysLeft(s.next) !== null && K.daysLeft(s.next) <= 45) {
        payable += s.price;
        instRows.push({ title: s.name, n: 0, due: s.next, amount: s.price, creditor: s.provider || "—", kind: "اشتراک" });
      }
    });
    instRows.sort((a, b) => String(a.due).localeCompare(String(b.due)));

    body.innerHTML = '<div class="kpis" style="margin-bottom:14px">' +
      U.kpi({ label: "مطالبات (طلب از مشتری)", icon: "up", value: K.moneyShort(receivable), k: "k-ok", foot: '<span class="hint">' + K.fa(unpaid.length) + " فاکتور باز</span>" }) +
      U.kpi({ label: "معوق از مشتری", icon: "alert", value: K.moneyShort(overdueR), k: overdueR ? "k-danger" : "k-ok" }) +
      U.kpi({ label: "بدهی ۴۵ روز آینده", icon: "down", value: K.moneyShort(payable), k: "k-warn" }) +
      U.kpi({ label: "بدهی معوق", icon: "alert", value: K.moneyShort(overdueP), k: overdueP ? "k-danger" : "k-ok" }) +
      "</div>" +
      '<div class="grid2">' +
      U.card({
        title: "مطالبات از مشتریان", icon: "up",
        body: unpaid.length ? unpaid.map((v) => {
          const n = K.daysLeft(v.due);
          return '<div class="row" data-inv="' + v.id + '"><i class="dot" style="background:' + (n < 0 ? "var(--danger)" : n <= 7 ? "var(--warn)" : "var(--info)") + '"></i>' +
            '<div class="row-main"><div class="row-t">' + K.esc(v.no) + " — " + K.esc((K.store.contact(v.contactId) || {}).name || "—") + "</div>" +
            '<div class="row-s">سررسید ' + K.fmtJ(K.fromKey(v.due), "mid") + "</div></div>" +
            '<b style="font-size:12.5px;color:var(--danger)">' + K.money(invRemain(v)) + "</b>" +
            '<button class="btn btn-s btn-p" data-pay="' + v.id + '">دریافت</button></div>';
        }).join("") : '<p class="hint">مطالبه‌ای باز نیست.</p>'
      }) +
      U.card({
        title: "تعهدات پرداختنی (۴۵ روز آینده)", icon: "down",
        body: instRows.length ? instRows.map((r) => {
          const n = K.daysLeft(r.due);
          return '<div class="row" style="cursor:default"><i class="dot" style="background:' + (n < 0 ? "var(--danger)" : n <= 7 ? "var(--warn)" : "var(--info)") + '"></i>' +
            '<div class="row-main"><div class="row-t">' + K.esc(r.title) + (r.n ? " — قسط " + K.fa(r.n) : "") + '</div><div class="row-s">' + K.esc(r.kind) + " — " + K.fmtJ(K.fromKey(r.due), "mid") + "</div></div>" +
            '<b style="font-size:12.5px">' + K.money(r.amount) + '</b><span class="badge ' + K.deadlineLabel(r.due).c + '">' + K.esc(K.deadlineLabel(r.due).t) + "</span></div>";
        }).join("") : '<p class="hint">تعهدی در این بازه نیست.</p>'
      }) + "</div>" +
      '<div style="margin-top:14px">' + U.card({
        title: "تراز کلی", icon: "activity",
        body: '<div class="tbl-wrap"><table class="tbl"><tbody>' +
          '<tr><td>مطالبات از مشتریان</td><td class="num" style="color:var(--ok)">+ ' + K.money(receivable) + "</td></tr>" +
          '<tr><td>تعهدات پرداختنی</td><td class="num" style="color:var(--danger)">− ' + K.money(payable) + "</td></tr>" +
          '<tr style="background:var(--surface-2)"><td><b>تراز خالص</b></td><td class="num"><b style="color:' + (receivable - payable >= 0 ? "var(--ok)" : "var(--danger)") + '">' + K.money(receivable - payable) + "</b></td></tr>" +
          "</tbody></table></div>"
      }) + "</div>";

    body.addEventListener("click", (e) => {
      const pay = e.target.closest("[data-pay]"); if (pay) { e.stopPropagation(); K.finance.payInvoice(pay.dataset.pay); return; }
      const iv = e.target.closest("[data-inv]"); if (iv) K.finance.openInvoice(iv.dataset.inv);
    });
  }
})(window.K);
