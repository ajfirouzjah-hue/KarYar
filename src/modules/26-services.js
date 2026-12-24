/* ==========================================================================
   26 — Services & job intake (کافی‌نت، خدمات کامپیوتری و اداری)
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const S = { tab: "jobs", view: "board", q: "", status: "", svc: "" };
  const C = { q: "", cat: "" };

  const ST = {
    received: { t: "پذیرش شده", c: "#0b8ce8", i: "inbox", b: "b-info" },
    progress: { t: "در حال انجام", c: "#d98400", i: "clock", b: "b-warn" },
    ready: { t: "آمادهٔ تحویل", c: "#8b5cf6", i: "checkCircle", b: "b-brand" },
    delivered: { t: "تحویل شده", c: "#12a150", i: "check", b: "b-ok" },
    canceled: { t: "لغو شده", c: "#94a3b8", i: "x", b: "b-mute" }
  };
  const OPEN_ST = ["received", "progress", "ready"];
  const SVC_CATS = ["ثبت‌نام و خدمات دولتی", "چاپ و اسکن", "خدمات کامپیوتری", "تایپ و اداری", "طراحی و چاپ", "سایر"];
  const PRIO = { high: ["فوری", "b-dang", "up"], med: ["عادی", "b-mute", "dot"], low: ["بی‌عجله", "b-mute", "down"] };

  /* ------------------------------- helpers ------------------------------- */
  const jobTotal = (j) => Math.max(0, K.sum(j.items || [], (i) => (Number(i.qty) || 1) * (Number(i.price) || 0)) - (Number(j.discount) || 0));
  const jobRemain = (j) => Math.max(0, jobTotal(j) - (Number(j.paid) || 0));
  const jobItemsCount = (j) => K.sum(j.items || [], (i) => Number(i.qty) || 1);
  K.services = K.services || {};
  K.services.jobTotal = jobTotal;
  K.services.jobRemain = jobRemain;
  K.services.nextNo = function () {
    const jy = K.toJ(new Date()).jy;
    const n = K.store.col("jobs").filter((x) => String(x.no || "").indexOf(String(jy)) === 0).length + 1;
    return jy + "-" + String(n).padStart(3, "0");
  };
  K.services.ST = ST;

  K.pages.services = {
    render: function (root) {
      const jobs = K.store.col("jobs");
      const open = jobs.filter((j) => OPEN_ST.includes(j.status));
      const ready = jobs.filter((j) => j.status === "ready");
      const t = K.today();
      const j = K.toJ(t);
      const thisM = j.jy + "/" + j.jm;
      const inMonth = (d) => { if (!d) return false; const x = K.toJ(K.fromKey(d)); return x.jy + "/" + x.jm === thisM; };
      const revM = K.sum(jobs.filter((x) => inMonth(x.received)), jobTotal);
      const cashM = K.sum(jobs.filter((x) => inMonth(x.received)), (x) => Number(x.paid) || 0);
      const overdue = open.filter((x) => x.due && K.daysLeft(x.due) < 0);
      const debt = K.sum(open, jobRemain);
      const tabs = [["jobs", "پذیرش کار", "clipboard"], ["catalog", "خدمات و تعرفه", "list"], ["report", "گزارش و درآمد", "bars"]];

      root.innerHTML =
        '<div class="kpis" style="margin-bottom:14px">' +
        U.kpi({ label: "کارهای باز", icon: "clipboard", value: K.fa(open.length), k: "k-info", foot: '<span class="hint">' + K.fa(jobs.length) + " کار در کل</span>" }) +
        U.kpi({ label: "آمادهٔ تحویل", icon: "checkCircle", value: K.fa(ready.length), k: ready.length ? "k-violet" : "k-ok", foot: '<span class="hint">منتظر مشتری</span>' }) +
        U.kpi({ label: "عقب‌افتاده", icon: "alert", value: K.fa(overdue.length), k: overdue.length ? "k-danger" : "k-ok", foot: '<span class="hint">از وعدهٔ تحویل گذشته</span>' }) +
        U.kpi({ label: "درآمد این ماه", icon: "trend", value: K.moneyShort(revM), k: "k-ok", foot: '<span class="hint">نقد: ' + K.moneyShort(cashM) + "</span>" }) +
        U.kpi({ label: "ماندهٔ وصول‌نشده", icon: "wallet", value: K.moneyShort(debt), k: debt ? "k-warn" : "k-ok", foot: '<span class="hint">از کارهای باز</span>' }) +
        U.kpi({ label: "خدمات فعال", icon: "list", value: K.fa(K.store.col("services").filter((x) => x.active !== false).length), k: "k-info", foot: '<span class="hint">در تعرفه</span>' }) +
        "</div>" +
        U.toolbar(
          '<div class="tabs" id="svtabs">' + tabs.map((x) => '<button class="tab' + (S.tab === x[0] ? " on" : "") + '" data-t="' + x[0] + '">' + K.icon(x[2]) + " " + x[1] + "</button>").join("") + "</div>" +
          '<div class="sp"></div>' +
          '<button class="btn" id="sv-quick">' + K.icon("zap") + "پذیرش سریع</button>" +
          (S.tab === "catalog" ? '<button class="btn btn-p" id="sv-newsvc">' + K.icon("plus") + "خدمت جدید</button>"
            : '<button class="btn btn-p" id="sv-new">' + K.icon("plus") + "پذیرش کار جدید</button>")
        ) + '<div id="svbody"></div>';

      const body = root.querySelector("#svbody");
      if (S.tab === "jobs") jobsView(body, jobs);
      else if (S.tab === "catalog") catalogView(body);
      else reportView(body, jobs);

      root.querySelector("#svtabs").addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (b) { S.tab = b.dataset.t; K.renderPage(); } });
      root.querySelector("#sv-quick").onclick = () => K.services.quickIntake();
      const n1 = root.querySelector("#sv-new"); if (n1) n1.onclick = () => K.services.newJob();
      const n2 = root.querySelector("#sv-newsvc"); if (n2) n2.onclick = () => K.services.newService();
    }
  };

  /* ------------------------------ jobs view ------------------------------ */
  function filtered(jobs) {
    let list = jobs.slice();
    if (S.status) list = list.filter((x) => x.status === S.status);
    if (S.svc) list = list.filter((x) => (x.items || []).some((i) => i.sid === S.svc));
    if (S.q) { const q = S.q.toLowerCase(); list = list.filter((x) => JSON.stringify(x).toLowerCase().includes(q)); }
    return list;
  }

  function jobCard(j) {
    const st = ST[j.status] || ST.received;
    const dl = j.due ? K.deadlineLabel(j.due) : null;
    const rem = jobRemain(j);
    return '<div style="display:flex;align-items:center;gap:6px;margin-bottom:6px">' +
      '<span class="chip" style="background:' + K.hex2rgba(st.c, .14) + ";color:" + st.c + ';height:20px;font-size:10.5px;direction:ltr">' + K.esc(j.no) + "</span>" +
      '<div style="flex:1"></div>' +
      (dl && OPEN_ST.includes(j.status) ? '<span class="badge ' + dl.c + '" style="height:19px;font-size:10px">' + K.esc(dl.t) + "</span>" : "") +
      "</div>" +
      "<b>" + K.esc(j.title || "—") + "</b>" +
      '<div class="hint" style="margin-top:3px">' + K.icon("users") + " " + K.esc(j.customer || "—") + (j.phone ? " — " + K.esc(j.phone) : "") + "</div>" +
      (j.device ? '<div class="hint" style="margin-top:2px;direction:ltr;text-align:start">' + K.esc(j.device) + "</div>" : "") +
      '<div class="kb-meta">' +
      '<span class="hint">' + K.moneyShort(jobTotal(j)) + "</span>" +
      (rem > 0 ? '<span class="badge b-warn" style="height:19px">مانده ' + K.moneyShort(rem) + "</span>" : '<span class="badge b-ok" style="height:19px">تسویه</span>') +
      U.badge(PRIO[j.priority || "med"][0], PRIO[j.priority || "med"][1]) +
      '<span class="hint">' + K.fa(jobItemsCount(j)) + " قلم</span></div>";
  }

  function jobsView(body, jobs) {
    const list = filtered(jobs);
    const svcs = K.store.col("services");
    body.innerHTML = U.toolbar(
      '<div class="seg" id="svview"><button data-v="board" class="' + (S.view === "board" ? "on" : "") + '">' + K.icon("kanban") + " تخته</button>" +
      '<button data-v="list" class="' + (S.view === "list" ? "on" : "") + '">' + K.icon("list") + " فهرست</button></div>" +
      '<div class="search-box"><span>' + K.icon("search") + '</span><input class="inp" id="svq" value="' + K.attr(S.q) + '" placeholder="جست‌وجو در شمارهٔ رسید، مشتری، دستگاه…"></div>' +
      U.select({ id: "svstat", value: S.status, placeholder: "همهٔ وضعیت‌ها", options: Object.keys(ST).map((k) => ({ v: k, t: ST[k].t })) }) +
      U.select({ id: "svsvc", value: S.svc, placeholder: "همهٔ خدمات", options: svcs.map((x) => ({ v: x.id, t: x.name })) }) +
      '<div class="sp"></div><span class="chip b">' + K.fa(list.length) + " کار</span>" +
      '<span class="chip b">' + K.moneyShort(K.sum(list, jobTotal)) + "</span>"
    ) + '<div id="svlist"></div>';

    const host = body.querySelector("#svlist");
    if (S.view === "board") {
      U.kanban(host, {
        id: "jobkb",
        cols: ["received", "progress", "ready", "delivered"].map((k) => ({ id: k, name: ST[k].t, color: ST[k].c, items: list.filter((x) => x.status === k) })),
        card: jobCard, sumOf: jobTotal,
        onMove: (id, status) => {
          const patch = { status: status };
          if (status === "delivered") patch.delivered = K.fmtG(K.today());
          K.store.update("jobs", id, patch);
          K.renderPage();
          if (status === "ready") K.toast("آمادهٔ تحویل شد — می‌توانید به مشتری اطلاع دهید", "ok");
        },
        onCard: (id) => K.services.open(id),
        onAdd: (status) => K.services.newJob({ status: status })
      });
    } else {
      host.innerHTML = U.table([{ t: "رسید" }, { t: "عنوان" }, { t: "مشتری" }, { t: "دستگاه" }, { t: "اقلام" }, { t: "مبلغ", cls: "num" }, { t: "مانده", cls: "num" }, { t: "وعده" }, { t: "وضعیت" }, { t: "" }],
        list.map((j) => {
          const dl = j.due ? K.deadlineLabel(j.due) : null;
          return '<tr data-j="' + j.id + '">' +
            U.td('<b style="direction:ltr;display:inline-block">' + K.esc(j.no) + "</b>") +
            U.td(K.esc(j.title || "—")) +
            U.td("<b>" + K.esc(j.customer || "—") + '</b><div class="row-s">' + K.esc(j.phone || "") + "</div>") +
            U.td(K.esc(j.device || "—")) +
            U.td(K.fa(jobItemsCount(j))) +
            U.td(K.money(jobTotal(j)), "num") +
            U.td(jobRemain(j) ? '<b style="color:var(--danger)">' + K.money(jobRemain(j)) + "</b>" : '<span style="color:var(--ok)">تسویه</span>', "num") +
            U.td(j.due ? K.fmtJ(K.fromKey(j.due), "mid") + (dl ? ' <span class="badge ' + dl.c + '" style="height:19px">' + K.esc(dl.t) + "</span>" : "") : "—") +
            U.td('<span class="badge ' + ST[j.status].b + '">' + ST[j.status].t + "</span>") +
            U.td('<button class="btn btn-g btn-ico btn-s" data-print="' + j.id + '">' + K.icon("print") + "</button>") + "</tr>";
        }), { empty: "کاری ثبت نشده — با «پذیرش کار جدید» شروع کنید", emptyIcon: "clipboard" });
    }

    body.querySelector("#svview").addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b) { S.view = b.dataset.v; K.renderPage(); } });
    const q = body.querySelector("#svq");
    q.addEventListener("input", K.debounce(() => { S.q = q.value; K.renderPage(); setTimeout(() => { const n = K.$("#svq"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 10); }, 300));
    body.querySelector("#svstat").onchange = (e) => { S.status = e.target.value; K.renderPage(); };
    body.querySelector("#svsvc").onchange = (e) => { S.svc = e.target.value; K.renderPage(); };
    host.addEventListener("click", (e) => {
      const pr = e.target.closest("[data-print]"); if (pr) { e.stopPropagation(); K.services.printReceipt(pr.dataset.print); return; }
      const r = e.target.closest("[data-j]"); if (r) K.services.open(r.dataset.j);
    });
  }

  /* ------------------------------ catalog -------------------------------- */
  function catalogView(body) {
    let list = K.store.col("services").slice();
    if (C.cat) list = list.filter((x) => x.cat === C.cat);
    if (C.q) list = list.filter((x) => (x.name + " " + (x.note || "")).toLowerCase().includes(C.q.toLowerCase()));
    const cats = K.uniq(K.store.col("services").map((x) => x.cat || "سایر"));
    const used = {};
    K.store.col("jobs").forEach((j) => (j.items || []).forEach((i) => { used[i.name] = (used[i.name] || 0) + (Number(i.qty) || 1); }));

    body.innerHTML = U.toolbar(
      '<div class="search-box"><span>' + K.icon("search") + '</span><input class="inp" id="cq" value="' + K.attr(C.q) + '" placeholder="جست‌وجوی خدمت…"></div>' +
      U.select({ id: "ccat", value: C.cat, placeholder: "همهٔ دسته‌ها", options: cats.map((c) => ({ v: c, t: c })) }) +
      '<div class="sp"></div><span class="chip b">' + K.fa(list.length) + " خدمت</span>"
    ) + '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(272px,1fr));gap:12px">' +
      (list.length ? list.map((s) => '<div class="card pad" data-sv="' + s.id + '" style="cursor:pointer;' + (s.active === false ? "opacity:.55" : "") + '">' +
        '<div style="display:flex;gap:9px;align-items:flex-start">' +
        '<span style="color:var(--brand);flex:none">' + K.icon("list") + "</span>" +
        '<div style="flex:1;min-width:0"><b style="display:block;line-height:1.7">' + K.esc(s.name) + '</b><div class="hint">' + K.esc(s.cat || "سایر") + "</div></div>" +
        (s.active === false ? '<span class="badge b-mute">غیرفعال</span>' : "") + "</div>" +
        '<div style="display:flex;align-items:baseline;gap:8px;margin-top:10px"><b style="font-size:16px">' + K.money(s.price) + "</b>" +
        (s.mins ? '<span class="hint">~' + K.fa(s.mins) + " دقیقه</span>" : "") + "</div>" +
        (s.note ? '<p class="hint" style="margin-top:6px">' + K.esc(s.note) + "</p>" : "") +
        '<div style="display:flex;align-items:center;gap:6px;margin-top:10px"><span class="tag">' + K.fa(used[s.name] || 0) + " بار انجام شده</span>" +
        '<div style="flex:1"></div><button class="btn btn-s" data-order="' + s.id + '">' + K.icon("plus") + "پذیرش</button>" +
        '<button class="btn btn-s btn-g" data-del="' + s.id + '">' + K.icon("trash") + "</button></div></div>").join("")
        : '<div class="card">' + U.empty("list", "خدمتی ثبت نشده") + "</div>") + "</div>";

    const q = body.querySelector("#cq");
    q.addEventListener("input", K.debounce(() => { C.q = q.value; K.renderPage(); setTimeout(() => { const n = K.$("#cq"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 10); }, 300));
    body.querySelector("#ccat").onchange = (e) => { C.cat = e.target.value; K.renderPage(); };
    body.addEventListener("click", (e) => {
      const or = e.target.closest("[data-order]"); if (or) { e.stopPropagation(); const s = K.store.get("services", or.dataset.order); K.services.newJob({ items: [{ sid: s.id, name: s.name, qty: 1, price: s.price }] }); return; }
      const dl = e.target.closest("[data-del]"); if (dl) { e.stopPropagation(); K.confirm({ body: "این خدمت از تعرفه حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("services", dl.dataset.del); K.renderPage(); } }); return; }
      const r = e.target.closest("[data-sv]"); if (r) K.services.newService({ id: r.dataset.sv });
    });
  }

  /* ------------------------------- report -------------------------------- */
  function reportView(body, jobs) {
    const bySvc = {};
    jobs.forEach((j) => (j.items || []).forEach((i) => {
      const k = i.name || "سایر";
      bySvc[k] = bySvc[k] || { n: 0, v: 0 };
      bySvc[k].n += Number(i.qty) || 1;
      bySvc[k].v += (Number(i.qty) || 1) * (Number(i.price) || 0);
    }));
    const svcRows = Object.keys(bySvc).map((k) => ({ k: k, n: bySvc[k].n, v: bySvc[k].v })).sort((a, b) => b.v - a.v);

    const byCat = {};
    K.store.col("services").forEach((s) => { byCat[s.cat || "سایر"] = byCat[s.cat || "سایر"] || { n: 0, v: 0 }; });
    jobs.forEach((j) => (j.items || []).forEach((i) => {
      const sv = K.store.col("services").find((x) => x.id === i.sid) || {};
      const k = sv.cat || "سایر";
      byCat[k] = byCat[k] || { n: 0, v: 0 };
      byCat[k].n += Number(i.qty) || 1;
      byCat[k].v += (Number(i.qty) || 1) * (Number(i.price) || 0);
    }));
    const catData = Object.keys(byCat).filter((k) => byCat[k].v > 0).map((k) => ({ label: k, value: Math.round(byCat[k].v), color: K.colorFor(k) })).sort((a, b) => b.value - a.value);

    const ms = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(K.today().getFullYear(), K.today().getMonth() - i, 1);
      const j = K.toJ(d);
      ms.push({ key: j.jy + "/" + j.jm, label: K.J_MONTHS_S[j.jm - 1] });
    }
    const series = ms.map((m) => K.sum(jobs.filter((j) => { const x = K.toJ(K.fromKey(j.received)); return x.jy + "/" + x.jm === m.key; }), jobTotal));

    const byCust = {};
    jobs.forEach((j) => { const k = j.customer || "—"; byCust[k] = (byCust[k] || 0) + jobTotal(j); });
    const topCust = Object.keys(byCust).map((k) => ({ k: k, v: byCust[k] })).sort((a, b) => b.v - a.v).slice(0, 6);

    const delivered = jobs.filter((j) => j.status === "delivered" && j.received && j.delivered);
    const avgDays = delivered.length ? (K.sum(delivered, (j) => Math.max(0, (K.fromKey(j.delivered) - K.fromKey(j.received)) / 86400000)) / delivered.length).toFixed(1) : "—";

    body.innerHTML =
      '<div class="kpis" style="margin-bottom:14px">' +
      U.kpi({ label: "درآمد کل خدمات", icon: "wallet", value: K.moneyShort(K.sum(jobs, jobTotal)), k: "k-ok" }) +
      U.kpi({ label: "وصول‌شده", icon: "checkCircle", value: K.moneyShort(K.sum(jobs, (j) => Number(j.paid) || 0)), k: "k-ok" }) +
      U.kpi({ label: "مانده", icon: "alert", value: K.moneyShort(K.sum(jobs, jobRemain)), k: "k-warn" }) +
      U.kpi({ label: "میانگین زمان تحویل", icon: "clock", value: avgDays === "—" ? "—" : K.fa(avgDays) + " روز", k: "k-info" }) +
      U.kpi({ label: "کارهای انجام‌شده", icon: "check", value: K.fa(jobs.filter((j) => j.status === "delivered").length), k: "k-violet" }) +
      "</div>" +
      U.card({ title: "درآمد ۶ ماه اخیر", icon: "trend", body: U.lineChart({ labels: ms.map((m) => m.label), height: 210, series: [{ name: "درآمد خدمات", color: "var(--ok)", points: series }] }) }) +
      '<div class="grid2" style="margin-top:14px">' +
      U.card({
        title: "پرسودترین خدمات", icon: "award",
        body: svcRows.length ? svcRows.slice(0, 10).map((r, i) => '<div class="row" style="cursor:default"><b style="width:20px;color:var(--text-3)">' + K.fa(i + 1) + "</b>" +
          '<div class="row-main"><div class="row-t">' + K.esc(r.k) + "</div>" + U.bar(K.pct(r.v, svcRows[0].v), "var(--ok)") + "</div>" +
          '<div style="text-align:end"><b style="font-size:12.5px">' + K.moneyShort(r.v) + '</b><div class="hint">' + K.fa(r.n) + " بار</div></div></div>").join("") : '<p class="hint">داده‌ای نیست.</p>'
      }) +
      U.card({
        title: "سهم دسته‌بندی‌ها", icon: "pie",
        body: catData.length ? '<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">' + U.donut({ data: catData, size: 148, thickness: 19 }) +
          '<div style="flex:1;min-width:130px">' + U.legend(catData.map((c) => ({ label: c.label, color: c.color, extra: K.moneyShort(c.value) }))) + "</div></div>"
          : '<p class="hint">داده‌ای نیست.</p>'
      }) +
      "</div>" +
      '<div style="margin-top:14px">' + U.card({
        title: "مشتریان پرخرج", icon: "users",
        body: topCust.length ? U.table([{ t: "مشتری" }, { t: "تعداد کار" }, { t: "مبلغ کل", cls: "num" }],
          topCust.map((c) => '<tr>' + U.td("<b>" + K.esc(c.k) + "</b>") +
            U.td(K.fa(K.store.col("jobs").filter((j) => (j.customer || "—") === c.k).length)) +
            U.td(K.money(c.v), "num") + "</tr>")) : '<p class="hint">داده‌ای نیست.</p>'
      }) + "</div>";
  }

  /* ------------------------------- job detail ---------------------------- */
  K.services.open = function (id) {
    const j = K.store.get("jobs", id); if (!j) return;
    const st = ST[j.status] || ST.received;
    const total = jobTotal(j), rem = jobRemain(j);
    const dl = j.due ? K.deadlineLabel(j.due) : null;
    const cust = j.contactId ? K.store.contact(j.contactId) : null;

    const m = K.modal({
      title: (j.no ? j.no + " — " : "") + (j.title || "کار"), icon: "clipboard", wide: true,
      head: '<span class="badge ' + st.b + '">' + st.t + "</span>" + (dl && OPEN_ST.includes(j.status) ? '<span class="badge ' + dl.c + '">' + K.esc(dl.t) + "</span>" : ""),
      body:
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">' +
        Object.keys(ST).map((k) => '<button class="btn btn-s' + (j.status === k ? " btn-p" : "") + '" data-st="' + k + '" style="' + (j.status === k ? "" : "color:" + ST[k].c) + '">' + K.icon(ST[k].i) + ST[k].t + "</button>").join("") +
        "</div>" +
        '<div class="grid4" style="margin-bottom:14px">' +
        '<div class="kpi" style="padding:11px"><div class="kpi-top">' + K.ico("wallet") + "مبلغ کل</div><div class=\"kpi-val\" style=\"font-size:19px\">" + K.moneyShort(total) + "</div></div>" +
        '<div class="kpi" style="padding:11px"><div class="kpi-top">' + K.ico("checkCircle") + "دریافت‌شده</div><div class=\"kpi-val\" style=\"font-size:19px;color:var(--ok)\">" + K.moneyShort(j.paid || 0) + "</div></div>" +
        '<div class="kpi" style="padding:11px"><div class="kpi-top">' + K.ico("alert") + "مانده</div><div class=\"kpi-val\" style=\"font-size:19px;color:" + (rem ? "var(--danger)" : "var(--ok)") + '">' + K.moneyShort(rem) + "</div></div>" +
        '<div class="kpi" style="padding:11px"><div class="kpi-top">' + K.ico("clipboard") + "اقلام</div><div class=\"kpi-val\" style=\"font-size:19px\">" + K.fa(jobItemsCount(j)) + "</div></div>" +
        "</div>" +
        '<div class="grid2">' +
        "<div>" +
        U.card({
          title: "اقلام و خدمات", icon: "list",
          actions: '<button class="btn btn-s btn-g" id="jd-additem">' + K.icon("plus") + "افزودن</button>",
          body: '<div id="jd-items">' + ((j.items || []).length ? (j.items || []).map((it, i) =>
            '<div style="display:flex;align-items:center;gap:8px;padding:7px 3px;border-bottom:1px solid var(--line-2);font-size:13px">' +
            '<span style="width:20px;color:var(--text-3)">' + K.fa(i + 1) + "</span>" +
            '<b style="flex:1">' + K.esc(it.name) + "</b>" +
            '<span class="hint">' + K.fa(it.qty || 1) + " × " + K.money(it.price) + "</span>" +
            '<b>' + K.money((it.qty || 1) * (it.price || 0)) + "</b>" +
            '<button class="btn btn-g btn-ico btn-s" data-rmitem="' + i + '">' + K.icon("x") + "</button></div>").join("")
            : '<p class="hint">قلمی ثبت نشده.</p>') + "</div>" +
            '<div style="display:flex;justify-content:space-between;padding:9px 3px 0;border-top:1px solid var(--line)"><b>جمع</b><b>' + K.money(total) + "</b></div>"
        }) +
        '<div style="margin-top:12px">' + U.card({
          title: "مشخصات کار", icon: "info",
          body: (j.device ? '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">دستگاه / مورد</div><div class="row-t" style="direction:ltr;text-align:start">' + K.esc(j.device) + "</div></div></div>" : "") +
            (j.serial ? '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">سریال / کد</div><div class="row-t" style="direction:ltr;text-align:start">' + K.esc(j.serial) + "</div></div></div>" : "") +
            (j.issue ? '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">شرح مشکل / درخواست</div><div class="row-t" style="font-weight:500;white-space:pre-wrap">' + K.esc(j.issue) + "</div></div></div>" : "") +
            (j.techNote ? '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">یادداشت فنی</div><div class="row-t" style="font-weight:500;white-space:pre-wrap">' + K.esc(j.techNote) + "</div></div></div>" : "") +
            '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">پذیرش</div><div class="row-t">' + K.fmtJ(K.fromKey(j.received), "long") + "</div></div></div>" +
            '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">وعدهٔ تحویل</div><div class="row-t">' + (j.due ? K.fmtJ(K.fromKey(j.due), "long") : "—") + "</div></div></div>" +
            (j.delivered ? '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">تحویل شد</div><div class="row-t">' + K.fmtJ(K.fromKey(j.delivered), "long") + "</div></div></div>" : "") +
            (j.warranty ? '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">گارانتی تا</div><div class="row-t">' + K.fmtJ(K.fromKey(j.warranty), "long") + ' <span class="badge ' + K.deadlineLabel(j.warranty).c + '">' + K.esc(K.deadlineLabel(j.warranty).t) + "</span></div></div></div>" : "")
        }) + "</div>" +
        "</div>" +
        "<div>" +
        U.card({
          title: "مشتری", icon: "users",
          body: '<div class="row" style="cursor:default">' + U.avatar(j.customer || "?") +
            '<div class="row-main"><div class="row-t">' + K.esc(j.customer || "—") + '</div><div class="row-s" style="direction:ltr;text-align:start">' + K.esc(j.phone || "") + "</div></div>" +
            (cust ? '<button class="btn btn-s" data-gocust="' + cust.id + '">' + K.icon("chevronL") + "</button>" : "") + "</div>" +
            (j.phone ? '<a class="btn btn-block" href="tel:' + K.attr(K.en(j.phone)) + '" style="margin-top:8px">' + K.icon("call") + "تماس</a>" : "")
        }) +
        ((j.pays || []).length ? '<div style="margin-top:12px">' + U.card({
          title: "تاریخچهٔ پرداخت", icon: "wallet",
          body: (j.pays || []).map((p) => '<div class="row" style="cursor:default"><i class="dot" style="background:var(--ok)"></i>' +
            '<div class="row-main"><div class="row-t">' + K.money(p.amount) + '</div><div class="row-s">' + K.fmtJ(K.fromKey(p.date), "mid") + " — " + K.esc(p.method || "") + "</div></div></div>").join("")
        }) + "</div>" : "") +
        "</div></div>",
      foot: '<button class="btn" id="jd-print">' + K.icon("print") + "چاپ رسید</button>" +
        (rem > 0 ? '<button class="btn btn-p" id="jd-pay">' + K.icon("checkCircle") + "ثبت پرداخت</button>" : "") +
        '<button class="btn btn-g" id="jd-edit">' + K.icon("edit") + "ویرایش</button>" +
        '<button class="btn btn-g" id="jd-sms">' + K.icon("message") + "متن اطلاع‌رسانی</button>" +
        '<div class="sp"></div><button class="btn btn-d btn-g" id="jd-del">' + K.icon("trash") + '</button><button class="btn" data-close>بستن</button>',
      after: (mm) => {
        mm.body.addEventListener("click", (e) => {
          const s = e.target.closest("[data-st]");
          if (s) {
            const patch = { status: s.dataset.st };
            if (s.dataset.st === "delivered" && !j.delivered) patch.delivered = K.fmtG(K.today());
            K.store.update("jobs", id, patch); mm.close(); K.services.open(id);
            return;
          }
          const rm = e.target.closest("[data-rmitem]");
          if (rm) { const items = (j.items || []).slice(); items.splice(+rm.dataset.rmitem, 1); K.store.update("jobs", id, { items: items }); mm.close(); K.services.open(id); return; }
          const gc = e.target.closest("[data-gocust]"); if (gc) { mm.close(); K.go("crm"); setTimeout(() => K.crm.open(gc.dataset.gocust), 120); }
        });
        mm.body.querySelector("#jd-additem").onclick = () => { mm.close(); K.services.addItems(id); };
        mm.foot.querySelector("#jd-print").onclick = () => K.services.printReceipt(id);
        mm.foot.querySelector("#jd-edit").onclick = () => { mm.close(); K.services.newJob({ id: id }); };
        mm.foot.querySelector("#jd-del").onclick = async () => {
          if (await K.confirm({ body: "این کار حذف شود؟", danger: true, ok: "حذف" })) { K.store.remove("jobs", id); mm.close(); K.renderPage(); K.renderNav(); }
        };
        const pay = mm.foot.querySelector("#jd-pay"); if (pay) pay.onclick = () => { mm.close(); K.services.payJob(id); };
        mm.foot.querySelector("#jd-sms").onclick = () => {
          const txt = K.services.smsText(j);
          K.modal({
            title: "متن اطلاع‌رسانی به مشتری", icon: "message", slim: true,
            body: '<textarea class="inp" id="sms-t" style="min-height:150px;line-height:2">' + K.esc(txt) + "</textarea>",
            foot: '<div class="sp"></div><button class="btn" data-close>بستن</button><button class="btn btn-p" id="sms-cp">' + K.icon("copy") + "کپی متن</button>"
          }).foot.querySelector("#sms-cp").onclick = () => K.copy(txt);
        };
      }
    });
  };

  K.services.smsText = function (j) {
    const p = K.store.profile();
    const shop = p.brand || p.name || "فروشگاه";
    if (j.status === "ready") return j.customer + " عزیز، سفارش شما با شمارهٔ " + j.no + " آمادهٔ تحویل است.\n" + (jobRemain(j) > 0 ? "مبلغ قابل پرداخت: " + K.money(jobRemain(j)) + "\n" : "") + (j.warranty ? "گارانتی تا " + K.fmtJ(K.fromKey(j.warranty), "long") + "\n" : "") + shop;
    if (j.status === "progress") return j.customer + " عزیز، سفارش شما با شمارهٔ " + j.no + " در حال انجام است.\nزمان تقریبی تحویل: " + (j.due ? K.fmtJ(K.fromKey(j.due), "long") : "—") + "\n" + shop;
    if (j.status === "delivered") return j.customer + " عزیز، سفارش " + j.no + " تحویل داده شد. از اعتماد شما سپاسگزاریم.\n" + (j.warranty ? "گارانتی تا " + K.fmtJ(K.fromKey(j.warranty), "long") : "") + "\n" + shop;
    return j.customer + " عزیز، سفارش شما با شمارهٔ " + j.no + " ثبت شد.\nمبلغ: " + K.money(jobTotal(j)) + "\n" + shop;
  };

  /* ------------------------------- receipt ------------------------------- */
  K.services.receiptDoc = function (j) {
    const p = K.store.profile();
    const total = jobTotal(j), rem = jobRemain(j);
    return '<div class="inv-doc" style="color:var(--text);background:var(--surface)">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:18px;border-bottom:2.5px solid var(--brand);padding-bottom:14px">' +
      '<div><div style="display:flex;align-items:center;gap:10px"><div class="side-mark" style="width:40px;height:40px;font-size:19px">' + K.esc((p.brand || p.name || "ک").slice(0, 1)) + "</div>" +
      "<div><b style=\"font-size:16px\">" + K.esc(p.brand || p.name || "—") + "</b>" +
      '<div class="hint">' + K.esc(p.title || "خدمات کامپیوتری و اداری") + "</div></div></div>" +
      '<div class="hint" style="margin-top:8px;line-height:1.95">' + (p.phone ? K.esc(p.phone) + "<br>" : "") + (p.city ? K.esc(p.city) : "") + "</div></div>" +
      '<div style="text-align:end"><h2 style="font-size:20px">رسید پذیرش کار</h2>' +
      '<div class="hint" style="line-height:2">شمارهٔ رسید: <b style="direction:ltr;display:inline-block;font-size:14px">' + K.esc(j.no) + "</b><br>" +
      "تاریخ پذیرش: " + K.fmtJ(K.fromKey(j.received), "long") + "<br>" +
      "وعدهٔ تحویل: " + (j.due ? K.fmtJ(K.fromKey(j.due), "long") : "—") + "</div></div></div>" +

      '<div style="display:flex;gap:26px;margin-top:14px;flex-wrap:wrap">' +
      "<div><div class=\"hint\">مشتری</div><b>" + K.esc(j.customer || "—") + "</b>" +
      (j.phone ? '<div class="hint" style="direction:ltr;text-align:start">' + K.esc(j.phone) + "</div>" : "") + "</div>" +
      (j.device ? "<div><div class=\"hint\">دستگاه / مورد</div><b>" + K.esc(j.device) + "</b>" + (j.serial ? '<div class="hint" style="direction:ltr;text-align:start">' + K.esc(j.serial) + "</div>" : "") + "</div>" : "") +
      "</div>" +

      (j.issue ? '<div style="margin-top:12px;padding:10px 12px;background:rgba(127,127,127,.08);border-radius:9px"><div class="hint">شرح درخواست / مشکل</div><div style="font-size:12.5px;line-height:1.95;white-space:pre-wrap">' + K.esc(j.issue) + "</div></div>" : "") +

      '<table><thead><tr><th style="width:34px">#</th><th>شرح خدمت</th><th style="width:60px">تعداد</th><th style="width:140px">قیمت واحد</th><th style="width:150px">جمع</th></tr></thead><tbody>' +
      (j.items || []).map((it, i) => "<tr><td>" + K.fa(i + 1) + "</td><td>" + K.esc(it.name) + "</td><td>" + K.fa(it.qty || 1) + "</td><td>" + K.money(it.price) + "</td><td><b>" + K.money((it.qty || 1) * (it.price || 0)) + "</b></td></tr>").join("") +
      "</tbody></table>" +

      '<div style="display:flex;justify-content:flex-start;margin-top:12px"><div style="min-width:290px;margin-inline-start:auto">' +
      (j.discount ? '<div style="display:flex;justify-content:space-between;padding:4px 0;color:#c0392b"><span>تخفیف</span><b>− ' + K.money(j.discount) + "</b></div>" : "") +
      '<div style="display:flex;justify-content:space-between;padding:8px 0;border-top:2px solid var(--brand);font-size:15px"><b>مبلغ کل</b><b>' + K.money(total) + "</b></div>" +
      '<div style="display:flex;justify-content:space-between;padding:4px 0;color:#0a7d3c"><span>دریافت‌شده</span><b>' + K.money(j.paid || 0) + "</b></div>" +
      (rem > 0 ? '<div style="display:flex;justify-content:space-between;padding:6px 0;border-top:1px dashed #ccc;color:#c0392b"><b>مانده</b><b>' + K.money(rem) + "</b></div>" : '<div style="text-align:center;margin-top:6px;color:#0a7d3c;font-weight:700">تسویه شده ✓</div>') +
      "</div></div>" +

      (j.warranty ? '<div style="margin-top:14px;padding:9px 12px;border:1px dashed #c8ccd4;border-radius:9px;font-size:12.5px"><b>گارانتی:</b> تا ' + K.fmtJ(K.fromKey(j.warranty), "long") + " — فقط در صورت عدم دستکاری دستگاه.</div>" : "") +

      '<div style="margin-top:22px;padding-top:11px;border-top:1px solid rgba(127,127,127,.25);display:flex;justify-content:space-between;align-items:flex-end">' +
      '<div class="hint" style="line-height:1.9">این رسید با نرم‌افزار کاریار صادر شده است.<br>برای پیگیری، شمارهٔ رسید را همراه داشته باشید.</div>' +
      '<div style="text-align:center;min-width:140px"><div class="hint">مهر و امضا</div><div style="height:40px"></div></div>' +
      "</div></div>";
  };

  K.services.printReceipt = function (id) {
    const j = K.store.get("jobs", id); if (!j) return;
    U.printNode(K.services.receiptDoc(j), "رسید " + j.no);
  };

  /* ------------------------------ payments ------------------------------- */
  K.services.payJob = function (id) {
    const j = K.store.get("jobs", id); if (!j) return;
    const rem = jobRemain(j);
    const m = K.modal({
      title: "ثبت پرداخت — " + j.no, icon: "checkCircle", slim: true,
      body: '<div class="field" style="margin-bottom:10px"><label>مبلغ (تومان)</label><input class="inp" id="jp-a" type="number" value="' + rem + '" style="direction:ltr;text-align:end"></div>' +
        '<div class="field" style="margin-bottom:10px"><label>تاریخ</label><input class="inp" id="jp-d" type="date" value="' + K.fmtG(K.today()) + '" style="direction:ltr"></div>' +
        '<div class="field" style="margin-bottom:10px"><label>روش</label>' + U.select({ id: "jp-m", value: "کارت", options: ["کارت", "نقدی", "انتقال بانکی", "درگاه آنلاین"].map((x) => ({ v: x, t: x })) }) + "</div>" +
        '<label style="display:flex;gap:9px;align-items:center"><input type="checkbox" id="jp-tx" checked><span>ثبت به‌عنوان درآمد در بخش مالی</span></label>',
      foot: '<div class="sp"></div><button class="btn" data-close>انصراف</button><button class="btn btn-p" id="jp-ok">ثبت</button>'
    });
    m.foot.querySelector("#jp-ok").onclick = () => {
      const amount = Number(m.body.querySelector("#jp-a").value) || 0;
      const date = m.body.querySelector("#jp-d").value || K.fmtG(K.today());
      const method = m.body.querySelector("#jp-m").value;
      if (amount <= 0) { K.toast("مبلغ را وارد کنید", "err"); return; }
      const pays = (j.pays || []).concat([{ amount: amount, date: date, method: method }]);
      K.store.update("jobs", id, { paid: (Number(j.paid) || 0) + amount, pays: pays });
      if (m.body.querySelector("#jp-tx").checked) {
        K.store.insert("transactions", { kind: "in", amount: amount, date: date, cat: "", bcat: "", projectId: "", desc: "خدمات — " + (j.title || j.no), method: method });
      }
      m.close(); K.renderPage(); K.renderNav(); K.toast("پرداخت ثبت شد", "ok");
    };
  };

  /* -------------------------------- forms -------------------------------- */
  K.services.quickIntake = function () {
    const svcs = K.store.col("services").filter((s) => s.active !== false);
    const m = K.modal({
      title: "پذیرش سریع", icon: "zap", wide: true,
      body: '<p class="hint" style="margin-bottom:12px">خدمت را انتخاب کنید، نام و شمارهٔ مشتری را بنویسید و ثبت کنید. بقیهٔ جزئیات بعداً قابل تکمیل است.</p>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:7px;max-height:270px;overflow-y:auto;margin-bottom:14px">' +
        svcs.map((s) => '<button class="btn btn-s" data-pick="' + s.id + '" style="justify-content:space-between;height:auto;padding:9px 11px;text-align:start">' +
          "<span>" + K.esc(s.name) + '</span><b style="font-size:11px;color:var(--text-3)">' + K.moneyShort(s.price) + "</b></button>").join("") + "</div>" +
        '<div id="qi-sel" class="hint" style="margin-bottom:12px">موردی انتخاب نشده.</div>' +
        '<div class="grid2">' +
        U.field({ label: "نام مشتری", control: '<input class="inp" id="qi-name" placeholder="مثلاً: آقای محمدی">' }) +
        U.field({ label: "شمارهٔ تماس", control: '<input class="inp" id="qi-phone" style="direction:ltr;text-align:end" placeholder="۰۹۱۲…">' }) +
        "</div>",
      foot: '<div class="sp"></div><button class="btn" data-close>انصراف</button><button class="btn btn-p" id="qi-ok">ثبت پذیرش</button>'
    });
    const picked = [];
    const sel = m.body.querySelector("#qi-sel");
    const draw = () => {
      sel.innerHTML = picked.length
        ? picked.map((p, i) => '<span class="tag" style="margin-inline-end:5px">' + K.esc(p.name) + ' <b data-un="' + i + '" style="cursor:pointer;color:var(--danger)">×</b></span>').join("")
        : "موردی انتخاب نشده.";
    };
    m.body.addEventListener("click", (e) => {
      const p = e.target.closest("[data-pick]");
      if (p) { const s = K.store.get("services", p.dataset.pick); picked.push({ sid: s.id, name: s.name, qty: 1, price: s.price }); draw(); return; }
      const un = e.target.closest("[data-un]");
      if (un) { picked.splice(+un.dataset.un, 1); draw(); }
    });
    m.foot.querySelector("#qi-ok").onclick = () => {
      if (!picked.length) { K.toast("حداقل یک خدمت انتخاب کنید", "err"); return; }
      const name = m.body.querySelector("#qi-name").value.trim() || "مشتری گذری";
      const phone = m.body.querySelector("#qi-phone").value.trim();
      const j = K.store.insert("jobs", {
        no: K.services.nextNo(), title: picked.map((p) => p.name).join(" + ").slice(0, 60), customer: name, phone: phone,
        contactId: "", items: picked, device: "", serial: "", issue: "", status: "received", priority: "med",
        received: K.fmtG(K.today()), due: K.fmtG(K.today()), delivered: "", total: 0, paid: 0, warranty: "", techNote: ""
      });
      m.close(); K.renderPage(); K.renderNav();
      K.toast("پذیرش شد — رسید " + j.no, "ok");
      setTimeout(() => K.services.printReceipt(j.id), 350);
    };
  };

  K.services.addItems = function (jobId) {
    const svcs = K.store.col("services").filter((s) => s.active !== false);
    const m = K.modal({
      title: "افزودن خدمت به کار", icon: "plus", wide: true,
      body: '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:7px;max-height:340px;overflow-y:auto">' +
        svcs.map((s) => '<button class="btn btn-s" data-add="' + s.id + '" style="justify-content:space-between;height:auto;padding:9px 11px;text-align:start">' +
          "<span>" + K.esc(s.name) + '</span><b style="font-size:11px;color:var(--text-3)">' + K.moneyShort(s.price) + "</b></button>").join("") + "</div>",
      foot: '<div class="sp"></div><button class="btn" data-close>بستن</button>'
    });
    m.body.addEventListener("click", (e) => {
      const b = e.target.closest("[data-add]"); if (!b) return;
      const s = K.store.get("services", b.dataset.add);
      const j = K.store.get("jobs", jobId);
      K.store.update("jobs", jobId, { items: (j.items || []).concat([{ sid: s.id, name: s.name, qty: 1, price: s.price }]) });
      K.toast("«" + s.name + "» افزوده شد", "ok");
    });
    m.bg.addEventListener("click", (e) => { if (e.target === m.bg) { K.services.open(jobId); } });
    m.foot.querySelector("[data-close]").onclick = () => { m.close(); K.services.open(jobId); };
  };

  K.services.newJob = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("jobs", pre.id) : null;
    const j = edit || pre;
    const items = (j.items && j.items.length ? K.clone(j.items) : (pre.items || [{ sid: "", name: "", qty: 1, price: "" }]));
    let rows = items;
    const svcs = K.store.col("services");
    const contacts = K.store.col("contacts");

    const rowHtml = (it, i) =>
      '<div style="display:flex;gap:6px;margin-bottom:6px;align-items:center" data-row="' + i + '">' +
      '<input class="inp" data-in="' + i + '" value="' + K.attr(it.name) + '" placeholder="شرح خدمت" style="flex:1;min-width:120px">' +
      '<input class="inp" data-iq="' + i + '" type="number" min="1" value="' + (it.qty || 1) + '" style="width:62px;direction:ltr;text-align:end" title="تعداد">' +
      '<input class="inp" data-ip="' + i + '" type="number" min="0" step="1000" value="' + (it.price || "") + '" style="width:130px;direction:ltr;text-align:end" placeholder="قیمت">' +
      '<b style="width:104px;text-align:end;font-size:12.5px" data-isum="' + i + '">' + K.money((it.qty || 1) * (it.price || 0)) + "</b>" +
      '<button type="button" class="btn btn-g btn-ico btn-s" data-idel="' + i + '">' + K.icon("x") + "</button></div>";

    const m = U.formModal({
      title: edit ? "ویرایش کار — " + (j.no || "") : "پذیرش کار جدید", icon: "clipboard", wide: true, ok: edit ? "ذخیره" : "ثبت پذیرش",
      body: '<div class="grid2">' +
        U.field({ label: "عنوان کار", req: true, control: '<input class="inp" data-name="title" value="' + K.attr(j.title || "") + '" placeholder="مثلاً: نصب ویندوز + آفیس" autofocus>' }) +
        U.field({ label: "شمارهٔ رسید", control: '<input class="inp" id="jj-no" value="' + K.attr(j.no || K.services.nextNo()) + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "نام مشتری", control: '<input class="inp" id="jj-name" list="jj-cust" value="' + K.attr(j.customer || "") + '" placeholder="نام یا «مشتری گذری»"><datalist id="jj-cust">' + contacts.map((c) => '<option value="' + K.attr(c.name) + '">').join("") + "</datalist>" }) +
        U.field({ label: "شمارهٔ تماس", control: '<input class="inp" data-name="phone" value="' + K.attr(j.phone || "") + '" style="direction:ltr;text-align:end" placeholder="۰۹۱۲…">' }) +
        U.field({ label: "دستگاه / مورد", control: '<input class="inp" data-name="device" value="' + K.attr(j.device || "") + '" placeholder="لپ‌تاپ، فلش، پرینتر…">' }) +
        U.field({ label: "سریال / کد دستگاه", control: '<input class="inp" data-name="serial" value="' + K.attr(j.serial || "") + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "وضعیت", control: U.select({ data: 'data-name="status"', value: j.status || "received", options: Object.keys(ST).map((k) => ({ v: k, t: ST[k].t })) }) }) +
        U.field({ label: "اولویت", control: U.select({ data: 'data-name="priority"', value: j.priority || "med", options: Object.keys(PRIO).map((k) => ({ v: k, t: PRIO[k][0] })) }) }) +
        U.dateField({ id: "jj-rec", label: "تاریخ پذیرش", value: j.received || K.fmtG(K.today()) }) +
        U.dateField({ id: "jj-due", label: "وعدهٔ تحویل", value: j.due || K.fmtG(K.today()) }) +
        U.dateField({ id: "jj-war", label: "گارانتی تا (اختیاری)", value: j.warranty || "" }) +
        U.field({ label: "تخفیف (تومان)", control: '<input class="inp" data-name="discount" type="number" value="' + (j.discount || "") + '" style="direction:ltr;text-align:end">' }) +
        '<div class="span2">' + U.field({ label: "شرح مشکل / درخواست مشتری", control: '<textarea class="inp" data-name="issue" style="min-height:70px">' + K.esc(j.issue || "") + "</textarea>" }) + "</div>" +
        '<div class="span2">' + U.field({ label: "یادداشت فنی", control: '<textarea class="inp" data-name="techNote" style="min-height:60px">' + K.esc(j.techNote || "") + "</textarea>" }) + "</div>" +
        '<div class="span2"><div class="field"><label>اقلام و خدمات</label>' +
        '<div style="display:flex;gap:6px;margin-bottom:8px;flex-wrap:wrap">' +
        svcs.slice(0, 8).map((s) => '<button type="button" class="tag" data-quick="' + s.id + '">+ ' + K.esc(s.name) + "</button>").join("") + "</div>" +
        '<div id="jj-items">' + rows.map(rowHtml).join("") + "</div>" +
        '<div style="display:flex;gap:7px;margin-top:6px"><button type="button" class="btn btn-s" id="jj-addrow">' + K.icon("plus") + "ردیف خالی</button>" +
        '<div style="flex:1"></div><div class="hint" style="align-self:center">جمع اقلام: <b id="jj-total">—</b></div></div></div></div>' +
        "</div>",
      after: (mm) => {
        U.bindDates(mm.body);
        const host = mm.body.querySelector("#jj-items");
        const readRows = () => {
          rows.forEach((it, i) => {
            const n = host.querySelector('[data-in="' + i + '"]'), q = host.querySelector('[data-iq="' + i + '"]'), p = host.querySelector('[data-ip="' + i + '"]');
            if (n) it.name = n.value;
            if (q) it.qty = Number(q.value) || 1;
            if (p) it.price = Number(p.value) || 0;
          });
        };
        const totals = () => {
          readRows();
          rows.forEach((it, i) => { const s = host.querySelector('[data-isum="' + i + '"]'); if (s) s.textContent = K.money((it.qty || 0) * (it.price || 0)); });
          const disc = Number(mm.body.querySelector('[data-name="discount"]').value) || 0;
          const sum = K.sum(rows, (it) => (it.qty || 0) * (it.price || 0));
          mm.body.querySelector("#jj-total").textContent = K.money(Math.max(0, sum - disc));
        };
        host.addEventListener("input", totals);
        mm.body.querySelector('[data-name="discount"]').addEventListener("input", totals);
        host.addEventListener("click", (e) => {
          const d = e.target.closest("[data-idel]");
          if (d) { readRows(); rows.splice(+d.dataset.idel, 1); if (!rows.length) rows.push({ sid: "", name: "", qty: 1, price: "" }); host.innerHTML = rows.map(rowHtml).join(""); totals(); }
        });
        mm.body.querySelector("#jj-addrow").onclick = () => { readRows(); rows.push({ sid: "", name: "", qty: 1, price: "" }); host.innerHTML = rows.map(rowHtml).join(""); totals(); };
        mm.body.addEventListener("click", (e) => {
          const q = e.target.closest("[data-quick]"); if (!q) return;
          readRows();
          const s = K.store.get("services", q.dataset.quick);
          rows.push({ sid: s.id, name: s.name, qty: 1, price: s.price });
          host.innerHTML = rows.map(rowHtml).join(""); totals();
        });
        mm.body.__read = readRows;
        totals();
      },
      onSubmit: (fd, mm) => {
        if (mm.body.__read) mm.body.__read();
        const clean = rows.filter((r) => r.name);
        if (!clean.length) { K.toast("حداقل یک خدمت لازم است", "err"); return false; }
        fd.no = mm.body.querySelector("#jj-no").value.trim() || K.services.nextNo();
        fd.customer = mm.body.querySelector("#jj-name").value.trim() || "مشتری گذری";
        fd.items = clean;
        fd.discount = Number(fd.discount) || 0;
        fd.received = U.dateValue("jj-rec"); fd.due = U.dateValue("jj-due"); fd.warranty = U.dateValue("jj-war");
        const c = K.store.col("contacts").find((x) => x.name === fd.customer);
        if (c) fd.contactId = c.id;
        fd.total = jobTotal(fd);
        if (edit) K.store.update("jobs", edit.id, fd);
        else K.store.insert("jobs", Object.assign({ paid: 0, pays: [] }, fd));
        K.toast(edit ? "کار به‌روزرسانی شد" : "پذیرش ثبت شد", "ok");
        K.renderPage(); K.renderNav();
      }
    });
    if (edit) {
      m.foot.insertAdjacentHTML("afterbegin", '<button class="btn btn-g" id="jj-receipt">' + K.icon("print") + "رسید</button>");
      m.foot.querySelector("#jj-receipt").onclick = () => K.services.printReceipt(edit.id);
    }
  };

  K.services.newService = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("services", pre.id) : null;
    const s = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش خدمت" : "خدمت جدید", icon: "list", ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        '<div class="span2">' + U.field({ label: "نام خدمت", req: true, control: '<input class="inp" data-name="name" value="' + K.attr(s.name || "") + '" placeholder="مثلاً: نصب ویندوز و درایور" autofocus>' }) + "</div>" +
        U.field({ label: "دسته‌بندی", control: '<input class="inp" data-name="cat" list="svc-cats" value="' + K.attr(s.cat || "خدمات کامپیوتری") + '"><datalist id="svc-cats">' + SVC_CATS.map((c) => '<option value="' + K.attr(c) + '">').join("") + "</datalist>" }) +
        U.field({ label: "تعرفه (تومان)", req: true, control: '<input class="inp" data-name="price" type="number" value="' + (s.price || "") + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "زمان تقریبی (دقیقه)", control: '<input class="inp" data-name="mins" type="number" value="' + (s.mins || "") + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "وضعیت", control: U.select({ data: 'data-name="active"', value: String(s.active !== false), options: [{ v: "true", t: "فعال" }, { v: "false", t: "غیرفعال" }] }) }) +
        '<div class="span2">' + U.field({ label: "توضیح", control: '<input class="inp" data-name="note" value="' + K.attr(s.note || "") + '">' }) + "</div>" +
        "</div>",
      onSubmit: (fd) => {
        if (!fd.name) { K.toast("نام خدمت لازم است", "err"); return false; }
        fd.price = Number(fd.price) || 0; fd.mins = Number(fd.mins) || 0; fd.active = fd.active === "true";
        if (edit) K.store.update("services", edit.id, fd); else K.store.insert("services", fd);
        K.toast("ذخیره شد", "ok"); K.renderPage();
      }
    });
  };
})(window.K);
