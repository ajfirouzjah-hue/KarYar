/* ==========================================================================
   33 — Ideas (ایده‌بانک با امتیازدهی) ★5
   ایده‌ها گم نمی‌شوند: هر ایده سه معیار می‌گیرد (تأثیر، سختی، تناسب) و یک امتیاز.
   بهترین‌ها بالا می‌آیند و با یک کلیک به پروژه یا کار تبدیل می‌شوند.
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const num = (v) => { const n = Number(K.en(v)); return Number.isFinite(n) ? n : 0; };
  const faNum = (n, d) => K.fa(Number(n || 0).toFixed(d == null ? 0 : d));

  const STATUS = {
    raw: ["خام", "b-mute", "فقط ثبت شده — هنوز بررسی نشده"],
    review: ["در بررسی", "b-info", "دارد سنجیده می‌شود"],
    doing: ["در حال اجرا", "b-warn", "تبدیل به پروژه یا کار شده"],
    done: ["انجام‌شده", "b-ok", "به نتیجه رسید"],
    dropped: ["رد شده", "b-mute", "فعلاً کنار گذاشته شد"]
  };
  const METRICS = [
    { k: "impact", t: "تأثیر", hint: "۱ = کم، ۵ = تحول‌آفرین" },
    { k: "effort", t: "سختی", hint: "۱ = ساده، ۵ = سنگین" },
    { k: "fit", t: "تناسب", hint: "۱ = بیربط، ۵ = دقیقاً کار من" }
  ];

  K.ideas = K.ideas || {};

  /* امتیاز: تأثیر ۳ · تناسب ۲ · سختی −۲  →  بازهٔ -۵ تا ۲۱ */
  K.ideas.score = function (i) {
    const impact = K.clamp(Math.round(num(i && i.impact)) || 3, 1, 5);
    const effort = K.clamp(Math.round(num(i && i.effort)) || 3, 1, 5);
    const fit = K.clamp(Math.round(num(i && i.fit)) || 3, 1, 5);
    const raw = impact * 3 + fit * 2 - effort * 2;
    const pct = Math.round(((raw + 5) / 26) * 100);
    return { raw: raw, pct: K.clamp(pct, 0, 100), impact: impact, effort: effort, fit: fit };
  };

  K.ideas.list = function (opts) {
    opts = opts || {};
    let arr = K.store.col("ideas").slice();
    if (opts.status) arr = arr.filter((i) => (i.status || "raw") === opts.status);
    if (opts.q) {
      const q = String(opts.q).toLowerCase();
      arr = arr.filter((i) => ((i.title || "") + " " + (i.desc || "") + " " + (i.tags || []).join(" ")).toLowerCase().indexOf(q) >= 0);
    }
    arr.forEach((i) => { i.__s = K.ideas.score(i); });
    if (opts.sort === "new") arr.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    else arr.sort((a, b) => b.__s.raw - a.__s.raw);
    return arr;
  };

  K.ideas.counts = function () {
    const c = { all: 0, raw: 0, review: 0, doing: 0, done: 0, dropped: 0 };
    K.store.col("ideas").forEach((i) => {
      c.all++;
      const s = i.status || "raw";
      c[s] = (c[s] || 0) + 1;
    });
    return c;
  };

  /* ------------------------------- form ---------------------------------- */
  K.ideas.new = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("ideas", pre.id) : null;
    const it = edit || pre;

    const slider = (k) =>
      U.field({
        label: METRICS.filter((m) => m.k === k)[0].t + ": <b id=" + k + "-lbl>" + K.fa(it[k] || 3) + "</b>",
        hint: METRICS.filter((m) => m.k === k)[0].hint,
        control: '<input class="inp" id="id-' + k + '" data-name="' + k + '" type="range" min="1" max="5" step="1" value="' + (it[k] || 3) +
          '" style="height:30px;padding:0" oninput="K.$(\'#' + k + '-lbl\').textContent=K.fa(this.value)">'
      });

    const m = U.formModal({
      title: edit ? "ویرایش ایده" : "ایدهٔ جدید", icon: "sparkle", wide: true,
      ok: edit ? "ذخیره" : "ثبت ایده",
      body: '<div class="grid2">' +
        U.field({ label: "عنوان ایده", req: true, control: '<input class="inp" data-name="title" value="' + K.attr(it.title || "") + '" placeholder="مثلاً: پکیج آموزش طراحی کاراکتر" autofocus>' }) +
        U.field({
          label: "وضعیت", control: U.select({
            data: 'data-name="status"', value: it.status || "raw",
            options: Object.keys(STATUS).map((s) => ({ v: s, t: STATUS[s][0] }))
          })
        }) +
        '<div class="span2">' + U.field({ label: "توضیح", control: '<textarea class="inp" data-name="desc" style="min-height:70px" placeholder="ایده در یک پاراگراف: چه چیزی، برای چه کسی، چرا حالا">' + K.esc(it.desc || "") + "</textarea>" }) + "</div>" +
        '<div class="span2">' + U.tagsInput("id-tags", it.tags || [], K.store.tagList()) + "</div>" +
        '<div class="span2"><div class="grid3">' + slider("impact") + slider("effort") + slider("fit") + "</div></div>" +
        '<div class="span2"><p class="hint" style="line-height:1.9">امتیاز = تأثیر ×۳ + تناسب ×۲ − سختی ×۲. ' +
        "ایده‌ای با تأثیر ۵، تناسب ۵ و سختی ۲ امتیاز ۲۱ می‌گیرد؛ ایده‌ی پرزحمت و کم‌اثر منفی می‌شود.</p></div>" +
        "</div>",
      after: (mm) => { U.bindTags(mm.body); },
      onSubmit: (fd) => {
        if (!String(fd.title || "").trim()) { K.toast("عنوان ایده لازم است", "err"); return false; }
        const tagsEl = K.$("#id-tags");
        const data = {
          title: String(fd.title).trim(),
          desc: String(fd.desc || "").trim(),
          status: fd.status || "raw",
          impact: K.clamp(num(fd.impact) || 3, 1, 5),
          effort: K.clamp(num(fd.effort) || 3, 1, 5),
          fit: K.clamp(num(fd.fit) || 3, 1, 5),
          tags: tagsEl ? U.tagsFrom(tagsEl.value) : []
        };
        if (edit) K.store.update("ideas", edit.id, data);
        else K.store.insert("ideas", data);
        K.toast(edit ? "ایده ذخیره شد" : "ایده ثبت شد", "ok");
        K.renderPage();
      }
    });
    return m;
  };

  /* ------------------------------ convert -------------------------------- */
  K.ideas.toProject = function (id) {
    const it = K.store.get("ideas", id); if (!it) return;
    const s = K.ideas.score(it);
    K.projects.new({
      title: it.title, desc: (it.desc || "") + "\n\n— از ایده‌بانک · امتیاز " + faNum(s.raw),
      category: "c_inner", stage: "s1", tags: it.tags || []
    });
    K.store.update("ideas", id, { status: "doing" });
  };

  K.ideas.toTask = function (id) {
    const it = K.store.get("ideas", id); if (!it) return;
    K.tasks.new({ title: it.title, desc: it.desc || "", tags: it.tags || [] });
    K.store.update("ideas", id, { status: "doing" });
  };

  /* -------------------------------- page --------------------------------- */
  const S = { q: "", status: "", sort: "score" };

  K.pages.ideas = {
    render: function (root) {
      const c = K.ideas.counts();
      const items = K.ideas.list({ q: S.q, status: S.status, sort: S.sort });
      const all = K.ideas.list({ sort: S.sort });
      const avg = all.length ? Math.round(K.sum(all, (i) => i.__s.raw) / all.length) : 0;
      const ready = all.filter((i) => i.__s.pct >= 60 && ["raw", "review"].indexOf(i.status || "raw") >= 0).length;

      const bar = U.toolbar(
        '<div class="search-box"><span>' + K.icon("search") + '</span><input class="inp" id="id-q" value="' + K.attr(S.q) + '" placeholder="جست‌وجو در ایده‌ها…"></div>' +
        '<div class="sp"></div>' +
        '<div class="seg" id="id-sort">' +
        '<button data-sort="score" class="' + (S.sort === "score" ? "on" : "") + '">امتیاز</button>' +
        '<button data-sort="new" class="' + (S.sort === "new" ? "on" : "") + '">جدیدترین</button></div>' +
        '<button class="btn btn-p" id="id-new">' + K.icon("plus") + "ایدهٔ جدید</button>"
      );

      const kpis = '<div class="kpis" style="margin-bottom:14px">' +
        U.kpi({ label: "کل ایده‌ها", icon: "sparkle", value: K.fa(c.all), foot: '<span class="hint">' + K.fa(c.dropped || 0) + " رد شده</span>" }) +
        U.kpi({ label: "میانگین امتیاز", icon: "trend", value: K.fa(avg), k: avg >= 10 ? "k-ok" : avg < 0 ? "k-warn" : "", foot: '<span class="hint">بازهٔ ‎-۵‎ تا ۲۱</span>' }) +
        U.kpi({ label: "آمادهٔ اجرا", icon: "rocket", value: K.fa(ready), k: "k-violet", foot: '<span class="hint">امتیاز ۶۰٪ به بالا</span>' }) +
        U.kpi({ label: "در حال اجرا", icon: "play", value: K.fa(c.doing || 0), k: "k-info", foot: '<span class="hint">' + K.fa(c.done || 0) + " انجام‌شده</span>" }) +
        "</div>";

      const chip = (key, label, n) =>
        '<button class="chip' + (S.status === key ? " b" : "") + '" data-if="' + key + '">' + K.esc(label) + " (" + K.fa(n) + ")</button>";
      const filters = '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:13px">' +
        chip("", "همه", c.all) +
        Object.keys(STATUS).map((s) => chip(s, STATUS[s][0], c[s] || 0)).join("") + "</div>";

      const rows = items.map((i) => {
        const s = i.__s;
        const st = STATUS[i.status || "raw"] || STATUS.raw;
        const col = s.pct >= 70 ? "var(--ok)" : s.pct >= 40 ? "var(--brand)" : s.pct >= 15 ? "var(--warn)" : "var(--text-3)";
        return '<div class="row" data-idea="' + i.id + '" style="align-items:flex-start">' +
          U.ring(s.pct, 44, 5, col, faNum(s.raw)) +
          '<div class="row-main">' +
          '<div class="row-t">' + K.esc(i.title) + "</div>" +
          (i.desc ? '<div class="row-s" style="display:block;margin-top:2px">' + K.esc(String(i.desc).slice(0, 130)) + "</div>" : "") +
          '<div class="row-s" style="margin-top:5px">' +
          '<span class="tag">تأثیر ' + K.fa(s.impact) + "</span>" +
          '<span class="tag">سختی ' + K.fa(s.effort) + "</span>" +
          '<span class="tag">تناسب ' + K.fa(s.fit) + "</span>" +
          '<span class="badge ' + st[1] + '">' + K.esc(st[0]) + "</span>" +
          (i.tags || []).slice(0, 3).map((t) => '<span class="tag">' + K.esc(t) + "</span>").join("") +
          "</div></div>" +
          '<div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">' +
          '<button class="btn btn-s btn-g" data-i-proj="' + i.id + '" title="تبدیل به پروژه">' + K.icon("kanban") + "</button>" +
          '<button class="btn btn-s btn-g" data-i-task="' + i.id + '" title="تبدیل به کار">' + K.icon("checkSquare") + "</button>" +
          '<button class="btn btn-s btn-g" data-i-edit="' + i.id + '" title="ویرایش">' + K.icon("edit") + "</button>" +
          '<button class="btn btn-s btn-g" data-i-del="' + i.id + '" title="حذف">' + K.icon("trash") + "</button>" +
          "</div></div>";
      }).join("");

      root.innerHTML = bar + kpis + filters +
        (items.length
          ? '<div class="card"><div class="card-body" style="padding:0">' + rows + "</div></div>"
          : '<div class="card">' + U.empty("sparkle", c.all ? "چیزی با این فیلتر نیست" : "ایده‌بانک خالی است",
              c.all ? "فیلتر را عوض کن." : "هر ایده‌ای که به ذهنت می‌رسد را همین‌جا بنویس — بعداً با امتیاز اولویت‌بندی می‌شود.",
              '<button class="btn btn-p btn-s" id="id-new2">' + K.icon("plus") + "اولین ایده</button>") + "</div>");

      const q = root.querySelector("#id-q");
      if (q) q.addEventListener("input", K.debounce(() => { S.q = q.value; K.renderPage(); }, 300));
      root.querySelectorAll("[data-if]").forEach((b) => { b.onclick = () => { S.status = b.dataset.if; K.renderPage(); }; });
      root.querySelectorAll("[data-sort]").forEach((b) => { b.onclick = () => { S.sort = b.dataset.sort; K.renderPage(); }; });

      const nw = root.querySelector("#id-new"); if (nw) nw.onclick = () => K.ideas.new();
      const nw2 = root.querySelector("#id-new2"); if (nw2) nw2.onclick = () => K.ideas.new();

      root.addEventListener("click", (e) => {
        const p = e.target.closest("[data-i-proj]");
        if (p) { e.stopPropagation(); K.ideas.toProject(p.dataset.iProj); return; }
        const t = e.target.closest("[data-i-task]");
        if (t) { e.stopPropagation(); K.ideas.toTask(t.dataset.iTask); return; }
        const ed = e.target.closest("[data-i-edit]");
        if (ed) { e.stopPropagation(); K.ideas.new({ id: ed.dataset.iEdit }); return; }
        const dl = e.target.closest("[data-i-del]");
        if (dl) {
          e.stopPropagation();
          K.confirm({ title: "حذف ایده", body: "ایده به سطل بازیافت می‌رود و قابل بازگردانی است.", ok: "حذف" })
            .then((y) => { if (y) { K.store.remove("ideas", dl.dataset.iDel); K.toast("به سطل بازیافت رفت", "ok"); K.renderPage(); } });
          return;
        }
        const row = e.target.closest("[data-idea]");
        if (row) K.ideas.new({ id: row.dataset.idea });
      });
    }
  };
})(window.K);
