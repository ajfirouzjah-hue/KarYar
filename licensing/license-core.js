/* ==========================================================================
   KarYar License Core (KaryarLicense) — shared by app, LicenseGen and Worker
   --------------------------------------------------------------------------
   Format:  KRY1.<base64url(payload JSON)>.<base64url(Ed25519 signature)>
   Signed data = the ASCII string "KRY1.<payload>".

   The payload carries its own format version (`v`) and optional `minApp` /
   `maxApp` (semver). Future app versions keep accepting old licenses because
   verification never depends on the app version — only on the payload policy.

   Works in: browser (classic script -> window.KaryarLicense),
             Node (CommonJS require), Cloudflare Worker (ESM import),
             WebWorker / PWA service worker.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.KaryarLicense = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var subtle = (typeof globalThis !== "undefined" && globalThis.crypto && globalThis.crypto.subtle) || null;
  var te = new TextEncoder();
  var td = new TextDecoder();

  var PREFIX = "KRY1";
  var PRODUCT = "karyar";
  var FORMAT = 1;

  /* ------------------------------ base64url ------------------------------- */
  function bytesToB64u(bytes) {
    var b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    var s = "";
    for (var i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function b64uToBytes(str) {
    var s = String(str || "").replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    var bin = atob(s);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function strToB64u(str) { return bytesToB64u(te.encode(str)); }
  function b64uToStr(str) { return td.decode(b64uToBytes(str)); }

  /* ------------------------------- plans ---------------------------------- */
  var PLANS = [
    { id: "trial", label: "آزمایشی", months: 1, note: "یک ماه کامل، همهٔ قابلیت‌ها" },
    { id: "personal", label: "شخصی", months: 12, note: "یک کاربر، یک دستگاه" },
    { id: "pro", label: "حرفه‌ای", months: 12, note: "یک کاربر، چند دستگاه" },
    { id: "studio", label: "استودیو", months: 12, note: "تیم کوچک، چند دستگاه" },
    { id: "lifetime", label: "همیشگی", months: 0, note: "بدون تاریخ انقضا" }
  ];
  var DURATIONS = [
    { id: "1m", label: "۱ ماه", months: 1 },
    { id: "3m", label: "۳ ماه", months: 3 },
    { id: "6m", label: "۶ ماه", months: 6 },
    { id: "12m", label: "۱۲ ماه", months: 12 },
    { id: "custom", label: "روز دلخواه", months: 0 },
    { id: "never", label: "بدون انقضا", months: -1 }
  ];

  /* ------------------------------- helpers -------------------------------- */
  function nowISO() { return new Date().toISOString(); }
  function addMonths(date, months) {
    var d = new Date(date.getTime());
    var day = d.getUTCDate();
    d.setUTCMonth(d.getUTCMonth() + months);
    // clamp end-of-month overflow (Jan 31 + 1 month -> Feb 28/29)
    if (d.getUTCDate() !== day) d.setUTCDate(0);
    return d;
  }
  function randId() {
    var abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    var out = "";
    var a = new Uint8Array(8);
    if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(a);
    else for (var i = 0; i < 8; i++) a[i] = Math.floor(Math.random() * 256);
    for (var j = 0; j < 8; j++) out += abc[a[j] % abc.length];
    return "KY-" + out.slice(0, 4) + "-" + out.slice(4);
  }
  function cmpVersion(a, b) {
    var pa = String(a || "0").split("-")[0].split(".").map(Number);
    var pb = String(b || "0").split("-")[0].split(".").map(Number);
    for (var i = 0; i < 3; i++) {
      var x = pa[i] || 0, y = pb[i] || 0;
      if (x > y) return 1;
      if (x < y) return -1;
    }
    return 0;
  }
  function daysBetween(a, b) { return Math.ceil((b.getTime() - a.getTime()) / 86400000); }

  /* --------------------------------- keys --------------------------------- */
  function ensureCrypto() {
    if (!subtle) throw new Error("WebCrypto (Ed25519) در این محیط پشتیبانی نمی‌شود");
    return subtle;
  }

  async function generateKeyPair() {
    var s = ensureCrypto();
    var kp = await s.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
    var pubRaw = new Uint8Array(await s.exportKey("raw", kp.publicKey));
    var privPkcs8 = new Uint8Array(await s.exportKey("pkcs8", kp.privateKey));
    return {
      alg: "Ed25519",
      kid: "k" + Date.now().toString(36),
      publicKey: bytesToB64u(pubRaw),
      privateKey: bytesToB64u(privPkcs8),
      createdAt: nowISO()
    };
  }

  async function importPublic(b64u) {
    var s = ensureCrypto();
    var raw = b64uToBytes(b64u);
    if (raw.length !== 32) throw new Error("کلید عمومی نامعتبر است (باید ۳۲ بایت باشد)");
    return s.importKey("raw", raw, { name: "Ed25519" }, false, ["verify"]);
  }

  async function importPrivate(b64u) {
    var s = ensureCrypto();
    var der = b64uToBytes(b64u);
    return s.importKey("pkcs8", der, { name: "Ed25519" }, false, ["sign"]);
  }

  /* -------------------------------- issue --------------------------------- */
  /* input: { plan, holder, months, days, device, note, minApp, maxApp, id, issuedAt } */
  async function issue(input, privateKeyB64u) {
    var s = ensureCrypto();
    var priv = await importPrivate(privateKeyB64u);
    var issuedAt = input.issuedAt ? new Date(input.issuedAt) : new Date();
    var expires = null;
    if (input.months === -1 || input.never) expires = null;
    else if (input.days) expires = new Date(issuedAt.getTime() + Number(input.days) * 86400000);
    else if (input.months) expires = addMonths(issuedAt, Number(input.months));

    var payload = {
      v: FORMAT,
      id: input.id || randId(),
      product: PRODUCT,
      plan: input.plan || "personal",
      holder: String(input.holder || "").trim(),
      issued: issuedAt.toISOString(),
      expires: expires ? expires.toISOString() : null,
      device: String(input.device || "").trim() || null,
      note: String(input.note || "").trim(),
      minApp: input.minApp || null,
      maxApp: input.maxApp || null
    };
    var body = PREFIX + "." + strToB64u(JSON.stringify(payload));
    var sig = new Uint8Array(await s.sign({ name: "Ed25519" }, priv, te.encode(body)));
    return { token: body + "." + bytesToB64u(sig), payload: payload };
  }

  /* -------------------------------- verify -------------------------------- */
  function parse(token) {
    var parts = String(token || "").trim().split(".");
    if (parts.length !== 3 || parts[0] !== PREFIX) return { ok: false, reason: "bad-format" };
    var payload;
    try { payload = JSON.parse(b64uToStr(parts[1])); } catch (e) { return { ok: false, reason: "bad-payload" }; }
    if (!payload || typeof payload !== "object") return { ok: false, reason: "bad-payload" };
    if (payload.v !== FORMAT) return { ok: false, reason: "unsupported-format", payload: payload };
    if (payload.product !== PRODUCT) return { ok: false, reason: "wrong-product", payload: payload };
    return { ok: true, payload: payload, body: parts[0] + "." + parts[1], sig: parts[2] };
  }

  async function verify(token, publicKeyB64u) {
    if (!publicKeyB64u) return { ok: false, reason: "no-public-key" };
    var p = parse(token);
    if (!p.ok) return p;
    try {
      var s = ensureCrypto();
      var pub = await importPublic(publicKeyB64u);
      var good = await s.verify({ name: "Ed25519" }, pub, b64uToBytes(p.sig), te.encode(p.body));
      if (!good) return { ok: false, reason: "bad-signature", payload: p.payload };
      return { ok: true, payload: p.payload };
    } catch (e) {
      return { ok: false, reason: "verify-error", error: String(e && e.message || e), payload: p.payload };
    }
  }

  /* -------------------------------- policy -------------------------------- */
  /* opts: { appVersion, now } -> { ok, reason, daysLeft, payload } */
  function checkPolicy(payload, opts) {
    opts = opts || {};
    var now = opts.now ? new Date(opts.now) : new Date();
    if (!payload) return { ok: false, reason: "bad-payload" };
    if (payload.product !== PRODUCT) return { ok: false, reason: "wrong-product" };
    if (payload.minApp && opts.appVersion && cmpVersion(opts.appVersion, payload.minApp) < 0) {
      return { ok: false, reason: "app-too-old", payload: payload };
    }
    if (payload.maxApp && opts.appVersion && cmpVersion(opts.appVersion, payload.maxApp) > 0) {
      return { ok: false, reason: "app-too-new", payload: payload };
    }
    var daysLeft = null;
    if (payload.expires) {
      var exp = new Date(payload.expires);
      if (isNaN(exp.getTime())) return { ok: false, reason: "bad-payload", payload: payload };
      daysLeft = daysBetween(now, exp);
      if (daysLeft < 0) return { ok: false, reason: "expired", daysLeft: daysLeft, payload: payload };
    }
    return { ok: true, reason: "valid", daysLeft: daysLeft, payload: payload };
  }

  /* Full check: signature + policy */
  async function check(token, publicKeyB64u, opts) {
    var v = await verify(token, publicKeyB64u);
    if (!v.ok) return v;
    var p = checkPolicy(v.payload, opts);
    if (!p.ok) return { ok: false, reason: p.reason, daysLeft: p.daysLeft, payload: v.payload };
    return { ok: true, reason: "valid", daysLeft: p.daysLeft, payload: v.payload };
  }

  /* Fingerprint of a public key (for UI display / key matching) */
  function keyId(publicKeyB64u) {
    var s = String(publicKeyB64u || "");
    var h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h.toString(16).padStart(8, "0").toUpperCase();
  }

  return {
    PREFIX: PREFIX, PRODUCT: PRODUCT, FORMAT: FORMAT,
    PLANS: PLANS, DURATIONS: DURATIONS,
    generateKeyPair: generateKeyPair,
    importPublic: importPublic, importPrivate: importPrivate,
    issue: issue, verify: verify, parse: parse,
    checkPolicy: checkPolicy, check: check,
    cmpVersion: cmpVersion, addMonths: addMonths, daysBetween: daysBetween,
    randId: randId, keyId: keyId,
    bytesToB64u: bytesToB64u, b64uToBytes: b64uToBytes, strToB64u: strToB64u, b64uToStr: b64uToStr
  };
});
