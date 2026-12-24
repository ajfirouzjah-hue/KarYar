/* ==========================================================================
   43 — Accessibility layer (دسترسی‌پذیری)
   - مودال‌ها: role=dialog، aria-modal، تلهٔ فوکوس (Tab/Shift+Tab)، بازگشت فوکوس
   - ناوبری: aria-current روی صفحهٔ فعال
   - دکمه‌های آیکونی: aria-label از title
   - اسکیپ‌لینک: فوکوس واقعی روی محتوا
   ========================================================================== */
(function (K) {
  "use strict";

  const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

  function focusables(root) {
    return Array.from(root.querySelectorAll(FOCUSABLE)).filter((el) => el.offsetParent !== null || el === document.activeElement);
  }

  /* ------------------------------ modals --------------------------------- */
  function enhanceModal(m, opts) {
    const bg = m.bg, el = m.el;
    if (!bg || !el) return;
    bg.setAttribute("role", "dialog");
    bg.setAttribute("aria-modal", "true");
    const title = el.querySelector(".modal-head h3");
    if (title) {
      if (!title.id) title.id = "mdl-" + Math.random().toString(36).slice(2, 8);
      bg.setAttribute("aria-labelledby", title.id);
    }
    const prev = document.activeElement;

    /* تلهٔ فوکوس */
    const onKey = (e) => {
      if (e.key !== "Tab") return;
      const f = focusables(el);
      if (!f.length) { e.preventDefault(); return; }
      const first = f[0], last = f[f.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !el.contains(active))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (active === last || !el.contains(active))) { e.preventDefault(); first.focus(); }
    };
    bg.addEventListener("keydown", onKey);

    /* بازگشت فوکوس هنگام بسته شدن */
    const origClose = m.close;
    m.close = function () {
      try { if (prev && typeof prev.focus === "function" && document.contains(prev)) prev.focus({ preventScroll: true }); } catch (e) { }
      return origClose.apply(m, arguments);
    };
    return m;
  }

  const origModal = K.modal;
  K.modal = function (opts) {
    const m = origModal(opts);
    try { enhanceModal(m, opts || {}); } catch (e) { console.warn("[a11y] modal enhance failed", e); }
    return m;
  };

  /* --------------------------- nav aria-current --------------------------- */
  function markNav() {
    K.$$(".nav-item, .nav-main, .nav-qbtn, .tab, .subtab").forEach((el) => {
      const on = el.classList.contains("on");
      if (on) el.setAttribute("aria-current", "page");
      else el.removeAttribute("aria-current");
    });
    K.$$("button:not([aria-label])").forEach((b) => {
      const t = b.getAttribute("title");
      const txt = (b.textContent || "").trim();
      if (t && !txt) b.setAttribute("aria-label", t);
    });
  }

  function startObserver() {
    const root = document.getElementById("app");
    if (!root) return;
    let queued = false;
    /* فقط تغییر ساختار (نه هر تغییر کلاس) — سبک و بدون فشار روی رندر */
    const mo = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      setTimeout(() => { queued = false; markNav(); }, 120);
    });
    mo.observe(root, { childList: true, subtree: true });
    /* پس از هر ناوبری/رندر صفحه هم یک‌بار به‌روز کن */
    if (typeof K.go === "function") {
      const go = K.go;
      K.go = function () { const r = go.apply(this, arguments); requestAnimationFrame(markNav); return r; };
    }
    if (typeof K.renderPage === "function") {
      const rp = K.renderPage;
      K.renderPage = function () { const r = rp.apply(this, arguments); requestAnimationFrame(markNav); return r; };
    }
    markNav();
  }

  /* ------------------------------- skip link ------------------------------- */
  function initSkip() {
    const app = document.getElementById("app");
    if (app && !app.hasAttribute("tabindex")) app.setAttribute("tabindex", "-1");
    const link = document.querySelector(".skip-link");
    if (link) {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        const a = document.getElementById("app");
        if (a) { a.focus({ preventScroll: true }); a.scrollIntoView({ block: "start" }); }
      });
    }
  }

  function boot() {
    initSkip();
    startObserver();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  K.a11y = { focusables, markNav, refresh: markNav };
})(window.K);
