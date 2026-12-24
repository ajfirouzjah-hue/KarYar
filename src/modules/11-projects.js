/* ==========================================================================
   11 — Projects (pipeline kanban + detail)
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const P = { view: "kanban", cat: "", q: "", stage: "", sort: "deadline" };

  function filtered() {
    let list = K.store.col("projects").slice();
    if (P.cat) list = list.filter((x) => x.category === P.cat);
    if (P.stage) list = list.filter((x) => x.stage === P.stage);
    if (P.q) { const q = P.q.toLowerCase(); list = list.filter((x) => (x.title + " " + (x.desc || "") + " " + (x.tags || []).join(" ")).toLowerCase().includes(q)); }
    if (P.sort === "deadline") list.sort((a, b) => (K.daysLeft(a.deadline) ?? 9999) - (K.daysLeft(b.deadline) ?? 9999));
    if (P.sort === "price") list.sort((a, b) => (b.price || 0) - (a.price || 0));
    if (P.sort === "progress") list.sort((a, b) => (b.progress || 0) - (a.progress || 0));
    if (P.sort === "updated") list.sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
    return list;
  }

  function card(p) {
    const dl = K.deadlineLabel(p.deadline);
    const c = K.store.cat(p.category) || {};
    const cl = K.store.contact(p.clientId);
    const doneK = (p.checklist || []).filter((x) => x.done).length;
    return '<div style="display:flex;gap:6px;align-items:center;margin-bottom:6px">' +
      U.chip(c.name || "—", c.color, true) +
      '<div style="flex:1"></div><span class="badge ' + dl.c + '" style="height:20px;font-size:10.5px">' + K.esc(dl.t) + "</span></div>" +
      "<b>" + K.esc(p.title) + "</b>" +
      (cl ? '<div class="hint" style="margin-top:3px">' + K.icon("users") + " " + K.esc(cl.name) + "</div>" : "") +
      '<div style="margin-top:8px">' + U.bar(p.progress || 0, c.color) + "</div>" +
      '<div class="kb-meta">' +
      '<span class="hint">' + K.fa(p.progress || 0) + "٪</span>" +
      (p.price ? '<span class="hint">' + K.moneyShort(p.price) + " تومان</span>" : "") +
      ((p.checklist || []).length ? '<span class="hint">' + K.icon("checkSquare") + " " + K.fa(doneK) + "/" + K.fa(p.checklist.length) + "</span>" : "") +
      U.priorityBadge(p.priority) +
      "</div>";
  }

  K.pages.projects = {
    render: function (root) {
      const cats = K.store.col("categories");
      const stages = K.store.col("stages");
      const list = filtered();
      const total = K.sum(list, (p) => p.price);
      const paid = K.sum(list, (p) => p.paid);

      root.innerHTML =
        U.toolbar(
          '<div class="seg" id="pv"><button data-v="kanban" class="' + (P.view === "kanban" ? "on" : "") + '">' + K.icon("kanban") + " پایپ‌لاین</button>" +
          '<button data-v="list" class="' + (P.view === "list" ? "on" : "") + '">' + K.icon("list") + " فهرست</button></div>" +
          '<div class="search-box"><span>' + K.icon("search") + '</span><input class="inp" id="pq" value="' + K.attr(P.q) + '" placeholder="جست‌وجوی پروژه…"></div>' +
          U.select({ id: "pc", placeholder: "همهٔ دسته‌ها", value: P.cat, options: cats.map((c) => ({ v: c.id, t: c.name })) }) +
          U.select({ id: "psort", value: P.sort, options: [{ v: "deadline", t: "مرتب‌سازی: مهلت" }, { v: "price", t: "مرتب‌سازی: مبلغ" }, { v: "progress", t: "مرتب‌سازی: پیشرفت" }, { v: "updated", t: "مرتب‌سازی: آخرین تغییر" }] }) +
          '<div class="sp"></div>' +
          '<span class="chip b">' + K.icon("kanban") + K.fa(list.length) + " پروژه</span>" +
          '<span class="chip b">' + K.moneyShort(total) + " تومان</span>" +
          '<span class="chip b" style="color:var(--ok)">دریافت‌شده ' + K.moneyShort(paid) + "</span>" +
          '<button class="btn" id="p-stage-cfg">' + K.icon("sliders") + "مراحل</button>" +
          '<button class="btn btn-p" id="p-new">' + K.icon("plus") + "پروژهٔ جدید</button>"
        ) +
        '<div id="pbody"></div>';

      const body = root.querySelector("#pbody");
      if (P.view === "kanban") {
        U.kanban(body, {
          id: "pkb",
          cols: stages.map((s) => ({ id: s.id, name: s.name, color: s.color, wip: s.wip, items: list.filter((p) => p.stage === s.id) })),
          card: card, sumOf: (x) => x.price,
          onMove: (id, stageId) => {
            const p = K.store.get("projects", id);
            const old = p.stage;
            K.store.update("projects", id, { stage: stageId });
            if (stageId === "s7" || stageId === "s8") K.store.update("projects", id, { progress: 100 });
            if (stageId === "s5" && old !== "s5") K.store.update("projects", id, { start: p.start || K.fmtG(K.today()) });
            K.toast("به مرحلهٔ «" + (K.store.stage(stageId) || {}).name + "» منتقل شد", "ok");
            K.renderPage(); K.renderNav();
          },
          onCard: (id) => K.projects.open(id),
          onAdd: (stageId) => K.projects.new({ stage: stageId })
        });
      } else {
        body.innerHTML = U.table(
          [{ t: "پروژه" }, { t: "دسته" }, { t: "مشتری" }, { t: "مرحله" }, { t: "مهلت" }, { t: "پیشرفت", w: "130px" }, { t: "مبلغ", cls: "num" }, { t: "" }],
          list.map((p) => {
            const c = K.store.cat(p.category) || {}, dl = K.deadlineLabel(p.deadline), cl = K.store.contact(p.clientId);
            return "<tr data-proj=\"" + p.id + "\">" +
              U.td("<b>" + K.esc(p.title) + "</b>" + (p.tags || []).length ? "<div class='row-s'>" + (p.tags || []).map((t) => '<span class="tag">' + K.esc(t) + "</span>").join("") + "</div>" : "") +
              U.td(U.chip(c.name || "—", c.color, true)) +
              U.td(cl ? K.esc(cl.name) : '<span class="hint">—</span>') +
              U.td('<span class="chip" style="background:' + K.hex2rgba((K.store.stage(p.stage) || {}).color || "#888", .14) + ";color:" + (K.store.stage(p.stage) || {}).color + '">' + K.esc((K.store.stage(p.stage) || {}).name || "—") + "</span>") +
              U.td(K.fmtJ(K.fromKey(p.deadline), "mid") + ' <span class="badge ' + dl.c + '" style="height:20px">' + K.esc(dl.t) + "</span>") +
              U.td(U.bar(p.progress || 0, c.color) + '<span class="hint">' + K.fa(p.progress || 0) + "٪</span>") +
              U.td(K.money(p.price), "num") +
              U.td('<button class="btn btn-g btn-ico btn-s" data-edit="' + p.id + '">' + K.icon("edit") + "</button>") +
              "</tr>";
          }),
          { empty: "پروژه‌ای یافت نشد", emptyIcon: "kanban" }
        );
      }

      /* bindings */
      root.querySelector("#pv").addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b) { P.view = b.dataset.v; K.renderPage(); } });
      const qi = root.querySelector("#pq");
      qi.addEventListener("input", K.debounce(() => { P.q = qi.value; K.renderPage(); setTimeout(() => { const n = K.$("#pq"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 10); }, 300));
      root.querySelector("#pc").onchange = (e) => { P.cat = e.target.value; K.renderPage(); };
      root.querySelector("#psort").onchange = (e) => { P.sort = e.target.value; K.renderPage(); };
      root.querySelector("#p-new").onclick = () => K.projects.new();
      root.querySelector("#p-stage-cfg").onclick = () => K.projects.stageConfig();
      body.addEventListener("click", (e) => {
        const ed = e.target.closest("[data-edit]"); if (ed) { e.stopPropagation(); K.projects.new({ id: ed.dataset.edit }); return; }
        const tr = e.target.closest("[data-proj]"); if (tr) K.projects.open(tr.dataset.proj);
      });
    }
  };

  /* ------------------------------- forms --------------------------------- */
  K.projects = K.projects || {};
  K.projects.new = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("projects", pre.id) : null;
    const p = edit || pre;
    const cats = K.store.col("categories"), stages = K.store.col("stages"), contacts = K.store.col("contacts");
    const U2 = K.ui;

    const m = U.formModal({
      title: edit ? "ویرایش پروژه" : "پروژهٔ جدید", icon: "kanban", wide: true, ok: edit ? "ذخیرهٔ تغییرات" : "افزودن پروژه",
      body: '<div class="grid2">' +
        U2.field({ label: "عنوان پروژه", req: true, control: '<input class="inp" data-name="title" value="' + K.attr(p.title || "") + '" placeholder="مثلاً: طراحی هویت بصری برند" autofocus>' }) +
        U2.field({ label: "دسته‌بندی", control: U2.select({ data: 'data-name="category"', value: p.category || "", options: cats.map((c) => ({ v: c.id, t: c.name })) }) }) +
        U2.field({ label: "مرحلهٔ پایپ‌لاین", control: U2.select({ data: 'data-name="stage"', value: p.stage || "s1", options: stages.map((c) => ({ v: c.id, t: c.name })) }) }) +
        U2.field({ label: "اولویت", control: U2.select({ data: 'data-name="priority"', value: p.priority || "med", options: [{ v: "high", t: "بالا" }, { v: "med", t: "متوسط" }, { v: "low", t: "پایین" }] }) }) +
        U2.field({ label: "مشتری (مخاطب)", control: U2.select({ data: 'data-name="clientId"', placeholder: "— انتخاب کنید —", value: p.clientId || "", options: contacts.map((c) => ({ v: c.id, t: c.name })) }) }) +
        U2.field({ label: "شرکت / سازمان", control: U2.select({ data: 'data-name="companyId"', placeholder: "— انتخاب کنید —", value: p.companyId || "", options: K.store.col("companies").map((c) => ({ v: c.id, t: c.name })) }) }) +
        U2.dateField({ id: "pf-start", label: "تاریخ شروع", value: p.start || "" }) +
        U2.dateField({ id: "pf-due", label: "مهلت تحویل", value: p.deadline || "" }) +
        U2.field({ label: "مبلغ کل (تومان)", control: '<input class="inp" data-name="price" type="number" value="' + (p.price || "") + '" placeholder="0" style="direction:ltr;text-align:end">' }) +
        U2.field({ label: "دریافت‌شده (تومان)", control: '<input class="inp" data-name="paid" type="number" value="' + (p.paid || "") + '" placeholder="0" style="direction:ltr;text-align:end">' }) +
        U2.progressPicker("pf-prog", p.progress || 0) +
        U2.tagsInput("pf-tags", p.tags, K.store.tagList()) +
        '<div class="span2">' + U2.field({ label: "توضیحات", control: '<textarea class="inp" data-name="desc" placeholder="شرح مختصر پروژه، خروجی‌ها و نکات مهم">' + K.esc(p.desc || "") + "</textarea>" }) + "</div>" +
        '<div class="span2">' + U2.checklistEditor(p.checklist || [], "pf-cl") + "</div>" +
        "</div>",
      after: (mm) => {
        U.bindDates(mm.body); U.bindTags(mm.body);
        U.bindChecklist(mm.body, "pf-cl");
      },
      onSubmit: (fd) => {
        if (!fd.title) { K.toast("عنوان پروژه لازم است", "err"); return false; }
        fd.deadline = U.dateValue("pf-due");
        fd.start = U.dateValue("pf-start");
        fd.tags = U.tagsFrom(K.$("#pf-tags").value);
        fd.checklist = U.readChecklist("pf-cl");
        fd.progress = Number(fd.progress) || 0;
        (fd.tags || []).forEach((t) => K.store.addTag(t));
        if (edit) { K.store.update("projects", edit.id, fd); K.toast("پروژه به‌روزرسانی شد", "ok"); }
        else { K.store.insert("projects", Object.assign({ checklist: [], links: [] }, fd)); K.toast("پروژه ایجاد شد", "ok"); }
        K.renderPage(); K.renderNav();
      }
    });
  };

  /* ------------------------------- detail -------------------------------- */
  K.projects.open = function (id) {
    const p = K.store.get("projects", id); if (!p) return;
    const c = K.store.cat(p.category) || {}, st = K.store.stage(p.stage) || {}, cl = K.store.contact(p.clientId);
    const logs = K.store.col("timeLogs").filter((l) => l.projectId === id);
    const mins = K.sum(logs, (l) => l.mins);
    const invs = K.store.col("invoices").filter((v) => v.projectId === id);
    const tasks = K.store.col("tasks").filter((x) => x.projectId === id);
    const remain = (p.price || 0) - (p.paid || 0);
    const doneK = (p.checklist || []).filter((x) => x.done).length;
    const dl = K.deadlineLabel(p.deadline);

    const m = K.modal({
      title: p.title, icon: "kanban", wide: true,
      head: '<span class="badge ' + dl.c + '">' + K.esc(dl.t) + "</span>",
      body:
        '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:14px">' +
        U.chip(c.name || "—", c.color, true) + U.chip(st.name || "—", st.color, true) + U.priorityBadge(p.priority) +
        (cl ? U.chip(cl.name, "#64748b", false) : "") +
        '<div style="flex:1"></div>' +
        '<button class="btn btn-s" id="pd-edit">' + K.icon("edit") + "ویرایش</button>" +
        '<button class="btn btn-s" id="pd-task">' + K.icon("plus") + "کار</button>" +
        '<button class="btn btn-s btn-d" id="pd-del">' + K.icon("trash") + "</button>" +
        "</div>" +

        '<div class="grid4" style="margin-bottom:16px">' +
        '<div class="kpi" style="padding:11px"><div class="kpi-top">' + K.ico("target") + "پیشرفت</div><div class='kpi-val' style='font-size:19px'>" + K.fa(p.progress || 0) + "٪</div>" + U.bar(p.progress || 0, c.color) + "</div>" +
        '<div class="kpi" style="padding:11px"><div class="kpi-top">' + K.ico("wallet") + "مبلغ</div><div class='kpi-val' style='font-size:19px'>" + K.moneyShort(p.price) + "</div><div class='hint'>دریافت‌شده: " + K.moneyShort(p.paid) + "</div></div>" +
        '<div class="kpi" style="padding:11px"><div class="kpi-top">' + K.ico("clock") + "زمان کارکرد</div><div class='kpi-val' style='font-size:19px'>" + K.fa(Math.floor(mins / 60)) + ":" + K.fa(String(mins % 60).padStart(2, "0")) + '</div><div class="hint">' + K.fa(logs.length) + " رکورد</div></div>" +
        '<div class="kpi" style="padding:11px"><div class="kpi-top">' + K.ico("checkSquare") + "مراحل</div><div class='kpi-val' style='font-size:19px'>" + K.fa(doneK) + "/" + K.fa((p.checklist || []).length) + "</div>" + U.bar(K.pct(doneK, (p.checklist || []).length || 1), c.color) + "</div>" +
        "</div>" +

        '<div class="grid2">' +
        "<div>" +
        (p.desc ? U.card({ title: "توضیحات", icon: "file", body: '<p style="line-height:2;white-space:pre-wrap">' + K.esc(p.desc) + "</p>" }) : "") +
        '<div style="margin-top:12px">' + U.card({
          title: "چک‌لیست مراحل", icon: "checkSquare",
          actions: '<button class="btn btn-s btn-g" id="pd-cl-add">' + K.icon("plus") + "</button>",
          body: '<div id="pd-cl">' + ((p.checklist || []).length ? (p.checklist || []).map((x, i) =>
            '<label style="display:flex;gap:9px;align-items:center;padding:6px 4px;cursor:pointer"><input type="checkbox" data-ck="' + i + '"' + (x.done ? " checked" : "") + '><span style="' + (x.done ? "text-decoration:line-through;color:var(--text-3)" : "") + '">' + K.esc(x.t) + "</span></label>").join("")
            : '<p class="hint">مرحله‌ای ثبت نشده.</p>') + "</div>"
        }) + "</div>" +
        (tasks.length ? '<div style="margin-top:12px">' + U.card({
          title: "کارهای مرتبط", icon: "list",
          body: tasks.map((x) => '<div class="row" data-t="' + x.id + '"><button class="btn btn-g btn-ico btn-s" data-done="' + x.id + '">' + K.icon(x.done ? "checkCircle" : "check") + '</button><div class="row-main"><div class="row-t" style="' + (x.done ? "text-decoration:line-through;opacity:.6" : "") + '">' + K.esc(x.title) + "</div>" +
            '<div class="row-s">' + (x.due ? K.fmtJ(K.fromKey(x.due), "mid") : "بدون موعد") + "</div></div>" + U.priorityBadge(x.prio) + "</div>").join("")
        }) + "</div>" : "") +
        (logs.length ? '<div style="margin-top:12px">' + U.card({
          title: "سوابق زمان", icon: "clock",
          body: logs.slice(0, 6).map((l) => '<div class="row" style="cursor:default"><i class="dot" style="background:var(--brand)"></i><div class="row-main"><div class="row-t">' + K.fa(l.mins) + " دقیقه" + (l.note ? " — " + K.esc(l.note) : "") + '</div><div class="row-s">' + K.ago(l.start) + "</div></div></div>").join("")
        }) + "</div>" : "") +
        "</div>" +

        "<div>" +
        U.card({
          title: "اطلاعات", icon: "info",
          body: '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">شروع</div><div class="row-t">' + (p.start ? K.fmtJ(K.fromKey(p.start), "long") : "—") + "</div></div></div>" +
            '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">مهلت تحویل</div><div class="row-t">' + (p.deadline ? K.fmtJ(K.fromKey(p.deadline), "long") + " (" + K.fmtJw(K.fromKey(p.deadline)) + ")" : "—") + "</div></div></div>" +
            '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">مانده حساب</div><div class="row-t" style="color:' + (remain > 0 ? "var(--danger)" : "var(--ok)") + '">' + K.money(remain) + "</div></div></div>" +
            (cl ? '<div class="row" data-contact="' + cl.id + '">' + U.avatar(cl.name) + '<div class="row-main"><div class="row-t">' + K.esc(cl.name) + '</div><div class="row-s">' + K.esc(cl.phone || "") + "</div></div></div>" : "") +
            ((p.tags || []).length ? '<div style="padding:8px 4px;display:flex;gap:5px;flex-wrap:wrap">' + p.tags.map((t) => '<span class="tag">' + K.esc(t) + "</span>").join("") + "</div>" : "")
        }) +
        (invs.length ? '<div style="margin-top:12px">' + U.card({
          title: "صورت‌حساب‌ها", icon: "wallet",
          body: invs.map((v) => '<div class="row" data-inv="' + v.id + '"><span style="color:var(--text-3)">' + K.icon("file") + '</span><div class="row-main"><div class="row-t">' + K.esc(v.no) + '</div><div class="row-s">' + K.money(K.sum(v.items || [], (i) => (i.q || 1) * (i.p || 0))) + "</div></div>" +
            '<span class="badge ' + (v.status === "paid" ? "b-ok" : v.status === "partial" ? "b-warn" : "b-dang") + '">' + (v.status === "paid" ? "تسویه" : v.status === "partial" ? "جزئی" : "پرداخت‌نشده") + "</span></div>").join("")
        }) + "</div>" : "") +
        '<div style="margin-top:12px">' + U.card({
          title: "فایل‌ها و لینک‌ها", icon: "link",
          actions: '<button class="btn btn-s btn-g" id="pd-link-add">' + K.icon("plus") + "</button>",
          body: ((p.links || []).length ? (p.links || []).map((l, i) =>
            '<div class="row"><span style="color:var(--text-3)">' + K.icon("link") + '</span><div class="row-main"><div class="row-t">' + K.esc(l.t) + '</div><div class="row-s" style="direction:ltr;text-align:start">' + K.esc(l.u) + "</div></div>" +
            '<a class="btn btn-s btn-g" href="' + K.attr(l.u) + '" target="_blank" rel="noopener">' + K.icon("externalLink" in K.ICONS ? "externalLink" : "link") + '</a><button class="btn btn-s btn-g" data-rlink="' + i + '">' + K.icon("x") + "</button></div>").join("")
            : '<p class="hint">لینکی ثبت نشده.</p>')
        }) + "</div>" +
        "</div></div>",
      foot: '<button class="btn btn-g" id="pd-timer">' + K.icon("play") + "شروع زمان‌گیری</button>" +
        '<button class="btn btn-g" id="pd-inv">' + K.icon("wallet") + "صدور فاکتور</button>" +
        '<div class="sp"></div><button class="btn" data-close>بستن</button>',
      after: (mm) => {
        mm.body.querySelector("#pd-edit").onclick = () => { mm.close(); K.projects.new({ id: id }); };
        mm.body.querySelector("#pd-task").onclick = () => K.tasks.new({ projectId: id });
        mm.body.querySelector("#pd-del").onclick = async () => {
          if (await K.confirm({ body: "پروژهٔ «" + p.title + "» حذف شود؟ این عمل قابل بازگشت نیست.", danger: true, ok: "حذف" })) {
            await K.store.snapshot("پیش از حذف پروژه");
            K.store.remove("projects", id); mm.close(); K.renderPage(); K.renderNav(); K.toast("پروژه حذف شد", "ok");
          }
        };
        mm.foot.querySelector("#pd-timer").onclick = () => { mm.close(); K.time.startTimer({ projectId: id }); };
        mm.foot.querySelector("#pd-inv").onclick = () => { mm.close(); K.finance.newInvoice({ projectId: id }); };
        mm.body.querySelector("#pd-cl-add").onclick = () => {
          const t = prompt("عنوان مرحلهٔ جدید:"); if (!t) return;
          const list = (p.checklist || []).concat([{ id: K.uid("k"), t: t, done: false }]);
          K.store.update("projects", id, { checklist: list }); mm.close(); K.projects.open(id);
        };
        mm.body.querySelector("#pd-cl").addEventListener("change", (e) => {
          const c = e.target.closest("[data-ck]"); if (!c) return;
          const list = K.store.clone(p.checklist || []);
          list[+c.dataset.ck].done = c.checked;
          K.store.update("projects", id, { checklist: list });
          const dn = list.filter((x) => x.done).length;
          K.store.update("projects", id, { progress: Math.round((dn / list.length) * 100) });
          mm.close(); K.projects.open(id);
        });
        mm.body.querySelector("#pd-link-add").onclick = () => {
          const t = prompt("عنوان لینک:"); if (!t) return;
          const u = prompt("آدرس (URL):"); if (!u) return;
          K.store.update("projects", id, { links: (p.links || []).concat([{ t: t, u: u }]) }); mm.close(); K.projects.open(id);
        };
        mm.body.addEventListener("click", (e) => {
          const rl = e.target.closest("[data-rlink]");
          if (rl) { const l = (p.links || []).slice(); l.splice(+rl.dataset.rlink, 1); K.store.update("projects", id, { links: l }); mm.close(); K.projects.open(id); }
          const iv = e.target.closest("[data-inv]"); if (iv) { mm.close(); K.finance.openInvoice(iv.dataset.inv); }
          const ct = e.target.closest("[data-contact]"); if (ct) { mm.close(); K.go("crm"); setTimeout(() => K.crm.open(ct.dataset.contact), 120); }
          const dn = e.target.closest("[data-done]"); if (dn) { K.tasks.toggle(dn.dataset.done); mm.close(); }
        });
      }
    });
  };

  K.projects.filterStage = function (s) { P.stage = s; P.view = "kanban"; K.go("projects"); };

  /* --------------------------- stage configuration ----------------------- */
  K.projects.stageConfig = function () {
    function draw(list) {
      return list.map((s, i) =>
        '<div style="display:flex;gap:8px;align-items:center;margin-bottom:7px" data-s="' + i + '">' +
        '<input type="color" value="' + K.attr(s.color) + '" data-c="' + i + '" style="width:36px;height:34px;border:1px solid var(--line);border-radius:8px;background:none;padding:2px">' +
        '<input class="inp" data-n="' + i + '" value="' + K.attr(s.name) + '">' +
        '<input class="inp" data-w="' + i + '" type="number" min="0" value="' + (s.wip || 0) + '" title="حد کار همزمان" style="width:78px;direction:ltr;text-align:end" placeholder="WIP">' +
        '<button class="btn btn-g btn-ico btn-s" data-up="' + i + '">' + K.icon("up") + "</button>" +
        '<button class="btn btn-g btn-ico btn-s" data-down="' + i + '">' + K.icon("down") + "</button>" +
        '<button class="btn btn-g btn-ico btn-s" data-rm="' + i + '">' + K.icon("trash") + "</button></div>").join("");
    }
    const m = K.modal({
      title: "تنظیم مراحل پایپ‌لاین", icon: "sliders", wide: true, focus: false,
      body: '<p class="hint" style="margin-bottom:12px">مراحل را با ترتیب دلخواه خود تنظیم کنید. عدد «WIP» حد کار همزمان در آن مرحله است (۰ یعنی بی‌محدودیت).</p>' +
        '<div id="sc-list">' + draw(K.store.col("stages")) + "</div>" +
        '<button class="btn btn-s" id="sc-add" style="margin-top:6px">' + K.icon("plus") + "افزودن مرحله</button>",
      foot: '<button class="btn btn-g btn-d" id="sc-reset">بازگردانی پیش‌فرض</button><div class="sp"></div><button class="btn" data-close>انصراف</button><button class="btn btn-p" id="sc-ok">ذخیره</button>'
    });
    const host = m.body.querySelector("#sc-list");
    function read() {
      const out = [];
      K.$$("[data-s]", host).forEach((row) => {
        const i = row.dataset.s;
        out.push({ id: (K.store.col("stages")[i] || {}).id || K.uid("s"), name: row.querySelector('[data-n="' + i + '"]').value.trim(), color: row.querySelector('[data-c="' + i + '"]').value, wip: Number(row.querySelector('[data-w="' + i + '"]').value) || 0 });
      });
      return out;
    }
    function repaint(list) { host.innerHTML = draw(list); }
    host.addEventListener("click", (e) => {
      const list = read();
      const up = e.target.closest("[data-up]"), dn = e.target.closest("[data-down]"), rm = e.target.closest("[data-rm]");
      if (up) { const i = +up.dataset.up; if (i > 0) { const x = list.splice(i, 1)[0]; list.splice(i - 1, 0, x); } }
      if (dn) { const i = +dn.dataset.down; if (i < list.length - 1) { const x = list.splice(i, 1)[0]; list.splice(i + 1, 0, x); } }
      if (rm) { list.splice(+rm.dataset.rm, 1); }
      if (up || dn || rm) repaint(list);
    });
    m.body.querySelector("#sc-add").onclick = () => { const l = read(); l.push({ id: K.uid("s"), name: "مرحلهٔ جدید", color: "#94a3b8", wip: 0 }); repaint(l); };
    m.foot.querySelector("#sc-ok").onclick = () => { K.store.data.stages = read(); K.store.touch(); m.close(); K.renderPage(); K.toast("مراحل ذخیره شد", "ok"); };
    m.foot.querySelector("#sc-reset").onclick = async () => {
      if (await K.confirm({ body: "مراحل به حالت پیش‌فرض بازگردد؟ پروژه‌ها بدون مرحله خواهند شد.", danger: true, ok: "بازگردانی" })) {
        K.store.data.stages = K.clone(K.defaults().stages); K.store.touch(); m.close(); K.renderPage();
      }
    };
  };
})(window.K);
