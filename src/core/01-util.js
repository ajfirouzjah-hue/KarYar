/* ==========================================================================
   01 — Core utilities, icons, date engine (Jalali / Hijri / Gregorian)
   ========================================================================== */
window.K = window.K || {};
(function (K) {
  "use strict";

  /* ------------------------------ DOM ----------------------------------- */
  K.$ = (s, r) => (r || document).querySelector(s);
  K.$$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  K.esc = (s) => String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  K.attr = (s) => K.esc(s).replace(/\n/g, " ");
  K.on = (el, ev, sel, fn) => el.addEventListener(ev, (e) => {
    const t = e.target.closest(sel);
    if (t && el.contains(t)) fn(e, t);
  });
  K.uid = (p) => (p || "id") + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  K.clone = (o) => JSON.parse(JSON.stringify(o));
  K.debounce = (fn, ms) => { let t; return function () { clearTimeout(t); const a = arguments, s = this; t = setTimeout(() => fn.apply(s, a), ms || 220); }; };
  K.throttle = (fn, ms) => { let last = 0, t; return function () { const n = Date.now(), a = arguments, s = this; if (n - last >= ms) { last = n; fn.apply(s, a); } else { clearTimeout(t); t = setTimeout(() => { last = Date.now(); fn.apply(s, a); }, ms - (n - last)); } }; };

  /* ------------------------------ icons --------------------------------- */
  const ICONS = {
    home: '<path d="M3 9.5 12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    kanban: '<rect x="3" y="3" width="6" height="18" rx="1.5"/><rect x="10.5" y="3" width="6" height="12" rx="1.5"/><rect x="18" y="3" width="3" height="16" rx="1.5"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    checkSquare: '<path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    wallet: '<path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    cap: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/>',
    box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h6"/>',
    gamepad: '<path d="M6 11h4M8 9v4"/><circle cx="16.5" cy="12.5" r="1"/><circle cx="18.5" cy="10.5" r="1"/><rect x="2" y="6" width="20" height="12" rx="4"/>',
    zap: '<path d="M13 2 4 14h6l-1 8 9-12h-6z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1A1.6 1.6 0 0 0 7 19.4a1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3 15a1.6 1.6 0 0 0-1.5-1H1a2 2 0 1 1 0-4h.1A1.6 1.6 0 0 0 3 9a1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 7 4.6h.1A1.6 1.6 0 0 0 8.6 3V3a2 2 0 1 1 4 0v.1A1.6 1.6 0 0 0 15 4.6a1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>',
    more: '<circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/>',
    chevronL: '<path d="m15 18-6-6 6-6"/>',
    chevronR: '<path d="m9 18 6-6-6-6"/>',
    chevronD: '<path d="m6 9 6 6 6-6"/>',
    chevronU: '<path d="m18 15-6-6-6 6"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    unlock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5z"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    play: '<path d="M6 3.5 20 12 6 20.5z"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
    stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    link: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
    print: '<path d="M6 9V2h12v7"/><rect x="2" y="9" width="20" height="8" rx="2"/><path d="M6 14h12v8H6z"/>',
    tag: '<path d="M20.6 13.4 12 22l-9-9V3h10z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.3-6.2 3.3L7 14.2l-5-4.9 6.9-1z"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
    trend: '<path d="m23 6-9.5 9.5-5-5L1 18"/><path d="M17 6h6v6"/>',
    pie: '<path d="M21.2 15.9A10 10 0 1 1 8 2.8"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>',
    bars: '<path d="M18 20V10M12 20V4M6 20v-6"/>',
    activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
    phone: '<rect x="5" y="2" width="14" height="20" rx="2.5"/><path d="M12 18h.01"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18z"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 7 10 6 10-6"/>',
    call: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.7 2z"/>',
    clip: '<path d="M21.4 11.1 12.3 20a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.8-7.8"/>',
    layers: '<path d="m12 2 9 5-9 5-9-5z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/>',
    bug: '<path d="M8 2v3M16 2v3"/><rect x="5" y="5" width="14" height="14" rx="6"/><path d="M5 12H2M22 12h-3M6 19l-2 2M18 19l2 2M6 5 4 3M18 5l2-2M12 12v7"/>',
    rocket: '<path d="M5 13c-1.5 1.5-2 5-2 6 1 0 4.5-.5 6-2"/><path d="M9 12a15 15 0 0 1 9-9 15 15 0 0 1-3 9.5c-1 1.2-2 2.2-3.4 3L10 16z"/><circle cx="15" cy="9" r="1.4"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4"/>',
    flag: '<path d="M4 22V4M4 5h11l-1.5 3L15 11H4"/>',
    award: '<circle cx="12" cy="9" r="6"/><path d="m8.2 14.3-1.7 8 5.5-3 5.5 3-1.7-8"/>',
    book: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
    coffee: '<path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z"/><path d="M6 2v3M10 2v3M14 2v3"/>',
    eye: '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M9.9 5.2A9.8 9.8 0 0 1 12 5c7 0 11 7 11 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 1 12s4 7 11 7a9.8 9.8 0 0 0 4.4-1"/><path d="M2 2l20 20M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    down: '<path d="M12 5v14M19 12l-7 7-7-7"/>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    db: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/><path d="M3 12c0 1.7 4 3 9 3s9-1.3 9-3"/>',
    key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.5 12.5 8-8M17 4l3 3M14 7l3 3"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
    userPlus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
    message: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.9 8.9 0 0 1-4-.9L3 21l1.9-4.9A8.4 8.4 0 0 1 12 3.1a8.4 8.4 0 0 1 9 8.4z"/>',
    clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
    branch: '<path d="M6 3v12"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>',
    film: '<rect x="2" y="3" width="20" height="18" rx="2"/><path d="M7 3v18M17 3v18M2 9h5M2 15h5M17 9h5M17 15h5"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    type: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
    code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
    wand: '<path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8 19 13M15 9h0M17.8 6.2 19 5M3 21l9-9M12.2 6.2 11 5"/>',
    cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.4 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.4-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.8 1.1z"/>',
    percent: '<path d="M19 5 5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
    sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/>',
    externalLink: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/>',
    repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    moonStar: '<path d="M18 12.5A7.5 7.5 0 1 1 10.5 5a6 6 0 0 0 7.5 7.5z"/><path d="M19 3l.7 1.8L21.5 5.5l-1.8.7L19 8l-.7-1.8L16.5 5.5l1.8-.7z"/>',
    cloud: '<path d="M17.5 19H6a4 4 0 0 1-.5-7.97A6 6 0 0 1 17.4 9.5 4.75 4.75 0 0 1 17.5 19z"/>',
    smartphone: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
    wifi: '<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01M2 9a15 15 0 0 1 20 0"/>',
    crown: '<path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5z"/>',
    dot: '<circle cx="12" cy="12" r="4"/>'
  };
  K.ICONS = ICONS;
  K.icon = (n, cls) => '<svg class="ki' + (cls ? " " + cls : "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[n] || ICONS.dot) + "</svg>";
  K.ico = (n) => '<span class="nav-ico">' + K.icon(n) + "</span>";

  /* --------------------------- number / money ---------------------------- */
  const FA = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  K.fa = (s) => String(s == null ? "" : s).replace(/\d/g, (d) => FA[+d]);
  K.en = (s) => String(s == null ? "" : s).replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  K.sep = (n) => { const p = String(Math.round(Math.abs(n))).split(""); let o = ""; for (let i = 0; i < p.length; i++) { if (i && (p.length - i) % 3 === 0) o += ","; o += p[i]; } return (n < 0 ? "-" : "") + o; };
  K.money = (n, cur) => {
    const v = Number(n) || 0;
    const s = K.fa(K.sep(v));
    if (cur === false) return s;
    return s + " " + (typeof cur === "string" ? cur : "تومان");
  };
  K.moneyShort = (n) => {
    const v = Math.abs(Number(n) || 0);
    if (v >= 1e9) return K.fa((v / 1e9).toFixed(1).replace(/\.0$/, "")) + " میلیارد";
    if (v >= 1e6) return K.fa((v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace(/\.0$/, "")) + " میلیون";
    if (v >= 1e3) return K.fa(Math.round(v / 1e3)) + " هزار";
    return K.fa(K.sep(v));
  };
  K.num = (v, d) => K.fa((Number(v) || 0).toFixed(d == null ? 0 : d));
  K.pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

  /* ------------------------- Jalali (Shamsi) core ------------------------ */
  /* NOTE: integer division here truncates toward zero (like the reference
     jalaali algorithm). Math.floor would break negative-argument cases. */
  const div = (a, b) => ~~(a / b), mod = (a, b) => a - ~~(a / b) * b;
  const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
  function jalCal(jy) {
    const bl = BREAKS.length, gy = jy + 621;
    let leapJ = -14, jp = BREAKS[0], jm, jump = 0, n;
    if (jy < jp || jy >= BREAKS[bl - 1]) throw new Error("سال شمسی نامعتبر: " + jy);
    for (let i = 1; i < bl; i++) { jm = BREAKS[i]; jump = jm - jp; if (jy < jm) break; leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4); jp = jm; }
    n = jy - jp;
    leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
    if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
    const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
    const march = 20 + leapJ - leapG;
    if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
    let leap = mod(mod(n + 1, 33) - 1, 4);
    if (leap === -1) leap = 4;
    return { leap: leap, gy: gy, march: march };
  }
  function g2d(gy, gm, gd) {
    let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
    return d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  }
  function d2g(jdn) {
    let j = 4 * jdn + 139361631;
    j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
    const i = div(mod(j, 1461), 4) * 5 + 308;
    const gd = div(mod(i, 153), 5) + 1;
    const gm = mod(div(i, 153), 12) + 1;
    const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
    return { gy: gy, gm: gm, gd: gd };
  }
  function j2d(jy, jm, jd) { const r = jalCal(jy); return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1; }
  function d2j(jdn) {
    const gy = d2g(jdn).gy; let jy = gy - 621;
    const r = jalCal(jy), jdn1f = g2d(gy, 3, r.march);
    let k = jdn - jdn1f, jm, jd;
    if (k >= 0) { if (k <= 185) { jm = 1 + div(k, 31); jd = mod(k, 31) + 1; return { jy: jy, jm: jm, jd: jd }; } k -= 186; }
    else { jy -= 1; k += 179; if (r.leap === 1) k += 1; }
    jm = 7 + div(k, 30); jd = mod(k, 30) + 1;
    return { jy: jy, jm: jm, jd: jd };
  }
  K.jalaaliLeap = (jy) => jalCal(jy).leap === 0;
  K.jMonthLen = (jy, jm) => (jm <= 6 ? 31 : jm <= 11 ? 30 : (jalCal(jy).leap === 0 ? 30 : 29));
  K.toJ = (date) => d2j(g2d(date.getFullYear(), date.getMonth() + 1, date.getDate()));
  K.toG = (jy, jm, jd) => { const g = d2g(j2d(jy, jm, jd)); return new Date(g.gy, g.gm - 1, g.gd); };

  K.J_MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
  K.J_MONTHS_S = ["فرو", "ارد", "خرد", "تیر", "مرد", "شهر", "مهر", "آبا", "آذر", "دی", "بهم", "اسف"];
  K.H_MONTHS = ["محرم", "صفر", "ربیع‌الاول", "ربیع‌الثانی", "جمادی‌الاول", "جمادی‌الثانی", "رجب", "شعبان", "رمضان", "شوال", "ذی‌القعده", "ذی‌الحجه"];
  K.WD = ["شنبه", "یک‌شنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنج‌شنبه", "جمعه"];
  K.WD_S = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
  K.G_MONTHS = ["ژانویه", "فوریه", "مارس", "آپریل", "مه", "ژوئن", "ژوئیه", "آگوست", "سپتامبر", "اکتبر", "نوامبر", "دسامبر"];

  /* --------------------------- Hijri (Qamari) --------------------------- */
  let hFmt = null;
  try { hFmt = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC" }); } catch (e) { hFmt = null; }
  K.toH = function (date) {
    if (!hFmt) return null;
    const u = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12);
    const parts = hFmt.formatToParts(new Date(u));
    const o = {};
    parts.forEach((p) => { if (p.type === "year" || p.type === "month" || p.type === "day") o[p.type] = parseInt(p.value, 10); });
    if (!o.year) return null;
    return { hy: o.year, hm: o.month, hd: o.day };
  };
  /* Qamari month grid: scan Gregorian days to find the month's boundaries. */
  K.hMonthDays = function (anchor) {
    const a = new Date(anchor); a.setHours(12, 0, 0, 0);
    const h0 = K.toH(a); if (!h0) return [];
    const out = [];
    const start = K.addDays(a, -32);
    for (let i = 0; i < 70; i++) {
      const d = K.addDays(start, i);
      const h = K.toH(d);
      if (h && h.hy === h0.hy && h.hm === h0.hm) out.push({ date: d, d: h.hd });
    }
    return out;
  };

  /* ---------------------------- formatting ------------------------------ */
  const pad = (n) => (n < 10 ? "0" : "") + n;
  K.today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  K.dayKey = (d) => { const x = d instanceof Date ? d : new Date(d); return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate()); };
  K.fromKey = (s) => { if (!s) return null; const p = String(s).split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); };
  K.jKey = (d) => { const j = K.toJ(d instanceof Date ? d : new Date(d)); return j.jy + "/" + pad(j.jm) + "/" + pad(j.jd); };
  K.parseJ = (s) => {
    const t = K.en(String(s || "")).replace(/[.\-\s]/g, "/").split("/").filter(Boolean);
    if (t.length < 3) return null;
    const jy = +t[0], jm = +t[1], jd = +t[2];
    if (!jy || !jm || !jd || jm > 12 || jd > 31) return null;
    try { return K.toG(jy, jm, Math.min(jd, K.jMonthLen(jy, jm))); } catch (e) { return null; }
  };
  K.fmtJ = (d, style) => {
    if (!d) return "—";
    const j = K.toJ(d instanceof Date ? d : new Date(d));
    if (style === "long") return K.fa(j.jd) + " " + K.J_MONTHS[j.jm - 1] + " " + K.fa(j.jy);
    if (style === "mid") return K.fa(j.jd) + " " + K.J_MONTHS_S[j.jm - 1] + " " + K.fa(j.jy);
    if (style === "day") return K.fa(j.jd);
    if (style === "md") return K.fa(j.jd) + " " + K.J_MONTHS[j.jm - 1];
    return K.fa(j.jy) + "/" + K.fa(pad(j.jm)) + "/" + K.fa(pad(j.jd));
  };
  K.fmtJw = (d) => { const x = d instanceof Date ? d : new Date(d); return K.WD[(x.getDay() + 1) % 7]; };
  K.fmtG = (d) => { const x = d instanceof Date ? d : new Date(d); return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate()); };
  K.fmtGl = (d) => { const x = d instanceof Date ? d : new Date(d); return K.fa(x.getDate()) + " " + K.G_MONTHS[x.getMonth()] + " " + K.fa(x.getFullYear()); };
  K.fmtH = (d) => { const h = K.toH(d instanceof Date ? d : new Date(d)); return h ? K.fa(h.hd) + " " + K.H_MONTHS[h.hm - 1] + " " + K.fa(h.hy) : "—"; };
  K.fmtT = (d) => { const x = d instanceof Date ? d : new Date(d); return K.fa(pad(x.getHours())) + ":" + K.fa(pad(x.getMinutes())); };
  K.fmtDT = (d) => K.fmtJ(d, "long") + " — " + K.fmtT(d);
  K.ago = (d) => {
    if (!d) return "—";
    const diff = (Date.now() - new Date(d).getTime()) / 1000;
    const a = Math.abs(diff);
    const f = diff >= 0 ? "پیش" : "دیگر";
    if (a < 60) return "همین حالا";
    if (a < 3600) return K.fa(Math.round(a / 60)) + " دقیقه " + f;
    if (a < 86400) return K.fa(Math.round(a / 3600)) + " ساعت " + f;
    if (a < 2592000) return K.fa(Math.round(a / 86400)) + " روز " + f;
    if (a < 31536000) return K.fa(Math.round(a / 2592000)) + " ماه " + f;
    return K.fa(Math.round(a / 31536000)) + " سال " + f;
  };
  K.daysLeft = (d) => { if (!d) return null; const t = K.today(); const x = new Date(d); x.setHours(0, 0, 0, 0); return Math.round((x - t) / 86400000); };
  K.deadlineLabel = (d) => {
    const n = K.daysLeft(d);
    if (n === null) return { t: "بدون مهلت", c: "b-mute", n: 9999 };
    if (n < 0) return { t: K.fa(-n) + " روز تأخیر", c: "b-dang", n: n };
    if (n === 0) return { t: "امروز", c: "b-dang", n: n };
    if (n === 1) return { t: "فردا", c: "b-warn", n: n };
    if (n <= 3) return { t: K.fa(n) + " روز مانده", c: "b-warn", n: n };
    if (n <= 14) return { t: K.fa(n) + " روز مانده", c: "b-info", n: n };
    return { t: K.fa(n) + " روز مانده", c: "b-mute", n: n };
  };
  K.addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  K.startOfWeek = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 1) % 7)); return x; };
  K.nowISO = () => new Date().toISOString();

  /* ---------------------------- world clocks ---------------------------- */
  K.ZONES = [
    { c: "تهران", z: "Asia/Tehran", f: "🇮🇷" }, { c: "دبی", z: "Asia/Dubai", f: "🇦🇪" },
    { c: "استانبول", z: "Europe/Istanbul", f: "🇹🇷" }, { c: "لندن", z: "Europe/London", f: "🇬🇧" },
    { c: "پاریس", z: "Europe/Paris", f: "🇫🇷" }, { c: "برلین", z: "Europe/Berlin", f: "🇩🇪" },
    { c: "مسکو", z: "Europe/Moscow", f: "🇷🇺" }, { c: "نیویورک", z: "America/New_York", f: "🇺🇸" },
    { c: "لس‌آنجلس", z: "America/Los_Angeles", f: "🇺🇸" }, { c: "تورنتو", z: "America/Toronto", f: "🇨🇦" },
    { c: "توکیو", z: "Asia/Tokyo", f: "🇯🇵" }, { c: "سئول", z: "Asia/Seoul", f: "🇰🇷" },
    { c: "شانگهای", z: "Asia/Shanghai", f: "🇨🇳" }, { c: "سنگاپور", z: "Asia/Singapore", f: "🇸🇬" },
    { c: "دهلی", z: "Asia/Kolkata", f: "🇮🇳" }, { c: "سیدنی", z: "Australia/Sydney", f: "🇦🇺" },
    { c: "سائوپائولو", z: "America/Sao_Paulo", f: "🇧🇷" }, { c: "کیف", z: "Europe/Kyiv", f: "🇺🇦" }
  ];
  K.tzParts = function (zone, d) {
    const dt = d || new Date();
    try {
      const p = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" }).formatToParts(dt);
      const o = {}; p.forEach((x) => { o[x.type] = x.value; });
      return { h: o.hour, m: o.minute, s: o.second, day: o.day, mon: o.month, yr: o.year };
    } catch (e) { return null; }
  };
  K.tzOffsetMin = function (zone, d) {
    const dt = d || new Date();
    try {
      const s = new Intl.DateTimeFormat("en-US", { timeZone: zone, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(dt);
      const o = {}; s.forEach((x) => { o[x.type] = x.value; });
      const asUTC = Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour % 24, +o.minute, +o.second);
      return Math.round((asUTC - Math.floor(dt.getTime() / 1000) * 1000) / 60000);
    } catch (e) { return 0; }
  };

  /* --------------------------- toast / modal ---------------------------- */
  K.toast = function (msg, kind, ms) {
    const root = K.$("#toast-root"); if (!root) return;
    const ic = kind === "ok" ? "checkCircle" : kind === "err" ? "alert" : kind === "warn" ? "alert" : "info";
    const el = document.createElement("div");
    el.className = "toast " + (kind || "");
    el.innerHTML = K.icon(ic) + "<span>" + K.esc(msg) + "</span>";
    root.appendChild(el);
    setTimeout(() => { el.style.transition = "opacity .3s,transform .3s"; el.style.opacity = "0"; el.style.transform = "translateY(8px)"; setTimeout(() => el.remove(), 320); }, ms || (kind === "err" ? 6000 : 3000));
  };
  K.confirm = function (opts) {
    return new Promise((res) => {
      const o = typeof opts === "string" ? { body: opts } : (opts || {});
      const m = K.modal({
        title: o.title || "تأیید عملیات", icon: o.icon || "alert", slim: true,
        body: '<p style="font-size:13.5px;line-height:2">' + K.esc(o.body || "آیا مطمئن هستید؟") + "</p>" +
          (o.warn ? '<div class="badge b-dang" style="margin-top:12px;height:auto;padding:8px 11px;line-height:1.9">' + K.icon("alert") + "<span>" + K.esc(o.warn) + "</span></div>" : ""),
        foot: '<button class="btn" data-x>' + K.esc(o.cancel || "انصراف") + '</button><div class="sp"></div>' +
          '<button class="btn ' + (o.danger ? "btn-d" : "btn-p") + '" data-ok>' + K.esc(o.ok || "تأیید") + "</button>"
      });
      m.foot.addEventListener("click", (e) => { if (e.target.closest("[data-x]")) { m.close(); res(false); } if (e.target.closest("[data-ok]")) { m.close(); res(true); } });
      m.bg.addEventListener("click", (e) => { if (e.target === m.bg) res(false); });
      setTimeout(() => { const b = m.foot.querySelector("[data-ok]"); if (b) b.focus(); }, 60);
    });
  };
  let modalStack = [];
  K.modal = function (o) {
    const bg = document.createElement("div");
    bg.className = "modal-bg";
    const cls = o.slim ? "slim" : o.wide ? "wide" : "";
    bg.innerHTML =
      '<div class="modal ' + cls + '">' +
      '<div class="modal-head">' + (o.icon ? K.ico(o.icon) : "") + "<h3>" + K.esc(o.title || "") + "</h3>" +
      (o.head || "") +
      '<button class="btn btn-g btn-ico btn-s" data-close>' + K.icon("x") + "</button></div>" +
      '<div class="modal-body">' + (o.body || "") + "</div>" +
      (o.foot === null ? "" : '<div class="modal-foot">' + (o.foot || '<div class="sp"></div><button class="btn" data-close>بستن</button>') + "</div>") +
      "</div>";
    K.$("#modal-root").appendChild(bg);
    const api = {
      bg: bg, el: K.$(".modal", bg),
      body: K.$(".modal-body", bg), foot: K.$(".modal-foot", bg),
      close() { bg.style.animation = "fade .14s reverse"; setTimeout(() => bg.remove(), 130); modalStack = modalStack.filter((x) => x !== api); if (o.onClose) o.onClose(); }
    };
    bg.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) api.close(); else if (e.target === bg && o.dismiss !== false) api.close(); });
    modalStack.push(api);
    if (o.after) setTimeout(() => o.after(api), 30);
    const f = bg.querySelector('input:not([type="checkbox"]):not([type="radio"]), select, textarea');
    if (f && o.focus !== false) setTimeout(() => { try { f.focus({ preventScroll: true }); } catch (e) { } }, 80);
    return api;
  };
  K.closeTopModal = () => { const m = modalStack[modalStack.length - 1]; if (m) { m.close(); return true; } return false; };
  K.modalCount = () => modalStack.length;

  /* ------------------------- dropdown / menu ---------------------------- */
  K.menu = function (anchor, items) {
    K.$$(".kmenu").forEach((m) => m.remove());
    const r = anchor.getBoundingClientRect();
    const el = document.createElement("div");
    el.className = "kmenu";
    el.style.cssText = "position:fixed;z-index:350;background:var(--surface);border:1px solid var(--line);border-radius:12px;box-shadow:var(--shadow-l);padding:6px;min-width:186px;animation:pop .14s";
    el.innerHTML = items.map((it, i) => it === "-" ? '<div style="height:1px;background:var(--line);margin:5px 4px"></div>' :
      '<button class="pal-item" data-i="' + i + '" style="width:100%;text-align:start;font-size:13px;color:' + (it.danger ? "var(--danger)" : "inherit") + '">' +
      (it.icon ? K.ico(it.icon) : "") + "<span>" + K.esc(it.label) + "</span>" + (it.hint ? "<small>" + K.esc(it.hint) + "</small>" : "") + "</button>").join("");
    document.body.appendChild(el);
    const w = el.offsetWidth, h = el.offsetHeight;
    let left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
    let top = r.bottom + 6;
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6);
    el.style.left = left + "px"; el.style.top = top + "px";
    el.addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (!b) return; const it = items[+b.dataset.i]; el.remove(); if (it && it.on) it.on(); });
    setTimeout(() => {
      const off = (ev) => { if (!el.contains(ev.target)) { el.remove(); document.removeEventListener("mousedown", off); } };
      document.addEventListener("mousedown", off);
    }, 10);
    return el;
  };

  /* ------------------------------- misc --------------------------------- */
  K.dl = function (filename, content, type) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: type || "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 1200);
  };
  K.copy = async function (txt) {
    try { await navigator.clipboard.writeText(txt); K.toast("در حافظه کپی شد", "ok"); }
    catch (e) { const t = document.createElement("textarea"); t.value = txt; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); K.toast("در حافظه کپی شد", "ok"); } catch (x) { K.toast("کپی نشد", "err"); } t.remove(); }
  };
  K.colorFor = function (str) {
    const PAL = ["#4f46e5", "#0d9488", "#db2777", "#d98400", "#0b8ce8", "#8b5cf6", "#e5484d", "#12a150", "#0284c7", "#9333ea", "#c2410c", "#047857"];
    let h = 0; const s = String(str || "?");
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return PAL[h % PAL.length];
  };
  K.initials = (n) => {
    const p = String(n || "?").trim().split(/\s+/).filter(Boolean);
    return (p.length > 1 ? p[0][0] + p[1][0] : (p[0] || "?").slice(0, 2)).toUpperCase();
  };
  K.sortBy = (arr, fn, dir) => arr.slice().sort((a, b) => { const x = fn(a), y = fn(b); return (x > y ? 1 : x < y ? -1 : 0) * (dir === -1 ? -1 : 1); });
  K.groupBy = (arr, fn) => arr.reduce((o, x) => { const k = fn(x) || "—"; (o[k] = o[k] || []).push(x); return o; }, {});
  K.uniq = (arr) => Array.from(new Set(arr));
  K.sum = (arr, fn) => arr.reduce((s, x) => s + (Number(fn ? fn(x) : x) || 0), 0);
  K.clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  K.deepGet = (o, p, d) => { try { return p.split(".").reduce((a, k) => a[k], o); } catch (e) { return d; } };
  K.hex2rgba = (hex, a) => { const h = hex.replace("#", ""); const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16); return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")"; };
})(window.K);
