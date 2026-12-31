/* ==========================================================================
   28 — Trash (سطل بازیافت) + Data Health (بررسی سلامت داده)
   حذف نرم: هر رکوردی که پاک می‌شود، به اینجا می‌آید و قابل بازیابی است.
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const T = { q: "", col: "" };

  /* نام‌های فارسی مجموعه‌ها — برای نمایش خوانا در سطل بازیافت */
  const COL_NAMES = {
    projects: "پروژه‌ها", tasks: "کارها", subtasks: "زیرکارها", contacts: "مخاطبین",
    companies: "شرکت‌ها", interactions: "تعاملات", deals: "سرنخ‌ها", invoices: "فاکتورها",
    transactions: "تراکنش‌ها", timeLogs: "رکورد زمان", classes: "کلاس‌ها", students: "شاگردان",
    attendance: "حضور و غیاب", assets: "دارایی‌ها", licenses: "لایسنس‌ها", notes: "یادداشت‌ها",
    snippets: "اسنیپت‌ها", events: "رویدادها", campaigns: "کمپین‌ها", games: "بازی‌ها",
    features: "ویژگی‌ها", bugs: "باگ‌ها", sprints: "اسپرینت‌ها", playtests: "پلی‌تست‌ها",
    builds: "بیلدها", gameAssets: "دارایی هنری", storeChecks: "چک‌لیست فروشگاه",
    designDocs: "اسناد طراحی", subs: "اشتراک‌ها", courses: "دوره‌ها", books: "کتاب‌ها",
    studyLogs: "گزارش مطالعه", installments: "اقساط", recurring: "هزینه‌های دوره‌ای",
    budgets: "بودجه‌ها", venues: "مکان‌ها", payments: "پرداخت‌ها", services: "خدمات",
    jobs: "پذیرش کار", campItems: "اقلام کمپین", focus: "تمرکز", inbox: "صندوق ورودی",
    tags: "برچسب‌ها", stages: "مراحل", categories: "دسته‌بندی‌ها"
  };
  const colName = (c) => COL_NAMES[c] || c;

  const recTitle = (o) =>
    o.title || o.name || o.no || o.t || o.label || o.subject ||
    (o.body ? String(o.body).slice(0, 40) : "") || "(بدون عنوان)";

  const ago = (iso) => {
    if (!iso) return "";
    const d = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    if (d < 60) return "همین حالا";
    if (d < 3600) return K.fa(Math.floor(d / 60)) + " دقیقه پیش";
    if (d < 86400) return K.fa(Math.floor(d / 3600)) + " ساعت پیش";
    return K.fa(Math.floor(d / 86400)) + " روز پیش";
  };

  /* ============================== TRASH PAGE ============================== */
  K.pages.trash = {
    render: function (root) {
      let items = K.store.trashItems();
      const total = items.length;

      if (T.col) items = items.filter((x) => x.col === T.col);
      if (T.q) {
        const q = T.q.toLowerCase();
        items = items.filter((x) =>
          (recTitle(x.rec) + " " + x.col + " " + colName(x.col)).toLowerCase().includes(q));
      }

      /* شمارش به تفکیک مجموعه — برای فیلتر */
      const byCol = {};
      K.store.trashItems().forEach((x) => { byCol[x.col] = (byCol[x.col] || 0) + 1; });
      const colKeys = Object.keys(byCol).sort((a, b) => byCol[b] - byCol[a]);
      const filterChips = colKeys.length > 1
        ? '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:13px">' +
          '<button class="chip' + (!T.col ? " b" : "") + '" data-fc="">همه (' + K.fa(total) + ")</button>" +
          colKeys.map((c) => '<button class="chip' + (T.col === c ? " b" : "") + '" data-fc="' + c + '">' +
            colName(c) + " (" + K.fa(byCol[c]) + ")</button>").join("") + "</div>"
        : "";

      root.innerHTML = U.toolbar(
        '<div class="search-box"><span>' + K.icon("search") + '</span><input class="inp" id="tq" value="' + K.attr(T.q) + '" placeholder="جست‌وجو در سطل بازیافت…"></div>' +
        '<div class="sp"></div>' +
        '<span class="chip ' + (total ? "b-warn" : "b") + '">' + K.icon("trash") + K.fa(total) + " مورد</span>" +
        (total ? '<button class="btn" id="t-empty" style="color:var(--danger)">' + K.icon("alert") + "خالی کردن سطل</button>" : "")
      ) +
        '<div class="card" style="margin-bottom:14px"><div class="card-body" style="padding:11px 14px;display:flex;gap:9px;align-items:center">' +
        '<span style="color:var(--warn)">' + K.icon("info") + "</span>" +
        '<span class="hint">هر چیزی که حذف می‌کنید به اینجا می‌آید. تا وقتی اینجا هست، کاملاً قابل بازیابی است. فقط «حذف دائمی» برگشت‌ناپذیر است.</span>' +
        "</div></div>" +
        filterChips +
        (items.length
          ? '<div class="card"><div class="card-body" style="padding:0"><div id="tbody"></div></div></div>'
          : '<div class="card">' + U.empty("trash", total ? "چیزی با این فیلتر نیست" : "سطل بازیافت خالی است",
              total ? "فیلتر را پاک کنید یا عبارت دیگری جست‌وجو کنید." : "هر چیزی که حذف کنید، اینجا نگه داشته می‌شود تا اگر پشیمان شدید برگردانید.") + "</div>");

      const body = root.querySelector("#tbody");
      if (body) {
        const rows = items.map((x) => {
          const kinds = x.rec.tags && x.rec.tags.length
            ? x.rec.tags.slice(0, 3).map((t) => '<span class="tag">' + K.esc(t) + "</span>").join(" ")
            : "";
          return '<div style="display:flex;align-items:center;gap:11px;padding:11px 14px;border-bottom:1px solid var(--line)">' +
            '<span class="tag">' + K.esc(colName(x.col)) + "</span>" +
            '<div style="flex:1;min-width:0">' +
              '<div style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + K.esc(recTitle(x.rec)) + "</div>" +
              '<div class="hint" style="margin-top:2px">حذف‌شده ' + ago(x.deletedAt) + (kinds ? " · " + kinds : "") + "</div>" +
            "</div>" +
            '<button class="btn btn-s btn-p" data-restore="' + x.rec.id + '" data-col="' + x.col + '">' + K.icon("refresh") + "بازیابی</button>" +
            '<button class="btn btn-s btn-g btn-ico" data-purge="' + x.rec.id + '" data-col="' + x.col + '" title="حذف دائمی" style="color:var(--danger)">' + K.icon("trash") + "</button>" +
          "</div>";
        }).join("");
        body.innerHTML = rows;
      }

      const q = root.querySelector("#tq");
      if (q) q.addEventListener("input", K.debounce(() => { T.q = q.value; K.renderPage(); }, 300));
      root.querySelectorAll("[data-fc]").forEach((b) => {
        b.onclick = () => { T.col = b.dataset.fc; K.renderPage(); };
      });

      const empty = root.querySelector("#t-empty");
      if (empty) empty.onclick = () => K.trash.empty();

      root.addEventListener("click", (e) => {
        const r = e.target.closest("[data-restore]");
        if (r) {
          K.store.restore(r.dataset.col, r.dataset.restore);
          K.toast("بازیابی شد", "ok"); K.renderPage(); return;
        }
        const p = e.target.closest("[data-purge]");
        if (p) {
          K.confirm({ title: "حذف دائمی", body: "این مورد برای همیشه پاک می‌شود و بازگشتی ندارد. مطمئنید؟", danger: true, ok: "حذف دائمی" })
            .then((y) => { if (y) { K.store.purge(p.dataset.col, p.dataset.purge); K.toast("برای همیشه حذف شد", "ok"); K.renderPage(); } });
        }
      });
    }
  };

  K.trash = K.trash || {};
  K.trash.empty = function () {
    const n = K.store.trashCount();
    if (!n) { K.toast("سطل بازیافت خالی است", "info"); return; }
    K.confirm({
      title: "خالی کردن سطل بازیافت",
      body: "همه‌ی " + K.fa(n) + " مورد برای همیشه پاک می‌شوند. این کار برگشت‌ناپذیر است.",
      danger: true, ok: "همه را پاک کن"
    }).then((y) => {
      if (!y) return;
      const c = K.store.emptyTrash();
      K.toast(K.fa(c) + " مورد برای همیشه پاک شد", "ok");
      K.renderPage();
    });
  };

  /* ================================= HEALTH ================================
     بررسی سلامت داده — ناسازگاری‌ها را پیدا می‌کند و به امین گزارش می‌دهد.
     ======================================================================== */

  /* قواعد بررسی: هر قاعده یک تابع است که فهرست مشکل برمی‌گرداند */
  const CHECKS = [
    {
      id: "orphan-task",
      title: "کار بدون پروژه",
      desc: "کاری که به پروژه‌ای اشاره می‌کند که وجود ندارد یا حذف شده است.",
      run: function () {
        const out = [];
        const projIds = new Set(K.store.col("projects").map((p) => p.id));
        K.store.col("tasks").forEach((t) => {
          if (t.projectId && !projIds.has(t.projectId)) out.push({ col: "tasks", rec: t, detail: "پروژه‌ی «" + t.projectId + "» پیدا نشد" });
        });
        return out;
      }
    },
    {
      id: "orphan-subtask",
      title: "زیرکار بدون کار",
      desc: "زیرکاری که کارِ پدرش وجود ندارد.",
      run: function () {
        const out = [];
        const taskIds = new Set(K.store.col("tasks").map((t) => t.id));
        K.store.col("subtasks").forEach((s) => {
          if (s.taskId && !taskIds.has(s.taskId)) out.push({ col: "subtasks", rec: s, detail: "کار پدر «" + s.taskId + "» پیدا نشد" });
        });
        return out;
      }
    },
    {
      id: "orphan-invoice-contact",
      title: "فاکتور بدون مشتری",
      desc: "فاکتوری که مخاطبش حذف شده — ممکن است مربوط به سطل بازیافت باشد.",
      run: function () {
        const out = [];
        const cIds = new Set(K.store.col("contacts").map((c) => c.id));
        K.store.col("invoices").forEach((v) => {
          if (v.contactId && !cIds.has(v.contactId)) out.push({ col: "invoices", rec: v, detail: "مخاطب «" + v.contactId + "» پیدا نشد" });
        });
        return out;
      }
    },
    {
      id: "no-title",
      title: "رکورد بدون عنوان",
      desc: "رکوردی که نه عنوان دارد نه نام — پیدا کردنش سخت است.",
      run: function () {
        const out = [];
        ["projects", "tasks", "contacts", "notes", "snippets", "games"].forEach((name) => {
          K.store.col(name).forEach((o) => {
            if (!o.title && !o.name && !o.no && !o.t && !o.body) {
              out.push({ col: name, rec: o, detail: "بدون عنوان" });
            }
          });
        });
        return out;
      }
    },
    {
      id: "bad-date",
      title: "تاریخ نامعتبر",
      desc: "تاریخی که قالبش درست نیست (مثلاً خالی یا ناقص).",
      run: function () {
        const out = [];
        const re = /^\d{4}-\d{2}-\d{2}/;
        ["projects", "tasks", "invoices", "installments"].forEach((name) => {
          K.store.col(name).forEach((o) => {
            ["deadline", "due", "date", "issued"].forEach((f) => {
              if (o[f] && !re.test(String(o[f]))) out.push({ col: name, rec: o, detail: "فیلد «" + f + "» = " + String(o[f]).slice(0, 16) });
            });
          });
        });
        return out;
      }
    },
    {
      id: "negative-money",
      title: "مبلغ منفی",
      desc: "مبلغی که منفی ثبت شده — ممکن است اشتباه تایپی باشد.",
      run: function () {
        const out = [];
        ["invoices", "transactions", "installments"].forEach((name) => {
          K.store.col(name).forEach((o) => {
            ["amount", "total", "price"].forEach((f) => {
              if (typeof o[f] === "number" && o[f] < 0) out.push({ col: name, rec: o, detail: "«" + f + "» = " + K.fa(o[f]) });
            });
          });
        });
        return out;
      }
    },
    {
      id: "invoice-no-dupe",
      title: "شماره‌ی فاکتور تکراری",
      desc: "دو فاکتور با شماره‌ی یکسان.",
      run: function () {
        const out = [];
        const seen = {};
        K.store.col("invoices").forEach((v) => {
          if (!v.no) return;
          if (seen[v.no]) out.push({ col: "invoices", rec: v, detail: "شماره‌ی «" + v.no + "» تکراری است" });
          seen[v.no] = true;
        });
        return out;
      }
    },
    {
      id: "orphan-company",
      title: "ارجاع به شرکت ناموجود",
      desc: "مخاطب یا پروژه‌ای که به شرکتی اشاره می‌کند که وجود ندارد.",
      run: function () {
        const out = [];
        const ids = new Set(K.store.col("companies").map((c) => c.id));
        ["contacts", "projects"].forEach((name) => {
          K.store.col(name).forEach((o) => {
            if (o.companyId && !ids.has(o.companyId)) out.push({ col: name, rec: o, detail: "شرکت «" + o.companyId + "» پیدا نشد" });
          });
        });
        return out;
      }
    },
    {
      id: "orphan-project-refs",
      title: "ارجاع به پروژه یا مخاطب ناموجود",
      desc: "فاکتور، تراکنش یا رکورد زمانی که به پروژه/مخاطب حذف‌شده اشاره می‌کند.",
      run: function () {
        const out = [];
        const pIds = new Set(K.store.col("projects").map((p) => p.id));
        const cIds = new Set(K.store.col("contacts").map((c) => c.id));
        ["invoices", "transactions", "timeLogs"].forEach((name) => {
          K.store.col(name).forEach((o) => {
            if (o.projectId && !pIds.has(o.projectId)) out.push({ col: name, rec: o, detail: "پروژه «" + o.projectId + "» پیدا نشد" });
          });
        });
        K.store.col("invoices").forEach((v) => {
          if (v.contactId && !cIds.has(v.contactId)) out.push({ col: "invoices", rec: v, detail: "مخاطب «" + v.contactId + "» پیدا نشد" });
        });
        return out;
      }
    },
    {
      id: "orphan-teaching",
      title: "ارجاع کلاس/شاگرد/مکان ناموجود",
      desc: "کلاس، شاگرد، پرداخت یا حضور و غیابی که به رکورد والد حذف‌شده اشاره می‌کند.",
      run: function () {
        const out = [];
        const vIds = new Set(K.store.col("venues").map((v) => v.id));
        const clIds = new Set(K.store.col("classes").map((c) => c.id));
        const stIds = new Set(K.store.col("students").map((s) => s.id));
        K.store.col("classes").forEach((c) => { if (c.venueId && !vIds.has(c.venueId)) out.push({ col: "classes", rec: c, detail: "مکان «" + c.venueId + "» پیدا نشد" }); });
        K.store.col("students").forEach((s) => { if (s.classId && !clIds.has(s.classId)) out.push({ col: "students", rec: s, detail: "کلاس «" + s.classId + "» پیدا نشد" }); });
        K.store.col("payments").forEach((p) => { if (p.studentId && !stIds.has(p.studentId)) out.push({ col: "payments", rec: p, detail: "شاگرد «" + p.studentId + "» پیدا نشد" }); });
        K.store.col("attendance").forEach((a) => {
          if (a.classId && !clIds.has(a.classId)) out.push({ col: "attendance", rec: a, detail: "کلاس «" + a.classId + "» پیدا نشد" });
          (a.present || []).forEach((sid) => { if (!stIds.has(sid)) out.push({ col: "attendance", rec: a, detail: "شاگرد «" + sid + "» پیدا نشد" }); });
        });
        return out;
      }
    },
    {
      id: "duplicate-id",
      title: "شناسهٔ تکراری",
      desc: "دو رکورد در یک مجموعه با شناسهٔ یکسان — باعث تداخل در ذخیره‌سازی می‌شود.",
      run: function () {
        const out = [];
        Object.keys(K.store.data || {}).forEach((name) => {
          const a = K.store.data[name];
          if (!Array.isArray(a)) return;
          const seen = new Set();
          a.forEach((o) => {
            if (!o || !o.id) return;
            if (seen.has(o.id)) out.push({ col: name, rec: o, detail: "شناسهٔ «" + o.id + "» تکراری است" });
            seen.add(o.id);
          });
        });
        return out;
      }
    },
    {
      id: "required-empty",
      title: "عنوان/نام خالی",
      desc: "پروژه، کار یا مخاطبی که عنوان یا نامش خالی است.",
      run: function () {
        const out = [];
        ["projects", "tasks"].forEach((name) => K.store.col(name).forEach((o) => { if (!String(o.title || "").trim()) out.push({ col: name, rec: o, detail: "عنوان خالی" }); }));
        ["contacts", "companies"].forEach((name) => K.store.col(name).forEach((o) => { if (!String(o.name || "").trim()) out.push({ col: name, rec: o, detail: "نام خالی" }); }));
        return out;
      }
    }
  ];

  K.health = K.health || {};
  K.health.checks = CHECKS;

  /* اجرای همه‌ی بررسی‌ها و برگرداندن فهرست مشکل‌دارها */
  K.health.run = function () {
    const results = [];
    CHECKS.forEach((c) => {
      let found = [];
      try { found = c.run(); } catch (e) { found = []; }
      results.push({ check: c, items: found });
    });
    return results;
  };

  /* خلاصه: تعداد کل مشکل‌ها */
  K.health.count = function () {
    return K.health.run().reduce((n, r) => n + r.items.length, 0);
  };

  /* پنل سلامت — داخل تنظیمات استفاده می‌شود */
  K.health.panel = function () {
    const results = K.health.run();
    const total = results.reduce((n, r) => n + r.items.length, 0);

    if (!total) {
      return '<div class="card"><div class="card-body">' +
        '<div style="display:flex;gap:11px;align-items:center">' +
        '<span style="color:var(--ok);font-size:20px">' + K.icon("checkCircle") + "</span>" +
        "<div><b>داده‌ها سالم است</b><div class=\"hint\">هیچ ناسازگاری‌ای پیدا نشد.</div></div>" +
        "</div></div></div>";
    }

    return '<div class="card" style="margin-bottom:13px"><div class="card-body">' +
      '<div style="display:flex;gap:11px;align-items:center;margin-bottom:13px">' +
      '<span style="color:var(--warn);font-size:20px">' + K.icon("alert") + "</span>" +
      "<div><b>" + K.fa(total) + " مورد نیاز به بررسی دارد</b>" +
      '<div class="hint">اینها داده‌های شما را خراب نمی‌کنند، ولی بهتر است مرتب شوند.</div></div>' +
      "</div></div></div>" +
      results.filter((r) => r.items.length).map((r) =>
        '<div class="card" style="margin-bottom:11px"><div class="card-head">' +
        "<h3>" + K.esc(r.check.title) + '</h3><span class="badge b-warn">' + K.fa(r.items.length) + "</span>" +
        '</div><div class="card-body" style="padding-top:6px">' +
        '<div class="hint" style="margin-bottom:9px">' + K.esc(r.check.desc) + "</div>" +
        r.items.slice(0, 5).map((it) =>
          '<div style="display:flex;gap:9px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line);font-size:13px">' +
          '<span class="tag">' + K.esc(colName(it.col)) + "</span>" +
          '<span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + K.esc(recTitle(it.rec)) + "</span>" +
          '<span class="hint">' + K.esc(it.detail) + "</span>" +
          "</div>").join("") +
        (r.items.length > 5 ? '<div class="hint" style="margin-top:7px">و ' + K.fa(r.items.length - 5) + " مورد دیگر…</div>" : "") +
        "</div></div>").join("");
  };
})(window.K);
