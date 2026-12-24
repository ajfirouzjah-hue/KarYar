/* ==========================================================================
   14 — CRM: contacts, companies, deals pipeline, interactions
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const CR = { tab: "contacts", q: "", tag: "" };
  const DEAL_STAGES = ["تماس اولیه", "نیازسنجی", "ارسال پیشنهاد", "مذاکره", "برنده", "از دست رفته"];

  K.pages.crm = {
    render: function (root) {
      const d = K.store.data;
      const tabs = [["contacts", "مخاطبین", "users"], ["companies", "شرکت‌ها", "briefcase"], ["deals", "قیف فروش", "target"], ["follow", "پیگیری‌ها", "bell"]];
      root.innerHTML = U.toolbar(
        '<div class="tabs" id="ctabs">' + tabs.map((t) => '<button class="tab' + (CR.tab === t[0] ? " on" : "") + '" data-t="' + t[0] + '">' + K.icon(t[2]) + " " + t[1] + "</button>").join("") + "</div>" +
        '<div class="sp"></div>' +
        '<div class="search-box"><span>' + K.icon("search") + '</span><input class="inp" id="cq" value="' + K.attr(CR.q) + '" placeholder="جست‌وجو…"></div>' +
        '<button class="btn" id="c-export">' + K.icon("download") + "خروجی CSV</button>" +
        '<button class="btn btn-p" id="c-new">' + K.icon("plus") + (CR.tab === "companies" ? "شرکت جدید" : CR.tab === "deals" ? "سرنخ جدید" : "مخاطب جدید") + "</button>"
      ) + '<div id="cbody"></div>';

      const body = root.querySelector("#cbody");
      if (CR.tab === "contacts") renderContacts(body);
      else if (CR.tab === "companies") renderCompanies(body);
      else if (CR.tab === "deals") renderDeals(body);
      else renderFollow(body);

      root.querySelector("#ctabs").addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (b) { CR.tab = b.dataset.t; K.renderPage(); } });
      const qi = root.querySelector("#cq");
      qi.addEventListener("input", K.debounce(() => { CR.q = qi.value; K.renderPage(); setTimeout(() => { const n = K.$("#cq"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 10); }, 300));
      root.querySelector("#c-new").onclick = () => CR.tab === "companies" ? K.crm.newCompany() : CR.tab === "deals" ? K.crm.newDeal() : K.crm.newContact();
      root.querySelector("#c-export").onclick = () => exportCSV();
    }
  };

  function match(o) {
    if (!CR.q) return true;
    const q = CR.q.toLowerCase();
    return JSON.stringify(o).toLowerCase().includes(q);
  }

  function renderContacts(body) {
    const list = K.store.col("contacts").filter(match);
    body.innerHTML = '<div class="kpis" style="margin-bottom:14px">' +
      U.kpi({ label: "کل مخاطبین", icon: "users", value: K.fa(K.store.col("contacts").length) }) +
      U.kpi({ label: "مشتری فعال", icon: "briefcase", value: K.fa(K.store.col("contacts").filter((c) => (c.tags || []).includes("مشتری")).length), k: "k-ok" }) +
      U.kpi({ label: "شاگرد", icon: "cap", value: K.fa(K.store.col("students").length), k: "k-info" }) +
      U.kpi({ label: "ارزش قیف فروش", icon: "target", value: K.moneyShort(K.sum(K.store.col("deals").filter((x) => x.stage !== "از دست رفته" && x.stage !== "برنده"), (x) => x.value)), k: "k-violet" }) +
      "</div>" +
      U.table([{ t: "نام" }, { t: "نقش" }, { t: "شرکت" }, { t: "تماس" }, { t: "برچسب" }, { t: "آخرین تعامل" }, { t: "" }],
        list.map((c) => {
          const co = K.store.get("companies", c.companyId);
          const ints = K.store.col("interactions").filter((i) => i.contactId === c.id).sort((a, b) => String(b.at).localeCompare(String(a.at)));
          return '<tr data-c="' + c.id + '">' +
            U.td('<div style="display:flex;align-items:center;gap:9px">' + U.avatar(c.name, "s") + "<b>" + K.esc(c.name) + "</b></div>") +
            U.td(K.esc(c.role || "—")) +
            U.td(co ? K.esc(co.name) : '<span class="hint">—</span>') +
            U.td('<span style="direction:ltr;display:inline-block;font-size:12px">' + K.esc(c.phone || c.email || "—") + "</span>") +
            U.td((c.tags || []).map((t) => '<span class="tag">' + K.esc(t) + "</span>").join(" ") || '<span class="hint">—</span>') +
            U.td(ints.length ? K.ago(ints[0].at) : '<span class="hint">—</span>') +
            U.td('<button class="btn btn-g btn-ico btn-s" data-del="' + c.id + '">' + K.icon("trash") + "</button>") +
            "</tr>";
        }), { empty: "مخاطبی یافت نشد", emptyIcon: "users" });
    body.addEventListener("click", (e) => {
      const del = e.target.closest("[data-del]");
      if (del) { e.stopPropagation(); K.confirm({ body: "این مخاطب حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("contacts", del.dataset.del); K.renderPage(); } }); return; }
      const r = e.target.closest("[data-c]"); if (r) K.crm.open(r.dataset.c);
    });
  }

  function renderCompanies(body) {
    const list = K.store.col("companies").filter(match);
    body.innerHTML = U.table([{ t: "شرکت" }, { t: "حوزهٔ فعالیت" }, { t: "تماس" }, { t: "پروژه‌ها" }, { t: "ارزش پروژه‌ها", cls: "num" }, { t: "" }],
      list.map((c) => {
        const projs = K.store.col("projects").filter((p) => p.companyId === c.id);
        const people = K.store.col("contacts").filter((p) => p.companyId === c.id);
        return '<tr data-co="' + c.id + '">' +
          U.td('<b>' + K.esc(c.name) + '</b><div class="row-s">' + K.fa(people.length) + " مخاطب</div>") +
          U.td(K.esc(c.field || "—")) +
          U.td('<span style="direction:ltr;font-size:12px">' + K.esc(c.phone || c.site || "—") + "</span>") +
          U.td(K.fa(projs.length)) +
          U.td(K.money(K.sum(projs, (p) => p.price)), "num") +
          U.td('<button class="btn btn-g btn-ico btn-s" data-del="' + c.id + '">' + K.icon("trash") + "</button>") +
          "</tr>";
      }), { empty: "شرکتی ثبت نشده", emptyIcon: "briefcase" });
    body.addEventListener("click", (e) => {
      const del = e.target.closest("[data-del]");
      if (del) { e.stopPropagation(); K.confirm({ body: "این شرکت حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("companies", del.dataset.del); K.renderPage(); } }); return; }
      const r = e.target.closest("[data-co]"); if (r) K.crm.openCompany(r.dataset.co);
    });
  }

  function renderDeals(body) {
    const list = K.store.col("deals").filter(match);
    const open = list.filter((x) => x.stage !== "برنده" && x.stage !== "از دست رفته");
    body.innerHTML = '<div class="kpis" style="margin-bottom:14px">' +
      U.kpi({ label: "سرنخ‌های باز", icon: "target", value: K.fa(open.length) }) +
      U.kpi({ label: "ارزش بالقوه", icon: "wallet", value: K.moneyShort(K.sum(open, (x) => x.value)), k: "k-info" }) +
      U.kpi({ label: "وزن‌دار (احتمال)", icon: "percent", value: K.moneyShort(K.sum(open, (x) => (x.value * (x.prob || 0)) / 100)), k: "k-ok" }) +
      U.kpi({ label: "برنده‌شده", icon: "award", value: K.moneyShort(K.sum(list.filter((x) => x.stage === "برنده"), (x) => x.value)), k: "k-violet" }) +
      "</div>" + '<div id="dkb"></div>';
    U.kanban(body.querySelector("#dkb"), {
      id: "dkb2",
      fit: true,
      cols: DEAL_STAGES.map((s, i) => ({
        id: s, name: s,
        n: i < DEAL_STAGES.length - 2 ? "مرحله " + K.fa(i + 1) : "",        color: s === "برنده" ? "#12a150" : s === "از دست رفته" ? "#e5484d" : K.colorFor(s),
        items: list.filter((x) => x.stage === s)
      })),
      card: (x) => {
        const c = K.store.contact(x.contactId);
        return '<b>' + K.esc(x.title) + "</b>" +
          '<div class="hint" style="margin-top:2px">' + K.moneyShort(x.value) + " تومان" + (c ? " — " + K.esc(c.name) : "") + "</div>" +
          '<div style="margin-top:6px">' + U.bar(x.prob || 0, "var(--ok)") + '</div>' +
          '<div class="kb-meta"><span class="hint">' + K.fa(x.prob || 0) + "٪ احتمال</span>" +
          (x.next ? '<span class="badge ' + K.deadlineLabel(x.next).c + '" style="height:20px">پیگیری ' + K.esc(K.fmtJ(K.fromKey(x.next), "mid")) + "</span>" : "") + "</div>";
      },
      sumOf: (x) => x.value,
      onMove: (id, stage) => { K.store.update("deals", id, { stage: stage, prob: stage === "برنده" ? 100 : stage === "از دست رفته" ? 0 : (K.store.get("deals", id).prob || 50) }); K.renderPage(); },
      onCard: (id) => K.crm.newDeal({ id: id }),
      onAdd: (stage) => K.crm.newDeal({ stage: stage })
    });
  }

  function renderFollow(body) {
    const deals = K.store.col("deals").filter((x) => x.next && x.stage !== "برنده" && x.stage !== "از دست رفته")
      .sort((a, b) => String(a.next).localeCompare(String(b.next)));
    const cold = K.store.col("contacts").filter((c) => {
      const ints = K.store.col("interactions").filter((i) => i.contactId === c.id).sort((a, b) => String(b.at).localeCompare(String(a.at)));
      return !ints.length || K.daysLeft(ints[0].at) < -21;
    });
    body.innerHTML = '<div class="grid2">' +
      U.card({
        title: "پیگیری سرنخ‌ها", icon: "target",
        body: deals.length ? deals.map((x) => {
          const n = K.daysLeft(x.next);
          return '<div class="row" data-deal="' + x.id + '"><i class="dot" style="background:' + (n < 0 ? "var(--danger)" : n <= 3 ? "var(--warn)" : "var(--brand)") + '"></i>' +
            '<div class="row-main"><div class="row-t">' + K.esc(x.title) + '</div><div class="row-s">' + K.esc((K.store.contact(x.contactId) || {}).name || "—") + " — " + K.money(x.value) + "</div></div>" +
            '<span class="badge ' + K.deadlineLabel(x.next).c + '">' + K.esc(K.deadlineLabel(x.next).t) + "</span></div>";
        }).join("") : '<p class="hint">سرنخی برای پیگیری نیست.</p>'
      }) +
      U.card({
        title: "مخاطبین سرد (بیش از ۳ هفته)", icon: "bell",
        body: cold.length ? cold.slice(0, 12).map((c) => '<div class="row" data-c="' + c.id + '">' + U.avatar(c.name, "s") +
          '<div class="row-main"><div class="row-t">' + K.esc(c.name) + '</div><div class="row-s">' + K.esc(c.role || "") + "</div></div>" +
          '<button class="btn btn-s" data-log="' + c.id + '">' + K.icon("plus") + "تعامل</button></div>").join("") : '<p class="hint">همه به‌روز هستند.</p>'
      }) +
      "</div>";
    body.addEventListener("click", (e) => {
      const lg = e.target.closest("[data-log]"); if (lg) { K.crm.newInteraction(lg.dataset.log); return; }
      const dl = e.target.closest("[data-deal]"); if (dl) { K.crm.newDeal({ id: dl.dataset.deal }); return; }
      const c = e.target.closest("[data-c]"); if (c) K.crm.open(c.dataset.c);
    });
  }

  /* ---------------------------- contact detail --------------------------- */
  K.crm = K.crm || {};
  K.crm.open = function (id) {
    const c = K.store.get("contacts", id); if (!c) return;
    const co = K.store.get("companies", c.companyId);
    const ints = K.store.col("interactions").filter((i) => i.contactId === id).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    const projs = K.store.col("projects").filter((p) => p.clientId === id);
    const invs = K.store.col("invoices").filter((v) => v.contactId === id);
    const deals = K.store.col("deals").filter((x) => x.contactId === id);
    const total = K.sum(projs, (p) => p.price), paid = K.sum(projs, (p) => p.paid);
    /* --- نمای ۳۶۰: هر چیزی که به این آدم وصل است --- */
    const jobs = K.store.col("jobs").filter((j) => j.contactId === id);
    const jobOpen = jobs.filter((j) => j.status !== "delivered" && j.status !== "canceled").length;
    const openInv = invs.filter((v) => K.fin.isOpen(v));
    const openSum = K.sum(openInv, (v) => K.fin.invRemain(v));
    const lastInt = ints[0] ? ints[0].at : "";
    const idle = lastInt ? Math.max(0, Math.round((Date.now() - new Date(lastInt).getTime()) / 86400000)) : null;
    /* نشان پشتیبانی — برای منقضی عدد منفی نمایش داده نشود */
    const supBadge = (p) => {
      if (!p.supportUntil || !K.support) return "";
      const st = K.support.status(p);
      return '<span class="badge ' + st.cls + '">' + (st.state === "expired" ? "منقضی" : K.fa(st.days) + " روز") + "</span>";
    };

    const m = K.modal({
      title: c.name, icon: "users", wide: true,
      head: (c.tags || []).map((t) => '<span class="tag">' + K.esc(t) + "</span>").join(""),
      body:
        '<div style="display:flex;gap:12px;align-items:center;margin-bottom:14px;flex-wrap:wrap">' +
        U.avatar(c.name, "l") +
        "<div><div style='font-weight:700'>" + K.esc(c.role || "—") + "</div>" +
        '<div class="hint">' + K.esc(co ? co.name : "بدون شرکت") + "</div></div>" +
        '<div style="flex:1"></div>' +
        (c.phone ? '<a class="btn btn-s" href="tel:' + K.attr(K.en(c.phone)) + '">' + K.icon("call") + K.esc(c.phone) + "</a>" : "") +
        (c.email ? '<a class="btn btn-s" href="mailto:' + K.attr(c.email) + '">' + K.icon("mail") + "ایمیل</a>" : "") +
        '<button class="btn btn-s" id="ct-edit">' + K.icon("edit") + "ویرایش</button>" +
        '<button class="btn btn-s btn-d" id="ct-del">' + K.icon("trash") + "</button></div>" +

        '<div class="grid4" style="margin-bottom:14px">' +
        '<div class="kpi" style="padding:11px"><div class="kpi-top">' + K.ico("kanban") + "پروژه‌ها</div><div class='kpi-val' style='font-size:19px'>" + K.fa(projs.length) + "</div>" +
        '<div class="hint">ارزش ' + K.moneyShort(total) + "</div></div>" +
        '<div class="kpi" style="padding:11px"><div class="kpi-top">' + K.ico("wallet") + "دریافت‌شده</div><div class='kpi-val' style='font-size:19px'>" + K.moneyShort(paid) + "</div>" +
        '<div class="hint">' + (total ? K.fa(Math.round((paid / total) * 100)) + "٪ از کل" : "—") + "</div></div>" +
        '<div class="kpi" style="padding:11px"><div class="kpi-top">' + K.ico("percent") + "مانده حساب</div><div class='kpi-val' style='font-size:19px'>" + K.moneyShort(openSum) + "</div>" +
        '<div class="hint">' + K.fa(openInv.length) + " فاکتور باز</div></div>" +
        '<div class="kpi" style="padding:11px"><div class="kpi-top">' + K.ico("message") + "آخرین تعامل</div><div class='kpi-val' style='font-size:19px'>" +
        (idle === null ? "—" : K.fa(idle)) + (idle === null ? "" : '<small style="font-size:11px"> روز پیش</small>') + "</div>" +
        '<div class="hint">' + K.fa(ints.length) + " تعامل · " + K.fa(jobOpen) + " کار باز</div></div>" +
        "</div>" +

        '<div class="grid2">' +
        "<div>" + U.card({
          title: "تاریخچهٔ تعامل", icon: "message",
          actions: '<button class="btn btn-s btn-g" id="ct-log">' + K.icon("plus") + "ثبت تعامل</button>",
          body: ints.length ? '<div class="tl">' + ints.map((i) => '<div class="tl-i ' + (i.kind === "جلسه" ? "" : i.kind === "تماس" ? "warn" : "ok") + '">' +
            '<div class="row-t">' + K.esc(i.kind) + '</div><div class="row-s">' + K.fmtJ(new Date(i.at), "long") + " — " + K.fmtT(new Date(i.at)) + "</div>" +
            '<p style="font-size:12.5px;margin-top:4px;line-height:1.95;white-space:pre-wrap">' + K.esc(i.note || "") + "</p>" +
            '<button class="btn btn-g btn-ico btn-s" data-di="' + i.id + '" style="margin-top:2px">' + K.icon("trash") + "</button></div>").join("") + "</div>"
            : '<p class="hint">تعاملی ثبت نشده.</p>'
        }) + "</div>" +
        "<div>" +
        (projs.length ? U.card({ title: "پروژه‌ها", icon: "kanban", body: projs.map((p) => '<div class="row" data-p="' + p.id + '"><i class="dot" style="background:' + ((K.store.cat(p.category) || {}).color || "var(--brand)") + '"></i><div class="row-main"><div class="row-t">' + K.esc(p.title) + '</div><div class="row-s">' + K.esc((K.store.stage(p.stage) || {}).name || "") +
          (p.supportUntil && K.support ? " · پشتیبانی " + K.support.status(p).label : "") + "</div></div>" + U.bar(p.progress || 0) +
          supBadge(p) + "</div>").join("") }) : "") +
        (jobs.length ? '<div style="margin-top:12px">' + U.card({
          title: "پذیرش کارها", icon: "clipboard",
          actions: '<span class="chip b">' + K.fa(jobOpen) + " باز</span>",
          body: jobs.slice(0, 6).map((j) => '<div class="row" data-jb="' + j.id + '">' +
            '<span style="color:var(--info)">' + K.icon("clipboard") + "</span>" +
            '<div class="row-main"><div class="row-t">' + K.esc(j.title) + "</div>" +
            '<div class="row-s">' + K.esc(j.no || "") + " · " + K.money(K.sum(j.items || [], (i) => (i.q || 1) * (i.p || 0))) +
            (j.due ? " · تحویل " + K.fmtJ(K.fromKey(j.due), "md") : "") + "</div></div>" +
            '<span class="badge ' + (j.status === "delivered" ? "b-ok" : j.status === "ready" ? "b-warn" : "b-info") + '">' +
            (j.status === "delivered" ? "تحویل" : j.status === "ready" ? "آماده" : j.status === "progress" ? "در حال کار" : "دریافت") + "</span></div>").join("")
        }) + "</div>" : "") +
        (deals.length ? '<div style="margin-top:12px">' + U.card({ title: "سرنخ‌ها", icon: "target", body: deals.map((x) => '<div class="row" data-dl="' + x.id + '"><div class="row-main"><div class="row-t">' + K.esc(x.title) + '</div><div class="row-s">' + K.esc(x.stage) + " — " + K.money(x.value) + "</div></div></div>").join("") }) + "</div>" : "") +
        (invs.length ? '<div style="margin-top:12px">' + U.card({ title: "صورت‌حساب‌ها", icon: "wallet", body: invs.map((v) => '<div class="row" data-iv="' + v.id + '"><div class="row-main"><div class="row-t">' + K.esc(v.no) + '</div><div class="row-s">' + K.money(K.sum(v.items || [], (i) => (i.q || 1) * (i.p || 0))) + "</div></div>" +
          '<span class="badge ' + (v.status === "paid" ? "b-ok" : v.status === "partial" ? "b-warn" : "b-dang") + '">' + (v.status === "paid" ? "تسویه" : v.status === "partial" ? "جزئی" : "باز") + "</span></div>").join("") }) + "</div>" : "") +
        "</div></div>",
      foot: '<button class="btn btn-g" id="ct-deal">' + K.icon("target") + "سرنخ جدید</button><div class='sp'></div><button class='btn' data-close>بستن</button>",
      after: (mm) => {
        mm.body.querySelector("#ct-edit").onclick = () => { mm.close(); K.crm.newContact({ id: id }); };
        mm.body.querySelector("#ct-del").onclick = async () => {
          if (await K.confirm({ body: "مخاطب «" + c.name + "» حذف شود؟", danger: true, ok: "حذف" })) { K.store.remove("contacts", id); mm.close(); K.renderPage(); }
        };
        mm.body.querySelector("#ct-log").onclick = () => K.crm.newInteraction(id);
        mm.foot.querySelector("#ct-deal").onclick = () => K.crm.newDeal({ contactId: id });
        mm.body.addEventListener("click", (e) => {
          const di = e.target.closest("[data-di]"); if (di) { K.store.remove("interactions", di.dataset.di); mm.close(); K.crm.open(id); return; }
          const p = e.target.closest("[data-p]"); if (p) { mm.close(); K.go("projects"); setTimeout(() => K.projects.open(p.dataset.p), 110); return; }
          const dl = e.target.closest("[data-dl]"); if (dl) { mm.close(); K.crm.newDeal({ id: dl.dataset.dl }); return; }
          const iv = e.target.closest("[data-iv]"); if (iv) { mm.close(); K.finance.openInvoice(iv.dataset.iv); return; }
          const jb = e.target.closest("[data-jb]"); if (jb) { mm.close(); K.go("services"); setTimeout(() => K.services.open(jb.dataset.jb), 110); }
        });
      }
    });
  };

  K.crm.openCompany = function (id) {
    const c = K.store.get("companies", id); if (!c) return;
    const people = K.store.col("contacts").filter((p) => p.companyId === id);
    const projs = K.store.col("projects").filter((p) => p.companyId === id);
    const m = K.modal({
      title: c.name, icon: "briefcase", wide: true,
      body: '<div class="grid2" style="margin-bottom:14px">' +
        '<div class="kpi" style="padding:12px"><div class="kpi-top">' + K.ico("users") + "مخاطبین</div><div class='kpi-val' style='font-size:19px'>" + K.fa(people.length) + "</div></div>" +
        '<div class="kpi" style="padding:12px"><div class="kpi-top">' + K.ico("wallet") + "ارزش پروژه‌ها</div><div class='kpi-val' style='font-size:19px'>" + K.moneyShort(K.sum(projs, (p) => p.price)) + "</div></div></div>" +
        U.card({ title: "اطلاعات", icon: "info", body:
          '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">حوزهٔ فعالیت</div><div class="row-t">' + K.esc(c.field || "—") + "</div></div></div>" +
          '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">تلفن</div><div class="row-t" style="direction:ltr;text-align:start">' + K.esc(c.phone || "—") + "</div></div></div>" +
          '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">وب‌سایت</div><div class="row-t" style="direction:ltr;text-align:start">' + K.esc(c.site || "—") + "</div></div></div>" +
          (c.note ? '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">یادداشت</div><div class="row-t">' + K.esc(c.note) + "</div></div></div>" : "") }) +
        (people.length ? '<div style="margin-top:12px">' + U.card({ title: "مخاطبین", icon: "users", body: people.map((p) => '<div class="row" data-pp="' + p.id + '">' + U.avatar(p.name, "s") + '<div class="row-main"><div class="row-t">' + K.esc(p.name) + '</div><div class="row-s">' + K.esc(p.role || "") + "</div></div></div>").join("") }) + "</div>" : "") +
        (projs.length ? '<div style="margin-top:12px">' + U.card({ title: "پروژه‌ها", icon: "kanban", body: projs.map((p) => '<div class="row" data-ppr="' + p.id + '"><div class="row-main"><div class="row-t">' + K.esc(p.title) + "</div></div>" + U.bar(p.progress || 0) + "</div>").join("") }) + "</div>" : ""),
      foot: '<button class="btn btn-g" id="co-edit">' + K.icon("edit") + "ویرایش</button><div class='sp'></div><button class='btn' data-close>بستن</button>",
      after: (mm) => {
        mm.body.querySelector("#co-edit").onclick = () => { mm.close(); K.crm.newCompany({ id: id }); };
        mm.body.addEventListener("click", (e) => {
          const pp = e.target.closest("[data-pp]"); if (pp) { mm.close(); K.crm.open(pp.dataset.pp); return; }
          const pr = e.target.closest("[data-ppr]"); if (pr) { mm.close(); K.go("projects"); setTimeout(() => K.projects.open(pr.dataset.ppr), 110); }
        });
      }
    });
  };

  /* ------------------------------- forms --------------------------------- */
  K.crm.newContact = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("contacts", pre.id) : null;
    const c = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش مخاطب" : "مخاطب جدید", icon: "userPlus", ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        U.field({ label: "نام و نام خانوادگی", req: true, control: '<input class="inp" data-name="name" value="' + K.attr(c.name || "") + '" autofocus>' }) +
        U.field({ label: "سمت / نقش", control: '<input class="inp" data-name="role" value="' + K.attr(c.role || "") + '" placeholder="مثلاً: مدیر بازاریابی">' }) +
        U.field({ label: "شرکت", control: U.select({ data: 'data-name="companyId"', placeholder: "— بدون شرکت —", value: c.companyId || "", options: K.store.col("companies").map((x) => ({ v: x.id, t: x.name })) }) }) +
        U.field({ label: "تلفن", control: '<input class="inp" data-name="phone" value="' + K.attr(c.phone || "") + '" style="direction:ltr;text-align:end">' }) +
        '<div class="span2">' + U.field({ label: "ایمیل", control: '<input class="inp" data-name="email" value="' + K.attr(c.email || "") + '" style="direction:ltr;text-align:end">' }) + "</div>" +
        '<div class="span2">' + U.tagsInput("cn-tags", c.tags, ["مشتری", "سرنخ", "شاگرد", "همکار", "تأمین‌کننده"]) + "</div>" +
        '<div class="span2">' + U.field({ label: "یادداشت", control: '<textarea class="inp" data-name="note">' + K.esc(c.note || "") + "</textarea>" }) + "</div>" +
        "</div>",
      after: (mm) => U.bindTags(mm.body),
      onSubmit: (fd) => {
        if (!fd.name) { K.toast("نام لازم است", "err"); return false; }
        fd.tags = U.tagsFrom(K.$("#cn-tags").value);
        if (edit) K.store.update("contacts", edit.id, fd); else K.store.insert("contacts", fd);
        K.toast("ذخیره شد", "ok"); K.renderPage();
      }
    });
  };

  K.crm.newCompany = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("companies", pre.id) : null;
    const c = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش شرکت" : "شرکت جدید", icon: "briefcase", ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        U.field({ label: "نام شرکت", req: true, control: '<input class="inp" data-name="name" value="' + K.attr(c.name || "") + '" autofocus>' }) +
        U.field({ label: "حوزهٔ فعالیت", control: '<input class="inp" data-name="field" value="' + K.attr(c.field || "") + '" placeholder="بازی‌سازی، تبلیغات…">' }) +
        U.field({ label: "تلفن", control: '<input class="inp" data-name="phone" value="' + K.attr(c.phone || "") + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "وب‌سایت", control: '<input class="inp" data-name="site" value="' + K.attr(c.site || "") + '" style="direction:ltr;text-align:end">' }) +
        '<div class="span2">' + U.field({ label: "یادداشت", control: '<textarea class="inp" data-name="note">' + K.esc(c.note || "") + "</textarea>" }) + "</div>" +
        "</div>",
      onSubmit: (fd) => {
        if (!fd.name) { K.toast("نام شرکت لازم است", "err"); return false; }
        if (edit) K.store.update("companies", edit.id, fd); else K.store.insert("companies", fd);
        K.toast("ذخیره شد", "ok"); K.renderPage();
      }
    });
  };

  K.crm.newDeal = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("deals", pre.id) : null;
    const x = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش سرنخ" : "سرنخ فروش جدید", icon: "target", ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        '<div class="span2">' + U.field({ label: "عنوان فرصت", req: true, control: '<input class="inp" data-name="title" value="' + K.attr(x.title || "") + '" placeholder="مثلاً: پروژهٔ انیمیشن تبلیغاتی" autofocus>' }) + "</div>" +
        U.field({ label: "مخاطب", control: U.select({ data: 'data-name="contactId"', placeholder: "— انتخاب —", value: x.contactId || "", options: K.store.col("contacts").map((c) => ({ v: c.id, t: c.name })) }) }) +
        U.field({ label: "شرکت", control: U.select({ data: 'data-name="companyId"', placeholder: "— انتخاب —", value: x.companyId || "", options: K.store.col("companies").map((c) => ({ v: c.id, t: c.name })) }) }) +
        U.field({ label: "مبلغ تخمینی (تومان)", control: '<input class="inp" data-name="value" type="number" value="' + (x.value || "") + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "مرحله", control: U.select({ data: 'data-name="stage"', value: x.stage || "تماس اولیه", options: DEAL_STAGES.map((s) => ({ v: s, t: s })) }) }) +
        U.field({ label: "احتمال موفقیت (٪)", control: '<input class="inp" data-name="prob" type="number" min="0" max="100" value="' + (x.prob == null ? 50 : x.prob) + '" style="direction:ltr;text-align:end">' }) +
        U.dateField({ id: "dl-next", label: "تاریخ پیگیری بعدی", value: x.next || "" }) +
        '<div class="span2">' + U.field({ label: "یادداشت", control: '<textarea class="inp" data-name="note">' + K.esc(x.note || "") + "</textarea>" }) + "</div>" +
        "</div>",
      after: (mm) => U.bindDates(mm.body),
      onSubmit: (fd) => {
        if (!fd.title) { K.toast("عنوان لازم است", "err"); return false; }
        fd.next = U.dateValue("dl-next");
        if (edit) K.store.update("deals", edit.id, fd); else K.store.insert("deals", fd);
        K.toast("سرنخ ذخیره شد", "ok"); K.renderPage();
      }
    });
  };

  K.crm.newInteraction = function (contactId) {
    const m = U.formModal({
      title: "ثبت تعامل", icon: "message", ok: "ثبت",
      body: '<div class="grid2">' +
        U.field({ label: "مخاطب", control: U.select({ id: "in-c", value: contactId, options: K.store.col("contacts").map((c) => ({ v: c.id, t: c.name })) }) }) +
        U.field({ label: "نوع", control: U.select({ id: "in-k", value: "تماس", options: ["تماس", "جلسه", "ایمیل", "پیام", "قرارداد", "یادداشت"].map((x) => ({ v: x, t: x })) }) }) +
        '<div class="span2">' + U.field({ label: "زمان", control: '<input class="inp" id="in-at" type="datetime-local" value="' + new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) + '" style="direction:ltr">' }) + "</div>" +
        '<div class="span2">' + U.field({ label: "شرح", control: '<textarea class="inp" id="in-note" placeholder="چه چیزی گفته شد؟ تصمیم بعدی چیست؟"></textarea>' }) + "</div>" +
        "</div>",
      onSubmit: () => {
        const cid = K.$("#in-c").value; if (!cid) { K.toast("مخاطب را انتخاب کنید", "err"); return false; }
        K.store.insert("interactions", { contactId: cid, kind: K.$("#in-k").value, at: K.$("#in-at").value || K.nowISO(), note: K.$("#in-note").value.trim() });
        K.toast("تعامل ثبت شد", "ok"); K.renderPage();
      }
    });
  };

  function exportCSV() {
    const rows = [["نام", "نقش", "شرکت", "تلفن", "ایمیل", "برچسب"]];
    K.store.col("contacts").forEach((c) => rows.push([c.name, c.role || "", (K.store.get("companies", c.companyId) || {}).name || "", c.phone || "", c.email || "", (c.tags || []).join(" | ")]));
    const csv = "\ufeff" + rows.map((r) => r.map((x) => '"' + String(x).replace(/"/g, '""') + '"').join(",")).join("\r\n");
    K.dl("karyar-contacts-" + K.fmtG(new Date()) + ".csv", csv, "text/csv;charset=utf-8");
    K.toast("خروجی CSV ساخته شد", "ok");
  }
})(window.K);
