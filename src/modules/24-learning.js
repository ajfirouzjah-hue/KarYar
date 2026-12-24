/* ==========================================================================
   24 — Learning: courses, books, study log
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const L = { tab: "courses", q: "", status: "active" };

  const PROV = ["Udemy", "Coursera", "یوتیوب", "آموزشگاه آنلاین", "آموزشگاه حضوری", "کتاب", "مستند", "خودآموز", "سایر"];
  const CCAT = ["طراحی کاراکتر", "طراحی گرافیک", "بازی‌سازی", "برنامه‌نویسی", "مارکتینگ", "وردپرس", "انیمیشن", "کسب‌وکار", "سایر"];
  const BCAT = ["بازی‌سازی", "طراحی", "توسعه فردی", "کسب‌وکار", "روان‌شناسی", "فنی", "داستان", "سایر"];
  const STAT = { active: ["در حال یادگیری", "b-info"], done: ["تکمیل‌شده", "b-ok"], paused: ["متوقف", "b-warn"], wish: ["لیست علاقه", "b-mute"] };

  K.pages.learning = {
    render: function (root) {
      const tabs = [["courses", "دوره‌ها و آموزش‌ها", "cap"], ["books", "کتاب‌ها", "book"], ["log", "گزارش مطالعه", "clock"]];
      const courses = K.store.col("courses");
      const books = K.store.col("books");
      const logs = K.store.col("studyLogs");
      const t = K.today();
      const j = K.toJ(t);
      const thisM = j.jy + "/" + j.jm;
      const minsM = K.sum(logs.filter((l) => { const x = K.toJ(K.fromKey(l.date)); return x.jy + "/" + x.jm === thisM; }), (l) => l.minutes);
      const activeC = courses.filter((c) => c.status === "active").length;
      const activeB = books.filter((b) => b.status === "active").length;

      /* streak */
      let streak = 0;
      for (let i = 0; i < 400; i++) {
        const d = K.fmtG(K.addDays(t, -i));
        if (logs.some((l) => l.date === d)) streak++;
        else if (i > 0) break;
      }

      root.innerHTML =
        '<div class="kpis" style="margin-bottom:14px">' +
        U.kpi({ label: "دوره‌های در جریان", icon: "cap", value: K.fa(activeC), k: "k-info", foot: '<span class="hint">' + K.fa(courses.length) + " دوره در کل</span>" }) +
        U.kpi({ label: "کتاب‌های در حال خواندن", icon: "book", value: K.fa(activeB), k: "k-violet", foot: '<span class="hint">' + K.fa(books.length) + " کتاب در کل</span>" }) +
        U.kpi({ label: "مطالعهٔ این ماه", icon: "clock", value: K.fa(Math.floor(minsM / 60)) + ":" + K.fa(String(minsM % 60).padStart(2, "0")), k: "k-ok", foot: '<span class="hint">' + K.fa(logs.length) + " جلسه</span>" }) +
        U.kpi({ label: "زنجیرهٔ مطالعه", icon: "zap", value: K.fa(streak) + " روز", k: streak >= 3 ? "k-ok" : "", foot: '<span class="hint">روزهای پیوسته</span>' }) +
        "</div>" +
        U.toolbar(
          '<div class="tabs" id="ltabs2">' + tabs.map((x) => '<button class="tab' + (L.tab === x[0] ? " on" : "") + '" data-t="' + x[0] + '">' + K.icon(x[2]) + " " + x[1] + "</button>").join("") + "</div>" +
          '<div class="sp"></div>' +
          (L.tab !== "log" ? '<div class="search-box"><span>' + K.icon("search") + '</span><input class="inp" id="lq" value="' + K.attr(L.q) + '" placeholder="جست‌وجو…"></div>' +
            U.select({ id: "lstat", value: L.status, options: [{ v: "active", t: "در جریان" }, { v: "done", t: "تکمیل‌شده" }, { v: "paused", t: "متوقف" }, { v: "all", t: "همه" }] }) : "") +
          '<button class="btn" id="l-log">' + K.icon("plus") + "ثبت مطالعه" + "</button>" +
          '<button class="btn btn-p" id="l-new">' + K.icon("plus") + (L.tab === "books" ? "کتاب جدید" : "دورهٔ جدید") + "</button>"
        ) +
        '<div id="lbody"></div>';

      const body = root.querySelector("#lbody");
      if (L.tab === "courses") coursesView(body);
      else if (L.tab === "books") booksView(body);
      else logView(body);

      root.querySelector("#ltabs2").addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (b) { L.tab = b.dataset.t; K.renderPage(); } });
      root.querySelector("#l-new").onclick = () => L.tab === "books" ? K.learning.newBook() : K.learning.newCourse();
      root.querySelector("#l-log").onclick = () => K.learning.newLog();
      const q = root.querySelector("#lq");
      if (q) q.addEventListener("input", K.debounce(() => { L.q = q.value; K.renderPage(); setTimeout(() => { const n = K.$("#lq"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 10); }, 300));
      const st = root.querySelector("#lstat");
      if (st) st.onchange = (e) => { L.status = e.target.value; K.renderPage(); };
    }
  };

  function filtered(list) {
    let out = list;
    if (L.status !== "all") out = out.filter((x) => (x.status || "active") === L.status);
    if (L.q) out = out.filter((x) => JSON.stringify(x).toLowerCase().includes(L.q.toLowerCase()));
    return out;
  }

  function stars(n) { return '<span style="color:var(--warn);letter-spacing:1px">' + "★".repeat(K.clamp(Number(n) || 0, 0, 5)) + '<span style="color:var(--line)">' + "★".repeat(5 - K.clamp(Number(n) || 0, 0, 5)) + "</span></span>"; }

  function coursesView(body) {
    const list = filtered(K.store.col("courses"));
    body.innerHTML = list.length ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:13px">' + list.map((c) => {
      const pct = K.pct(c.done || 0, c.hours || 1);
      const dl = c.target ? K.deadlineLabel(c.target) : null;
      const st = STAT[c.status || "active"];
      return '<div class="card pad" data-c="' + c.id + '" style="cursor:pointer">' +
        '<div style="display:flex;gap:11px;align-items:flex-start">' +
        '<span style="color:var(--brand);flex:none">' + K.icon("cap") + "</span>" +
        '<div style="flex:1;min-width:0"><b style="display:block;line-height:1.7">' + K.esc(c.title) + '</b><div class="hint">' + K.esc(c.provider || "—") + " — " + K.esc(c.cat || "") + "</div></div>" +
        U.ring(pct, 46, 5, "var(--brand)") + "</div>" +
        '<div style="display:flex;justify-content:space-between;font-size:11.5px;margin:11px 0 5px"><span class="hint">' + K.fa(c.done || 0) + " از " + K.fa(c.hours || 0) + " ساعت</span><b>" + K.fa(pct) + "٪</b></div>" +
        U.bar(pct, "var(--brand)") +
        '<div class="kb-meta" style="margin-top:10px"><span class="badge ' + st[1] + '">' + st[0] + "</span>" +
        (dl ? '<span class="badge ' + dl.c + '">' + K.esc(dl.t) + "</span>" : "") + stars(c.rating) + "</div>" +
        (c.skills ? '<p class="hint" style="margin-top:7px">' + K.esc(c.skills) + "</p>" : "") +
        '<div style="display:flex;gap:6px;margin-top:10px"><button class="btn btn-s" data-prog="' + c.id + '">' + K.icon("plus") + "ثبت پیشرفت</button>" +
        (c.link ? '<a class="btn btn-s" href="' + K.attr(c.link) + '" target="_blank" rel="noopener">' + K.icon("externalLink") + "دوره</a>" : "") +
        '<div style="flex:1"></div><button class="btn btn-s btn-g" data-del="' + c.id + '">' + K.icon("trash") + "</button></div></div>";
    }).join("") + "</div>"
      : '<div class="card">' + U.empty("cap", "دوره‌ای ثبت نشده", "آموزش‌هایی که در حال گذراندن هستید را اینجا پیگیری کنید تا هیچ‌کدام نیمه‌کاره نماند.") + "</div>";

    body.addEventListener("click", (e) => {
      const pr = e.target.closest("[data-prog]"); if (pr) { e.stopPropagation(); K.learning.progress("course", pr.dataset.prog); return; }
      const del = e.target.closest("[data-del]"); if (del) { e.stopPropagation(); K.confirm({ body: "این دوره حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("courses", del.dataset.del); K.renderPage(); } }); return; }
      const r = e.target.closest("[data-c]"); if (r) K.learning.newCourse({ id: r.dataset.c });
    });
  }

  function booksView(body) {
    const list = filtered(K.store.col("books"));
    body.innerHTML = list.length ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:13px">' + list.map((b) => {
      const pct = K.pct(b.current || 0, b.pages || 1);
      const st = STAT[b.status || "active"];
      const left = Math.max(0, (b.pages || 0) - (b.current || 0));
      return '<div class="card pad" data-b="' + b.id + '" style="cursor:pointer">' +
        '<div style="display:flex;gap:11px;align-items:flex-start">' +
        '<span style="color:var(--violet);flex:none">' + K.icon("book") + "</span>" +
        '<div style="flex:1;min-width:0"><b style="display:block;line-height:1.7">' + K.esc(b.title) + '</b><div class="hint">' + K.esc(b.author || "—") + " — " + K.esc(b.format || "") + "</div></div>" +
        U.ring(pct, 46, 5, "var(--violet)") + "</div>" +
        '<div style="display:flex;justify-content:space-between;font-size:11.5px;margin:11px 0 5px"><span class="hint">صفحهٔ ' + K.fa(b.current || 0) + " از " + K.fa(b.pages || 0) + "</span><b>" + K.fa(pct) + "٪</b></div>" +
        U.bar(pct, "var(--violet)") +
        '<div class="kb-meta" style="margin-top:10px"><span class="badge ' + st[1] + '">' + st[0] + "</span>" +
        (b.status === "active" && left ? '<span class="hint">' + K.fa(left) + " صفحه مانده</span>" : "") + stars(b.rating) + "</div>" +
        (b.takeaways ? '<p class="hint" style="margin-top:7px">' + K.esc(b.takeaways.slice(0, 110)) + "</p>" : "") +
        (b.quote ? '<p style="font-size:12px;margin-top:6px;padding-inline-start:9px;border-inline-start:2px solid var(--brand);color:var(--text-2)">«' + K.esc(b.quote) + "»</p>" : "") +
        '<div style="display:flex;gap:6px;margin-top:10px"><button class="btn btn-s" data-prog="' + b.id + '">' + K.icon("plus") + "ثبت مطالعه</button>" +
        '<div style="flex:1"></div><button class="btn btn-s btn-g" data-del="' + b.id + '">' + K.icon("trash") + "</button></div></div>";
    }).join("") + "</div>"
      : '<div class="card">' + U.empty("book", "کتابی ثبت نشده", "کتاب‌هایی که در حال خواندن هستید را اضافه کنید و پیشرفت صفحه‌به‌صفحه را ثبت نمایید.") + "</div>";

    body.addEventListener("click", (e) => {
      const pr = e.target.closest("[data-prog]"); if (pr) { e.stopPropagation(); K.learning.progress("book", pr.dataset.prog); return; }
      const del = e.target.closest("[data-del]"); if (del) { e.stopPropagation(); K.confirm({ body: "این کتاب حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("books", del.dataset.del); K.renderPage(); } }); return; }
      const r = e.target.closest("[data-b]"); if (r) K.learning.newBook({ id: r.dataset.b });
    });
  }

  function logView(body) {
    const logs = K.store.col("studyLogs").slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const d = K.addDays(K.today(), -i);
      const k = K.fmtG(d);
      const m = K.sum(logs.filter((l) => l.date === k), (l) => l.minutes);
      days.push({ label: K.WD_S[(d.getDay() + 1) % 7], value: Math.round((m / 60) * 10) / 10 });
    }
    const byType = {};
    logs.forEach((l) => { const k = l.refType === "book" ? "کتاب" : "دوره"; byType[k] = (byType[k] || 0) + l.minutes; });
    const typeData = Object.keys(byType).map((k) => ({ label: k, value: byType[k], color: k === "کتاب" ? "var(--violet)" : "var(--brand)" }));

    body.innerHTML = '<div class="grid2" style="margin-bottom:14px">' +
      U.card({ title: "مطالعهٔ ۱۴ روز اخیر (ساعت)", icon: "bars", body: U.barChart({ data: days.map((d) => ({ label: d.label, value: d.value, color: "var(--ok)" })), height: 170 }) }) +
      U.card({
        title: "توزیع زمان مطالعه", icon: "pie",
        body: typeData.length ? '<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">' + U.donut({ data: typeData, size: 140, thickness: 18 }) +
          '<div style="flex:1;min-width:120px">' + U.legend(typeData.map((x) => ({ label: x.label, color: x.color, extra: K.fa(Math.floor(x.value / 60)) + ":" + K.fa(String(x.value % 60).padStart(2, "0")) }))) + "</div></div>"
          : '<p class="hint">داده‌ای ثبت نشده.</p>'
      }) + "</div>" +
      U.card({
        title: "جلسه‌های مطالعه", icon: "clock",
        actions: '<button class="btn btn-s btn-p" id="lg-add">' + K.icon("plus") + "ثبت جلسه</button>",
        body: U.table([{ t: "تاریخ" }, { t: "نوع" }, { t: "مورد" }, { t: "مدت" }, { t: "صفحه" }, { t: "یادداشت" }, { t: "" }],
          logs.slice(0, 60).map((l) => {
            const ref = l.refType === "book" ? K.store.get("books", l.refId) : K.store.get("courses", l.refId);
            return '<tr data-l="' + l.id + '">' +
              U.td(K.fmtJ(K.fromKey(l.date), "mid")) +
              U.td('<span class="badge ' + (l.refType === "book" ? "b-brand" : "b-info") + '">' + (l.refType === "book" ? "کتاب" : "دوره") + "</span>") +
              U.td(K.esc(ref ? ref.title : "—")) +
              U.td("<b>" + K.fa(l.minutes) + " دقیقه</b>") +
              U.td(l.pages ? K.fa(l.pages) : "—") +
              U.td(K.esc(l.note || "—")) +
              U.td('<button class="btn btn-g btn-ico btn-s" data-del="' + l.id + '">' + K.icon("trash") + "</button>") + "</tr>";
          }), { empty: "جلسه‌ای ثبت نشده" })
      });

    body.querySelector("#lg-add").onclick = () => K.learning.newLog();
    body.addEventListener("click", (e) => {
      const del = e.target.closest("[data-del]"); if (del) { e.stopPropagation(); K.store.remove("studyLogs", del.dataset.del); K.renderPage(); return; }
      const r = e.target.closest("[data-l]"); if (r) K.learning.newLog(K.store.get("studyLogs", r.dataset.l));
    });
  }

  /* -------------------------------- forms -------------------------------- */
  K.learning = K.learning || {};
  K.learning.newCourse = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("courses", pre.id) : null;
    const c = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش دوره" : "دورهٔ جدید", icon: "cap", wide: true, ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        '<div class="span2">' + U.field({ label: "عنوان دوره", req: true, control: '<input class="inp" data-name="title" value="' + K.attr(c.title || "") + '" placeholder="مثلاً: طراحی کاراکتر حرفه‌ای" autofocus>' }) + "</div>" +
        U.field({ label: "ارائه‌دهنده", control: '<input class="inp" data-name="provider" list="prov-l" value="' + K.attr(c.provider || "") + '"><datalist id="prov-l">' + PROV.map((p) => "<option value=\"" + p + "\">").join("") + "</datalist>" }) +
        U.field({ label: "موضوع", control: U.select({ data: 'data-name="cat"', value: c.cat || "سایر", options: CCAT.map((x) => ({ v: x, t: x })) }) }) +
        U.field({ label: "مدت کل (ساعت)", control: '<input class="inp" data-name="hours" type="number" step="0.5" value="' + (c.hours || "") + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "گذرانده‌شده (ساعت)", control: '<input class="inp" data-name="done" type="number" step="0.5" value="' + (c.done || "") + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "وضعیت", control: U.select({ data: 'data-name="status"', value: c.status || "active", options: Object.keys(STAT).map((k) => ({ v: k, t: STAT[k][0] })) }) }) +
        U.field({ label: "امتیاز (۱ تا ۵)", control: '<input class="inp" data-name="rating" type="number" min="0" max="5" value="' + (c.rating || 0) + '" style="direction:ltr;text-align:end">' }) +
        U.dateField({ id: "lc-s", label: "تاریخ شروع", value: c.start || "" }) +
        U.dateField({ id: "lc-t", label: "هدف اتمام", value: c.target || "" }) +
        U.field({ label: "هزینه (تومان)", control: '<input class="inp" data-name="price" type="number" value="' + (c.price || "") + '" style="direction:ltr;text-align:end">' }) +
        '<div class="span2">' + U.field({ label: "مهارت‌هایی که یاد می‌گیرم", control: '<input class="inp" data-name="skills" value="' + K.attr(c.skills || "") + '" placeholder="مثلاً: آناتومی، رنگ‌آمیزی، انیمیشن">' }) + "</div>" +
        '<div class="span2">' + U.field({ label: "لینک دوره", control: '<input class="inp" data-name="link" value="' + K.attr(c.link || "") + '" style="direction:ltr;text-align:end" placeholder="https://…">' }) + "</div>" +
        '<div class="span2">' + U.field({ label: "یادداشت", control: '<textarea class="inp" data-name="note" style="min-height:70px">' + K.esc(c.note || "") + "</textarea>" }) + "</div>" +
        "</div>",
      after: (mm) => U.bindDates(mm.body),
      onSubmit: (fd) => {
        if (!fd.title) { K.toast("عنوان لازم است", "err"); return false; }
        fd.start = U.dateValue("lc-s"); fd.target = U.dateValue("lc-t");
        fd.hours = Number(fd.hours) || 0; fd.done = Number(fd.done) || 0; fd.rating = Number(fd.rating) || 0;
        if (edit) K.store.update("courses", edit.id, fd); else K.store.insert("courses", fd);
        K.toast("دوره ذخیره شد", "ok"); K.renderPage();
      }
    });
    if (edit) {
      m.foot.insertAdjacentHTML("afterbegin", '<button class="btn btn-g" id="lc-log">' + K.icon("plus") + "ثبت مطالعه</button>");
      m.foot.querySelector("#lc-log").onclick = () => { m.close(); K.learning.newLog({ refType: "course", refId: edit.id }); };
    }
  };

  K.learning.newBook = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("books", pre.id) : null;
    const b = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش کتاب" : "کتاب جدید", icon: "book", wide: true, ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        '<div class="span2">' + U.field({ label: "عنوان کتاب", req: true, control: '<input class="inp" data-name="title" value="' + K.attr(b.title || "") + '" autofocus>' }) + "</div>" +
        U.field({ label: "نویسنده", control: '<input class="inp" data-name="author" value="' + K.attr(b.author || "") + '">' }) +
        U.field({ label: "موضوع", control: U.select({ data: 'data-name="cat"', value: b.cat || "سایر", options: BCAT.map((x) => ({ v: x, t: x })) }) }) +
        U.field({ label: "قالب", control: U.select({ data: 'data-name="format"', value: b.format || "چاپی", options: ["چاپی", "PDF", "صوتی", "ای‌بوک"].map((x) => ({ v: x, t: x })) }) }) +
        U.field({ label: "وضعیت", control: U.select({ data: 'data-name="status"', value: b.status || "active", options: Object.keys(STAT).map((k) => ({ v: k, t: STAT[k][0] })) }) }) +
        U.field({ label: "تعداد صفحه", control: '<input class="inp" data-name="pages" type="number" value="' + (b.pages || "") + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "صفحهٔ فعلی", control: '<input class="inp" data-name="current" type="number" value="' + (b.current || "") + '" style="direction:ltr;text-align:end">' }) +
        U.dateField({ id: "bk-s", label: "تاریخ شروع", value: b.start || "" }) +
        U.dateField({ id: "bk-f", label: "تاریخ اتمام", value: b.finish || "" }) +
        U.field({ label: "امتیاز (۱ تا ۵)", control: '<input class="inp" data-name="rating" type="number" min="0" max="5" value="' + (b.rating || 0) + '" style="direction:ltr;text-align:end">' }) +
        '<div class="span2">' + U.field({ label: "جملات کلیدی", control: '<textarea class="inp" data-name="quote" style="min-height:70px" placeholder="نقل‌قول‌های مهمی که می‌خواهی یادت بماند">' + K.esc(b.quote || "") + "</textarea>" }) + "</div>" +
        '<div class="span2">' + U.field({ label: "درس‌های کلیدی", control: '<textarea class="inp" data-name="takeaways" style="min-height:80px" placeholder="مهم‌ترین چیزی که از این کتاب یاد گرفتم…">' + K.esc(b.takeaways || "") + "</textarea>" }) + "</div>" +
        "</div>",
      after: (mm) => U.bindDates(mm.body),
      onSubmit: (fd) => {
        if (!fd.title) { K.toast("عنوان لازم است", "err"); return false; }
        fd.start = U.dateValue("bk-s"); fd.finish = U.dateValue("bk-f");
        fd.pages = Number(fd.pages) || 0; fd.current = Number(fd.current) || 0; fd.rating = Number(fd.rating) || 0;
        if (fd.current >= fd.pages && fd.pages > 0) { fd.status = "done"; fd.finish = fd.finish || K.fmtG(K.today()); }
        if (edit) K.store.update("books", edit.id, fd); else K.store.insert("books", fd);
        K.toast("کتاب ذخیره شد", "ok"); K.renderPage();
      }
    });
    if (edit) {
      m.foot.insertAdjacentHTML("afterbegin", '<button class="btn btn-g" id="bk-log">' + K.icon("plus") + "ثبت مطالعه</button>");
      m.foot.querySelector("#bk-log").onclick = () => { m.close(); K.learning.newLog({ refType: "book", refId: edit.id }); };
    }
  };

  K.learning.progress = function (type, id) {
    const isBook = type === "book";
    const item = K.store.get(isBook ? "books" : "courses", id); if (!item) return;
    const m = K.modal({
      title: "ثبت پیشرفت — " + item.title, icon: "trend", slim: true,
      body: (isBook
        ? '<div class="field" style="margin-bottom:10px"><label>صفحهٔ فعلی</label><input class="inp" id="pg-v" type="number" value="' + (item.current || 0) + '" style="direction:ltr;text-align:end"></div>'
        : '<div class="field" style="margin-bottom:10px"><label>ساعت گذرانده‌شده</label><input class="inp" id="pg-v" type="number" step="0.5" value="' + (item.done || 0) + '" style="direction:ltr;text-align:end"></div>') +
        '<div class="field" style="margin-bottom:10px"><label>زمان این جلسه (دقیقه)</label><input class="inp" id="pg-m" type="number" value="30" style="direction:ltr;text-align:end"></div>' +
        '<div class="field"><label>یادداشت</label><input class="inp" id="pg-n" placeholder="چه چیزی یاد گرفتی؟"></div>',
      foot: '<div class="sp"></div><button class="btn" data-close>انصراف</button><button class="btn btn-p" id="pg-ok">ثبت</button>'
    });
    m.foot.querySelector("#pg-ok").onclick = () => {
      const v = Number(m.body.querySelector("#pg-v").value) || 0;
      const mins = Number(m.body.querySelector("#pg-m").value) || 0;
      const note = m.body.querySelector("#pg-n").value.trim();
      const patch = isBook ? { current: K.clamp(v, 0, item.pages || v) } : { done: v };
      if (isBook && patch.current >= (item.pages || 0) && item.pages) { patch.status = "done"; patch.finish = K.fmtG(K.today()); }
      if (!isBook && item.hours && patch.done >= item.hours) patch.status = "done";
      K.store.update(isBook ? "books" : "courses", id, patch);
      if (mins > 0) K.store.insert("studyLogs", { refType: type, refId: id, date: K.fmtG(K.today()), minutes: mins, pages: isBook ? Math.max(0, patch.current - (item.current || 0)) : 0, note: note });
      m.close(); K.renderPage(); K.toast("پیشرفت ثبت شد", "ok");
    };
  };

  K.learning.newLog = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("studyLogs", pre.id) : null;
    const l = edit || pre;
    const opts = K.store.col("courses").map((c) => ({ v: "course:" + c.id, t: "دوره — " + c.title }))
      .concat(K.store.col("books").map((b) => ({ v: "book:" + b.id, t: "کتاب — " + b.title })));
    const cur = l.refType && l.refId ? l.refType + ":" + l.refId : (opts[0] ? opts[0].v : "");
    const m = U.formModal({
      title: edit ? "ویرایش جلسهٔ مطالعه" : "ثبت جلسهٔ مطالعه", icon: "clock", ok: edit ? "ذخیره" : "ثبت",
      body: '<div class="grid2">' +
        '<div class="span2">' + U.field({ label: "مورد", req: true, control: U.select({ id: "lg-ref", value: cur, placeholder: opts.length ? "— انتخاب کنید —" : "ابتدا دوره یا کتاب بسازید", options: opts }) }) + "</div>" +
        U.field({ label: "مدت (دقیقه)", control: '<input class="inp" id="lg-m" type="number" value="' + (l.minutes || 30) + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "تعداد صفحه", control: '<input class="inp" id="lg-p" type="number" value="' + (l.pages || 0) + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "تاریخ", control: '<input class="inp" id="lg-d" type="date" value="' + (l.date || K.fmtG(K.today())) + '" style="direction:ltr">' }) +
        '<div class="span2">' + U.field({ label: "یادداشت", control: '<input class="inp" id="lg-n" value="' + K.attr(l.note || "") + '" placeholder="چه چیزی یاد گرفتی؟">' }) + "</div>" +
        "</div>",
      onSubmit: () => {
        const ref = (K.$("#lg-ref") ? K.$("#lg-ref").value : "") || "";
        const parts = ref.split(":");
        const mins = Number(K.$("#lg-m").value) || 0;
        if (mins <= 0) { K.toast("مدت را وارد کنید", "err"); return false; }
        const data = { refType: parts[0] || "course", refId: parts[1] || "", date: K.$("#lg-d").value, minutes: mins, pages: Number(K.$("#lg-p").value) || 0, note: K.$("#lg-n").value.trim() };
        if (edit) K.store.update("studyLogs", edit.id, data); else K.store.insert("studyLogs", data);
        K.toast("ثبت شد", "ok"); K.renderPage();
      }
    });
  };
})(window.K);
