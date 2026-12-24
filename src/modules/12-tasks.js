/* ==========================================================================
   12 — Tasks (groups, subtasks, recurrence, board & list)
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const T = { view: "list", group: "group", filter: "open", cat: "", q: "", prio: "" };

  const FILTERS = [
    { v: "today", t: "امروز" }, { v: "overdue", t: "عقب‌افتاده" }, { v: "week", t: "این هفته" },
    { v: "open", t: "باز" }, { v: "done", t: "انجام‌شده" }, { v: "all", t: "همه" }
  ];
  const GROUPS = [{ v: "group", t: "گروه دستی" }, { v: "project", t: "پروژه" }, { v: "cat", t: "دسته‌بندی" }, { v: "prio", t: "اولویت" }, { v: "due", t: "موعد" }, { v: "none", t: "بدون گروه" }];

  function base() {
    let list = K.store.col("tasks").slice();
    const t = K.today();
    if (T.cat) list = list.filter((x) => x.cat === T.cat);
    if (T.prio) list = list.filter((x) => x.prio === T.prio);
    if (T.q) { const q = T.q.toLowerCase(); list = list.filter((x) => (x.title + " " + (x.tags || []).join(" ")).toLowerCase().includes(q)); }
    if (T.filter === "open") list = list.filter((x) => !x.done);
    else if (T.filter === "done") list = list.filter((x) => x.done);
    else if (T.filter === "today") list = list.filter((x) => !x.done && x.due === K.fmtG(t));
    else if (T.filter === "overdue") list = list.filter((x) => !x.done && x.due && K.daysLeft(x.due) < 0);
    else if (T.filter === "week") list = list.filter((x) => !x.done && x.due && K.daysLeft(x.due) >= 0 && K.daysLeft(x.due) <= 7);
    return list;
  }

  function groupKey(x) {
    if (T.group === "group") return x.group || "بدون گروه";
    if (T.group === "project") return (K.store.project(x.projectId) || {}).title || "بدون پروژه";
    if (T.group === "cat") return (K.store.cat(x.cat) || {}).name || "بدون دسته";
    if (T.group === "prio") return ({ high: "اولویت بالا", med: "اولویت متوسط", low: "اولویت پایین" })[x.prio] || "متوسط";
    if (T.group === "due") {
      const n = x.due ? K.daysLeft(x.due) : null;
      if (n === null) return "بدون موعد";
      if (n < 0) return "عقب‌افتاده";
      if (n === 0) return "امروز";
      if (n === 1) return "فردا";
      if (n <= 7) return "این هفته";
      if (n <= 30) return "این ماه";
      return "بعدتر";
    }
    return "همهٔ کارها";
  }

  function row(x, subs) {
    const pr = K.store.project(x.projectId);
    const c = K.store.cat(x.cat) || {};
    const dl = x.due ? K.deadlineLabel(x.due) : null;
    const st = subs.filter((s) => s.taskId === x.id);
    const doneS = st.filter((s) => s.done).length;
    return '<div class="row" data-task="' + x.id + '" style="align-items:flex-start">' +
      '<button class="btn btn-g btn-ico btn-s" data-done="' + x.id + '" title="' + (x.done ? "بازگرداندن" : "انجام شد") + '" style="margin-top:2px;color:' + (x.done ? "var(--ok)" : "var(--text-3)") + '">' + K.icon(x.done ? "checkCircle" : "check") + "</button>" +
      '<div class="row-main">' +
      '<div class="row-t" style="' + (x.done ? "text-decoration:line-through;color:var(--text-3)" : "") + '">' + K.esc(x.title) + "</div>" +
      '<div class="row-s">' +
      (c.name ? U.chip(c.name, c.color, true) : "") +
      (pr ? '<span data-go="' + pr.id + '" style="cursor:pointer;color:var(--brand)">' + K.icon("kanban") + " " + K.esc(pr.title) + "</span>" : "") +
      (dl ? '<span class="badge ' + dl.c + '" style="height:20px">' + K.esc(dl.t) + "</span>" : "") +
      (x.repeat && x.repeat !== "none" ? '<span class="hint">' + K.icon("repeat") + " " + ({ daily: "روزانه", weekly: "هفتگی", monthly: "ماهانه" })[x.repeat] + "</span>" : "") +
      (x.est ? '<span class="hint">' + K.fa(x.est) + " ساعت</span>" : "") +
      ((x.tags || []).map((t) => '<span class="tag">' + K.esc(t) + "</span>").join("")) +
      (st.length ? '<span class="hint">' + K.icon("list") + " " + K.fa(doneS) + "/" + K.fa(st.length) + "</span>" : "") +
      "</div>" +
      (st.length ? '<div style="margin-top:7px;padding-inline-start:6px;border-inline-start:2px solid var(--line-2)">' + st.map((s) =>
        '<label style="display:flex;gap:8px;align-items:center;padding:3px 0;cursor:pointer;font-size:12.5px"><input type="checkbox" data-sub="' + s.id + '"' + (s.done ? " checked" : "") + '><span style="' + (s.done ? "text-decoration:line-through;color:var(--text-3)" : "") + '">' + K.esc(s.t) + "</span></label>").join("") + "</div>" : "") +
      "</div>" +
      '<div style="display:flex;gap:4px;align-items:center">' + U.priorityBadge(x.prio) +
      '<button class="btn btn-g btn-ico btn-s" data-subadd="' + x.id + '" title="زیرکار">' + K.icon("plus") + "</button>" +
      '<button class="btn btn-g btn-ico btn-s" data-edit="' + x.id + '" title="ویرایش">' + K.icon("edit") + "</button>" +
      '<button class="btn btn-g btn-ico btn-s" data-del="' + x.id + '" title="حذف">' + K.icon("trash") + "</button></div>" +
      "</div>";
  }

  K.pages.tasks = {
    render: function (root) {
      const list = base();
      const subs = K.store.col("subtasks");
      const cats = K.store.col("categories");
      const counts = {
        open: K.store.col("tasks").filter((x) => !x.done).length,
        today: K.store.col("tasks").filter((x) => !x.done && x.due === K.fmtG(K.today())).length,
        overdue: K.store.col("tasks").filter((x) => !x.done && x.due && K.daysLeft(x.due) < 0).length
      };

      root.innerHTML =
        U.toolbar(
          '<div class="seg" id="tv"><button data-v="list" class="' + (T.view === "list" ? "on" : "") + '">' + K.icon("list") + " فهرست</button>" +
          '<button data-v="board" class="' + (T.view === "board" ? "on" : "") + '">' + K.icon("kanban") + " تخته گروه‌ها</button></div>" +
          '<div class="search-box"><span>' + K.icon("search") + '</span><input class="inp" id="tq" value="' + K.attr(T.q) + '" placeholder="جست‌وجوی کار…"></div>' +
          U.select({ id: "tfilter", value: T.filter, options: FILTERS }) +
          U.select({ id: "tgroup", value: T.group, options: GROUPS }) +
          U.select({ id: "tcat", placeholder: "همهٔ دسته‌ها", value: T.cat, options: cats.map((c) => ({ v: c.id, t: c.name })) }) +
          U.select({ id: "tprio", placeholder: "همهٔ اولویت‌ها", value: T.prio, options: [{ v: "high", t: "بالا" }, { v: "med", t: "متوسط" }, { v: "low", t: "پایین" }] }) +
          '<div class="sp"></div>' +
          (counts.overdue ? '<span class="badge b-dang">' + K.fa(counts.overdue) + " عقب‌افتاده</span>" : "") +
          '<span class="chip b">' + K.fa(counts.open) + " کار باز</span>" +
          '<button class="btn btn-p" id="t-new">' + K.icon("plus") + "کار جدید</button>"
        ) +
        '<div class="card" style="margin-bottom:14px"><div class="card-body" style="padding:11px 14px">' +
        '<div style="display:flex;gap:9px;align-items:center">' +
        '<span style="color:var(--brand)">' + K.icon("zap") + "</span>" +
        '<input class="inp" id="quick" placeholder="ثبت سریع: عنوان کار را بنویسید و Enter بزنید…" style="border:0;background:transparent;box-shadow:none">' +
        '<span class="kbd">Enter</span></div></div></div>' +
        '<div id="tbody"></div>';

      const body = root.querySelector("#tbody");

      if (T.view === "board") {
        const groups = K.uniq(list.map(groupKey));
        U.kanban(body, {
          id: "tkb",
          cols: groups.map((g) => ({ id: g, name: g, color: K.colorFor(g), items: list.filter((x) => groupKey(x) === g) })),
          card: (x) => {
            const dl = x.due ? K.deadlineLabel(x.due) : null;
            const st = subs.filter((s) => s.taskId === x.id);
            return '<b style="' + (x.done ? "text-decoration:line-through;opacity:.6" : "") + '">' + K.esc(x.title) + "</b>" +
              '<div class="kb-meta">' + (dl ? '<span class="badge ' + dl.c + '" style="height:20px">' + K.esc(dl.t) + "</span>" : "") + U.priorityBadge(x.prio) +
              (st.length ? '<span class="hint">' + K.fa(st.filter((s) => s.done).length) + "/" + K.fa(st.length) + "</span>" : "") + "</div>";
          },
          onMove: (id, g) => {
            const x = K.store.get("tasks", id); if (!x) return;
            if (T.group === "group") K.store.update("tasks", id, { group: g });
            else if (T.group === "prio") K.store.update("tasks", id, { prio: g === "اولویت بالا" ? "high" : g === "اولویت پایین" ? "low" : "med" });
            else { K.toast("در این حالت گروه‌بندی، جابه‌جایی ممکن نیست", "warn"); return; }
            K.renderPage();
          },
          onCard: (id) => K.tasks.open(id),
          onAdd: () => K.tasks.new()
        });
      } else {
        const groups = K.uniq(list.map(groupKey));
        body.innerHTML = groups.length ? groups.map((g) => {
          const items = list.filter((x) => groupKey(x) === g);
          return '<div class="card" style="margin-bottom:13px"><div class="card-head">' +
            '<i class="dot" style="background:' + K.colorFor(g) + '"></i><h3>' + K.esc(g) + '</h3><span class="kb-count">' + K.fa(items.length) + "</span>" +
            '<div class="sp"></div><button class="btn btn-s btn-g" data-addgroup="' + K.attr(g) + '">' + K.icon("plus") + "</button></div>" +
            '<div style="padding:6px 8px">' + items.map((x) => row(x, subs)).join("") + "</div></div>";
        }).join("") : '<div class="card">' + U.empty("checkCircle", "کاری یافت نشد", "با کادر بالا یا دکمهٔ «کار جدید» شروع کنید.") + "</div>";
      }

      /* bindings */
      const q = root.querySelector("#quick");
      q.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" || !q.value.trim()) return;
        K.store.insert("tasks", { title: q.value.trim(), projectId: "", cat: T.cat || "", due: T.filter === "today" ? K.fmtG(K.today()) : "", prio: "med", done: false, group: T.group === "group" ? "" : "", tags: [], est: 0, spent: 0 });
        q.value = ""; K.toast("کار افزوده شد", "ok"); K.renderPage(); K.renderNav();
      });
      root.querySelector("#tv").addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b) { T.view = b.dataset.v; K.renderPage(); } });
      const qi = root.querySelector("#tq");
      qi.addEventListener("input", K.debounce(() => { T.q = qi.value; K.renderPage(); setTimeout(() => { const n = K.$("#tq"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 10); }, 300));
      root.querySelector("#tfilter").onchange = (e) => { T.filter = e.target.value; K.renderPage(); };
      root.querySelector("#tgroup").onchange = (e) => { T.group = e.target.value; K.renderPage(); };
      root.querySelector("#tcat").onchange = (e) => { T.cat = e.target.value; K.renderPage(); };
      root.querySelector("#tprio").onchange = (e) => { T.prio = e.target.value; K.renderPage(); };
      root.querySelector("#t-new").onclick = () => K.tasks.new();

      body.addEventListener("click", (e) => {
        const dn = e.target.closest("[data-done]"); if (dn) { K.tasks.toggle(dn.dataset.done); return; }
        const sa = e.target.closest("[data-subadd]"); if (sa) { K.tasks.addSub(sa.dataset.subadd); return; }
        const ed = e.target.closest("[data-edit]"); if (ed) { K.tasks.new({ id: ed.dataset.edit }); return; }
        const dl = e.target.closest("[data-del]");
        if (dl) {
          K.confirm({ body: "این کار حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("tasks", dl.dataset.del); K.renderPage(); K.renderNav(); } });
          return;
        }
        const ag = e.target.closest("[data-addgroup]");
        if (ag) { K.tasks.new({ group: T.group === "group" ? ag.dataset.addgroup : "" }); return; }
        const go = e.target.closest("[data-go]"); if (go) { K.go("projects"); setTimeout(() => K.projects.open(go.dataset.go), 110); return; }
        const r = e.target.closest("[data-task]"); if (r) K.tasks.open(r.dataset.task);
      });
      body.addEventListener("change", (e) => {
        const s = e.target.closest("[data-sub]");
        if (s) { const st = K.store.get("subtasks", s.dataset.sub); if (st) { K.store.update("subtasks", st.id, { done: s.checked }); K.renderPage(); } }
      });
    }
  };

  /* ------------------------------- actions ------------------------------- */
  K.tasks = K.tasks || {};
  K.tasks.toggle = function (id) {
    const x = K.store.get("tasks", id); if (!x) return;
    const now = !x.done;
    K.store.update("tasks", id, { done: now, doneAt: now ? K.nowISO() : "" });
    if (now && x.repeat && x.repeat !== "none" && x.due) {
      const d = K.fromKey(x.due);
      const nd = x.repeat === "daily" ? K.addDays(d, 1) : x.repeat === "weekly" ? K.addDays(d, 7) : new Date(d.getFullYear(), d.getMonth() + 1, d.getDate());
      K.store.insert("tasks", Object.assign(K.clone(x), { id: undefined, done: false, doneAt: "", due: K.fmtG(nd), spent: 0 }));
      K.toast("کار تکرارشونده برای دورهٔ بعد ساخته شد", "ok");
    }
    K.renderPage(); K.renderNav();
  };

  K.tasks.addSub = function (taskId) {
    const m = K.modal({
      title: "زیرکار جدید", icon: "list", slim: true,
      body: '<input class="inp" id="sub-t" placeholder="عنوان زیرکار…">',
      foot: '<div class="sp"></div><button class="btn" data-close>انصراف</button><button class="btn btn-p" id="sub-ok">افزودن</button>'
    });
    const go = () => {
      const v = m.body.querySelector("#sub-t").value.trim(); if (!v) return;
      K.store.insert("subtasks", { taskId: taskId, t: v, done: false });
      m.close(); K.renderPage();
    };
    m.foot.querySelector("#sub-ok").onclick = go;
    m.body.querySelector("#sub-t").addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
  };

  K.tasks.newSub = function () {
    const tasks = K.store.col("tasks").filter((x) => !x.done);
    if (!tasks.length) { K.toast("ابتدا یک کار بسازید", "warn"); return; }
    const m = K.modal({
      title: "زیرکار جدید", icon: "list", slim: true,
      body: U.field({ label: "کار مادر", control: U.select({ id: "sub-task", options: tasks.map((x) => ({ v: x.id, t: x.title })) }) }) +
        '<div style="margin-top:10px">' + U.field({ label: "عنوان زیرکار", control: '<input class="inp" id="sub-t" placeholder="…">' }) + "</div>",
      foot: '<div class="sp"></div><button class="btn" data-close>انصراف</button><button class="btn btn-p" id="sub-ok">افزودن</button>'
    });
    m.foot.querySelector("#sub-ok").onclick = () => {
      const t = m.body.querySelector("#sub-t").value.trim(); if (!t) return;
      K.store.insert("subtasks", { taskId: m.body.querySelector("#sub-task").value, t: t, done: false });
      m.close(); K.renderPage(); K.toast("زیرکار افزوده شد", "ok");
    };
  };

  K.tasks.open = function (id) { K.tasks.new({ id: id }); };

  K.tasks.new = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("tasks", pre.id) : null;
    const x = edit || pre;
    const cats = K.store.col("categories"), projects = K.store.col("projects");
    const groups = K.uniq(K.store.col("tasks").map((y) => y.group).filter(Boolean));
    const m = U.formModal({
      title: edit ? "ویرایش کار" : "کار جدید", icon: "checkSquare", wide: true, ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        '<div class="span2">' + U.field({ label: "عنوان کار", req: true, control: '<input class="inp" data-name="title" value="' + K.attr(x.title || "") + '" placeholder="چه کاری باید انجام شود؟" autofocus>' }) + "</div>" +
        U.field({ label: "پروژه", control: U.select({ data: 'data-name="projectId"', placeholder: "— بدون پروژه —", value: x.projectId || "", options: projects.map((p) => ({ v: p.id, t: p.title })) }) }) +
        U.field({ label: "دسته‌بندی", control: U.select({ data: 'data-name="cat"', placeholder: "— بدون دسته —", value: x.cat || "", options: cats.map((c) => ({ v: c.id, t: c.name })) }) }) +
        U.dateField({ id: "tf-due", label: "موعد انجام", value: x.due || "" }) +
        U.field({ label: "اولویت", control: U.select({ data: 'data-name="prio"', value: x.prio || "med", options: [{ v: "high", t: "بالا" }, { v: "med", t: "متوسط" }, { v: "low", t: "پایین" }] }) }) +
        U.field({ label: "گروه", control: '<input class="inp" data-name="group" list="grp-list" value="' + K.attr(x.group || "") + '" placeholder="مثلاً: امروز">' + '<datalist id="grp-list">' + groups.map((g) => '<option value="' + K.attr(g) + '">').join("") + "</datalist>" }) +
        U.field({ label: "تکرار", control: U.select({ data: 'data-name="repeat"', value: x.repeat || "none", options: [{ v: "none", t: "بدون تکرار" }, { v: "daily", t: "روزانه" }, { v: "weekly", t: "هفتگی" }, { v: "monthly", t: "ماهانه" }] }) }) +
        U.field({ label: "برآورد (ساعت)", control: '<input class="inp" data-name="est" type="number" step="0.25" value="' + (x.est || "") + '" style="direction:ltr;text-align:end" placeholder="0">' }) +
        U.field({ label: "زمان صرف‌شده (ساعت)", control: '<input class="inp" data-name="spent" type="number" step="0.25" value="' + (x.spent || "") + '" style="direction:ltr;text-align:end" placeholder="0">' }) +
        U.tagsInput("tf-tags", x.tags, K.store.tagList()) +
        '<div class="span2">' + U.field({ label: "یادداشت", control: '<textarea class="inp" data-name="note" placeholder="جزئیات، لینک، نکته…">' + K.esc(x.note || "") + "</textarea>" }) + "</div>" +
        "</div>",
      after: (mm) => { U.bindDates(mm.body); U.bindTags(mm.body); },
      onSubmit: (fd) => {
        if (!fd.title) { K.toast("عنوان کار لازم است", "err"); return false; }
        fd.due = U.dateValue("tf-due");
        fd.tags = U.tagsFrom(K.$("#tf-tags").value);
        (fd.tags || []).forEach((t) => K.store.addTag(t));
        if (edit) K.store.update("tasks", edit.id, fd);
        else K.store.insert("tasks", Object.assign({ done: false }, fd));
        K.toast(edit ? "کار به‌روزرسانی شد" : "کار افزوده شد", "ok");
        K.renderPage(); K.renderNav();
      }
    });
    if (!edit && !pre.due) U.dateSet("tf-due", "");
  };
})(window.K);
