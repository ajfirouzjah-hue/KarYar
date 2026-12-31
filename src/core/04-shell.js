/* ==========================================================================
   04 — App shell: boot, setup wizard, lock screen, navigation, palette
   ========================================================================== */
(function (K) {
  "use strict";

  const NAV = [
    {
      cap: "امروز", key: "today", i: "sun", items: [
        { r: "dashboard", t: "داشبورد", i: "home", sub: "نمای کلی امروز" },
        { r: "calendar", t: "تقویم", i: "calendar", sub: "شمسی، قمری و میلادی" },
        { r: "tasks", t: "کارها", i: "checkSquare", sub: "گروه‌بندی، زیرمجموعه و اولویت" },
        { r: "review", t: "مرور هفتگی", i: "trend", sub: "بازبینی هفته، ریسک تأخیر و ژورنال" },
        { r: "inbox", t: "صندوق ورودی", i: "inbox", sub: "ثبت سریع و بایگانی" }
      ]
    },
    {
      cap: "کار و مشتری", key: "work", i: "briefcase", items: [
        { r: "projects", t: "پروژه‌ها", i: "kanban", sub: "پایپ‌لاین و مراحل کار" },
        { r: "services", t: "خدمات و پذیرش کار", i: "clipboard", sub: "کافی‌نت، خدمات کامپیوتری و رسید" },
        { r: "crm", t: "مشتریان و CRM", i: "users", sub: "مخاطبین، شرکت‌ها و سرنخ‌ها" },
        { r: "support", t: "پشتیبانی پس از تحویل", i: "shield", sub: "دورهٔ پشتیبانی، تمدید و درآمد پنهان" },
        { r: "time", t: "زمان و تمرکز", i: "clock", sub: "کرنومتر، پومودورو و کارکرد" },
        { r: "ideas", t: "ایده‌بانک", i: "sparkle", sub: "ایده‌ها با امتیاز تأثیر و سختی" }
      ]
    },
    {
      cap: "مالی", key: "money", i: "wallet", items: [
        { r: "finance", t: "مالی و حسابداری", i: "wallet", sub: "تراکنش، فاکتور، بودجه و سود و زیان" },
        { r: "pricing", t: "قیمت‌گذاری", i: "tag", sub: "برآورد قیمت پروژه و ساخت پیش‌فاکتور" },
        { r: "installments", t: "اقساط و هزینه‌های ثابت", i: "percent", sub: "بدهی، قسط و بودجه‌بندی" },
        { r: "subs", t: "اشتراک‌ها", i: "repeat", sub: "سرویس‌های تکراری و تقویم تمدید" }
      ]
    },
    {
      cap: "بازاریابی", key: "mkt", i: "target", items: [
        { r: "campaigns", t: "استودیوی کمپین", i: "target", sub: "بریف، تقویم محتوا و شاخص‌ها" }
      ]
    },
    {
      cap: "تدریس و یادگیری", key: "learn", i: "cap", items: [
        { r: "classes", t: "کلاس‌ها و شاگردان", i: "cap", sub: "برنامه، مکان‌ها، حضور و شهریه" },
        { r: "learning", t: "دوره‌ها و کتاب‌ها", i: "book", sub: "آموزش‌های در حال گذراندن" }
      ]
    },
    {
      cap: "استودیو بازی", key: "game", i: "gamepad", items: [
        { r: "games", t: "بازی‌ها", i: "gamepad", sub: "پایپ‌لاین تولید بازی" },
        { r: "backlog", t: "بک‌لاگ و اسپرینت", i: "layers", sub: "ویژگی‌ها و برنامه‌ریزی" },
        { r: "bugs", t: "باگ‌ها", i: "bug", sub: "پیگیری اشکالات" },
        { r: "gassets", t: "دارایی‌های هنری", i: "image", sub: "پایپ‌لاین تولید آرت" },
        { r: "release", t: "انتشار و فروشگاه", i: "rocket", sub: "چک‌لیست انتشار و بیلدها" }
      ]
    },
    {
      cap: "ابزار و تنظیمات", key: "tools", i: "sliders", items: [
        { r: "notes", t: "یادداشت‌ها", i: "file", sub: "مستندات و ایده‌ها" },
        { r: "snippets", t: "اسنیپت‌ها", i: "code", sub: "قطعه‌کد و متن آماده" },
        { r: "assets", t: "دارایی و لایسنس", i: "key", sub: "فونت، پلاگین و اشتراک" },
        { r: "trash", t: "سطل بازیافت", i: "trash", sub: "موارد حذف‌شده و بازیابی" },
        { r: "settings", t: "تنظیمات و امنیت", i: "settings", sub: "رمز، پشتیبان و شخصی‌سازی" }
      ]
    }
  ];
  const shell = {
    route: "dashboard",
    params: {},
    NAV: NAV,
    flatNav() { return NAV.reduce((a, g) => a.concat(g.items), []); }
  };
  K.shell = shell;

  /* ------------------------------- go(route) ----------------------------- */
  K.go = function (route, params) {
    const def = shell.flatNav().find((x) => x.r === route) || shell.flatNav()[0];
    shell.route = def.r; shell.params = params || {};
    if (location.hash.slice(1) !== def.r) { try { location.hash = def.r; } catch (e) { } }
    /* remember usage so "دسترسی سریع" reflects reality */
    try {
      const v = K.store.ui().visits || {};
      v[def.r] = (v[def.r] || 0) + 1;
      K.store.setUI("visits", v);
    } catch (e) { }
    renderPage();
  };
  K.currentRoute = () => shell.route;
  K.currentParams = () => shell.params;
  K.pageDef = (r) => shell.flatNav().find((x) => x.r === (r || shell.route));

  K.refresh = K.debounce(function () { renderPage(); }, 90);
  K.renderPage = () => renderPage();

  /* -------------------------------- theme -------------------------------- */
  function hideBoot() {
    const b = K.$("#boot");
    if (b) { b.style.transition = "opacity .3s"; b.style.opacity = "0"; b.style.pointerEvents = "none"; setTimeout(() => { if (b.parentNode) b.remove(); }, 330); }
  }
  K.hideBoot = hideBoot;

  function applyTheme(t) {
    const real = (K.look && K.look.resolve) ? K.look.resolve(t) : (t === "dark" ? "dark" : "light");
    document.documentElement.setAttribute("data-theme", real);
    const meta = document.querySelector('meta[name="color-scheme"]'); if (meta) meta.content = real === "dark" ? "dark light" : "light dark";
    return real;
  }
  K.applyTheme = applyTheme;
  K.toggleTheme = function () {
    if (K.look && K.look.toggleTheme) return K.look.toggleTheme();
    const cur = document.documentElement.getAttribute("data-theme");
    const next = cur === "dark" ? "light" : "dark";
    applyTheme(next);
    if (K.store.unlocked) K.store.setSetting("theme", next);
    K.$$("[data-theme-btn]").forEach((b) => { b.innerHTML = K.icon(next === "dark" ? "sun" : "moon"); });
    K.bus.emit("theme", next);
  };

  /* ------------------------------- app frame ----------------------------- */
  function frame() {
    const app = K.$("#app");
    app.hidden = false;
    const now = new Date();
    const dayLabel = K.fmtJw(now) + "، " + K.fmtJ(now, "md");
    app.innerHTML =
      '<aside class="sidebar" id="sidebar">' +
      '<div class="side-head"><button class="side-mark" id="side-mark" title="' + K.attr(K.i18n.t("shell.toggleMenu")) + '" aria-label="' + K.attr(K.i18n.t("shell.toggleMenu")) + '">' + K.esc(K.i18n.t("app.name").charAt(0)) + '</button><div><div class="side-title">' + K.esc(K.i18n.t("app.name")) + '</div><div class="side-sub" id="side-sub">' + K.esc(K.i18n.t("app.subtitle")) + "</div></div></div>" +
      '<div class="side-ribbon" title="' + K.attr(K.fmtJ(now, "long")) + '">' + K.icon("calendar") + "<span>" + K.esc(dayLabel) + '</span><small>' + K.esc(K.fmtJ(now, "y")) + "</small></div>" +
      '<div class="side-scroll" id="nav"></div>' +
      '<div class="side-foot">' +
      '<span class="vault-pill" title="' + K.attr(K.i18n.t("shell.vaultTitle")) + '">' + K.icon("lock") + K.esc(K.i18n.t("app.vault")) + "</span>" +
      '<button class="btn btn-g btn-s" id="lock-btn" title="' + K.attr(K.i18n.t("actions.lock")) + '">' + K.icon("lock") + K.esc(K.i18n.t("actions.lock")) + "</button>" +
      '<button class="btn btn-g btn-s" id="theme-btn" data-theme-btn title="' + K.attr(K.i18n.t("shell.themeTitle")) + '">' + K.icon("moon") + "</button>" +
      '<button class="btn btn-g btn-s" id="file-btn" title="' + K.attr(K.i18n.t("shell.dataFile")) + '">' + K.icon("db") + "</button>" +
      '<button class="btn btn-g btn-s" id="save-btn" title="' + K.attr(K.i18n.t("shell.quickSave")) + '" style="margin-inline-start:auto">' + K.icon("save") + "</button>" +
      "</div></aside>" +
      '<div class="main">' +
      '<header class="topbar">' +
      '<button class="btn btn-g btn-ico btn-s burger" id="burger" aria-label="منو">' + K.icon("menu") + "</button>" +
      '<div class="title-wrap"><div class="crumb" id="crumb"></div><div class="page-title" id="pt">داشبورد</div><div class="page-sub" id="ps"></div></div>' +
      '<div class="topbar-sp"></div>' +
      '<div class="date-chip" title="تاریخ امروز (شمسی)">' + K.icon("calendar") + "<b>" + K.esc(K.fmtJ(now, "long")) + "</b> · " + K.esc(K.fmtJw(now)) + "</div>" +
      '<button class="btn btn-g btn-ico" id="theme-btn-top" data-theme-btn title="' + K.attr(K.i18n.t("shell.themeTitle")) + '" aria-label="' + K.attr(K.i18n.t("actions.display")) + '">' + K.icon("moon") + "</button>" +
      '<button class="btn btn-g" id="look-btn" title="' + K.attr(K.i18n.t("shell.displayTitle")) + '" aria-label="' + K.attr(K.i18n.t("actions.display")) + '">' + K.icon("sliders") + '<span class="hide-sm">' + K.esc(K.i18n.t("actions.display")) + "</span></button>" +
      '<div class="search-box"><span>' + K.icon("search") + '</span><input class="inp" id="gsearch" placeholder="' + K.attr(K.i18n.t("shell.searchHint")) + '" autocomplete="off" aria-label="' + K.attr(K.i18n.t("actions.search")) + '"><span class="kbd">Ctrl K</span></div>' +
      '<button class="btn btn-p" id="quick-add">' + K.icon("plus") + '<span class="qa-lbl">' + K.esc(K.i18n.t("actions.quickAdd")) + "</span></button>" +
      '<button class="btn btn-g btn-ico" id="bell-btn" title="' + K.attr(K.i18n.t("shell.reminders")) + '" aria-label="' + K.attr(K.i18n.t("shell.reminders")) + '">' + K.icon("bell") + "</button>" +
      "</header>" +
      '<div class="subnav" id="subnav" hidden></div>' +
      '<div class="content" id="view"></div>' +
      "</div>" +
      '<nav class="mbnav" id="mbnav" aria-label="' + K.attr(K.i18n.t("shell.mobileNav")) + '">' +
      [["dashboard", "home", "امروز"], ["tasks", "checkSquare", "کارها"], ["projects", "kanban", "پروژه‌ها"], ["finance", "wallet", "مالی"], ["more", "menu", "بیشتر"]].map((x) =>
        '<button data-mb="' + x[0] + '" aria-label="' + K.attr(x[2]) + '">' + K.icon(x[1]) + "<span>" + K.esc(x[2]) + "</span></button>").join("") +
      "</nav>";

    K.$("#lock-btn").onclick = () => K.lockNow();
    K.$("#theme-btn").onclick = () => K.toggleTheme();
    K.$("#theme-btn-top").onclick = () => K.toggleTheme();
    K.$("#look-btn").onclick = () => K.look.panel();
    K.$("#side-mark").onclick = () => K.look.toggleSide();
    K.$("#file-btn").onclick = () => K.fileData.panel();
    K.$("#save-btn").onclick = async () => { await K.store.flush(); K.toast("همه‌چیز ذخیره شد", "ok"); };
    K.$("#quick-add").onclick = (e) => K.quickAdd(e.currentTarget);
    K.$("#bell-btn").onclick = (e) => K.remindersPanel(e.currentTarget);
    K.$("#gsearch").addEventListener("focus", () => K.palette());
    K.$("#burger").onclick = () => {
      const sb = K.$("#sidebar"); sb.classList.toggle("open");
      if (sb.classList.contains("open")) {
        const s = document.createElement("div"); s.className = "scrim"; s.id = "scrim";
        s.onclick = () => { sb.classList.remove("open"); s.remove(); };
        document.body.appendChild(s);
      } else { const s = K.$("#scrim"); if (s) s.remove(); }
    };
    const mb = K.$("#mbnav");
    if (mb) mb.onclick = (e) => {
      const b = e.target.closest("[data-mb]"); if (!b) return;
      if (b.dataset.mb === "more") { K.$("#burger").click(); return; }
      K.go(b.dataset.mb);
    };
    /* ظاهر: تم، اندازهٔ متن، کنتراست، تراکم، وضعیت منو */
    if (K.look) K.look.apply();
    else applyTheme((K.store.unlocked ? K.store.settings().theme : null) || "light");
    if (K.fileData) K.fileData.paint();

    K.bus.on("change:*", () => { });
  }

  function renderNav() {
    const nav = K.$("#nav"); if (!nav) return;
    const counts = K.navCounts ? K.navCounts() : {};
    const activeKey = (shell.NAV.find((g) => g.items.some((x) => x.r === shell.route)) || {}).key;

    /* فقط موارد اصلی — زیرمنوها در ریل سمت چپ (تب‌ها) هستند */
    nav.innerHTML = shell.NAV.map((g) => {
      const pend = g.items.reduce((s, x) => s + ((counts[x.r] && counts[x.r].n) || 0), 0);
      const hot = g.items.some((x) => counts[x.r] && counts[x.r].hot);
      return '<button class="nav-main' + (g.key === activeKey ? " on" : "") + '" data-g="' + g.key + '" title="' + K.attr(g.cap) + '">' +
        K.ico(g.i) + '<span class="nm">' + K.esc(g.cap) + "</span>" +
        (pend ? '<i class="nav-badge' + (hot ? " hot" : "") + '">' + K.fa(pend) + "</i>" : "") +
        "</button>";
    }).join("");

    nav.onclick = (e) => {
      const b = e.target.closest("[data-g]");
      if (b) K.goGroup(b.dataset.g);
    };
  }

  /* --------------------------- group navigation --------------------------- */
  /* کلیک روی گروه: به آخرین صفحهٔ دیده‌شده در همان گروه می‌رود */
  K.goGroup = function (key) {
    const g = shell.NAV.find((x) => x.key === key);
    if (!g || !g.items.length) return;
    if (g.items.some((x) => x.r === shell.route)) return;
    const visits = K.store.ui().visits || {};
    let best = g.items[0];
    g.items.forEach((it) => { if ((visits[it.r] || 0) > (visits[best.r] || 0)) best = it; });
    K.go(best.r);
  };

  /* ------------------------ sub-menu tabs (centered) ---------------------- */
  /* آیتم‌های گروه جاری، به‌صورت تب افقی وسط ناحیهٔ محتوا */
  function renderSubnav() {
    const host = K.$("#subnav"); if (!host) return;
    const group = shell.NAV.find((g) => g.items.some((x) => x.r === shell.route));
    if (!group || group.items.length < 2) { host.hidden = true; host.innerHTML = ""; return; }
    const counts = K.navCounts ? K.navCounts() : {};
    host.hidden = false;
    host.innerHTML = group.items.map((it) => {
      const c = counts[it.r];
      return '<button class="subtab' + (shell.route === it.r ? " on" : "") + (c && c.hot ? " hot" : "") + '" data-r="' + it.r + '" title="' + K.attr(it.sub || it.t) + '">' +
        K.icon(it.i) + "<span>" + K.esc(it.t) + "</span>" +
        (c ? '<i class="subtab-b">' + K.fa(c.n) + "</i>" : "") + "</button>";
    }).join("");
    host.onclick = (e) => {
      const b = e.target.closest("[data-r]");
      if (b && b.dataset.r !== shell.route) K.go(b.dataset.r);
    };
  }
  K.renderSubnav = renderSubnav;

  /* ---------------------- sub-nav (تب‌های زیرمنو) ------------------------- */
  /* هر گروه منو، آیتم‌هایش را به‌صورت تب زیر نوار بالا نشان می‌دهد؛
     جابه‌جایی بین بخش‌ها بدون برگشتن به منو. */
  function renderSubnav() {
    const host = K.$("#subnav"); if (!host) return;
    const group = shell.NAV.find((g) => g.items.some((x) => x.r === shell.route));
    if (!group || group.items.length < 2) { host.hidden = true; host.innerHTML = ""; return; }
    const counts = K.navCounts ? K.navCounts() : {};
    host.hidden = false;
    host.innerHTML = group.items.map((it) => {
      const c = counts[it.r];
      return '<button class="subtab' + (shell.route === it.r ? " on" : "") + (c && c.hot ? " hot" : "") + '" data-r="' + it.r + '" title="' + K.attr(it.sub || it.t) + '">' +
        K.icon(it.i) + '<span class="rl">' + K.esc(it.t) + "</span>" +
        (c ? '<i class="subtab-b">' + K.fa(c.n) + "</i>" : "") + "</button>";
    }).join("");
    host.onclick = (e) => {
      const b = e.target.closest("[data-r]");
      if (b && b.dataset.r !== shell.route) K.go(b.dataset.r);
    };
  }
  K.renderSubnav = renderSubnav;

  function renderPage() {
    if (!K.store.unlocked) return;
    const def = K.pageDef();
    const pt = K.$("#pt"), ps = K.$("#ps");
    if (pt) pt.textContent = def.t;
    if (ps) ps.textContent = def.sub || "";
    document.title = def.t + " — کاریار";
    const group = shell.NAV.find((g) => g.items.some((x) => x.r === shell.route));
    const crumb = K.$("#crumb");
    if (crumb) {
      crumb.innerHTML = "";
      if (group) {
        const gb = document.createElement("button");
        gb.className = "crumb-btn"; gb.type = "button"; gb.textContent = group.cap;
        gb.onclick = () => K.goGroup(group.key);
        crumb.appendChild(gb);
        const sep = document.createElement("span");
        sep.className = "crumb-sep"; sep.textContent = "›"; sep.setAttribute("aria-hidden", "true");
        crumb.appendChild(sep);
      }
      const cur = document.createElement("span");
      cur.className = "crumb-cur"; cur.textContent = def.t;
      crumb.appendChild(cur);
    }
    K.$$("#mbnav [data-mb]").forEach((b) => b.classList.toggle("on", b.dataset.mb === shell.route));
    renderNav();
    renderSubnav();
    const sub = K.$("#side-sub"); if (sub) sub.textContent = K.store.profile().name || K.i18n.t("app.subtitle");
    const view = K.$("#view");
    view.scrollTop = 0;
    view.innerHTML = "";
    const page = K.pages[shell.route];
    if (!page) { view.innerHTML = '<div class="empty">' + K.icon("alert") + "<b>صفحه یافت نشد</b></div>"; return; }
    try { page.render(view, shell.params); }
    catch (e) { K.safeLog("page", e); view.innerHTML = '<div class="empty">' + K.icon("alert") + "<b>خطا در نمایش صفحه</b><p>" + K.esc(e.message) + "</p></div>"; }
    fitKpis(view);
  }
  K.renderNav = renderNav;

  /* --------------------------- balanced KPI rows -------------------------- */
  /* ۶ کارت → ۲ ردیف ۳تایی · ۸ کارت → ۲ ردیف ۴تایی · ۴ کارت → یک ردیف */
  function fitKpis(view) {
    K.$$(".kpis", view).forEach((grid) => {
      const n = grid.children.length;
      if (!n) return;
      const cols = n <= 4 ? n : n <= 6 ? 3 : 4;
      grid.setAttribute("data-fit", String(cols));
    });
  }
  K.fitKpis = fitKpis;

  /* -------------------------------- lock --------------------------------- */
  K.lockNow = async function () {
    await K.store.flush();
    await K.store.snapshot("پیش از قفل");
    K.store.lock();
    K.lockScreen();
  };

  function lockScreen(msg) {
    const app = K.$("#app");
    app.hidden = false;
    hideBoot();
    const meta = K.store.vaultMeta() || {};
    const prof = K.store.activeProfile();
    const reg = K.store.registry();
    const others = reg.list.filter((p) => p.id !== prof.id);
    app.innerHTML =
      '<div style="flex:1;display:grid;place-items:center;padding:20px">' +
      '<div class="card pad" style="width:100%;max-width:400px;box-shadow:var(--shadow-l)">' +
      '<div style="text-align:center;margin-bottom:18px">' +
      '<div class="side-mark" style="margin:0 auto 10px;width:52px;height:52px;font-size:26px;border-radius:16px;background:' + K.attr(prof.color || "#4f46e5") + '">' + K.esc(String(prof.name || "ک").slice(0, 1)) + "</div>" +
      '<h2 style="font-size:18px">' + K.esc(prof.name || "کاریار") + "</h2>" +
      '<p class="hint" style="margin-top:4px">' + K.esc(msg || "برای ادامه رمز عبور خود را وارد کنید") + "</p></div>" +
      '<div class="field" style="margin-bottom:12px"><label>رمز عبور</label>' +
      '<div style="position:relative"><input type="password" class="inp" id="pw" style="padding-inline-end:40px" autocomplete="current-password">' +
      '<button class="btn btn-g btn-ico btn-s" id="eye" style="position:absolute;inset-inline-end:4px;top:4px">' + K.icon("eye") + "</button></div></div>" +
      (meta.hint ? '<p class="hint" style="margin-bottom:10px">راهنما: ' + K.esc(meta.hint) + "</p>" : "") +
      '<div id="perr" class="badge b-dang" style="display:none;margin-bottom:10px;height:auto;padding:7px 10px"></div>' +
      '<button class="btn btn-p btn-block" id="unlock">باز کردن قفل</button>' +
      '<div style="display:flex;gap:8px;margin-top:10px">' +
      '<button class="btn btn-g btn-s" id="rec" style="flex:1">' + K.icon("key") + "کد بازیابی</button>" +
      '<button class="btn btn-g btn-s" id="imp" style="flex:1">' + K.icon("upload") + "بازیابی از فایل</button></div>" +
      '<button class="btn btn-g btn-s" id="fresh" style="width:100%;margin-top:8px;color:var(--danger);font-size:11.5px">' +
      "رمز را فراموش کرده‌ام و کد بازیابی هم ندارم</button>" +
      (others.length
        ? '<div style="margin-top:14px;border-top:1px solid var(--line);padding-top:11px">' +
          '<div class="hint" style="margin-bottom:7px">کاربران دیگر این دستگاه:</div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
          others.map((p) => '<button class="btn btn-s" data-sw="' + p.id + '" style="gap:6px">' +
            '<i style="width:16px;height:16px;border-radius:5px;display:inline-block;background:' + K.attr(p.color || "#4f46e5") + '"></i>' +
            K.esc(p.name) + "</button>").join("") +
          "</div></div>"
        : "") +
      '<p class="hint" style="margin-top:14px;text-align:center">داده‌ها با AES-256 رمزنگاری شده‌اند و فقط روی همین دستگاه ذخیره می‌شوند.</p>' +
      "</div></div>";

    const pw = K.$("#pw");
    const err = (m) => { const e = K.$("#perr"); e.style.display = "flex"; e.textContent = m; };
    K.$("#eye").onclick = () => { pw.type = pw.type === "password" ? "text" : "password"; K.$("#eye").innerHTML = K.icon(pw.type === "password" ? "eye" : "eyeOff"); };
    const doUnlock = async () => {
      const v = pw.value; if (!v) return err("رمز عبور را وارد کنید");
      const btn = K.$("#unlock"); btn.disabled = true; btn.textContent = "در حال باز کردن…";
      try {
        await K.store.unlock(v);
        K.applyTheme(K.store.settings().theme);
        boot(); K.toast("خوش آمدید " + (K.store.profile().name || "") + " 👋", "ok");
        setTimeout(() => K.remindersCheck(), 900);
      } catch (e) {
        btn.disabled = false; btn.textContent = "باز کردن قفل";
        const rl = /^rate-limited:(\d+)$/.exec(e.message || "");
        err(rl ? "تلاش‌های ناموفق زیاد بود؛ " + K.fa(rl[1]) + " ثانیه دیگر دوباره امتحان کنید"
          : e.message === "bad-password" ? "رمز عبور نادرست است" : e.message === "corrupt" ? "فایل داده آسیب دیده است" : "خطا: " + e.message);
        pw.select();
      }
    };
    K.$("#unlock").onclick = doUnlock;
    pw.addEventListener("keydown", (e) => { if (e.key === "Enter") doUnlock(); });
    setTimeout(() => pw.focus(), 100);

    K.$$("[data-sw]").forEach((b) => {
      b.onclick = () => { K.store.setActiveProfile(b.dataset.sw); K.lockScreen(); };
    });
    K.$("#rec").onclick = () => recoveryModal();
    K.$("#imp").onclick = () => importModal(true);
    K.$("#fresh").onclick = async () => {
      const a = await K.confirm({
        title: "شروع از صفر",
        body: "گاوصندوق فعلی و داده‌های رمزشدهٔ آن از همین مرورگر پاک می‌شوند. اگر فایل پشتیبان یا فایل داده داری، اول «بازیابی از فایل» را امتحان کن — با آن، داده‌ها برمی‌گردند.",
        danger: true, ok: "ادامه"
      });
      if (!a) return;
      const b = await K.confirm({
        title: "آخرین تأیید",
        body: "این کار قابل بازگشت نیست. داده‌های رمزشده برای همیشه پاک می‌شوند. مطمئنی؟",
        danger: true, ok: "پاک کن و شروع کن"
      });
      if (!b) return;
      try {
        if (K.store.registry().list.length <= 1) K.store.destroy();
        else K.store.deleteProfile(K.store.activeId());
      } catch (e) { }
      location.reload();
    };
  }
  K.lockScreen = lockScreen;

  /* ------------------------------ switch user ----------------------------- */
  K.switchUser = async function (id) {
    if (!id || id === K.store.activeId()) return false;
    try { await K.store.flush(); } catch (e) { }
    K.store.lock();
    K.store.setActiveProfile(id);
    const p = K.store.activeProfile();
    lockScreen();
    K.toast("حالا با «" + (p.name || "") + "» وارد شو", "info");
    return true;
  };

  function recoveryModal() {
    const m = K.modal({
      title: "بازیابی با کد اضطراری", icon: "key", slim: true,
      body: '<p class="hint" style="margin-bottom:10px">کد بازیابی ۲۴ کاراکتری را که هنگام ساخت گاوصندوق دریافت کردید وارد کنید.</p>' +
        '<input class="inp" id="rcode" placeholder="XXXXXX-XXXXXX-XXXXXX-XXXXXX" style="direction:ltr;text-align:center;letter-spacing:.1em;font-weight:700" dir="ltr">' +
        '<div id="rerr" class="badge b-dang" style="display:none;margin-top:10px;height:auto;padding:7px 10px"></div>',
      foot: '<button class="btn" data-close>انصراف</button><div class="sp"></div><button class="btn btn-p" id="rok">بازیابی</button>'
    });
    m.foot.querySelector("#rok").onclick = async () => {
      const v = m.body.querySelector("#rcode").value.trim();
      try {
        await K.store.unlockWithRecovery(v);
        m.close(); boot(); K.toast("بازیابی با موفقیت انجام شد", "ok");
      } catch (e) {
        const er = m.body.querySelector("#rerr"); er.style.display = "flex";
        const rl = /^rate-limited:(\d+)$/.exec(e.message || "");
        er.textContent = rl ? "تلاش‌های ناموفق زیاد بود؛ " + K.fa(rl[1]) + " ثانیه دیگر امتحان کنید"
          : e.message === "bad-code" ? "کد بازیابی نادرست است" : "خطا: " + e.message;
      }
    };
  }

  /* ------------------------------- setup --------------------------------- */
  function setupWizard() {
    const app = K.$("#app"); app.hidden = false;
    hideBoot();
    let step = 0, seed = true;
    const state = { name: "", title: "", brand: "", email: "", phone: "", pw: "", pw2: "", hint: "", code: "" };

    function paint() {
      const steps = ["خوش‌آمد", "حساب کاربری", "امنیت", "آماده‌سازی"];
      app.innerHTML =
        '<div style="flex:1;overflow-y:auto;display:grid;place-items:center;padding:24px 16px">' +
        '<div style="width:100%;max-width:680px">' +
        '<div style="text-align:center;margin-bottom:20px">' +
        '<div class="side-mark" style="margin:0 auto 12px;width:56px;height:56px;font-size:28px;border-radius:17px">ک</div>' +
        '<h1 style="font-size:25px">به کاریار خوش آمدید</h1>' +
        '<p class="hint" style="margin-top:5px">میزکار حرفه‌ای پروژه، مشتری، تدریس و استودیوی بازی‌سازی — کاملاً آفلاین</p></div>' +
        '<div class="card" style="box-shadow:var(--shadow-l)">' +
        '<div style="display:flex;gap:6px;padding:14px 18px 0">' +
        steps.map((s, i) => '<div style="flex:1"><div style="height:4px;border-radius:9px;background:' + (i <= step ? "var(--brand)" : "var(--line)") + '"></div><div class="hint" style="text-align:center;margin-top:6px;font-size:10.5px;color:' + (i === step ? "var(--brand)" : "var(--text-3)") + '">' + K.esc(s) + "</div></div>").join("") +
        "</div>" +
        '<div class="card-body" id="sw-body">' + body() + "</div>" +
        '<div class="modal-foot" style="border-radius:0 0 var(--r) var(--r)">' +
        (step > 0 ? '<button class="btn" id="sw-back">' + K.icon("chevronR") + "قبلی</button>" : "") +
        '<div class="sp"></div><button class="btn btn-p" id="sw-next">' + (step === 3 ? "ورود به کاریار" : "بعدی") + K.icon("chevronL") + "</button></div>" +
        "</div></div></div>";

      const nx = K.$("#sw-next"), bk = K.$("#sw-back");
      if (bk) bk.onclick = () => { collect(); step--; paint(); };
      nx.onclick = async () => {
        if (!collect()) return;
        if (step === 2) { await createVault(); return; }
        if (step === 3) { finish(); return; }
        step++; paint();
      };
      const f = K.$("#sw-body input"); if (f && step !== 0 && step !== 3) setTimeout(() => f.focus(), 60);
    }

    function body() {
      if (step === 0) {
        return '<h3 style="margin-bottom:8px">این نرم‌افزار چه می‌کند؟</h3>' +
          '<p class="hint" style="line-height:2.1;margin-bottom:14px">همهٔ ابزارهایی که برای مدیریت کار حرفه‌ای لازم دارید، در یک فایل مستقل:</p>' +
          '<div class="grid2" style="gap:9px">' +
          [["kanban", "پروژه و پایپ‌لاین", "مراحل کار، مهلت و پیشرفت هر پروژه"],
          ["checkSquare", "کارها و زیرکارها", "گروه‌بندی، اولویت، تکرار و زیرمجموعه"],
          ["calendar", "تقویم سه‌گانه", "شمسی، قمری و میلادی + تعطیلات"],
          ["users", "مشتریان و CRM", "مخاطبین، سرنخ‌ها و تاریخچهٔ تماس"],
          ["wallet", "مالی و فاکتور", "درآمد، هزینه و صورت‌حساب فارسی"],
          ["gamepad", "استودیو بازی‌سازی", "پایپ‌لاین تولید، بک‌لاگ، باگ و انتشار"],
          ["clock", "زمان و پومودورو", "ثبت ساعت کار و محاسبهٔ درآمد"],
          ["shield", "امنیت و پشتیبان", "رمزنگاری AES-256 و نسخهٔ پشتیبان"]]
            .map((x) => '<div style="display:flex;gap:9px;align-items:flex-start"><span style="color:var(--brand)">' + K.icon(x[0]) + "</span><div><b style='font-size:13px'>" + K.esc(x[1]) + '</b><div class="hint">' + K.esc(x[2]) + "</div></div></div>").join("") +
          "</div>" +
          '<div class="badge b-info" style="margin-top:16px;height:auto;padding:10px 12px;line-height:1.9">' + K.icon("info") + "<span>هیچ داده‌ای به اینترنت ارسال نمی‌شود. برای پشتیبان‌گیری کافی است فایل پشتیبان را در جای امن نگه دارید.</span></div>";
      }
      if (step === 1) {
        return '<h3 style="margin-bottom:4px">شما را چه بنامیم؟</h3><p class="hint" style="margin-bottom:14px">این اطلاعات در فاکتورها و گزارش‌ها استفاده می‌شود.</p>' +
          '<div class="grid2">' +
          '<div class="field"><label>نام و نام خانوادگی</label><input class="inp" id="f-name" value="' + K.attr(state.name) + '" placeholder="مثلاً: سینا رضایی"></div>' +
          '<div class="field"><label>عنوان شغلی</label><input class="inp" id="f-title" value="' + K.attr(state.title) + '" placeholder="طراح گرافیک و طراح کاراکتر"></div>' +
          '<div class="field"><label>نام برند / استودیو</label><input class="inp" id="f-brand" value="' + K.attr(state.brand) + '" placeholder="مثلاً: استودیو نور"></div>' +
          '<div class="field"><label>شمارهٔ تماس</label><input class="inp" id="f-phone" value="' + K.attr(state.phone) + '" placeholder="۰۹۱۲…" style="direction:ltr;text-align:end"></div>' +
          '<div class="field span2"><label>ایمیل</label><input class="inp" id="f-email" value="' + K.attr(state.email) + '" placeholder="you@example.com" style="direction:ltr;text-align:end"></div>' +
          "</div>";
      }
      if (step === 2) {
        const st = K.crypto.strength(state.pw);
        return '<h3 style="margin-bottom:4px">گاوصندوق رمزنگاری‌شده بسازید</h3>' +
          '<p class="hint" style="margin-bottom:14px">تمام اطلاعات شما با AES-256 رمزنگاری می‌شود. این رمز عبور، تنها کلید ورود است.</p>' +
          (K.crypto.available() ? "" : '<div class="badge b-dang" style="height:auto;padding:10px;margin-bottom:12px;line-height:1.9">' + K.icon("alert") + "<span>مرورگر شما از رمزنگاری پشتیبانی نمی‌کند. لطفاً فایل را با کروم یا اج باز کنید.</span></div>") +
          '<div class="grid2">' +
          '<div class="field"><label>رمز عبور</label><input type="password" class="inp" id="f-pw" autocomplete="new-password"></div>' +
          '<div class="field"><label>تکرار رمز عبور</label><input type="password" class="inp" id="f-pw2" autocomplete="new-password"></div>' +
          '<div class="field span2"><label>راهنمای رمز (اختیاری)</label><input class="inp" id="f-hint" value="' + K.attr(state.hint) + '" placeholder="مثلاً: نام حیوان خانگی + سال"></div>' +
          "</div>" +
          '<div style="display:flex;align-items:center;gap:9px;margin-top:12px"><div class="prog" style="flex:1"><i style="width:' + st.pct + "%;background:" + st.color + '"></i></div><b style="font-size:12px;color:' + st.color + '">' + K.esc(st.label) + "</b></div>" +
          '<div class="badge b-warn" style="margin-top:14px;height:auto;padding:10px 12px;line-height:1.9">' + K.icon("alert") + "<span>این رمز را جایی امن یادداشت کنید. بدون آن، بازیابی داده‌ها تنها با «کد بازیابی» ممکن است.</span></div>" +
          '<div class="field" style="margin-top:14px"><label>وضعیت شروع</label><div class="seg" style="width:100%"><button type="button" data-seed="1" class="' + (seed ? "on" : "") + '" style="flex:1">شروع با دادهٔ نمونه</button><button type="button" data-seed="0" class="' + (seed ? "" : "on") + '" style="flex:1">شروع خالی</button></div>' +
          '<p class="hint" style="margin-top:6px">دادهٔ نمونه چند پروژه، مشتری و بازی را برای آشنایی می‌سازد و هر زمان می‌توانید پاکش کنید.</p></div>';
      }
      return '<h3 style="margin-bottom:4px">کد بازیابی اضطراری</h3>' +
        '<p class="hint" style="margin-bottom:14px">اگر رمز عبور را فراموش کردید، تنها راه بازیابی این کد است. همین حالا آن را کپی و در جای امن ذخیره کنید.</p>' +
        '<div style="direction:ltr;text-align:center;font-size:19px;font-weight:700;letter-spacing:.14em;padding:18px;border-radius:var(--r);background:var(--surface-2);border:1px dashed var(--brand);font-family:ui-monospace,Menlo,monospace" id="rcode">' + K.esc(state.code) + "</div>" +
        '<div style="display:flex;gap:8px;margin-top:12px">' +
        '<button class="btn" id="cp-code" style="flex:1">' + K.icon("copy") + "کپی کد</button>" +
        '<button class="btn" id="dl-code" style="flex:1">' + K.icon("download") + "ذخیره در فایل</button></div>" +
        '<div class="badge b-danger" style="margin-top:14px;height:auto;padding:10px 12px;line-height:1.9">' + K.icon("alert") + "<span>این کد فقط یک‌بار نمایش داده می‌شود. اگر آن را گم کنید و رمز را هم فراموش کنید، داده‌ها غیرقابل بازیابی خواهند بود.</span></div>";
    }

    function collect() {
      if (step === 1) {
        state.name = (K.$("#f-name").value || "").trim();
        state.title = (K.$("#f-title").value || "").trim();
        state.brand = (K.$("#f-brand").value || "").trim();
        state.phone = (K.$("#f-phone").value || "").trim();
        state.email = (K.$("#f-email").value || "").trim();
        return true;
      }
      if (step === 2) {
        state.pw = K.$("#f-pw").value; state.pw2 = K.$("#f-pw2").value;
        state.hint = (K.$("#f-hint").value || "").trim();
        if (state.pw.length < 6) { K.toast("رمز عبور باید حداقل ۶ کاراکتر باشد", "err"); return false; }
        if (state.pw !== state.pw2) { K.toast("تکرار رمز عبور مطابقت ندارد", "err"); return false; }
        if (!K.crypto.available()) { K.toast("مرورگر از رمزنگاری پشتیبانی نمی‌کند", "err"); return false; }
        return true;
      }
      return true;
    }

    async function createVault() {
      const nx = K.$("#sw-next"); nx.disabled = true; nx.textContent = "در حال ساخت گاوصندوق…";
      try {
        const r = await K.store.create(state.pw, { hint: state.hint, seed: seed });
        state.code = r.code;
        Object.assign(K.store.data.profile, { name: state.name, title: state.title || "طراح گرافیک و طراح کاراکتر", brand: state.brand, phone: state.phone, email: state.email });
        await K.store.save(true);
        step = 3; paint();
      } catch (e) {
        nx.disabled = false; nx.textContent = "بعدی";
        K.toast("ساخت گاوصندوق ناموفق بود: " + e.message, "err");
      }
    }

    function finish() {
      boot();
      K.toast("کاریار آماده است 🎉", "ok", 4200);
      setTimeout(() => K.remindersCheck(), 1200);
    }

    app.addEventListener("click", (e) => {
      const s = e.target.closest("[data-seed]");
      if (s) { seed = s.dataset.seed === "1"; K.$$("[data-seed]", app).forEach((b) => b.classList.toggle("on", b === s)); }
      if (e.target.closest("#cp-code")) K.copy(state.code);
      if (e.target.closest("#dl-code")) K.dl("karyar-recovery-code.txt", "کاریار — کد بازیابی اضطراری\n\n" + state.code + "\n\nتاریخ: " + K.fmtJ(new Date(), "long") + "\nاین کد را در جای امن نگه دارید.\n", "text/plain;charset=utf-8");
    });
    app.addEventListener("input", (e) => {
      if (e.target.id === "f-pw") {
        state.pw = e.target.value;
        const st = K.crypto.strength(state.pw);
        const bar = K.$("#sw-body .prog>i"), lbl = K.$("#sw-body .prog + b");
        if (bar) { bar.style.width = st.pct + "%"; bar.style.background = st.color; }
        if (lbl) { lbl.textContent = st.label; lbl.style.color = st.color; }
      }
    });
    paint();
  }

  /* ---------------------------- command palette -------------------------- */
  let palOpen = false;
  K.palette = function () {
    if (palOpen) return;
    palOpen = true;
    const bg = document.createElement("div");
    bg.className = "pal-bg";
    bg.innerHTML = '<div class="pal"><div class="pal-in">' + K.icon("search") +
      '<input id="pq" placeholder="جست‌وجو در پروژه‌ها، کارها، مشتریان، بازی‌ها، یادداشت‌ها و فرمان‌ها…" autocomplete="off"><span class="kbd">Esc</span></div>' +
      '<div class="pal-list" id="plist"></div></div>';
    document.body.appendChild(bg);
    const input = bg.querySelector("#pq"), list = bg.querySelector("#plist");
    let sel = 0, results = [];

    function build() {
      const out = [];
      K.pages && shell.flatNav().forEach((n) => out.push({ g: "صفحه‌ها", t: n.t, s: n.sub || "", i: n.i, act: () => K.go(n.r) }));
      const d = K.store.data;
      if (d) {
        (d.projects || []).forEach((p) => out.push({ g: "پروژه‌ها", t: p.title, s: (K.store.stage(p.stage) || {}).name || "", i: "kanban", act: () => { K.go("projects"); setTimeout(() => K.projects.open(p.id), 120); } }));
        (d.tasks || []).forEach((p) => out.push({ g: "کارها", t: p.title, s: p.done ? "انجام‌شده" : "باز", i: "checkSquare", act: () => K.go("tasks") }));
        (d.contacts || []).forEach((p) => out.push({ g: "مخاطبین", t: p.name, s: p.role || "", i: "users", act: () => { K.go("crm"); setTimeout(() => K.crm.open(p.id), 120); } }));
        (d.games || []).forEach((p) => out.push({ g: "بازی‌ها", t: p.title, s: p.engine || "", i: "gamepad", act: () => { K.go("games"); setTimeout(() => K.games.open(p.id), 120); } }));
        (d.notes || []).forEach((p) => out.push({ g: "یادداشت‌ها", t: p.title, s: "", i: "book", act: () => { K.go("notes"); setTimeout(() => K.notes.open(p.id), 120); } }));
        (d.licenses || []).forEach((p) => out.push({ g: "لایسنس‌ها", t: p.name, s: p.vendor || "", i: "key", act: () => K.go("assets") }));
        (d.subs || []).forEach((p) => out.push({ g: "اشتراک‌ها", t: p.name, s: K.money(p.price) + " / " + K.fin.cycleName(p.cycle), i: "repeat", act: () => K.go("subs") }));
        (d.installments || []).forEach((p) => out.push({ g: "اقساط", t: p.title, s: K.money(p.total), i: "clipboard", act: () => K.go("installments") }));
        (d.courses || []).forEach((p) => out.push({ g: "دوره‌ها", t: p.title, s: p.provider || "", i: "cap", act: () => K.go("learning") }));
        (d.books || []).forEach((p) => out.push({ g: "کتاب‌ها", t: p.title, s: p.author || "", i: "book", act: () => K.go("learning") }));
      }
      out.push({ g: "فرمان‌ها", t: "پروژهٔ جدید", s: "Ctrl+N", i: "plus", act: () => K.projects.new() });
      out.push({ g: "فرمان‌ها", t: "کار جدید", s: "", i: "plus", act: () => K.tasks.new() });
      out.push({ g: "فرمان‌ها", t: "مخاطب جدید", s: "", i: "userPlus", act: () => K.crm.newContact() });
      out.push({ g: "فرمان‌ها", t: "بازی جدید", s: "", i: "plus", act: () => K.games.new() });
      out.push({ g: "فرمان‌ها", t: "فاکتور جدید", s: "", i: "plus", act: () => K.finance.newInvoice() });
      out.push({ g: "فرمان‌ها", t: "شروع کرنومتر", s: "", i: "play", act: () => K.time.startTimer() });
      out.push({ g: "فرمان‌ها", t: "قفل کردن کاریار", s: "", i: "lock", act: () => K.lockNow() });
      out.push({ g: "فرمان‌ها", t: "تغییر تم روشن/تاریک", s: "", i: "sun", act: () => K.toggleTheme() });
      out.push({ g: "فرمان‌ها", t: "گرفتن پشتیبان رمزنگاری‌شده", s: "", i: "download", act: () => K.backupDialog() });
      return out;
    }
    const all = build();

    function score(text, q) {
      if (!q) return 1;
      const t = text.toLowerCase(), s = q.toLowerCase();
      if (t.indexOf(s) === 0) return 100 - t.length;
      if (t.indexOf(s) > -1) return 60 - t.length;
      let i = 0, sc = 0;
      for (const ch of s) { const k = t.indexOf(ch, i); if (k < 0) return 0; sc += 4 - Math.min(3, k - i); i = k + 1; }
      return sc;
    }
    function draw(q) {
      const scored = all.map((x) => ({ x: x, s: score(x.t + " " + x.g + " " + (x.s || ""), q) })).filter((x) => x.s > 0)
        .sort((a, b) => b.s - a.s).slice(0, 40).map((x) => x.x);
      results = scored; sel = 0;
      if (!scored.length) { list.innerHTML = '<div class="empty" style="padding:26px">' + K.icon("search") + "<b>نتیجه‌ای یافت نشد</b></div>"; return; }
      let html = "", lastG = "";
      scored.forEach((x, i) => {
        if (x.g !== lastG) { html += '<div class="pal-cap">' + K.esc(x.g) + "</div>"; lastG = x.g; }
        html += '<div class="pal-item' + (i === 0 ? " on" : "") + '" data-i="' + i + '">' + K.ico(x.i) + "<span>" + K.esc(x.t) + "</span>" + (x.s ? "<small>" + K.esc(x.s) + "</small>" : "") + "</div>";
      });
      list.innerHTML = html;
    }
    function move(d) {
      const items = K.$$(".pal-item", list); if (!items.length) return;
      sel = (sel + d + items.length) % items.length;
      items.forEach((it, i) => it.classList.toggle("on", i === sel));
      items[sel].scrollIntoView({ block: "nearest" });
    }
    function run(i) { const x = results[i]; close(); if (x) setTimeout(() => x.act(), 40); }
    function close() { palOpen = false; bg.remove(); document.removeEventListener("keydown", key); }
    function key(e) {
      if (e.key === "Escape") { e.preventDefault(); close(); }
      else if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      else if (e.key === "Enter") { e.preventDefault(); run(sel); }
    }
    input.addEventListener("input", () => draw(input.value.trim()));
    input.addEventListener("keydown", key);
    list.addEventListener("click", (e) => { const it = e.target.closest("[data-i]"); if (it) run(+it.dataset.i); });
    bg.addEventListener("mousedown", (e) => { if (e.target === bg) close(); });
    draw("");
    setTimeout(() => input.focus(), 30);
  };

  /* ------------------------------- quick add ----------------------------- */
  K.quickAdd = function (anchor) {
    K.menu(anchor, [
      { label: "پروژهٔ جدید", icon: "kanban", hint: "Ctrl+N", on: () => K.projects.new() },
      { label: "کار جدید", icon: "checkSquare", on: () => K.tasks.new() },
      { label: "زیرکار جدید", icon: "list", on: () => K.tasks.newSub() },
      { label: "رویداد تقویم", icon: "calendar", on: () => K.calendar.newEvent() },
      "-",
      { label: "مخاطب جدید", icon: "userPlus", on: () => K.crm.newContact() },
      { label: "سرنخ فروش", icon: "target", on: () => K.crm.newDeal() },
      { label: "فاکتور جدید", icon: "wallet", on: () => K.finance.newInvoice() },
      { label: "تراکنش مالی", icon: "percent", on: () => K.finance.newTx() },
      { label: "اشتراک جدید", icon: "repeat", on: () => K.subs.new() },
      { label: "طرح اقساط", icon: "clipboard", on: () => K.installments.newPlan() },
      { label: "هزینهٔ دوره‌ای", icon: "repeat", on: () => K.installments.newRec() },
      "-",
      { label: "دورهٔ آموزشی جدید", icon: "cap", on: () => K.learning.newCourse() },
      { label: "کتاب جدید", icon: "book", on: () => K.learning.newBook() },
      { label: "ثبت جلسهٔ مطالعه", icon: "clock", on: () => K.learning.newLog() },
      "-",
      { label: "بازی جدید", icon: "gamepad", on: () => K.games.new() },
      { label: "ویژگی / تسک بازی", icon: "layers", on: () => K.backlog.new() },
      { label: "باگ جدید", icon: "bug", on: () => K.bugs.new() },
      "-",
      { label: "یادداشت جدید", icon: "book", on: () => K.notes.new() },
      { label: "اسنیپت جدید", icon: "code", on: () => K.snippets.new() },
      { label: "ثبت سریع در صندوق ورودی", icon: "inbox", on: () => K.inbox.new() }
    ]);
  };

  /* ------------------------------ reminders ------------------------------ */
  K.reminders = function () {
    const d = K.store.data; if (!d) return [];
    const out = [];
    const t = K.today();
    (d.projects || []).forEach((p) => {
      if (p.stage === "s8" || p.stage === "s7") return;
      const n = K.daysLeft(p.deadline);
      if (n !== null && n <= (d.settings.deadlineWarn || 3)) out.push({ k: n < 0 ? "danger" : "warn", t: p.title, s: n < 0 ? K.fa(-n) + " روز تأخیر" : n === 0 ? "مهلت امروز" : K.fa(n) + " روز مانده", go: () => { K.go("projects"); setTimeout(() => K.projects.open(p.id), 100); } });
    });
    (d.tasks || []).forEach((x) => {
      if (x.done) return;
      const n = K.daysLeft(x.due);
      if (n !== null && n <= 0) out.push({ k: n < 0 ? "danger" : "warn", t: x.title, s: n < 0 ? K.fa(-n) + " روز تأخیر" : "موعد امروز", go: () => K.go("tasks") });
    });
    (d.licenses || []).forEach((l) => {
      const n = K.daysLeft(l.end);
      if (n !== null && n <= 30) out.push({ k: n < 0 ? "danger" : "warn", t: "لایسنس: " + l.name, s: n < 0 ? "منقضی شده" : K.fa(n) + " روز تا انقضا", go: () => K.go("assets") });
    });
    (d.invoices || []).forEach((v) => {
      const rem = K.sum(v.items || [], (i) => (i.q || 1) * (i.p || 0)) - (v.paid || 0);
      if (v.status !== "paid" && rem > 0 && K.daysLeft(v.due) !== null && K.daysLeft(v.due) < 0)
        out.push({ k: "danger", t: "صورت‌حساب " + v.no, s: "معوق — " + K.money(rem), go: () => { K.go("finance"); setTimeout(() => K.finance.openInvoice(v.id), 120); } });
    });
    (d.deals || []).forEach((x) => {
      const n = K.daysLeft(x.next);
      if (n !== null && n <= 0) out.push({ k: "warn", t: "پیگیری: " + x.title, s: "موعد پیگیری رسید", go: () => K.go("crm") });
    });
    (d.events || []).forEach((e) => {
      if (e.date === K.fmtG(t)) out.push({ k: "info", t: e.title, s: "امروز" + (e.time ? " ساعت " + K.fa(e.time) : ""), go: () => K.go("calendar") });
    });
    (d.games || []).forEach((g) => {
      const n = K.daysLeft(g.target);
      if (n !== null && n <= 30 && n >= 0) out.push({ k: "info", t: "هدف بازی: " + g.title, s: K.fa(n) + " روز مانده", go: () => { K.go("games"); setTimeout(() => K.games.open(g.id), 120); } });
    });
    (d.subs || []).forEach((s) => {
      if ((s.status || "active") !== "active") return;
      const n = K.daysLeft(s.next);
      const warn = s.remind == null ? 5 : s.remind;
      if (n !== null && n <= warn) out.push({ k: n < 0 ? "danger" : "warn", t: "تمدید اشتراک: " + s.name, s: n < 0 ? K.fa(-n) + " روز تأخیر — " + K.money(s.price) : K.fa(n) + " روز مانده — " + K.money(s.price), go: () => K.go("subs") });
    });
    (d.recurring || []).forEach((r) => {
      const n = K.daysLeft(r.next);
      if (n !== null && n <= 3) out.push({ k: n < 0 ? "danger" : "warn", t: "هزینهٔ دوره‌ای: " + r.title, s: (n < 0 ? K.fa(-n) + " روز تأخیر" : K.fa(n) + " روز مانده") + " — " + K.money(r.amount), go: () => K.go("installments") });
    });
    (d.installments || []).forEach((p) => {
      if (!K.fin || !K.fin.instSchedule) return;
      const rows = K.fin.instSchedule(p).filter((r) => !r.paidAt);
      const next = rows[0];
      if (next) {
        const n = K.daysLeft(next.due);
        if (n <= 5) out.push({ k: n < 0 ? "danger" : "warn", t: "قسط " + K.fa(next.n) + ": " + p.title, s: (n < 0 ? K.fa(-n) + " روز تأخیر" : K.fa(n) + " روز مانده") + " — " + K.money(next.amount), go: () => K.go("installments") });
      }
    });
    (d.books || []).forEach((b) => {
      if (b.status === "active" && b.pages && b.current < b.pages && b.start && K.daysLeft(b.start) < -60)
        out.push({ k: "info", t: "کتاب نیمه‌کاره: " + b.title, s: K.fa(b.pages - b.current) + " صفحه مانده", go: () => K.go("learning") });
    });
    (d.courses || []).forEach((c) => {
      if (c.status === "active" && c.target) {
        const n = K.daysLeft(c.target);
        if (n !== null && n <= 7) out.push({ k: n < 0 ? "warn" : "info", t: "دورهٔ " + c.title, s: n < 0 ? K.fa(-n) + " روز از هدف گذشته" : K.fa(n) + " روز تا هدف", go: () => K.go("learning") });
      }
    });
    return out;
  };
  K.remindersCheck = function () {
    const r = K.reminders();
    const urgent = r.filter((x) => x.k !== "info");
    if (!urgent.length) return;
    K.toast(K.fa(urgent.length) + " مورد نیازمند توجه دارید — روی زنگ بالای صفحه بزنید", "warn", 6500);
  };
  K.remindersPanel = function (anchor) {
    const r = K.reminders();
    const ico = { danger: "alert", warn: "alert", info: "info" };
    const cls = { danger: "b-dang", warn: "b-warn", info: "b-info" };
    const m = K.modal({
      title: "یادآورها و هشدارها", icon: "bell", slim: true, focus: false,
      body: r.length ? r.map((x, i) =>
        '<div class="row" data-i="' + i + '">' + K.ico(ico[x.k]) +
        '<div class="row-main"><div class="row-t">' + K.esc(x.t) + '</div><div class="row-s">' + K.esc(x.s) + "</div></div>" +
        '<span class="badge ' + cls[x.k] + '">' + (x.k === "danger" ? "فوری" : x.k === "warn" ? "نزدیک" : "اطلاع") + "</span></div>").join("")
        : '<div class="empty">' + K.icon("checkCircle") + "<b>همه‌چیز مرتب است</b><p>موردی برای یادآوری وجود ندارد.</p></div>",
      foot: '<div class="sp"></div><button class="btn" data-close>بستن</button>'
    });
    m.body.addEventListener("click", (e) => { const row = e.target.closest("[data-i]"); if (row) { const x = r[+row.dataset.i]; m.close(); setTimeout(x.go, 80); } });
  };

  /* -------------------------------- backup ------------------------------- */
  K.backupDialog = function () {
    const m = K.modal({
      title: "پشتیبان‌گیری و بازیابی", icon: "db", wide: true,
      body:
        '<div class="grid2">' +
        '<div class="card pad" style="box-shadow:none;background:var(--surface-2)"><h4 style="margin-bottom:6px">' + K.icon("download") + " گرفتن پشتیبان</h4>" +
        '<p class="hint" style="line-height:2;margin-bottom:10px">فایل پشتیبان با یک رمز مستقل رمزنگاری می‌شود؛ بدون آن رمز، فایل قابل خواندن نیست.</p>' +
        '<input type="password" class="inp" id="bk-pw" placeholder="رمز فایل پشتیبان" autocomplete="new-password" style="margin-bottom:8px">' +
        '<input type="password" class="inp" id="bk-pw2" placeholder="تکرار رمز" autocomplete="new-password" style="margin-bottom:8px">' +
        '<button class="btn btn-p btn-block" id="bk-go">' + K.icon("save") + "ساخت و دانلود فایل پشتیبان</button>" +
        '<button class="btn btn-block" id="bk-plain" style="margin-top:8px">' + K.icon("file") + "خروجی JSON بدون رمز (CSV/JSON برای انتقال)</button></div>" +
        '<div class="card pad" style="box-shadow:none;background:var(--surface-2)"><h4 style="margin-bottom:6px">' + K.icon("upload") + " بازیابی از فایل</h4>" +
        '<p class="hint" style="line-height:2;margin-bottom:10px">فایل پشتیبان رمزنگاری‌شده را انتخاب کنید و رمز همان فایل را وارد نمایید. پیش از جای‌گذاری، یک نسخهٔ پشتیبان خودکار از وضعیت فعلی گرفته می‌شود.</p>' +
        '<input type="file" id="bk-file" accept=".karyar,.json,application/json" class="inp" style="height:auto;padding:7px;margin-bottom:8px">' +
        '<input type="password" class="inp" id="bk-rpw" placeholder="رمز فایل پشتیبان" autocomplete="off" style="margin-bottom:8px">' +
        '<button class="btn btn-block" id="bk-imp">' + K.icon("refresh") + "بازیابی</button></div>" +
        "</div>" +
        '<div class="card" style="margin-top:14px;box-shadow:none"><div class="card-head"><h3>' + K.icon("clock") + " نسخه‌های خودکار داخلی</h3><div class='sp'></div><span class='hint'>حداکثر " + K.fa(K.store.settings().snapKeep || 8) + " نسخه</span></div>" +
        '<div id="snaps"></div></div>',
      foot: '<div class="sp"></div><button class="btn" data-close>بستن</button>',
      after: (m2) => {
        const snaps = () => {
          const list = K.store.snapList();
          const el = m2.body.querySelector("#snaps");
          el.innerHTML = list.length ? list.map((s) =>
            '<div class="row" data-key="' + s.key + '"><span style="color:var(--text-3)">' + K.icon("clock") + "</span>" +
            '<div class="row-main"><div class="row-t">' + K.esc(s.label) + '</div><div class="row-s">' + K.fmtJ(new Date(s.at), "long") + " — " + K.fmtT(new Date(s.at)) + " — " + K.fa((s.size / 1024).toFixed(0)) + " کیلوبایت</div></div>" +
            '<button class="btn btn-s" data-act="restore">بازیابی</button><button class="btn btn-s btn-d" data-act="del">' + K.icon("trash") + "</button></div>").join("")
            : '<div class="empty" style="padding:22px">' + K.icon("clock") + "<b>نسخه‌ای ثبت نشده</b></div>";
        };
        snaps();
        m2.body.querySelector("#snaps").addEventListener("click", async (e) => {
          const row = e.target.closest("[data-key]"); if (!row) return;
          const key = row.dataset.key;
          if (e.target.closest('[data-act="del"]')) { localStorage.removeItem(key); snaps(); K.toast("نسخه حذف شد", "ok"); return; }
          if (e.target.closest('[data-act="restore"]')) {
            if (await K.confirm({ body: "وضعیت فعلی با این نسخه جایگزین شود؟ (پیش از جای‌گذاری یک نسخهٔ امن گرفته می‌شود)", danger: true, ok: "بازیابی" })) {
              await K.store.restoreSnap(key); m2.close(); K.toast("بازیابی انجام شد", "ok");
            }
          }
        });
        m2.body.querySelector("#bk-go").onclick = async () => {
          const a = m2.body.querySelector("#bk-pw").value, b = m2.body.querySelector("#bk-pw2").value;
          if (a.length < 6) return K.toast("رمز فایل پشتیبان حداقل ۶ کاراکتر", "err");
          if (a !== b) return K.toast("تکرار رمز مطابقت ندارد", "err");
          const txt = await K.store.exportEncrypted(a);
          K.dl("karyar-backup-" + K.fmtG(new Date()) + ".karyar", txt);
          K.toast("فایل پشتیبان ساخته شد", "ok");
        };
        m2.body.querySelector("#bk-plain").onclick = async () => {
          if (await K.confirm({ body: "خروجی بدون رمز، اطلاعات شما را به‌صورت خوانا ذخیره می‌کند. فقط در جای امن نگه دارید. ادامه؟", danger: true, ok: "خروجی بگیر" })) {
            K.dl("karyar-plain-" + K.fmtG(new Date()) + ".json", JSON.stringify(K.store.data, null, 1));
            K.toast("خروجی JSON ساخته شد", "ok");
          }
        };
        m2.body.querySelector("#bk-imp").onclick = async () => {
          const f = m2.body.querySelector("#bk-file").files[0];
          const pw = m2.body.querySelector("#bk-rpw").value;
          if (!f) return K.toast("ابتدا فایل را انتخاب کنید", "err");
          try {
            const txt = await f.text();
            let data;
            if (txt.indexOf("KARYAR-BACKUP") > -1) {
              if (!pw) return K.toast("رمز فایل پشتیبان را وارد کنید", "err");
              data = await K.store.importEncrypted(txt, pw);
            } else { data = JSON.parse(txt); }
            if (!data || typeof data !== "object") throw new Error("bad-file");

            /* حالت قفل: رمز را نمی‌دانیم → با همین داده یک گاوصندوق تازه می‌سازیم */
            if (!K.store.unlocked) {
              const np = await askNewPassword();
              if (!np) return;
              const res = await K.store.create(np, { data: data, seed: false });
              m2.close();
              K.toast("گاوصندوق تازه با داده‌های فایل ساخته شد", "ok");
              setTimeout(() => { boot(); showCodeOnce(res.code); }, 250);
              return;
            }

            if (await K.confirm({ body: "داده‌های فعلی با این فایل جایگزین شوند؟", danger: true, ok: "بازیابی" })) {
              await K.store.applyImport(data); m2.close(); K.toast("بازیابی کامل شد", "ok");
            }
          } catch (e) {
            K.toast(e.message === "bad-password" ? "رمز فایل نادرست است" : "فایل نامعتبر است", "err");
          }
        };
      }
    });
  };
  function importModal() { K.backupDialog(); }

  /* ---------------- rescue: ساخت گاوصندوق تازه از فایل پشتیبان -------------- */
  function askNewPassword() {
    return new Promise((resolve) => {
      let settled = false;
      const done = (v) => { if (settled) return; settled = true; m.close(); resolve(v); };
      const m = K.modal({
        title: "یک رمز عبور تازه بگذار", icon: "lock", slim: true,
        onClose: () => { if (!settled) { settled = true; resolve(null); } },
        body: '<p class="hint" style="margin-bottom:10px">داده‌های فایل، داخل گاوصندوق تازه با همین رمز رمزنگاری می‌شوند. حداقل ۸ کاراکتر.</p>' +
          '<input class="inp" id="np1" type="password" placeholder="رمز تازه" style="margin-bottom:8px" autocomplete="new-password">' +
          '<input class="inp" id="np2" type="password" placeholder="تکرار رمز" autocomplete="new-password">' +
          '<div id="nperr" class="badge b-dang" style="display:none;margin-top:10px;height:auto;padding:7px 10px"></div>',
        foot: '<button class="btn" data-close>انصراف</button><div class="sp"></div><button class="btn btn-p" id="npok">ساختن گاوصندوق</button>'
      });
      const err = (t) => { const e = m.body.querySelector("#nperr"); e.style.display = "flex"; e.textContent = t; };
      m.foot.querySelector("#npok").onclick = () => {
        const a = m.body.querySelector("#np1").value, b = m.body.querySelector("#np2").value;
        if (a.length < 8) return err("رمز باید حداقل ۸ کاراکتر باشد");
        if (a !== b) return err("دو رمز یکسان نیستند");
        done(a);
      };
      m.body.addEventListener("keydown", (e) => { if (e.key === "Enter") m.foot.querySelector("#npok").click(); });
    });
  }

  function showCodeOnce(code) {
    const m = K.modal({
      title: "کد بازیابی تازه", icon: "key", slim: true,
      body: '<p class="hint" style="margin-bottom:12px">این کد را همین حالا ذخیره کن؛ دیگر نمایش داده نمی‌شود. با آن، حتی اگر رمز را فراموش کنی، داده‌ها برمی‌گردند.</p>' +
        '<div style="direction:ltr;text-align:center;font-size:17px;font-weight:700;letter-spacing:.12em;padding:16px;border-radius:var(--r);background:var(--surface-2);border:1px dashed var(--brand);font-family:ui-monospace,Menlo,monospace">' + K.esc(code) + "</div>" +
        '<div style="display:flex;gap:8px;margin-top:12px">' +
        '<button class="btn" id="rc-cp" style="flex:1">' + K.icon("copy") + "کپی</button>" +
        '<button class="btn" id="rc-dl" style="flex:1">' + K.icon("download") + "ذخیره در فایل</button></div>",
      foot: '<div class="sp"></div><button class="btn btn-p" data-close>باشه</button>'
    });
    m.body.querySelector("#rc-cp").onclick = () => K.copy(code);
    m.body.querySelector("#rc-dl").onclick = () => K.dl("karyar-recovery-code.txt",
      "کاریار — کد بازیابی اضطراری\n\n" + code + "\n\nتاریخ: " + K.fmtJ(new Date(), "long") + "\nاین کد را در جای امن نگه دارید.\n",
      "text/plain;charset=utf-8");
  }
  K.askNewPassword = askNewPassword;
  K.showCodeOnce = showCodeOnce;
  document.addEventListener("keydown", (e) => {
    const tag = (e.target.tagName || "").toLowerCase();
    const typing = tag === "input" || tag === "textarea" || tag === "select" || e.target.isContentEditable;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (K.store.unlocked) K.palette(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); if (K.store.unlocked) K.store.flush().then(() => K.toast("ذخیره شد", "ok")); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "n" && !typing) { e.preventDefault(); if (K.store.unlocked) K.projects.new(); return; }
    if (e.key === "Escape") {
      if (K.modalCount()) { K.closeTopModal(); return; }
      const sb = K.$("#sidebar"); if (sb && sb.classList.contains("open")) { sb.classList.remove("open"); const s = K.$("#scrim"); if (s) s.remove(); }
    }
    if (typing) return;
    if (e.key === "1" && e.altKey) K.go("dashboard");
    if (e.key === "2" && e.altKey) K.go("projects");
    if (e.key === "3" && e.altKey) K.go("tasks");
    if (e.key === "4" && e.altKey) K.go("calendar");
    if (e.key === "5" && e.altKey) K.go("crm");
    if (e.key === "6" && e.altKey) K.go("finance");
    if (e.key === "7" && e.altKey) K.go("games");
    if (e.key.toLowerCase() === "l" && e.altKey) K.lockNow();
  });

  /* ------------------------------- idle lock ----------------------------- */
  let lastAct = Date.now();
  ["mousemove", "keydown", "click", "touchstart", "wheel"].forEach((ev) =>
    document.addEventListener(ev, K.throttle(() => { lastAct = Date.now(); }, 4000), { passive: true }));
  setInterval(() => {
    if (!K.store.unlocked) return;
    const mins = K.store.settings().lockMinutes;
    if (mins > 0 && Date.now() - lastAct > mins * 60000) { K.lockNow(); K.toast("به دلیل عدم فعالیت قفل شد", "warn"); }
  }, 20000);
  setInterval(() => { if (K.store.unlocked && K.store.data) K.store.save(); }, 20000);
  window.addEventListener("beforeunload", () => { try { if (K.store.unlocked) K.store.save(); } catch (e) { } });
  window.addEventListener("hashchange", () => {
    const r = location.hash.slice(1);
    if (r && r !== shell.route && shell.flatNav().some((x) => x.r === r)) K.go(r);
  });

  /* --------------------------------- boot -------------------------------- */
  function boot() {
    const app = K.$("#app");
    if (!K.store.unlocked) { if (K.store.hasVault()) lockScreen(); else setupWizard(); return; }
    frame();
    const r = location.hash.slice(1);
    shell.route = shell.flatNav().some((x) => x.r === r) ? r : "dashboard";
    renderPage();
    if (K.startTicker) K.startTicker();
    hideBoot();
  }
  K.boot = boot;

  K.pages = {};
  window.addEventListener("DOMContentLoaded", async () => {
    /* اگر فایل داده‌ای وصل است، قبل از هر چیز بررسی شود (ممکن است دادهٔ تازه‌تری داشته باشد) */
    try { if (K.fileData && K.fileData.supported()) await K.fileData.init(); } catch (e) { }
    setTimeout(() => {
      if (!K.crypto.available()) K.toast("هشدار: مرورگر از رمزنگاری پشتیبانی نمی‌کند. از کروم یا اج استفاده کنید.", "err", 12000);
      boot();
    }, 120);
  });
})(window.K);
