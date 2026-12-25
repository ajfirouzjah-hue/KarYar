/* ==========================================================================
   00 — i18n (سیستم سبک بین‌المللی‌سازی · فاز ۱)
   فارسی/RTL پیش‌فرض است؛ فرهنگ لغت از locales/*.json توسط بیلد تزریق می‌شود.
   مهاجرت کامل رشته‌های UI به K.i18n.t() در فاز ۲ طرح جامع انجام می‌شود.
   ========================================================================== */
(function (K) {
  "use strict";

  const FALLBACK = {
    fa: { meta: { locale: "fa", dir: "rtl" }, app: { name: "کاریار" } },
    en: { meta: { locale: "en", dir: "ltr" }, app: { name: "KarYar" } }
  };
  const dicts = (window.__KARYAR__ && window.__KARYAR__.locales) || FALLBACK;
  let current = "fa";

  function lookup(dict, key) {
    let node = dict;
    for (const part of key.split(".")) {
      if (!node || typeof node !== "object" || !(part in node)) return undefined;
      node = node[part];
    }
    return typeof node === "string" ? node : undefined;
  }

  K.i18n = {
    locale() { return current; },
    dir() { return (dicts[current] && dicts[current].meta && dicts[current].meta.dir) || "rtl"; },
    setLocale(loc) {
      if (dicts[loc]) current = loc;
      return current;
    },
    available() { return Object.keys(dicts); },
    t(key, vars) {
      let s = lookup(dicts[current], key);
      if (s === undefined) s = lookup(dicts.fa, key);
      if (s === undefined) return key;
      if (vars) {
        for (const k of Object.keys(vars)) s = s.replace(new RegExp("\\{" + k + "\\}", "g"), String(vars[k]));
      }
      return s;
    }
  };
})(window.K = window.K || {});
