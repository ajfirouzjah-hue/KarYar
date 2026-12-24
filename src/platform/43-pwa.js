/* ==========================================================================
   43 — PWA (نصب روی اندروید / دسکتاپ از مرورگر)
   - ثبت service worker فقط روی http(s)
   - دکمهٔ «نصب برنامه» وقتی مرورگر اجازه بدهد
   - اعلان نسخهٔ جدید وقتی سرویس‌ورکر به‌روزرسانی می‌شود
   ========================================================================== */
(function (K) {
  "use strict";

  const CFG = window.__KARYAR__ || {};
  let deferredPrompt = null;

  function isWeb() {
    try { return location.protocol === "https:" || location.protocol === "http:"; } catch (e) { return false; }
  }
  function isStandalone() {
    try { return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true; } catch (e) { return false; }
  }

  function registerSW() {
    if (!isWeb() || !("serviceWorker" in navigator)) return;
    if (location.hostname === "localhost" || location.hostname === "127.0.0.1") { /* allowed: dev */ }
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js", { scope: "./" }).then((reg) => {
        reg.addEventListener("updatefound", () => {
          const sw = reg.installing;
          if (!sw) return;
          sw.addEventListener("statechange", () => {
            if (sw.state === "installed" && navigator.serviceWorker.controller) {
              K.toast("نسخهٔ جدید کاریار آماده است — یک‌بار صفحه را ببندید و باز کنید", "info", 6000);
            }
          });
        });
      }).catch((e) => console.warn("[pwa] SW registration failed:", e));
    });
  }

  function installButton() {
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredPrompt = e;
      addButton();
    });
    window.addEventListener("appinstalled", () => {
      deferredPrompt = null;
      const b = document.getElementById("pwa-install");
      if (b) b.remove();
      K.toast("کاریار نصب شد 🎉", "ok");
    });
  }

  function addButton() {
    if (document.getElementById("pwa-install")) return;
    const bar = K.$(".topbar");
    if (!bar) { setTimeout(addButton, 1200); return; }
    const btn = document.createElement("button");
    btn.id = "pwa-install";
    btn.className = "btn btn-p";
    btn.title = "نصب کاریار روی این دستگاه";
    btn.innerHTML = K.icon("download") + '<span class="hide-sm">نصب</span>';
    btn.onclick = async () => {
      if (!deferredPrompt) { K.toast("برای نصب، از منوی مرورگر گزینهٔ «Install app» را بزنید", "info"); return; }
      deferredPrompt.prompt();
      try { await deferredPrompt.userChoice; } catch (e) { }
      deferredPrompt = null;
      btn.remove();
    };
    const anchor = K.$("#look-btn");
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(btn, anchor);
    else bar.appendChild(btn);
  }

  /* اگر کاربر بعداً بخواهد از تنظیمات نصب کند */
  function install() {
    if (deferredPrompt) { deferredPrompt.prompt(); return true; }
    K.toast("اگر مرورگر دکمهٔ نصب نشان نمی‌دهد، از منوی مرورگر «نصب برنامه / افزودن به صفحهٔ اصلی» را بزنید", "info", 5000);
    return false;
  }

  registerSW();
  installButton();

  K.pwa = {
    isWeb, isStandalone, install,
    get installable() { return !!deferredPrompt; },
    version: CFG.version || ""
  };
})(window.K);
