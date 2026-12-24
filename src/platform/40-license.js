/* ==========================================================================
   40 — License (لایسنس آفلاین)
   - امضای Ed25519 با KaryarLicense (license/license-core.js)
   - دورهٔ آزمایشی ۱ ماهه از اولین اجرا
   - کلید در گاوصندوق ذخیره می‌شود تا با پشتیبان/همگام‌سازی منتقل شود
   - سازگاری بین نسخه‌ها: بررسی فقط بر اساس امضا + سیاست خود لایسنس
     (expires / minApp / maxApp) انجام می‌شود، نه شمارهٔ نسخهٔ برنامه.
   ========================================================================== */
(function (K) {
  "use strict";

  const CFG = (typeof window !== "undefined" && window.__KARYAR__) || {};
  const L = (typeof window !== "undefined" && window.KaryarLicense) || null;
  const LS_KEY = "karyar.license.v1"; // cache for lock screen / fast boot

  const REASONS = {
    "bad-format": "کد لایسنس معتبر نیست (قالب اشتباه).",
    "bad-payload": "محتوای لایسنس خوانده نشد.",
    "unsupported-format": "این لایسنس با نسخهٔ جدیدتری از قالب ساخته شده است. برنامه را به‌روز کنید.",
    "bad-signature": "امضای لایسنس معتبر نیست. کد را کامل و بدون تغییر وارد کنید.",
    "wrong-product": "این لایسنس برای برنامهٔ دیگری صادر شده است.",
    "expired": "این لایسنس منقضی شده است.",
    "app-too-old": "این لایسنس به نسخهٔ جدیدتری از کاریار نیاز دارد.",
    "app-too-new": "این لایسنس برای نسخهٔ فعلی کاریار ساخته نشده است.",
    "wrong-device": "این لایسنس به دستگاه دیگری گره خورده است.",
    "no-public-key": "کلید عمومی لایسنس در این ساخت تنظیم نشده است.",
    "no-crypto": "مرورگر شما از امضای دیجیتال (Ed25519) پشتیبانی نمی‌کند. از Chrome یا Edge جدید استفاده کنید.",
    "verify-error": "خطا در بررسی امضای لایسنس."
  };

  const msg = (r) => REASONS[r] || "لایسنس معتبر نیست.";

  function lsGet() { try { return JSON.parse(localStorage.getItem(LS_KEY) || "null"); } catch (e) { return null; } }
  function lsSet(v) { try { if (v) localStorage.setItem(LS_KEY, JSON.stringify(v)); else localStorage.removeItem(LS_KEY); } catch (e) { } }

  /* شناسهٔ سادهٔ دستگاه (فقط محلی — برای گره‌زدن اختیاری لایسنس) */
  function deviceId() {
    const raw = [navigator.userAgent, navigator.platform, screen.width + "x" + screen.height, navigator.language, new Date().getTimezoneOffset()].join("|");
    let h1 = 0x811c9dc5, h2 = 0x1000193;
    for (let i = 0; i < raw.length; i++) {
      h1 = (h1 ^ raw.charCodeAt(i)) >>> 0; h1 = Math.imul(h1, 16777619) >>> 0;
      h2 = (h2 + raw.charCodeAt(i) * (i + 7)) >>> 0;
    }
    const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let out = "";
    let n = h1;
    for (let i = 0; i < 6; i++) { out += abc[n % abc.length]; n = Math.floor(n / abc.length) + h2; }
    return "D-" + out.slice(0, 3) + "-" + out.slice(3);
  }

  function token() {
    try { return (K.store.unlocked && K.store.settings().licenseKey) || ""; } catch (e) { return ""; }
  }

  function trialStart() {
    let s = null;
    try { s = K.store.unlocked ? K.store.settings() : null; } catch (e) { }
    if (s) {
      if (!s.trialStart) { s.trialStart = K.nowISO(); K.store.touch(); }
      return new Date(s.trialStart);
    }
    const c = lsGet();
    return c && c.trialStart ? new Date(c.trialStart) : new Date();
  }

  /* وضعیت کامل (async): { state, ok, daysLeft, payload, reason, plan, holder, expires } */
  async function status() {
    const now = new Date();
    const cfgVersion = CFG.version || "0.0.0";
    const trialDays = CFG.trialDays || 30;
    const tk = token();

    if (tk) {
      if (!L) return { state: "invalid", ok: false, reason: "no-crypto", message: msg("no-crypto") };
      if (!CFG.publicKey) return { state: "invalid", ok: false, reason: "no-public-key", message: msg("no-public-key") };
      let res;
      try { res = await L.verify(tk, CFG.publicKey); } catch (e) { res = { ok: false, reason: "verify-error" }; }
      if (res.ok) {
        if (res.payload.device && res.payload.device !== deviceId()) {
          return { state: "invalid", ok: false, reason: "wrong-device", message: msg("wrong-device"), payload: res.payload };
        }
        const pol = L.checkPolicy(res.payload, { appVersion: cfgVersion, now: now });
        if (!pol.ok) return { state: pol.reason === "expired" ? "expired" : "invalid", ok: false, reason: pol.reason, daysLeft: pol.daysLeft, message: msg(pol.reason), payload: res.payload };
        return {
          state: "licensed", ok: true, reason: "valid", daysLeft: pol.daysLeft,
          payload: res.payload, plan: res.payload.plan, holder: res.payload.holder, expires: res.payload.expires
        };
      }
      /* لایسنس نامعتبر → برگشت به دورهٔ آزمایشی اگر هنوز باقی است */
      const t = trialInfo(now, trialDays);
      return Object.assign({ state: "invalid", ok: false, reason: res.reason, message: msg(res.reason) }, t.state === "trial" ? { trial: t } : {});
    }

    const t = trialInfo(now, trialDays);
    return { state: t.state, ok: t.state === "trial", reason: t.state, daysLeft: t.daysLeft, message: t.state === "trial" ? "" : "دورهٔ آزمایشی به پایان رسیده است." };
  }

  function trialInfo(now, trialDays) {
    const start = trialStart();
    const end = new Date(start.getTime() + trialDays * 86400000);
    const daysLeft = Math.ceil((end.getTime() - now.getTime()) / 86400000);
    return { state: daysLeft > 0 ? "trial" : "trial-expired", daysLeft: Math.max(0, daysLeft), trialStart: start.toISOString(), trialEnd: end.toISOString() };
  }

  /* فعال‌سازی: کد را بررسی و در گاوصندوق ذخیره می‌کند */
  async function activate(input) {
    const raw = String(input || "").trim().replace(/\s+/g, "");
    if (!raw) return { ok: false, reason: "bad-format", message: msg("bad-format") };
    if (!L) return { ok: false, reason: "no-crypto", message: msg("no-crypto") };
    if (!CFG.publicKey) return { ok: false, reason: "no-public-key", message: msg("no-public-key") };
    let res;
    try { res = await L.verify(raw, CFG.publicKey); } catch (e) { res = { ok: false, reason: "verify-error" }; }
    if (!res.ok) return { ok: false, reason: res.reason, message: msg(res.reason) };
    if (res.payload.device && res.payload.device !== deviceId()) return { ok: false, reason: "wrong-device", message: msg("wrong-device") };
    const pol = L.checkPolicy(res.payload, { appVersion: CFG.version || "0.0.0" });
    if (!pol.ok) return { ok: false, reason: pol.reason, message: msg(pol.reason), payload: res.payload };
    try { K.store.setSetting("licenseKey", raw); } catch (e) { }
    lsSet({ token: raw, at: K.nowISO(), trialStart: trialStart().toISOString() });
    K.bus.emit("license");
    return { ok: true, reason: "valid", payload: res.payload, daysLeft: pol.daysLeft };
  }

  async function deactivate() {
    try { K.store.setSetting("licenseKey", ""); } catch (e) { }
    lsSet(null);
    K.bus.emit("license");
  }

  /* ------------------------------- UI ------------------------------------ */
  function faDate(iso) {
    if (!iso) return "بدون انقضا";
    try { return K.fmtJ(new Date(iso), "long"); } catch (e) { return iso; }
  }

  async function panel() {
    const st = await status();
    const planLabel = st.payload ? ((L.PLANS.find((p) => p.id === st.payload.plan) || {}).label || st.payload.plan) : "";
    const line = st.state === "licensed"
      ? '<div class="badge b-ok" style="height:auto;padding:8px 11px;line-height:1.9">' + K.icon("checkCircle") + "<span>لایسنس فعال — " + K.esc(planLabel) + (st.payload.holder ? " · " + K.esc(st.payload.holder) : "") + " · " + K.esc(faDate(st.expires)) + "</span></div>"
      : st.state === "trial"
        ? '<div class="badge b-warn" style="height:auto;padding:8px 11px;line-height:1.9">' + K.icon("clock") + "<span>دورهٔ آزمایشی — " + K.fa(st.daysLeft) + " روز باقی‌مانده</span></div>"
        : '<div class="badge b-dang" style="height:auto;padding:8px 11px;line-height:1.9">' + K.icon("alert") + "<span>" + K.esc(st.message || "لایسنس فعال نیست") + "</span></div>";

    const m = K.modal({
      title: "لایسنس کاریار", icon: "key", wide: false,
      body: line +
        (st.state === "licensed" && st.payload
          ? '<div class="hint" style="margin-top:10px;line-height:2">شناسه: ' + K.esc(st.payload.id) + "<br>صادرشده: " + K.esc(faDate(st.payload.issued)) + "<br>شناسهٔ دستگاه: " + K.esc(deviceId()) + "</div>"
          : "") +
        '<div class="field" style="margin-top:14px"><label>کد لایسنس</label>' +
        '<textarea class="inp" id="lic-inp" rows="4" dir="ltr" style="font-family:ui-monospace,Consolas,monospace;font-size:11.5px;line-height:1.7" placeholder="KRY1...."></textarea></div>' +
        '<p class="hint" style="margin-top:8px;line-height:2">کد لایسنس را از فروشنده دریافت کرده‌اید؟ اینجا وارد و فعال کنید. بررسی لایسنس کاملاً آفلاین انجام می‌شود و به اینترنت نیازی ندارد.</p>' +
        (st.state === "licensed" ? '<button class="btn btn-d" id="lic-off" style="margin-top:10px">' + K.icon("trash") + "حذف لایسنس از این دستگاه</button>" : ""),
      foot: '<div class="sp"></div><button class="btn" data-close>بستن</button><button class="btn btn-p" id="lic-go">' + K.icon("check") + "فعال‌سازی</button>"
    });
    const btn = m.foot.querySelector("#lic-go");
    const run = async () => {
      btn.disabled = true;
      const r = await activate(m.body.querySelector("#lic-inp").value);
      btn.disabled = false;
      if (r.ok) { m.close(); K.toast("لایسنس با موفقیت فعال شد", "ok"); setTimeout(() => K.renderPage(), 120); }
      else K.toast(r.message || "لایسنس معتبر نیست", "err");
    };
    btn.onclick = run;
    if (st.state === "licensed") m.body.querySelector("#lic-off").onclick = async () => { await deactivate(); m.close(); K.toast("لایسنس از این دستگاه حذف شد", "info"); };

    /* اگر کد از قبل هست، متنش را نشان بده */
    const tk = token(); if (tk) m.body.querySelector("#lic-inp").value = tk;
    return m;
  }

  /* دروازهٔ فعال‌سازی: فقط وقتی enforce روشن است و دورهٔ آزمایشی تمام شده */
  async function gate() {
    if (!CFG.enforce) return false;
    const st = await status();
    if (st.ok) return false;
    if (gate.open) return true;
    gate.open = true;
    const m = K.modal({
      title: "فعال‌سازی کاریار", icon: "key", dismiss: false,
      body: '<p style="font-size:13.5px;line-height:2.1">' + K.esc(st.message || "دورهٔ آزمایشی به پایان رسیده است.") + "</p>" +
        '<p class="hint" style="margin-top:8px;line-height:2">داده‌های شما امن و دست‌نخورده روی همین دستگاه باقی است. با وارد کردن کد لایسنس، ادامهٔ کار فوراً فعال می‌شود.</p>' +
        '<div class="field" style="margin-top:14px"><label>کد لایسنس</label><textarea class="inp" id="gate-inp" rows="4" dir="ltr" style="font-family:ui-monospace,Consolas,monospace;font-size:11.5px;line-height:1.7" placeholder="KRY1...."></textarea></div>' +
        '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">' +
        '<button class="btn" id="gate-exp">' + K.icon("db") + "دریافت فایل داده</button>" +
        '<button class="btn" id="gate-info">' + K.icon("info") + "راهنمای خرید</button></div>",
      foot: '<div class="sp"></div><button class="btn btn-p" id="gate-go">' + K.icon("check") + "فعال‌سازی</button>",
      onClose() { gate.open = false; }
    });
    m.foot.querySelector("#gate-go").onclick = async () => {
      const r = await activate(m.body.querySelector("#gate-inp").value);
      if (r.ok) { m.close(); K.toast("کاریار فعال شد — خوش آمدید", "ok"); setTimeout(() => K.renderPage(), 150); }
      else K.toast(r.message || "کد معتبر نیست", "err");
    };
    m.body.querySelector("#gate-exp").onclick = () => { try { K.transfer ? K.transfer.exportPlain() : K.store.exportEncrypted; } catch (e) { } };
    m.body.querySelector("#gate-info").onclick = () => { K.modal({ title: "راهنمای خرید لایسنس", icon: "info", body: '<p style="line-height:2.1;font-size:13px">برای دریافت کد لایسنس (۱، ۳، ۶ یا ۱۲ ماهه) با پشتیبانی در تماس باشید. پس از دریافت کد، آن را در همین پنجره وارد کنید.<br><br>لایسنس به دستگاه شما گره نمی‌خورد مگر فروشنده آن را مشخص کرده باشد؛ با تغییر نسخهٔ برنامه هم لایسنس معتبر می‌ماند.</p>' }); };
    return true;
  }

  /* اجرای خودکار پس از باز شدن قفل */
  let lastUnlocked = false;
  setInterval(() => {
    let u = false;
    try { u = !!K.store.unlocked; } catch (e) { }
    if (u && !lastUnlocked) { setTimeout(() => { status().then((s) => { lsSet({ token: token(), at: K.nowISO(), trialStart: trialStart().toISOString(), state: s.state, daysLeft: s.daysLeft }); gate(); }); }, 600); }
    lastUnlocked = u;
  }, 900);

  K.license = {
    cfg: CFG, deviceId, status, activate, deactivate, panel, gate, msg,
    token,
    reasons: REASONS,
    async isEnforced() { return !!CFG.enforce; }
  };
})(window.K);
