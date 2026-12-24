/* ==========================================================================
   06 — Look & feel (ظاهر و دسترسی)
   تم (روشن/تاریک/خودکار) · اندازهٔ متن · کنتراست · تراکم کارت‌ها · منوی جمع‌شده
   تنظیمات در localStorage (per-device) ذخیره می‌شود تا روی صفحهٔ قفل هم اعمال شود.
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;

  const DEF = { theme: "light", skin: "indigo", font: 100, contrast: "normal", cols: 0, collapsed: false };
  const FONTS = [100, 110, 125];
  const SKINS = [
    { id: "indigo", name: "نیلی", c: "#4f46e5" },
    { id: "emerald", name: "زمرد", c: "#059669" },
    { id: "rose", name: "انار", c: "#e11d48" },
    { id: "amber", name: "کهربا", c: "#d97706" },
    { id: "ocean", name: "اقیانوس", c: "#0284c7" },
    { id: "graphite", name: "گرافیت", c: "#475569" }
  ];
  let CACHE = null;

  const read = () => { try { return K.store.ui().look || {}; } catch (e) { return {}; } };

  K.look = {
    /* ------------------------------- state ------------------------------- */
    get() {
      if (CACHE) return CACHE;
      const saved = read();
      CACHE = Object.assign({}, DEF, saved);
      /* سازگاری: اگر هنوز انتخاب تازه‌ای ثبت نشده، تمِ تنظیمات را بردار */
      if (!saved.theme) {
        try { if (K.store.unlocked) CACHE.theme = K.store.settings().theme || "light"; } catch (e) { }
      }
      if (FONTS.indexOf(CACHE.font) < 0) CACHE.font = 100;
      if (!SKINS.some((s) => s.id === CACHE.skin)) CACHE.skin = "indigo";
      return CACHE;
    },

    set(patch) {
      CACHE = Object.assign({}, K.look.get(), patch || {});
      try { K.store.setUI("look", CACHE); } catch (e) { }
      if (patch && patch.theme) {
        try { if (K.store.unlocked) K.store.setSetting("theme", CACHE.theme); } catch (e) { }
      }
      K.look.apply();
      try { K.bus.emit("look", CACHE); } catch (e) { }
      return CACHE;
    },

    resolve(pref) {
      const p = pref || K.look.get().theme;
      if (p === "auto") {
        try { return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"; } catch (e) { return "light"; }
      }
      return p === "dark" ? "dark" : "light";
    },

    /* ------------------------------- apply ------------------------------- */
    apply() {
      const l = K.look.get();
      const root = document.documentElement;
      const real = K.look.resolve(l.theme);

      root.setAttribute("data-theme", real);
      root.setAttribute("data-skin", l.skin || "indigo");
      root.setAttribute("data-fs", String(l.font));
      root.setAttribute("data-contrast", l.contrast || "normal");
      if (l.cols) root.setAttribute("data-cols", String(l.cols));
      else root.removeAttribute("data-cols");

      const meta = document.querySelector('meta[name="color-scheme"]');
      if (meta) meta.content = real === "dark" ? "dark light" : "light dark";

      const sb = K.$("#sidebar");
      if (sb) sb.classList.toggle("mini", !!l.collapsed);

      const tb = K.$("#theme-btn");
      if (tb) {
        tb.innerHTML = K.icon(l.theme === "auto" ? "monitor" : real === "dark" ? "sun" : "moon");
        tb.title = "تم: " + (l.theme === "auto" ? "خودکار" : real === "dark" ? "تاریک" : "روشن");
      }
      /* هر دکمهٔ تم (نوار بالا و پایین منو) هم‌زمان به‌روز شود */
      K.$$("[data-theme-btn]").forEach((b) => {
        b.innerHTML = K.icon(l.theme === "auto" ? "monitor" : real === "dark" ? "sun" : "moon");
        b.title = "تم: " + (l.theme === "auto" ? "خودکار" : real === "dark" ? "تاریک" : "روشن");
      });
      return l;
    },

    /* ------------------------------ actions ------------------------------ */
    toggleTheme() {
      const cur = K.look.get().theme;
      const next = cur === "light" ? "dark" : cur === "dark" ? "auto" : "light";
      K.look.set({ theme: next });
      K.toast("تم: " + (next === "auto" ? "خودکار (هماهنگ با سیستم)" : next === "dark" ? "تاریک" : "روشن"), "info");
    },

    toggleSide() {
      const v = !K.look.get().collapsed;
      K.look.set({ collapsed: v });
      K.toast(v ? "منو جمع شد — برای باز کردن روی «ک» بزن" : "منو باز شد", "info");
    },

    stepFont(dir) {
      const cur = K.look.get().font;
      let i = FONTS.indexOf(cur); if (i < 0) i = 0;
      i = K.clamp(i + dir, 0, FONTS.length - 1);
      if (FONTS[i] === cur) { K.toast("اندازهٔ متن در " + (dir > 0 ? "بزرگ‌ترین" : "کوچک‌ترین") + " حالت است", "info"); return; }
      K.look.set({ font: FONTS[i] });
      K.toast("اندازهٔ متن: " + K.fa(FONTS[i]) + "٪", "info");
    },

    /* ------------------------------- panel ------------------------------- */
    controls() {
      const l = K.look.get();
      const seg = (id, items, cur) =>
        '<div class="seg" id="' + id + '" style="width:100%">' +
        items.map((x) => '<button data-v="' + x.v + '" class="' + (String(cur) === String(x.v) ? "on" : "") + '" style="flex:1">' +
          (x.i ? K.icon(x.i) : "") + K.esc(x.t) + "</button>").join("") + "</div>";

      return '<div class="grid2">' +
        U.card({
          title: "پوستهٔ رنگی", icon: "sparkle",
          body: '<div class="skin-grid" id="lk-skin">' +
            SKINS.map((s) => '<button class="skin-sw' + (l.skin === s.id ? " on" : "") + '" data-v="' + s.id + '" title="پوستهٔ ' + s.name + '" aria-label="پوستهٔ ' + s.name + '" aria-pressed="' + (l.skin === s.id ? "true" : "false") + '"><i style="background:' + s.c + '"></i><span>' + s.name + "</span></button>").join("") +
            "</div>" +
            '<p class="hint" style="margin-top:9px">رنگ تأکیدی برنامه را عوض می‌کند؛ در هر دو حالت روشن و تاریک کار می‌کند.</p>'
        }) +
        U.card({
          title: "تم برنامه", icon: "moon",
          body: seg("lk-theme", [
            { v: "light", t: "روشن", i: "sun" },
            { v: "dark", t: "تاریک", i: "moon" },
            { v: "auto", t: "خودکار", i: "monitor" }
          ], l.theme) +
            '<p class="hint" style="margin-top:9px">«خودکار» با تنظیم روشن/تاریک سیستم هماهنگ می‌شود. میانبر: کلید تم در نوار بالا.</p>'
        }) +
        U.card({
          title: "اندازهٔ متن", icon: "type",
          body: seg("lk-font", [{ v: 100, t: "عادی" }, { v: 110, t: "بزرگ" }, { v: 125, t: "بزرگ‌تر" }], l.font) +
            '<p class="hint" style="margin-top:9px">میانبر: <span class="kbd">Ctrl</span> + <span class="kbd">+</span> و <span class="kbd">−</span></p>'
        }) +
        U.card({
          title: "کنتراست", icon: "eye",
          body: seg("lk-contrast", [{ v: "normal", t: "عادی" }, { v: "high", t: "بالا" }], l.contrast) +
            '<p class="hint" style="margin-top:9px">در حالت بالا، متن‌های خاکستری تیره‌تر و خطوط واضح‌تر می‌شوند — برای نور کم یا چشم خسته.</p>'
        }) +
        U.card({
          title: "چیدمان کارت‌ها", icon: "grid",
          body: seg("lk-cols", [
            { v: 0, t: "خودکار" }, { v: 2, t: "۲" }, { v: 3, t: "۳" }, { v: 4, t: "۴" }
          ], l.cols) +
            '<p class="hint" style="margin-top:9px">تعداد کارت‌های KPI در هر ردیف. روی نمایشگر پهن، ۴ و روی لپ‌تاپ ۳ خوب است.</p>'
        }) +
        "</div>";
    },

    bind(root) {
      if (!root) return;
      root.querySelectorAll(".skin-sw[data-v]").forEach((b) => {
        b.onclick = () => {
          K.look.set({ skin: b.dataset.v });
          root.querySelectorAll(".skin-sw").forEach((x) => {
            const on = x === b;
            x.classList.toggle("on", on);
            x.setAttribute("aria-pressed", on ? "true" : "false");
          });
        };
      });
      root.querySelectorAll(".seg [data-v]").forEach((b) => {
        b.onclick = () => {
          const host = b.closest(".seg");
          if (!host) return;
          const id = host.id, v = b.dataset.v;
          if (id === "lk-theme") K.look.set({ theme: v });
          else if (id === "lk-font") K.look.set({ font: Number(v) });
          else if (id === "lk-contrast") K.look.set({ contrast: v });
          else if (id === "lk-cols") { K.look.set({ cols: Number(v) }); setTimeout(() => K.renderPage(), 80); }
          host.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
        };
      });
    },

    panel() {
      const m = K.modal({
        title: "نمایش و دسترسی", icon: "sliders", wide: true,
        body: K.look.controls(),
        foot: '<div class="sp"></div><button class="btn" data-close>بستن</button>'
      });
      K.look.bind(m.body);
      return m;
    }
  };

  /* با تغییر تم سیستم، اگر حالت «خودکار» است فوراً عوض شو */
  try {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onSys = () => { if (K.look.get().theme === "auto") K.look.apply(); };
    if (mq.addEventListener) mq.addEventListener("change", onSys);
    else if (mq.addListener) mq.addListener(onSys);
  } catch (e) { }

  /* میانبرهای اندازهٔ متن */
  document.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key;
    if (k === "+" || k === "=") { e.preventDefault(); K.look.stepFont(1); }
    else if (k === "-" || k === "_") { e.preventDefault(); K.look.stepFont(-1); }
    else if (k === "0") { e.preventDefault(); K.look.set({ font: 100 }); K.toast("اندازهٔ متن: عادی", "info"); }
  });
})(window.K);
