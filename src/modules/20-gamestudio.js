/* ==========================================================================
   20 — Game Studio: production pipeline, backlog, bugs, art, release
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const G = { q: "" };
  const B = { view: "board", game: "", status: "" };
  const BG = { game: "", sev: "", status: "" };
  const GA = { game: "", kind: "" };

  const SEV = { blocker: ["مسدودکننده", "b-dang"], high: ["بالا", "b-dang"], med: ["متوسط", "b-warn"], low: ["پایین", "b-mute"] };
  const BSTAT = { open: ["باز", "b-dang"], progress: ["در حال رفع", "b-warn"], fixed: ["رفع شده", "b-info"], closed: ["بسته", "b-ok"], wontfix: ["رفع نمی‌شود", "b-mute"] };
  const FSTAT = { backlog: ["بک‌لاگ", "#64748b"], todo: ["آمادهٔ انجام", "#0b8ce8"], inprogress: ["در حال انجام", "#d98400"], review: ["بازبینی", "#8b5cf6"], done: ["انجام‌شده", "#12a150"] };
  const MOSCOW = { must: ["باید باشد", "b-dang"], should: ["بهتر است باشد", "b-warn"], could: ["می‌تواند باشد", "b-info"], wont: ["نمی‌شود این بار", "b-mute"] };
  const ART_STAGES = [
    { v: "concept", t: "کانسپت", c: "#64748b" }, { v: "sketch", t: "اسکچ", c: "#0b8ce8" },
    { v: "lineart", t: "لاین‌آرت", c: "#8b5cf6" }, { v: "color", t: "رنگ‌آمیزی", c: "#db2777" },
    { v: "final", t: "نهایی", c: "#0d9488" }, { v: "export", t: "خروجی و پیاده‌سازی", c: "#12a150" }
  ];
  const ART_KINDS = ["شخصیت", "محیط", "آبجکت", "رابط کاربری", "افکت", "صدا", "موسیقی", "انیمیشن"];

  const gstage = (id) => K.GAME_STAGES.find((x) => x.id === id) || K.GAME_STAGES[0];
  const gstageIdx = (id) => K.GAME_STAGES.findIndex((x) => x.id === id);
  K.gameStage = gstage;

  /* ================================ GAMES ================================= */
  K.pages.games = {
    render: function (root) {
      let list = K.store.col("games").slice();
      if (G.q) list = list.filter((x) => JSON.stringify(x).toLowerCase().includes(G.q.toLowerCase()));
      const totalPoints = K.sum(K.store.col("features"), (f) => f.points || 0);
      const openBugs = K.store.col("bugs").filter((b) => b.status !== "closed").length;

      root.innerHTML = U.toolbar(
        '<div class="search-box"><span>' + K.icon("search") + '</span><input class="inp" id="gq" value="' + K.attr(G.q) + '" placeholder="جست‌وجوی بازی…"></div>' +
        '<div class="sp"></div>' +
        '<span class="chip b">' + K.icon("gamepad") + K.fa(list.length) + " بازی</span>" +
        '<span class="chip b">' + K.icon("layers") + K.fa(totalPoints) + " امتیاز ویژگی</span>" +
        (openBugs ? '<span class="badge b-dang">' + K.icon("bug") + K.fa(openBugs) + " باگ باز</span>" : "") +
        '<button class="btn" id="g-guide">' + K.icon("book") + "راهنمای تولید بازی</button>" +
        '<button class="btn btn-p" id="g-new">' + K.icon("plus") + "بازی جدید</button>"
      ) + (list.length ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:14px">' +
        list.map((g) => {
          const st = gstage(g.stage), idx = gstageIdx(g.stage);
          const feats = K.store.col("features").filter((f) => f.gameId === g.id);
          const bugs = K.store.col("bugs").filter((b) => b.gameId === g.id && b.status !== "closed");
          const arts = K.store.col("gameAssets").filter((a) => a.gameId === g.id);
          const dl = g.target ? K.deadlineLabel(g.target) : null;
          return '<div class="card" data-g="' + g.id + '" style="cursor:pointer;overflow:hidden">' +
            '<div style="height:5px;background:linear-gradient(90deg,' + st.color + "," + K.colorFor(g.title) + ')"></div>' +
            '<div class="card-body">' +
            '<div style="display:flex;gap:11px;align-items:flex-start">' +
            '<div class="side-mark" style="width:44px;height:44px;font-size:21px;border-radius:13px;background:linear-gradient(140deg,' + st.color + "," + K.colorFor(g.title) + ')">' + K.icon("gamepad") + "</div>" +
            '<div style="flex:1;min-width:0"><b style="font-size:14.5px;display:block;line-height:1.6">' + K.esc(g.title) + "</b>" +
            '<div class="hint">' + K.esc(g.genre || "—") + " — " + K.esc(g.engine || "—") + "</div></div>" +
            (dl ? '<span class="badge ' + dl.c + '">' + K.esc(dl.t) + "</span>" : "") + "</div>" +
            '<div style="margin-top:12px"><div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--text-2);margin-bottom:5px">' +
            "<span>" + K.esc(st.name) + " — مرحلهٔ " + K.fa(idx + 1) + " از " + K.fa(K.GAME_STAGES.length) + "</span><b>" + K.fa(g.progress || 0) + "٪</b></div>" +
            U.bar(g.progress || 0, st.color) + "</div>" +
            '<div class="kb-meta" style="margin-top:11px">' +
            '<span class="chip b" style="height:22px">' + K.icon("layers") + K.fa(feats.length) + "</span>" +
            '<span class="chip b" style="height:22px">' + K.icon("bug") + K.fa(bugs.length) + "</span>" +
            '<span class="chip b" style="height:22px">' + K.icon("image") + K.fa(arts.length) + "</span>" +
            (g.platforms || []).slice(0, 2).map((p) => '<span class="tag">' + K.esc(p) + "</span>").join("") +
            "</div></div></div>";
        }).join("") + "</div>"
        : '<div class="card">' + U.empty("gamepad", "بازی‌ای ثبت نشده", "اولین پروژهٔ بازی خود را بسازید و پایپ‌لاین تولید آن را مدیریت کنید.", '<button class="btn btn-p" id="g-new2">' + K.icon("plus") + "بازی جدید</button>") + "</div>");

      const q = root.querySelector("#gq");
      q.addEventListener("input", K.debounce(() => { G.q = q.value; K.renderPage(); setTimeout(() => { const n = K.$("#gq"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 10); }, 300));
      const n1 = root.querySelector("#g-new") || root.querySelector("#g-new2"); if (n1) n1.onclick = () => K.games.new();
      root.querySelector("#g-guide").onclick = () => guideModal();
      root.addEventListener("click", (e) => { const c = e.target.closest("[data-g]"); if (c) K.games.open(c.dataset.g); });
    }
  };

  K.games = K.games || {};
  K.games.new = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("games", pre.id) : null;
    const g = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش بازی" : "بازی جدید", icon: "gamepad", wide: true, ok: edit ? "ذخیره" : "ساخت بازی",
      body: '<div class="grid2">' +
        U.field({ label: "نام بازی", req: true, control: '<input class="inp" data-name="title" value="' + K.attr(g.title || "") + '" placeholder="مثلاً: سفری در نور" autofocus>' }) +
        U.field({ label: "موتور بازی", control: '<input class="inp" data-name="engine" list="eng-l" value="' + K.attr(g.engine || "") + '" placeholder="Godot / Unity / Unreal"><datalist id="eng-l"><option value="Godot"><option value="Unity"><option value="Unreal Engine"><option value="GameMaker"><option value="Construct"><option value="سفارشی (کدنویسی)"></datalist>' }) +
        U.field({ label: "ژانر", control: '<input class="inp" data-name="genre" value="' + K.attr(g.genre || "") + '" placeholder="پلتفرمر، معمایی، نقش‌آفرینی…">' }) +
        U.field({ label: "پلتفرم‌های هدف", control: '<input class="inp" data-name="platforms" value="' + K.attr((g.platforms || []).join("، ")) + '" placeholder="Android، Windows، Web">' }) +
        U.field({ label: "مرحلهٔ تولید", control: U.select({ data: 'data-name="stage"', value: g.stage || "g1", options: K.GAME_STAGES.map((s) => ({ v: s.id, t: s.name })) }) }) +
        U.field({ label: "پروژهٔ مرتبط", control: U.select({ data: 'data-name="projectId"', placeholder: "— هیچ —", value: g.projectId || "", options: K.store.col("projects").map((p) => ({ v: p.id, t: p.title })) }) }) +
        U.dateField({ id: "gm-s", label: "شروع تولید", value: g.start || "" }) +
        U.dateField({ id: "gm-t", label: "هدف انتشار", value: g.target || "" }) +
        U.progressPicker("gm-p", g.progress || 0) +
        U.field({ label: "تیم", control: '<input class="inp" data-name="team" value="' + K.attr(g.team || "") + '" placeholder="تنها / اسامی همکاران">' }) +
        '<div class="span2">' + U.field({ label: "ایدهٔ یک‌خطی (Pitch)", control: '<input class="inp" data-name="pitch" value="' + K.attr(g.pitch || "") + '" placeholder="در یک جمله، بازی دربارهٔ چیست؟">' }) + "</div>" +
        '<div class="span2">' + U.field({ label: "مخاطب هدف", control: '<input class="inp" data-name="audience" value="' + K.attr(g.audience || "") + '">' }) + "</div>" +
        U.field({ label: "مدل درآمدی", control: '<input class="inp" data-name="monetization" value="' + K.attr(g.monetization || "") + '" placeholder="یک‌باره، رایگان با تبلیغ، نسخهٔ ویژه">' }) +
        U.field({ label: "بودجه (تومان)", control: '<input class="inp" data-name="budget" type="number" value="' + (g.budget || "") + '" style="direction:ltr;text-align:end">' }) +
        '<div class="span2">' + U.tagsInput("gm-tags", g.tags, ["شخصی", "سفارشی", "دوبعدی", "سه‌بعدی", "موبایل", "PC"]) + "</div>" +
        "</div>",
      after: (mm) => { U.bindDates(mm.body); U.bindTags(mm.body); },
      onSubmit: (fd) => {
        if (!fd.title) { K.toast("نام بازی لازم است", "err"); return false; }
        fd.start = U.dateValue("gm-s"); fd.target = U.dateValue("gm-t");
        fd.platforms = U.tagsFrom(fd.platforms); fd.tags = U.tagsFrom(K.$("#gm-tags").value);
        fd.progress = Number(fd.progress) || 0;
        if (edit) K.store.update("games", edit.id, fd);
        else {
          const tasks = (K.GAME_STAGE_TASKS[fd.stage] || []).map((t, i) => ({ id: "gk" + i, t: t, done: false }));
          K.store.insert("games", Object.assign({ checklist: tasks }, fd));
        }
        K.toast("بازی ذخیره شد", "ok"); K.renderPage();
      }
    });
  };

  /* --------------------------- game detail ------------------------------- */
  K.games.open = function (id) {
    const g = K.store.get("games", id); if (!g) return;
    const st = gstage(g.stage), idx = gstageIdx(g.stage);
    const feats = K.store.col("features").filter((f) => f.gameId === id);
    const bugs = K.store.col("bugs").filter((b) => b.gameId === id);
    const arts = K.store.col("gameAssets").filter((a) => a.gameId === id);
    const tests = K.store.col("playtests").filter((p) => p.gameId === id);
    const builds = K.store.col("builds").filter((b) => b.gameId === id);
    const docs = K.store.col("designDocs").filter((d) => d.gameId === id);
    const checks = K.store.col("storeChecks").filter((c) => c.gameId === id);
    const doneTasks = (g.checklist || []).filter((x) => x.done).length;
    const openBugs = bugs.filter((b) => b.status !== "closed");
    const pts = K.sum(feats.filter((f) => f.status !== "done"), (f) => f.points || 0);

    const m = K.modal({
      title: g.title, icon: "gamepad", wide: true,
      head: '<span class="badge b-brand">' + K.esc(st.name) + "</span>",
      body:
        /* pipeline bar */
        '<div class="card" style="margin-bottom:14px;overflow-x:auto"><div class="pipe" id="gpipe">' +
        K.GAME_STAGES.map((s, i) => '<div class="pipe-step ' + (i < idx ? "done" : i === idx ? "now" : "") + '" data-gs="' + s.id + '">' +
          '<b>' + K.esc(s.name) + "</b><small>" + (i < idx ? "تکمیل" : i === idx ? "مرحلهٔ جاری" : "در انتظار") + "</small></div>").join("") +
        "</div></div>" +

        /* KPIs */
        '<div class="grid4" style="margin-bottom:14px">' +
        '<div class="kpi" style="padding:11px"><div class="kpi-top">' + K.ico("target") + "پیشرفت</div><div class='kpi-val' style='font-size:19px'>" + K.fa(g.progress || 0) + "٪</div>" + U.bar(g.progress || 0, st.color) + "</div>" +
        '<div class="kpi" style="padding:11px"><div class="kpi-top">' + K.ico("checkSquare") + "کارهای مرحله</div><div class='kpi-val' style='font-size:19px'>" + K.fa(doneTasks) + "/" + K.fa((g.checklist || []).length) + "</div></div>" +
        '<div class="kpi" style="padding:11px"><div class="kpi-top">' + K.ico("layers") + "امتیاز باقی‌مانده</div><div class='kpi-val' style='font-size:19px'>" + K.fa(pts) + '</div><div class="hint">' + K.fa(feats.length) + " ویژگی</div></div>" +
        '<div class="kpi" style="padding:11px"><div class="kpi-top">' + K.ico("bug") + "باگ باز</div><div class='kpi-val' style='font-size:19px'>" + K.fa(openBugs.length) + '</div><div class="hint">از ' + K.fa(bugs.length) + " باگ</div></div>" +
        "</div>" +

        /* overview + checklist */
        '<div class="grid2">' +
        "<div>" +
        U.card({
          title: "شناسنامهٔ بازی", icon: "info",
          body: (g.pitch ? '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">ایدهٔ یک‌خطی</div><div class="row-t">' + K.esc(g.pitch) + "</div></div></div>" : "") +
            '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">ژانر / موتور</div><div class="row-t">' + K.esc(g.genre || "—") + " — " + K.esc(g.engine || "—") + "</div></div></div>" +
            '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">پلتفرم‌ها</div><div class="row-t">' + K.esc((g.platforms || []).join("، ") || "—") + "</div></div></div>" +
            '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">مخاطب هدف</div><div class="row-t">' + K.esc(g.audience || "—") + "</div></div></div>" +
            '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">مدل درآمدی</div><div class="row-t">' + K.esc(g.monetization || "—") + "</div></div></div>" +
            '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">تیم</div><div class="row-t">' + K.esc(g.team || "—") + "</div></div></div>" +
            '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">زمان‌بندی</div><div class="row-t">' + (g.start ? K.fmtJ(K.fromKey(g.start), "mid") : "—") + " تا " + (g.target ? K.fmtJ(K.fromKey(g.target), "mid") : "—") + "</div></div></div>"
        }) +
        '<div style="margin-top:12px">' + U.card({
          title: "کارهای مرحلهٔ «" + st.name + "»", icon: "checkSquare",
          body: '<p class="hint" style="margin-bottom:8px">' + K.esc(st.desc) + "</p>" +
            '<div id="g-cl">' + ((g.checklist || []).length ? (g.checklist || []).map((x, i) =>
              '<label style="display:flex;gap:9px;align-items:flex-start;padding:5px 3px;cursor:pointer;font-size:13px"><input type="checkbox" data-gck="' + i + '"' + (x.done ? " checked" : "") + ' style="margin-top:5px"><span style="' + (x.done ? "text-decoration:line-through;color:var(--text-3)" : "") + '">' + K.esc(x.t) + "</span></label>").join("")
              : '<p class="hint">برای این مرحله کاری تعریف نشده. با دکمهٔ پایین چک‌لیست استاندارد را بسازید.</p>') + "</div>" +
            '<div style="display:flex;gap:7px;margin-top:9px"><button class="btn btn-s" id="g-cl-std">' + K.icon("wand") + "ساخت چک‌لیست استاندارد</button>" +
            '<button class="btn btn-s" id="g-cl-add">' + K.icon("plus") + "افزودن</button></div>"
        }) + "</div>" +
        "</div>" +

        "<div>" +
        U.card({
          title: "ویژگی‌های در جریان", icon: "layers",
          body: feats.length ? feats.slice(0, 8).map((f) => '<div class="row" data-f="' + f.id + '"><i class="dot" style="background:' + FSTAT[f.status][1] + '"></i>' +
            '<div class="row-main"><div class="row-t">' + K.esc(f.title) + '</div><div class="row-s">' + K.esc(FSTAT[f.status][0]) + " — " + K.fa(f.points || 0) + " امتیاز</div></div>" +
            U.badge(MOSCOW[f.prio][0], MOSCOW[f.prio][1]) + "</div>").join("") : '<p class="hint">ویژگی‌ای ثبت نشده.</p>'
        }) +
        (arts.length ? '<div style="margin-top:12px">' + U.card({
          title: "پایپ‌لاین دارایی هنری", icon: "image",
          body: '<div style="display:flex;gap:5px;margin-bottom:10px">' + ART_STAGES.map((s) => {
            const n = arts.filter((a) => a.stage === s.v).length;
            return '<div style="flex:1;text-align:center"><div style="height:6px;border-radius:9px;background:' + (n ? s.c : "var(--surface-3)") + '"></div><div class="hint" style="font-size:9.5px;margin-top:3px">' + K.esc(s.t) + "<br><b>" + K.fa(n) + "</b></div></div>";
          }).join("") + "</div>" + arts.slice(0, 6).map((a) => '<div class="row" style="cursor:default"><div class="row-main"><div class="row-t">' + K.esc(a.name) + '</div><div class="row-s">' + K.esc(a.kind) + " — " + K.esc((ART_STAGES.find((x) => x.v === a.stage) || {}).t || "") + "</div>" + U.bar(a.progress || 0) + "</div></div>").join("")
        }) + "</div>" : "") +
        (tests.length ? '<div style="margin-top:12px">' + U.card({
          title: "بازخورد بازیکنان", icon: "users",
          body: tests.slice(0, 3).map((t) => '<div class="row" style="cursor:default;align-items:flex-start"><span style="color:var(--brand)">' + K.icon("message") + "</span>" +
            '<div class="row-main"><div class="row-s">' + K.fmtJ(K.fromKey(t.date), "mid") + " — " + K.fa(t.players) + ' بازیکن</div><div class="row-t" style="font-weight:500">' + K.esc(t.good || "") + "</div>" +
            '<div class="row-s" style="color:var(--danger)">' + K.esc(t.bad || "") + "</div>" + (t.action ? '<div class="row-s">اقدام: ' + K.esc(t.action) + "</div>" : "") + "</div></div>").join("")
        }) + "</div>" : "") +
        (docs.length ? '<div style="margin-top:12px">' + U.card({ title: "مستندات طراحی", icon: "file", body: docs.map((d) => '<div class="row" data-doc="' + d.id + '"><span style="color:var(--text-3)">' + K.icon("file") + '</span><div class="row-main"><div class="row-t">' + K.esc(d.title) + "</div></div>" + K.icon("chevronL") + "</div>").join("") }) + "</div>" : "") +
        "</div></div>",

      foot: '<button class="btn btn-g" id="g-edit">' + K.icon("edit") + "ویرایش" +
        '</button><button class="btn btn-g" id="g-feat">' + K.icon("plus") + "ویژگی</button>" +
        '<button class="btn btn-g" id="g-bug">' + K.icon("bug") + "باگ</button>" +
        '<button class="btn btn-g" id="g-art">' + K.icon("image") + "دارایی هنری</button>" +
        '<button class="btn btn-g" id="g-build">' + K.icon("rocket") + "بیلد</button>" +
        '<div class="sp"></div><button class="btn" data-close>بستن</button>',
      after: (mm) => {
        mm.body.querySelector("#gpipe").addEventListener("click", (e) => {
          const s = e.target.closest("[data-gs]"); if (!s) return;
          const sid = s.dataset.gs;
          K.confirm({
            title: "تغییر مرحلهٔ تولید", body: "بازی به مرحلهٔ «" + gstage(sid).name + "» منتقل شود؟ چک‌لیست این مرحله ساخته می‌شود.",
            ok: "انتقال"
          }).then((y) => {
            if (!y) return;
            const tasks = (K.GAME_STAGE_TASKS[sid] || []).map((t, i) => ({ id: "gk" + i, t: t, done: false }));
            const prog = Math.round((gstageIdx(sid) / (K.GAME_STAGES.length - 1)) * 100);
            K.store.update("games", id, { stage: sid, checklist: tasks, progress: prog });
            mm.close(); K.games.open(id); K.toast("مرحله تغییر کرد", "ok");
          });
        });
        mm.body.querySelector("#g-cl").addEventListener("change", (e) => {
          const c = e.target.closest("[data-gck]"); if (!c) return;
          const list = K.clone(g.checklist || []);
          list[+c.dataset.gck].done = c.checked;
          const dn = list.filter((x) => x.done).length;
          K.store.update("games", id, { checklist: list });
          mm.close(); K.games.open(id);
        });
        mm.body.querySelector("#g-cl-std").onclick = () => {
          const tasks = (K.GAME_STAGE_TASKS[g.stage] || []).map((t, i) => ({ id: "gk" + i, t: t, done: false }));
          K.store.update("games", id, { checklist: tasks }); mm.close(); K.games.open(id);
          K.toast("چک‌لیست استاندارد ساخته شد", "ok");
        };
        mm.body.querySelector("#g-cl-add").onclick = () => {
          const t = prompt("عنوان کار جدید:"); if (!t) return;
          K.store.update("games", id, { checklist: (g.checklist || []).concat([{ id: K.uid("gk"), t: t, done: false }]) });
          mm.close(); K.games.open(id);
        };
        mm.foot.querySelector("#g-edit").onclick = () => { mm.close(); K.games.new({ id: id }); };
        mm.foot.querySelector("#g-feat").onclick = () => K.backlog.new({ gameId: id });
        mm.foot.querySelector("#g-bug").onclick = () => K.bugs.new({ gameId: id });
        mm.foot.querySelector("#g-art").onclick = () => K.gassets.new({ gameId: id });
        mm.foot.querySelector("#g-build").onclick = () => K.release.newBuild({ gameId: id });
        mm.body.addEventListener("click", (e) => {
          const d = e.target.closest("[data-doc]"); if (d) { mm.close(); K.notes.open(d.dataset.doc); }
        });
      }
    });
  };

  /* =============================== BACKLOG ================================ */
  K.pages.backlog = {
    render: function (root) {
      const games = K.store.col("games");
      let feats = K.store.col("features").slice();
      if (B.game) feats = feats.filter((f) => f.gameId === B.game);
      if (B.status) feats = feats.filter((f) => f.status === B.status);
      const sprints = K.store.col("sprints");
      const active = sprints.find((s) => s.status === "active");

      root.innerHTML = U.toolbar(
        '<div class="seg" id="bv"><button data-v="board" class="' + (B.view === "board" ? "on" : "") + '">' + K.icon("kanban") + " تخته</button>" +
        '<button data-v="sprint" class="' + (B.view === "sprint" ? "on" : "") + '">' + K.icon("target") + " اسپرینت</button></div>" +
        U.select({ id: "bg", placeholder: "همهٔ بازی‌ها", value: B.game, options: games.map((g) => ({ v: g.id, t: g.title })) }) +
        '<div class="sp"></div>' +
        '<span class="chip b">' + K.fa(feats.length) + " ویژگی</span>" +
        '<span class="chip b">' + K.fa(K.sum(feats.filter((f) => f.status !== "done"), (f) => f.points || 0)) + " امتیاز باقی‌مانده</span>" +
        (active ? '<span class="badge b-brand">' + K.icon("target") + "اسپرینت فعال: " + K.esc(active.title) + "</span>" : "") +
        '<button class="btn" id="b-sprint">' + K.icon("plus") + "اسپرینت جدید</button>" +
        '<button class="btn btn-p" id="b-new">' + K.icon("plus") + "ویژگی جدید</button>"
      ) + '<div id="bbody"></div>';

      const body = root.querySelector("#bbody");
      if (B.view === "sprint") sprintView(body, feats, sprints); else boardView(body, feats);

      root.querySelector("#bv").addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b) { B.view = b.dataset.v; K.renderPage(); } });
      root.querySelector("#bg").onchange = (e) => { B.game = e.target.value; K.renderPage(); };
      root.querySelector("#b-new").onclick = () => K.backlog.new({ gameId: B.game });
      root.querySelector("#b-sprint").onclick = () => K.backlog.newSprint();
    }
  };

  function boardView(body, feats) {
    U.kanban(body, {
      id: "fkb",
      cols: Object.keys(FSTAT).map((k) => ({ id: k, name: FSTAT[k][0], color: FSTAT[k][1], items: feats.filter((f) => f.status === k) })),
      card: (f) => {
        const g = K.store.game(f.gameId);
        return '<b>' + K.esc(f.title) + "</b>" +
          '<div class="kb-meta">' + U.badge(MOSCOW[f.prio][0], MOSCOW[f.prio][1]) +
          '<span class="chip" style="height:20px">' + K.fa(f.points || 0) + " امتیاز</span>" +
          (g ? '<span class="hint">' + K.esc(g.title) + "</span>" : "") + "</div>";
      },
      sumOf: (f) => f.points || 0,
      onMove: (id, status) => {
        const f = K.store.get("features", id);
        const patch = { status: status };
        if (status === "done") patch.doneAt = K.nowISO();
        K.store.update("features", id, patch);
        if (f.gameId) {
          const g = K.store.game(f.gameId);
          const all = K.store.col("features").filter((x) => x.gameId === f.gameId);
          const done = all.filter((x) => x.status === "done").length;
          if (g && all.length) K.store.update("games", f.gameId, { progress: K.clamp(Math.round((done / all.length) * 100), 0, 100) });
        }
        K.renderPage();
      },
      onCard: (id) => K.backlog.new({ id: id }),
      onAdd: (status) => K.backlog.new({ status: status, gameId: B.game })
    });
  }

  function sprintView(body, feats, sprints) {
    const active = sprints.find((s) => s.status === "active");
    const list = active ? feats.filter((f) => f.sprintId === active.id) : [];
    const done = list.filter((f) => f.status === "done");
    const totalPts = K.sum(list, (f) => f.points || 0), donePts = K.sum(done, (f) => f.points || 0);
    const days = active ? Math.max(1, Math.round((K.fromKey(active.end) - K.fromKey(active.start)) / 86400000) + 1) : 0;
    const passed = active ? K.clamp(Math.round((K.today() - K.fromKey(active.start)) / 86400000) + 1, 0, days) : 0;
    // burndown ideal vs actual
    const ideal = [], actual = [];
    for (let i = 0; i <= days; i++) ideal.push(Math.round(totalPts * (1 - i / Math.max(1, days))));
    const perDay = {};
    done.forEach((f) => { if (f.doneAt) { const k = K.fmtG(new Date(f.doneAt)); perDay[k] = (perDay[k] || 0) + (f.points || 0); } });
    let acc = 0;
    for (let i = 0; i <= days; i++) {
      const d = K.fmtG(K.addDays(K.fromKey(active ? active.start : K.fmtG(K.today())), i));
      if (i <= passed) acc += (perDay[d] || 0);
      actual.push(i <= passed ? Math.max(0, totalPts - acc) : null);
    }
    const labels = [];
    for (let i = 0; i <= days; i++) labels.push(K.fmtJ(K.addDays(K.fromKey(active ? active.start : K.fmtG(K.today())), i), "day"));

    body.innerHTML = active ?
      '<div class="kpis" style="margin-bottom:14px">' +
      U.kpi({ label: "اسپرینت", icon: "target", value: K.esc(active.title), k: "k-info", foot: '<span class="hint">' + K.fmtJ(K.fromKey(active.start), "mid") + " تا " + K.fmtJ(K.fromKey(active.end), "mid") + "</span>" }) +
      U.kpi({ label: "روز باقی‌مانده", icon: "clock", value: K.fa(Math.max(0, days - passed)), k: Math.max(0, days - passed) <= 3 ? "k-warn" : "" }) +
      U.kpi({ label: "امتیاز تکمیل‌شده", icon: "checkCircle", value: K.fa(donePts) + " / " + K.fa(totalPts), k: "k-ok", foot: U.bar(K.pct(donePts, totalPts || 1), "var(--ok)") }) +
      U.kpi({ label: "ویژگی‌ها", icon: "layers", value: K.fa(done.length) + " / " + K.fa(list.length), k: "k-violet" }) +
      "</div>" +
      U.card({ title: "نمودار فرسایش (Burndown)", icon: "trend", body: U.lineChart({ labels: labels, height: 230, series: [{ name: "ایده‌آل", color: "var(--text-3)", points: ideal, fill: false }, { name: "واقعی", color: "var(--brand)", points: actual.map((x) => x == null ? 0 : x) }] }) }) +
      '<div style="margin-top:14px">' + U.card({
        title: "ویژگی‌های اسپرینت", icon: "list",
        actions: '<button class="btn btn-s btn-g" id="sp-add">' + K.icon("plus") + "افزودن ویژگی</button>",
        body: list.length ? U.table([{ t: "ویژگی" }, { t: "بازی" }, { t: "اولویت" }, { t: "امتیاز" }, { t: "وضعیت" }, { t: "" }],
          list.map((f) => '<tr data-f="' + f.id + '">' + U.td("<b>" + K.esc(f.title) + "</b>") + U.td(K.esc((K.store.game(f.gameId) || {}).title || "—")) +
            U.td(U.badge(MOSCOW[f.prio][0], MOSCOW[f.prio][1])) + U.td(K.fa(f.points || 0)) +
            U.td('<span class="chip" style="background:' + K.hex2rgba(FSTAT[f.status][1], .14) + ";color:" + FSTAT[f.status][1] + '">' + K.esc(FSTAT[f.status][0]) + "</span>") +
            U.td('<button class="btn btn-g btn-ico btn-s" data-rm="' + f.id + '">' + K.icon("x") + "</button>") + "</tr>")) : U.empty("layers", "اسپرینت خالی است")
      }) + "</div>" +
      '<div style="margin-top:14px">' + U.card({
        title: "همهٔ اسپرینت‌ها", icon: "clipboard",
        body: sprints.length ? sprints.map((s) => '<div class="row" data-sp="' + s.id + '"><i class="dot" style="background:' + (s.status === "active" ? "var(--ok)" : s.status === "done" ? "var(--text-3)" : "var(--warn)") + '"></i>' +
          '<div class="row-main"><div class="row-t">' + K.esc(s.title) + '</div><div class="row-s">' + K.fmtJ(K.fromKey(s.start), "mid") + " تا " + K.fmtJ(K.fromKey(s.end), "mid") + " — " + K.esc(s.goal || "") + "</div></div>" +
          '<span class="badge ' + (s.status === "active" ? "b-ok" : s.status === "done" ? "b-mute" : "b-warn") + '">' + (s.status === "active" ? "فعال" : s.status === "done" ? "پایان‌یافته" : "برنامه‌ریزی‌شده") + "</span></div>").join("") : '<p class="hint">اسپرینتی ساخته نشده.</p>'
      }) + "</div>"
      : '<div class="card">' + U.empty("target", "اسپرینت فعالی وجود ندارد", "برای برنامه‌ریزی دوره‌ای تولید، یک اسپرینت با تاریخ شروع و پایان بسازید و ویژگی‌ها را به آن اختصاص دهید.", '<button class="btn btn-p" id="sp-new">' + K.icon("plus") + "اسپرینت جدید</button>") + "</div>";

    const add = body.querySelector("#sp-add");
    if (add) add.onclick = () => {
      const rest = K.store.col("features").filter((f) => f.sprintId !== active.id);
      const m = K.modal({
        title: "افزودن ویژگی به اسپرینت", icon: "plus", slim: true,
        body: rest.length ? rest.map((f) => '<label style="display:flex;gap:9px;align-items:center;padding:7px 4px;cursor:pointer"><input type="checkbox" data-add-f="' + f.id + '"><span>' + K.esc(f.title) + '</span><span class="chip" style="margin-inline-start:auto">' + K.fa(f.points || 0) + " امتیاز</span></label>").join("") : '<p class="hint">ویژگی دیگری نیست.</p>',
        foot: '<div class="sp"></div><button class="btn" data-close>انصراف</button><button class="btn btn-p" id="sp-addok">افزودن</button>'
      });
      m.foot.querySelector("#sp-addok").onclick = () => {
        K.$$("[data-add-f]", m.body).filter((c) => c.checked).forEach((c) => K.store.update("features", c.dataset.addF, { sprintId: active.id }));
        m.close(); K.renderPage(); K.toast("ویژگی‌ها افزوده شد", "ok");
      };
    };
    const nw = body.querySelector("#sp-new"); if (nw) nw.onclick = () => K.backlog.newSprint();
    body.addEventListener("click", (e) => {
      const rm = e.target.closest("[data-rm]"); if (rm) { K.store.update("features", rm.dataset.rm, { sprintId: "" }); K.renderPage(); return; }
      const r = e.target.closest("[data-f]"); if (r) K.backlog.new({ id: r.dataset.f });
      const s = e.target.closest("[data-sp]"); if (s) K.backlog.newSprint({ id: s.dataset.sp });
    });
  }

  K.backlog = K.backlog || {};
  K.backlog.new = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("features", pre.id) : null;
    const f = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش ویژگی" : "ویژگی جدید", icon: "layers", ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        '<div class="span2">' + U.field({ label: "عنوان ویژگی", req: true, control: '<input class="inp" data-name="title" value="' + K.attr(f.title || "") + '" placeholder="مثلاً: سیستم ذخیرهٔ خودکار" autofocus>' }) + "</div>" +
        U.field({ label: "بازی", control: U.select({ data: 'data-name="gameId"', placeholder: "— انتخاب —", value: f.gameId || "", options: K.store.col("games").map((g) => ({ v: g.id, t: g.title })) }) }) +
        U.field({ label: "اولویت (MoSCoW)", control: U.select({ data: 'data-name="prio"', value: f.prio || "should", options: Object.keys(MOSCOW).map((k) => ({ v: k, t: MOSCOW[k][0] })) }) }) +
        U.field({ label: "امتیاز داستان", control: '<input class="inp" data-name="points" type="number" value="' + (f.points || 0) + '" style="direction:ltr;text-align:end" placeholder="1، 2، 3، 5، 8">' }) +
        U.field({ label: "وضعیت", control: U.select({ data: 'data-name="status"', value: f.status || "backlog", options: Object.keys(FSTAT).map((k) => ({ v: k, t: FSTAT[k][0] })) }) }) +
        U.field({ label: "اسپرینت", control: U.select({ data: 'data-name="sprintId"', placeholder: "— بدون اسپرینت —", value: f.sprintId || "", options: K.store.col("sprints").map((s) => ({ v: s.id, t: s.title })) }) }) +
        '<div class="span2">' + U.field({ label: "توضیح", control: '<textarea class="inp" data-name="note" style="min-height:80px" placeholder="معیار پذیرش، جزئیات پیاده‌سازی…">' + K.esc(f.note || "") + "</textarea>" }) + "</div>" +
        "</div>",
      foot: (edit ? '<button class="btn btn-g btn-d" id="f-del">' + K.icon("trash") + "حذف</button>" : "") + '<div class="sp"></div><button class="btn" data-close>انصراف</button><button class="btn btn-p" id="f-ok">' + (edit ? "ذخیره" : "افزودن") + "</button>",
      after: (mm) => {
        if (edit) mm.foot.querySelector("#f-del").onclick = async () => { if (await K.confirm({ body: "این ویژگی حذف شود؟", danger: true, ok: "حذف" })) { K.store.remove("features", edit.id); mm.close(); K.renderPage(); } };
        mm.foot.querySelector("#f-ok").onclick = () => {
          const fd = {};
          K.$$("#frm [data-name]", mm.body).forEach((el) => { fd[el.dataset.name] = el.type === "number" ? (Number(el.value) || 0) : el.value; });
          if (!fd.title) { K.toast("عنوان لازم است", "err"); return; }
          if (edit) K.store.update("features", edit.id, fd); else K.store.insert("features", fd);
          mm.close(); K.renderPage(); K.toast("ذخیره شد", "ok");
        };
      }
    });
  };

  K.backlog.newSprint = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("sprints", pre.id) : null;
    const s = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش اسپرینت" : "اسپرینت جدید", icon: "target", ok: edit ? "ذخیره" : "ساخت",
      body: '<div class="grid2">' +
        '<div class="span2">' + U.field({ label: "عنوان اسپرینت", req: true, control: '<input class="inp" data-name="title" value="' + K.attr(s.title || "اسپرینت " + (K.store.col("sprints").length + 1)) + '" autofocus>' }) + "</div>" +
        U.dateField({ id: "sp-s", label: "شروع", value: s.start || K.fmtG(K.today()) }) +
        U.dateField({ id: "sp-e", label: "پایان", value: s.end || K.fmtG(K.addDays(K.today(), 13)) }) +
        U.field({ label: "وضعیت", control: U.select({ data: 'data-name="status"', value: s.status || "planned", options: [{ v: "planned", t: "برنامه‌ریزی‌شده" }, { v: "active", t: "فعال" }, { v: "done", t: "پایان‌یافته" }] }) }) +
        U.field({ label: "بازی", control: U.select({ data: 'data-name="gameId"', placeholder: "— همه —", value: s.gameId || "", options: K.store.col("games").map((g) => ({ v: g.id, t: g.title })) }) }) +
        '<div class="span2">' + U.field({ label: "هدف اسپرینت", control: '<input class="inp" data-name="goal" value="' + K.attr(s.goal || "") + '" placeholder="در پایان این دوره چه چیزی آماده می‌شود؟">' }) + "</div>" +
        "</div>",
      after: (mm) => U.bindDates(mm.body),
      onSubmit: (fd) => {
        if (!fd.title) { K.toast("عنوان لازم است", "err"); return false; }
        fd.start = U.dateValue("sp-s"); fd.end = U.dateValue("sp-e");
        if (edit) K.store.update("sprints", edit.id, fd); else K.store.insert("sprints", fd);
        K.toast("اسپرینت ذخیره شد", "ok"); K.renderPage();
      }
    });
  };

  /* ================================= BUGS ================================= */
  K.pages.bugs = {
    render: function (root) {
      let list = K.store.col("bugs").slice();
      if (BG.game) list = list.filter((b) => b.gameId === BG.game);
      if (BG.sev) list = list.filter((b) => b.sev === BG.sev);
      if (BG.status) list = list.filter((b) => b.status === BG.status);
      list.sort((a, b) => ({ blocker: 0, high: 1, med: 2, low: 3 })[a.sev] - ({ blocker: 0, high: 1, med: 2, low: 3 })[b.sev]);
      const open = K.store.col("bugs").filter((b) => b.status !== "closed").length;
      const blocker = K.store.col("bugs").filter((b) => b.sev === "blocker" && b.status !== "closed").length;

      root.innerHTML = U.toolbar(
        U.select({ id: "bg-game", placeholder: "همهٔ بازی‌ها", value: BG.game, options: K.store.col("games").map((g) => ({ v: g.id, t: g.title })) }) +
        U.select({ id: "bg-sev", placeholder: "همهٔ شدت‌ها", value: BG.sev, options: Object.keys(SEV).map((k) => ({ v: k, t: SEV[k][0] })) }) +
        U.select({ id: "bg-st", placeholder: "همهٔ وضعیت‌ها", value: BG.status, options: Object.keys(BSTAT).map((k) => ({ v: k, t: BSTAT[k][0] })) }) +
        '<div class="sp"></div>' +
        (blocker ? '<span class="badge b-dang">' + K.icon("alert") + K.fa(blocker) + " مسدودکننده</span>" : "") +
        '<span class="chip b">' + K.fa(open) + " باگ باز</span>" +
        '<button class="btn btn-p" id="bg-new">' + K.icon("plus") + "ثبت باگ</button>"
      ) + U.card({
        title: "فهرست باگ‌ها", icon: "bug",
        body: U.table([{ t: "شدت" }, { t: "عنوان" }, { t: "بازی" }, { t: "شرح بازتولید" }, { t: "وضعیت" }, { t: "" }],
          list.map((b) => '<tr data-b="' + b.id + '">' +
            U.td(U.badge(SEV[b.sev][0], SEV[b.sev][1])) +
            U.td("<b>" + K.esc(b.title) + "</b>" + (b.note ? '<div class="row-s">' + K.esc(b.note) + "</div>" : "")) +
            U.td(K.esc((K.store.game(b.gameId) || {}).title || "—")) +
            U.td('<span style="font-size:12px;color:var(--text-2)">' + K.esc((b.repro || "—").slice(0, 60)) + "</span>") +
            U.td('<span class="chip" style="background:' + K.hex2rgba(BSTAT[b.status][1], .14) + ";color:" + BSTAT[b.status][1] + '">' + K.esc(BSTAT[b.status][0]) + "</span>") +
            U.td('<button class="btn btn-g btn-ico btn-s" data-close-bug="' + b.id + '" title="بستن باگ">' + K.icon("check") + '</button><button class="btn btn-g btn-ico btn-s" data-del="' + b.id + '">' + K.icon("trash") + "</button>") + "</tr>"),
          { empty: "باگی ثبت نشده — عالی!", emptyIcon: "checkCircle" })
      });

      root.querySelector("#bg-game").onchange = (e) => { BG.game = e.target.value; K.renderPage(); };
      root.querySelector("#bg-sev").onchange = (e) => { BG.sev = e.target.value; K.renderPage(); };
      root.querySelector("#bg-st").onchange = (e) => { BG.status = e.target.value; K.renderPage(); };
      root.querySelector("#bg-new").onclick = () => K.bugs.new({ gameId: BG.game });
      root.addEventListener("click", (e) => {
        const cb = e.target.closest("[data-close-bug]"); if (cb) { e.stopPropagation(); K.store.update("bugs", cb.dataset.closeBug, { status: "closed" }); K.renderPage(); K.renderNav(); return; }
        const del = e.target.closest("[data-del]"); if (del) { e.stopPropagation(); K.confirm({ body: "این باگ حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("bugs", del.dataset.del); K.renderPage(); } }); return; }
        const r = e.target.closest("[data-b]"); if (r) K.bugs.new({ id: r.dataset.b });
      });
    }
  };

  K.bugs = K.bugs || {};
  K.bugs.new = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("bugs", pre.id) : null;
    const b = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش باگ" : "ثبت باگ جدید", icon: "bug", ok: edit ? "ذخیره" : "ثبت",
      body: '<div class="grid2">' +
        '<div class="span2">' + U.field({ label: "عنوان باگ", req: true, control: '<input class="inp" data-name="title" value="' + K.attr(b.title || "") + '" placeholder="چه چیزی درست کار نمی‌کند؟" autofocus>' }) + "</div>" +
        U.field({ label: "بازی", control: U.select({ data: 'data-name="gameId"', placeholder: "— انتخاب —", value: b.gameId || "", options: K.store.col("games").map((g) => ({ v: g.id, t: g.title })) }) }) +
        U.field({ label: "شدت", control: U.select({ data: 'data-name="sev"', value: b.sev || "med", options: Object.keys(SEV).map((k) => ({ v: k, t: SEV[k][0] })) }) }) +
        U.field({ label: "وضعیت", control: U.select({ data: 'data-name="status"', value: b.status || "open", options: Object.keys(BSTAT).map((k) => ({ v: k, t: BSTAT[k][0] })) }) }) +
        U.field({ label: "نسخهٔ بیلد", control: '<input class="inp" data-name="build" value="' + K.attr(b.build || "") + '" placeholder="0.1.0" style="direction:ltr;text-align:end">' }) +
        '<div class="span2">' + U.field({ label: "مراحل بازتولید", control: '<textarea class="inp" data-name="repro" style="min-height:80px" placeholder="۱. وارد منو شو&#10;۲. روی دکمهٔ … بزن&#10;۳. نتیجه: …">' + K.esc(b.repro || "") + "</textarea>" }) + "</div>" +
        '<div class="span2">' + U.field({ label: "یادداشت / راه‌حل", control: '<textarea class="inp" data-name="note" style="min-height:60px">' + K.esc(b.note || "") + "</textarea>" }) + "</div>" +
        "</div>",
      onSubmit: (fd) => {
        if (!fd.title) { K.toast("عنوان لازم است", "err"); return false; }
        if (edit) K.store.update("bugs", edit.id, fd); else K.store.insert("bugs", fd);
        K.toast("باگ ذخیره شد", "ok"); K.renderPage(); K.renderNav();
      }
    });
  };

  /* ============================ ART ASSETS ================================ */
  K.pages.gassets = {
    render: function (root) {
      let list = K.store.col("gameAssets").slice();
      if (GA.game) list = list.filter((a) => a.gameId === GA.game);
      if (GA.kind) list = list.filter((a) => a.kind === GA.kind);
      const avg = list.length ? Math.round(K.sum(list, (a) => a.progress || 0) / list.length) : 0;
      root.innerHTML = U.toolbar(
        U.select({ id: "ga-game", placeholder: "همهٔ بازی‌ها", value: GA.game, options: K.store.col("games").map((g) => ({ v: g.id, t: g.title })) }) +
        U.select({ id: "ga-kind", placeholder: "همهٔ انواع", value: GA.kind, options: ART_KINDS.map((k) => ({ v: k, t: k })) }) +
        '<div class="sp"></div>' +
        '<span class="chip b">' + K.fa(list.length) + " دارایی</span>" +
        '<span class="chip b">میانگین پیشرفت ' + K.fa(avg) + "٪</span>" +
        '<button class="btn btn-p" id="ga-new">' + K.icon("plus") + "دارایی هنری جدید</button>"
      ) +
        '<div class="card" style="margin-bottom:14px"><div class="card-head"><h3>' + K.icon("layers") + " نمای پایپ‌لاین تولید آرت</h3></div><div class=\"card-body\">" +
        '<div style="display:flex;gap:8px">' + ART_STAGES.map((s) => {
          const n = list.filter((a) => a.stage === s.v).length;
          return '<div style="flex:1;text-align:center"><div style="height:9px;border-radius:9px;background:' + (n ? s.c : "var(--surface-3)") + '"></div>' +
            '<div style="font-size:11.5px;margin-top:5px;font-weight:600">' + K.esc(s.t) + '</div><div class="hint">' + K.fa(n) + " مورد</div></div>";
        }).join("") + "</div></div></div>" +
        (list.length ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:13px">' + list.map((a) => {
          const s = ART_STAGES.find((x) => x.v === a.stage) || ART_STAGES[0];
          return '<div class="card pad" data-ga="' + a.id + '" style="cursor:pointer">' +
            '<div style="display:flex;gap:10px;align-items:flex-start"><span style="color:' + s.c + ';flex:none">' + K.icon(a.kind === "صدا" || a.kind === "موسیقی" ? "music" : "image") + "</span>" +
            '<div style="flex:1;min-width:0"><b style="display:block">' + K.esc(a.name) + '</b><div class="hint">' + K.esc(a.kind) + " — " + K.esc((K.store.game(a.gameId) || {}).title || "—") + "</div></div>" +
            '<button class="btn btn-g btn-ico btn-s" data-del="' + a.id + '">' + K.icon("trash") + "</button></div>" +
            '<div style="display:flex;gap:3px;margin-top:10px">' + ART_STAGES.map((x, i) => '<div style="flex:1;height:4px;border-radius:9px;background:' + (i <= ART_STAGES.indexOf(s) ? x.c : "var(--surface-3)") + '"></div>').join("") + "</div>" +
            '<div style="display:flex;justify-content:space-between;margin-top:7px;font-size:11.5px"><span style="color:' + s.c + ';font-weight:600">' + K.esc(s.t) + "</span><b>" + K.fa(a.progress || 0) + "٪</b></div>" +
            (a.note ? '<p class="hint" style="margin-top:6px">' + K.esc(a.note) + "</p>" : "") +
            "</div>";
        }).join("") + "</div>"
          : '<div class="card">' + U.empty("image", "دارایی هنری‌ای ثبت نشده", "شخصیت‌ها، محیط‌ها، افکت‌ها و صداها را در پایپ‌لاین تولید پیگیری کنید.") + "</div>");

      root.querySelector("#ga-game").onchange = (e) => { GA.game = e.target.value; K.renderPage(); };
      root.querySelector("#ga-kind").onchange = (e) => { GA.kind = e.target.value; K.renderPage(); };
      root.querySelector("#ga-new").onclick = () => K.gassets.new({ gameId: GA.game });
      root.addEventListener("click", (e) => {
        const del = e.target.closest("[data-del]"); if (del) { e.stopPropagation(); K.confirm({ body: "این دارایی حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("gameAssets", del.dataset.del); K.renderPage(); } }); return; }
        const r = e.target.closest("[data-ga]"); if (r) K.gassets.new({ id: r.dataset.ga });
      });
    }
  };

  K.gassets = K.gassets || {};
  K.gassets.new = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("gameAssets", pre.id) : null;
    const a = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش دارایی هنری" : "دارایی هنری جدید", icon: "image", ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        '<div class="span2">' + U.field({ label: "نام دارایی", req: true, control: '<input class="inp" data-name="name" value="' + K.attr(a.name || "") + '" placeholder="مثلاً: کاراکتر اصلی — آریا" autofocus>' }) + "</div>" +
        U.field({ label: "بازی", control: U.select({ data: 'data-name="gameId"', placeholder: "— انتخاب —", value: a.gameId || "", options: K.store.col("games").map((g) => ({ v: g.id, t: g.title })) }) }) +
        U.field({ label: "نوع", control: U.select({ data: 'data-name="kind"', value: a.kind || "شخصیت", options: ART_KINDS.map((k) => ({ v: k, t: k })) }) }) +
        U.field({ label: "مرحلهٔ تولید", control: U.select({ data: 'data-name="stage"', value: a.stage || "concept", options: ART_STAGES.map((s) => ({ v: s.v, t: s.t })) }) }) +
        U.progressPicker("ga-p", a.progress || 0) +
        U.field({ label: "تعداد فریم / انیمیشن", control: '<input class="inp" data-name="frames" type="number" value="' + (a.frames || 0) + '" style="direction:ltr;text-align:end">' }) +
        '<div class="span2">' + U.field({ label: "یادداشت", control: '<textarea class="inp" data-name="note" style="min-height:70px">' + K.esc(a.note || "") + "</textarea>" }) + "</div>" +
        "</div>",
      onSubmit: (fd) => {
        if (!fd.name) { K.toast("نام لازم است", "err"); return false; }
        fd.progress = Number(fd.progress) || 0;
        if (edit) K.store.update("gameAssets", edit.id, fd); else K.store.insert("gameAssets", fd);
        K.toast("دارایی ذخیره شد", "ok"); K.renderPage();
      }
    });
  };

  /* ============================== RELEASE ================================= */
  const PLATFORMS = { steam: ["استیم (PC)", "monitor"], play: ["گوگل پلی", "phone"], itch: ["ایتچ.آی‌او", "globe"], bazaar: ["کافه‌بازار", "phone"], appstore: ["اپ‌استور", "phone"] };

  K.pages.release = {
    render: function (root) {
      const games = K.store.col("games");
      const builds = K.store.col("builds").slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
      const checks = K.store.col("storeChecks");
      const tests = K.store.col("playtests").slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));

      root.innerHTML = U.toolbar(
        '<div class="sp"></div>' +
        '<span class="chip b">' + K.icon("rocket") + K.fa(builds.length) + " بیلد</span>" +
        '<button class="btn" id="r-test">' + K.icon("users") + "ثبت نتیجهٔ تست" +
        '</button><button class="btn" id="r-check">' + K.icon("clipboard") + "چک‌لیست فروشگاه</button>" +
        '<button class="btn btn-p" id="r-build">' + K.icon("plus") + "بیلد جدید</button>"
      ) +
        '<div class="grid2">' +
        "<div>" + U.card({
          title: "تاریخچهٔ بیلدها", icon: "box",
          body: builds.length ? U.table([{ t: "نسخه" }, { t: "بازی" }, { t: "پلتفرم" }, { t: "تاریخ" }, { t: "حجم" }, { t: "" }],
            builds.map((b) => '<tr data-bd="' + b.id + '">' + U.td("<b style='direction:ltr;display:inline-block'>" + K.esc(b.ver) + "</b>") +
              U.td(K.esc((K.store.game(b.gameId) || {}).title || "—")) + U.td(K.esc(b.platform || "—")) +
              U.td(K.fmtJ(K.fromKey(b.date), "mid")) + U.td(K.esc(b.size || "—")) +
              U.td('<button class="btn btn-g btn-ico btn-s" data-del="' + b.id + '">' + K.icon("trash") + "</button>") + "</tr>")) : U.empty("box", "بیلدی ثبت نشده")
        }) + "</div>" +
        "<div>" + U.card({
          title: "تست بازیکن (Playtest)", icon: "users",
          body: tests.length ? tests.map((t) => '<div class="row" data-pt="' + t.id + '" style="align-items:flex-start">' +
            '<span style="color:var(--brand)">' + K.icon("users") + '</span><div class="row-main"><div class="row-t">' + K.esc((K.store.game(t.gameId) || {}).title || "—") + " — " + K.fa(t.players) + ' نفر</div>' +
            '<div class="row-s">' + K.fmtJ(K.fromKey(t.date), "mid") + "</div>" +
            (t.good ? '<div style="font-size:12.5px;color:var(--ok);margin-top:3px">✓ ' + K.esc(t.good) + "</div>" : "") +
            (t.bad ? '<div style="font-size:12.5px;color:var(--danger)">✗ ' + K.esc(t.bad) + "</div>" : "") +
            (t.action ? '<div class="row-s" style="margin-top:3px">اقدام: ' + K.esc(t.action) + "</div>" : "") + "</div></div>").join("")
            : '<p class="hint">نتیجه‌ای ثبت نشده.</p>'
        }) + "</div></div>" +
        '<div style="margin-top:14px">' + U.card({
          title: "چک‌لیست انتشار در فروشگاه‌ها", icon: "clipboard",
          body: (function () {
            const g = games[0];
            if (!g) return U.empty("gamepad", "ابتدا یک بازی بسازید");
            const mine = checks.filter((c) => c.gameId === g.id);
            if (!mine.length) return '<p class="hint">برای بازی «' + K.esc(g.title) + '» چک‌لیستی ساخته نشده. با دکمهٔ بالا یکی بسازید.</p>';
            return '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:13px">' + mine.map((c) => {
              const done = (c.items || []).filter((x) => x.done).length, tot = (c.items || []).length;
              return '<div class="card pad" style="box-shadow:none;background:var(--surface-2)">' +
                '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><b style="flex:1">' + K.esc((PLATFORMS[c.platform] || [c.platform])[0]) + "</b>" + U.ring(K.pct(done, tot || 1), 44, 5, "var(--brand)") + "</div>" +
                '<div class="prog" style="margin-bottom:9px"><i style="width:' + K.pct(done, tot || 1) + '%"></i></div>' +
                (c.items || []).map((it, i) => '<label style="display:flex;gap:8px;align-items:flex-start;padding:3px 0;cursor:pointer;font-size:12.5px"><input type="checkbox" data-ck="' + c.id + ":" + i + '"' + (it.done ? " checked" : "") + ' style="margin-top:4px"><span style="' + (it.done ? "text-decoration:line-through;color:var(--text-3)" : "") + '">' + K.esc(it.t) + "</span></label>").join("") +
                "</div>";
            }).join("") + "</div>";
          })()
        }) + "</div>";

      root.querySelector("#r-build").onclick = () => K.release.newBuild();
      root.querySelector("#r-test").onclick = () => K.release.newPlaytest();
      root.querySelector("#r-check").onclick = () => K.release.newCheck();
      root.addEventListener("click", (e) => {
        const del = e.target.closest("[data-del]"); if (del) { e.stopPropagation(); K.store.remove("builds", del.dataset.del); K.renderPage(); return; }
        const r = e.target.closest("[data-bd]"); if (r) K.release.newBuild({ id: r.dataset.bd });
        const p = e.target.closest("[data-pt]"); if (p) K.release.newPlaytest({ id: p.dataset.pt });
      });
      root.addEventListener("change", (e) => {
        const c = e.target.closest("[data-ck]"); if (!c) return;
        const parts = c.dataset.ck.split(":");
        const chk = K.store.get("storeChecks", parts[0]); if (!chk) return;
        const items = K.clone(chk.items || []); items[+parts[1]].done = c.checked;
        K.store.update("storeChecks", parts[0], { items: items }); K.renderPage();
      });
    }
  };

  K.release = K.release || {};
  K.release.newBuild = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("builds", pre.id) : null;
    const b = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش بیلد" : "ثبت بیلد جدید", icon: "rocket", ok: edit ? "ذخیره" : "ثبت",
      body: '<div class="grid2">' +
        U.field({ label: "نسخه", req: true, control: '<input class="inp" data-name="ver" value="' + K.attr(b.ver || "0.1.0") + '" style="direction:ltr;text-align:end" autofocus>' }) +
        U.field({ label: "بازی", control: U.select({ data: 'data-name="gameId"', placeholder: "— انتخاب —", value: b.gameId || "", options: K.store.col("games").map((g) => ({ v: g.id, t: g.title })) }) }) +
        U.field({ label: "پلتفرم", control: U.select({ data: 'data-name="platform"', value: b.platform || "Windows", options: ["Windows", "macOS", "Linux", "Android", "iOS", "Web"].map((p) => ({ v: p, t: p })) }) }) +
        U.field({ label: "حجم فایل", control: '<input class="inp" data-name="size" value="' + K.attr(b.size || "") + '" placeholder="48MB" style="direction:ltr;text-align:end">' }) +
        U.dateField({ id: "bd-d", label: "تاریخ ساخت", value: b.date || K.fmtG(K.today()) }) +
        U.field({ label: "کانال", control: U.select({ data: 'data-name="channel"', value: b.channel || "داخلی", options: ["داخلی", "آلفا", "بتا", "عمومی", "فروشگاه"].map((p) => ({ v: p, t: p })) }) }) +
        '<div class="span2">' + U.field({ label: "یادداشت تغییرات (Changelog)", control: '<textarea class="inp" data-name="note" style="min-height:90px" placeholder="• افزودن …&#10;• رفع …">' + K.esc(b.note || "") + "</textarea>" }) + "</div>" +
        "</div>",
      after: (mm) => U.bindDates(mm.body),
      onSubmit: (fd) => {
        if (!fd.ver) { K.toast("نسخه لازم است", "err"); return false; }
        fd.date = U.dateValue("bd-d");
        if (edit) K.store.update("builds", edit.id, fd); else K.store.insert("builds", fd);
        K.toast("بیلد ثبت شد", "ok"); K.renderPage();
      }
    });
  };

  K.release.newPlaytest = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("playtests", pre.id) : null;
    const t = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش نتیجهٔ تست" : "ثبت نتیجهٔ تست بازیکن", icon: "users", ok: edit ? "ذخیره" : "ثبت",
      body: '<div class="grid2">' +
        U.field({ label: "بازی", control: U.select({ data: 'data-name="gameId"', placeholder: "— انتخاب —", value: t.gameId || "", options: K.store.col("games").map((g) => ({ v: g.id, t: g.title })) }) }) +
        U.field({ label: "تعداد بازیکن", control: '<input class="inp" data-name="players" type="number" value="' + (t.players || 1) + '" style="direction:ltr;text-align:end">' }) +
        U.dateField({ id: "pt-d", label: "تاریخ تست", value: t.date || K.fmtG(K.today()) }) +
        U.field({ label: "نسخهٔ تست‌شده", control: '<input class="inp" data-name="build" value="' + K.attr(t.build || "") + '" style="direction:ltr;text-align:end">' }) +
        '<div class="span2">' + U.field({ label: "نقاط قوت", control: '<textarea class="inp" data-name="good" style="min-height:70px">' + K.esc(t.good || "") + "</textarea>" }) + "</div>" +
        '<div class="span2">' + U.field({ label: "نقاط ضعف", control: '<textarea class="inp" data-name="bad" style="min-height:70px">' + K.esc(t.bad || "") + "</textarea>" }) + "</div>" +
        '<div class="span2">' + U.field({ label: "اقدام لازم", control: '<textarea class="inp" data-name="action" style="min-height:60px">' + K.esc(t.action || "") + "</textarea>" }) + "</div>" +
        "</div>",
      after: (mm) => U.bindDates(mm.body),
      onSubmit: (fd) => {
        fd.date = U.dateValue("pt-d"); fd.players = Number(fd.players) || 1;
        if (edit) K.store.update("playtests", edit.id, fd); else K.store.insert("playtests", fd);
        K.toast("ثبت شد", "ok"); K.renderPage();
      }
    });
  };

  K.release.newCheck = function (pre) {
    pre = pre || {};
    const games = K.store.col("games");
    if (!games.length) { K.toast("ابتدا یک بازی بسازید", "warn"); return; }
    const m = K.modal({
      title: "ساخت چک‌لیست انتشار", icon: "clipboard", slim: true,
      body: U.field({ label: "بازی", control: U.select({ id: "ck-g", options: games.map((g) => ({ v: g.id, t: g.title })) }) }) +
        '<div style="margin-top:10px">' + U.checkList(Object.keys(PLATFORMS).map((k) => ({ id: k, t: PLATFORMS[k][0] })), [], "plat") + "</div>",
      foot: '<div class="sp"></div><button class="btn" data-close>انصراف</button><button class="btn btn-p" id="ck-ok">ساخت</button>'
    });
    m.foot.querySelector("#ck-ok").onclick = () => {
      const gid = m.body.querySelector("#ck-g").value;
      const plats = U.multiValue(m.body, "plat");
      if (!plats.length) { K.toast("حداقل یک فروشگاه انتخاب کنید", "err"); return; }
      plats.forEach((p) => {
        if (K.store.col("storeChecks").some((c) => c.gameId === gid && c.platform === p)) return;
        K.store.insert("storeChecks", { gameId: gid, platform: p, items: (K.STORE_CHECK[p] || []).map((t, i) => ({ id: "c" + i, t: t, done: false })) });
      });
      m.close(); K.renderPage(); K.toast("چک‌لیست ساخته شد", "ok");
    };
  };

  /* ---------------------------- production guide ------------------------- */
  function guideModal() {
    const rows = K.GAME_STAGES.map((s, i) => '<div class="tl-i' + (i < 4 ? " ok" : i < 7 ? " warn" : "") + '">' +
      '<div class="row-t">' + K.fa(i + 1) + ". " + K.esc(s.name) + '</div><div class="row-s" style="color:var(--text-2);font-size:12.5px">' + K.esc(s.desc) + "</div></div>").join("");
    K.modal({
      title: "راهنمای پایپ‌لاین تولید بازی", icon: "book", wide: true,
      body: '<p class="hint" style="margin-bottom:14px;line-height:2.1">این پایپ‌لاین بر اساس روش‌های رایج استودیوهای مستقل طراحی شده است. هر مرحله را کامل کنید و سپس به مرحلهٔ بعد بروید؛ کاری که انجام نشده باشد، بعداً هزینهٔ سنگینی تحمیل می‌کند.</p>' +
        '<div class="tl">' + rows + "</div>" +
        '<div class="card pad" style="margin-top:14px;background:var(--surface-2);box-shadow:none">' +
        '<h4 style="margin-bottom:8px">' + K.icon("zap") + " نکته‌های کلیدی برای بازی‌ساز مستقل</h4>" +
        '<ul style="line-height:2.2;font-size:13px;padding-inline-start:18px;list-style:disc">' +
        "<li>قبل از تولید محتوا، «حلقهٔ اصلی گیم‌پلی» را با نمونهٔ اولیه اثبات کنید.</li>" +
        "<li>برش عمودی (Vertical Slice) سرمایه‌گذار و بازیکن را متقاعد می‌کند؛ حتماً آن را بسازید.</li>" +
        "<li>از ابتدا فهرست دارایی‌های هنری را با وضعیت دقیق نگه دارید؛ «۹۰٪ آماده» اغلب یعنی ۵۰٪.</li>" +
        "<li>تست بازیکن را از همان نمونهٔ اولیه شروع کنید، نه در بتا.</li>" +
        "<li>صفحهٔ فروشگاه و ویش‌لیست استیم را حداقل ۳ ماه قبل از انتشار آماده کنید.</li>" +
        "<li>برای هر بیلد یک نسخه و یادداشت تغییرات ثبت کنید تا بازگشت به عقب ممکن باشد.</li>" +
        "</ul></div>",
      foot: '<div class="sp"></div><button class="btn" data-close>بستن</button>'
    });
  }
})(window.K);
