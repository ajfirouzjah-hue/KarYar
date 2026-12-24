/* ==========================================================================
   41 — Cloud sync (همگام‌سازی ابری رمزنگاری‌شده)
   Zero-knowledge: کد همگام‌سازی هرگز به سرور فرستاده نمی‌شود.
     id   = sha256("karyar-sync-id:"   + code)[0..32]   → کلید رکورد در سرور
     auth = sha256("karyar-sync-auth:" + code)          → احراز هویت
     key  = PBKDF2(code, "karyar-sync-salt:v1", 150k)   → AES-GCM 256 (رمزنگاری داده)
   سرور (Cloudflare Worker + D1) فقط بلاب رمزنگاری‌شده را می‌بیند.
   ========================================================================== */
(function (K) {
  "use strict";

  const CFG = window.__KARYAR__ || {};
  const LS = "karyar.sync.v1";
  const te = new TextEncoder(), td = new TextDecoder();
  let busy = false;

  function hex(buf) {
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  function b64(buf) {
    const b = new Uint8Array(buf); let s = "";
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function unb64(str) {
    const s = atob(str), a = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }

  function state() {
    try { return Object.assign({ server: "", code: "", auto: false, lastSync: "", lastUpdatedAt: 0 }, JSON.parse(localStorage.getItem(LS) || "{}")); }
    catch (e) { return { server: "", code: "", auto: false, lastSync: "", lastUpdatedAt: 0 }; }
  }
  function save(patch) {
    const s = Object.assign(state(), patch || {});
    try { localStorage.setItem(LS, JSON.stringify(s)); } catch (e) { }
    return s;
  }

  function normServer(u) {
    let s = String(u || "").trim().replace(/\/+$/, "");
    if (!s) return "";
    try {
      const x = new URL(s);
      if (x.pathname === "/" || x.pathname === "") s += "/api"; // آدرس ریشه → API همان سرور
    } catch (e) { /* مسیر نسبی مثل /api */ }
    return s;
  }

  function baseUrl() {
    const s = state();
    if (s.server) return normServer(s.server);
    if (CFG.defaultServer) return normServer(CFG.defaultServer);
    try {
      if (location.protocol === "http:" || location.protocol === "https:") return location.origin + (CFG.syncBase || "/api");
    } catch (e) { }
    return "";
  }

  async function derive(code) {
    const subtle = window.crypto && window.crypto.subtle;
    if (!subtle) throw new Error("این مرورگر از رمزنگاری پشتیبانی نمی‌کند");
    const id = (await hex(await subtle.digest("SHA-256", te.encode("karyar-sync-id:" + code)))).slice(0, 32);
    const auth = await hex(await subtle.digest("SHA-256", te.encode("karyar-sync-auth:" + code)));
    const base = await subtle.importKey("raw", te.encode(code), "PBKDF2", false, ["deriveKey"]);
    const key = await subtle.deriveKey(
      { name: "PBKDF2", salt: te.encode("karyar-sync-salt:v1"), iterations: 150000, hash: "SHA-256" },
      base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
    );
    return { id, auth, key };
  }

  async function encrypt(key, obj) {
    const iv = new Uint8Array(12); window.crypto.getRandomValues(iv);
    const ct = await window.crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, te.encode(JSON.stringify(obj)));
    return JSON.stringify({ iv: b64(iv), ct: b64(ct) });
  }
  async function decrypt(key, blobStr) {
    const blob = JSON.parse(blobStr);
    const pt = await window.crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(blob.iv) }, key, unb64(blob.ct));
    return JSON.parse(td.decode(pt));
  }

  function need() {
    const s = state();
    if (!s.code || s.code.length < 8) throw new Error("کد همگام‌سازی تنظیم نشده است (حداقل ۸ کاراکتر)");
    const base = baseUrl();
    if (!base) throw new Error("آدرس سرور همگام‌سازی تنظیم نشده است");
    return { s, base };
  }

  async function check() {
    const s = state();
    const base = normServer(s.server || baseUrl());
    if (!base) throw new Error("آدرس سرور را وارد کنید");
    const r = await fetch(base + "/health", { headers: { Accept: "application/json" } });
    if (!r.ok) throw new Error("سرور پاسخ درست نداد (" + r.status + ")");
    return r.json();
  }

  async function pullRaw() {
    const { s, base } = need();
    const d = await derive(s.code);
    const r = await fetch(base + "/sync/" + d.id, { headers: { "x-karyar-auth": d.auth, Accept: "application/json" } });
    if (r.status === 404) return null;
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.message || "خطا در دریافت داده (" + r.status + ")");
    return j;
  }

  async function pull() {
    const { s } = need();
    const d = await derive(s.code);
    const remote = await pullRaw();
    if (!remote || !remote.blob) { K.toast("داده‌ای در ابر برای این کد نیست", "info"); return { empty: true }; }
    let data;
    try { data = await decrypt(d.key, remote.blob); } catch (e) { throw new Error("رمزگشایی ناموفق — کد همگام‌سازی اشتباه است"); }
    const local = K.store.raw() || {};
    const merged = K.transfer && K.transfer.merge ? K.transfer.merge(local, data) : data;
    await K.store.applyImport(merged, "merge");
    save({ lastSync: K.nowISO(), lastUpdatedAt: remote.updatedAt || Date.now() });
    K.toast("داده‌های ابری دریافت و ادغام شد", "ok");
    return { ok: true, updatedAt: remote.updatedAt };
  }

  async function push() {
    const { s, base } = need();
    const d = await derive(s.code);
    const data = K.store.raw();
    if (!data) throw new Error("داده‌ای برای ارسال نیست (قفل است)");
    const blob = await encrypt(d.key, data);
    const updatedAt = Date.now();
    const r = await fetch(base + "/sync/" + d.id, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-karyar-auth": d.auth },
      body: JSON.stringify({ auth: d.auth, blob, updatedAt, device: "karyar-" + (CFG.version || "") })
    });
    const j = await r.json().catch(() => ({}));
    if (r.status === 409) return { conflict: true, updatedAt: j.updatedAt, message: j.message };
    if (!r.ok) throw new Error(j.message || "خطا در ارسال داده (" + r.status + ")");
    save({ lastSync: K.nowISO(), lastUpdatedAt: updatedAt });
    return { ok: true, updatedAt };
  }

  async function remove() {
    const { s, base } = need();
    const d = await derive(s.code);
    const r = await fetch(base + "/sync/" + d.id, { method: "DELETE", headers: { "Content-Type": "application/json", "x-karyar-auth": d.auth }, body: JSON.stringify({ auth: d.auth }) });
    if (!r.ok) throw new Error("حذف دادهٔ ابری ناموفق بود");
    save({ lastSync: "", lastUpdatedAt: 0 });
    return { ok: true };
  }

  /* همگام‌سازی کامل: ابر خالی → ارسال؛ محلی جدیدتر → ارسال؛ ابری جدیدتر → دریافت و سپس ارسال */
  async function syncNow() {
    if (busy) return { busy: true };
    if (!K.store.unlocked) throw new Error("اول برنامه را باز کنید");
    busy = true;
    try {
      const remote = await pullRaw();
      if (!remote) { const p = await push(); return { pushed: true, ...p }; }
      if ((remote.updatedAt || 0) > (state().lastUpdatedAt || 0)) {
        await pull();
      }
      const p = await push();
      if (p.conflict) { await pull(); const p2 = await push(); return p2; }
      return { pushed: true, ...p };
    } finally { busy = false; }
  }

  function genCode() {
    const abc = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const a = new Uint8Array(24); window.crypto.getRandomValues(a);
    let out = "";
    for (let i = 0; i < 24; i++) { out += abc[a[i] % abc.length]; if (i % 4 === 3 && i < 23) out += "-"; }
    return out;
  }

  /* -------------------------------- UI ----------------------------------- */
  function render(body) {
    const s = state();
    body.innerHTML =
      '<div class="grid2">' +
      '<div class="card"><div class="card-head"><span class="nav-ico">' + K.icon("cloud") + '</span><h3>همگام‌سازی ابری</h3></div>' +
      '<p class="hint" style="line-height:2">داده‌ها پیش از ارسال با کد شما رمزنگاری می‌شوند (AES-256-GCM)؛ سرور فقط متن رمز را می‌بیند. همین کد را روی دستگاه‌های دیگر وارد کنید تا داده‌ها یکی شوند.</p>' +
      '<div class="field" style="margin-top:12px"><label>آدرس سرور</label><input class="inp" id="sy-server" dir="ltr" placeholder="' + K.esc(CFG.defaultServer || (CFG.syncBase || "/api")) + '" value="' + K.esc(s.server) + '"></div>' +
      '<div class="field" style="margin-top:10px"><label>کد همگام‌سازی</label>' +
      '<div style="display:flex;gap:8px"><input class="inp" id="sy-code" dir="ltr" style="font-family:ui-monospace,monospace;font-size:12px" value="' + K.esc(s.code) + '" placeholder="حداقل ۸ کاراکتر">' +
      '<button class="btn" id="sy-gen" title="ساخت کد تصادفی">' + K.icon("refresh") + "تولید</button></div></div>" +
      '<label style="display:flex;gap:9px;align-items:center;margin-top:12px;cursor:pointer"><input type="checkbox" id="sy-auto"' + (s.auto ? " checked" : "") + '><span>همگام‌سازی خودکار پس از هر تغییر</span></label>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">' +
      '<button class="btn btn-p" id="sy-save">' + K.icon("save") + "ذخیرهٔ تنظیمات</button>" +
      '<button class="btn" id="sy-check">' + K.icon("wifi") + "بررسی اتصال</button>" +
      '<button class="btn" id="sy-now">' + K.icon("refresh") + "همگام‌سازی الآن</button>" +
      "</div>" +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' +
      '<button class="btn" id="sy-push">' + K.icon("upload") + "فقط ارسال</button>" +
      '<button class="btn" id="sy-pull">' + K.icon("download") + "فقط دریافت</button>" +
      '<button class="btn btn-d" id="sy-del">' + K.icon("trash") + "حذف دادهٔ ابری</button>" +
      "</div>" +
      '<div id="sy-status" class="hint" style="margin-top:12px;line-height:2"></div></div>' +

      '<div class="card"><div class="card-head"><span class="nav-ico">' + K.icon("info") + '</span><h3>راهنمای سریع</h3></div>' +
      '<div class="tl">' +
      [["۱", "یک‌بار روی سرور (Cloudflare Worker) مستقر کنید — راهنما در docs/DEPLOY_CLOUDFLARE.md."],
       ["۲", "آدرس سرور را وارد کنید؛ اگر برنامه از همان دامنه باز شده باشد، «/api» کافی است."],
       ["۳", "یک «کد همگام‌سازی» بسازید و آن را جای امن نگه دارید — این کد کلید رمزنگاری شماست."],
       ["۴", "روی دستگاه دوم همان آدرس و همان کد را وارد کنید و «همگام‌سازی الآن» را بزنید."],
       ["۵", "بدون اینترنت هم همه‌چیز آفلاین کار می‌کند؛ همگام‌سازی فقط وقتی وصل باشید انجام می‌شود."]]
        .map((x) => '<div class="tl-i ok"><div class="row-t">' + K.esc(x[0]) + " — " + K.esc(x[1]) + "</div></div>").join("") +
      "</div>" +
      '<div class="hint" style="margin-top:10px">وضعیت: ' + (s.lastSync ? "آخرین همگام‌سازی " + K.esc(K.fmtJ(new Date(s.lastSync), "long") + " " + K.fmtT(new Date(s.lastSync))) : "هنوز همگام‌سازی نشده") + "</div>" +
      "</div></div>";

    const $ = (id) => body.querySelector("#" + id);
    const msg = (t, kind) => { const el = $("sy-status"); if (el) el.innerHTML = t ? '<span class="badge ' + (kind === "err" ? "b-dang" : kind === "ok" ? "b-ok" : "b-info") + '" style="height:auto;padding:6px 10px">' + K.esc(t) + "</span>" : ""; };

    const collect = () => ({ server: $("sy-server").value.trim(), code: $("sy-code").value.trim(), auto: $("sy-auto").checked });

    $("sy-gen").onclick = () => { $("sy-code").value = genCode(); K.toast("کد ساخته شد — آن را در جای امن ذخیره کنید", "ok"); };
    $("sy-save").onclick = () => { save(collect()); K.toast("تنظیمات همگام‌سازی ذخیره شد", "ok"); msg("ذخیره شد", "ok"); };
    $("sy-check").onclick = async () => {
      msg("در حال بررسی…");
      try { save(collect()); const j = await check(); msg("سرور در دسترس است — نسخهٔ " + (j.version || "?") + (j.sync ? " · همگام‌سازی فعال" : " · همگام‌سازی غیرفعال (D1 متصل نیست)"), "ok"); }
      catch (e) { msg(e.message || "اتصال برقرار نشد", "err"); }
    };
    const run = async (fn, okMsg) => {
      msg("در حال انجام…");
      try { save(collect()); const r = await fn(); if (r && r.conflict) { msg("نسخهٔ ابری جدیدتر است — ابتدا دریافت کنید", "err"); return; } if (r && r.empty) { msg("داده‌ای در ابر نیست", "info"); return; } msg(okMsg, "ok"); K.toast(okMsg, "ok"); }
      catch (e) { msg(e.message || "خطا", "err"); K.toast(e.message || "خطا", "err"); }
    };
    $("sy-now").onclick = () => run(syncNow, "همگام‌سازی کامل شد");
    $("sy-push").onclick = () => run(push, "داده‌ها به ابر ارسال شد");
    $("sy-pull").onclick = () => run(pull, "داده‌ها از ابر دریافت شد");
    $("sy-del").onclick = async () => {
      const ok = await K.confirm({ title: "حذف دادهٔ ابری", body: "نسخهٔ ابری این کد حذف می‌شود. داده‌های روی این دستگاه دست‌نخورده می‌مانند.", ok: "حذف", danger: true });
      if (!ok) return;
      run(remove, "دادهٔ ابری حذف شد");
    };
    msg(s.lastSync ? "آخرین همگام‌سازی: " + K.fmtJ(new Date(s.lastSync), "long") : "", "info");
  }

  /* همگام‌سازی خودکار (debounce) */
  let autoTimer = null;
  function scheduleAuto() {
    const s = state();
    if (!s.auto || !s.code || !K.store.unlocked) return;
    clearTimeout(autoTimer);
    autoTimer = setTimeout(() => { syncNow().catch(() => { }); }, 8000);
  }
  try {
    K.bus.on("*", (evt) => { if (/^change:/.test(evt) || evt === "settings") scheduleAuto(); });
  } catch (e) { }

  K.sync = { state, save, baseUrl, check, push, pull, remove, syncNow, derive, genCode, render, scheduleAuto };
})(window.K);
