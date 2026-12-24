/* ==========================================================================
   08 — Prayer times (اوقات شرعی)
   محاسبهٔ کامل آفلاین از موقعیت جغرافیایی — بدون اینترنت و بدون API.
   الگوریتم: موقعیت خورشید (NOAA) + زوایای استاندارد دفتر آیت‌الله / مؤسسهٔ ژئوفیزیک
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;

  const CITIES = [
    ["تهران", 35.6892, 51.3890], ["مشهد", 36.2605, 59.6168], ["اصفهان", 32.6546, 51.6680],
    ["شیراز", 29.5918, 52.5837], ["تبریز", 38.0962, 46.2738], ["اهواز", 31.3183, 48.6706],
    ["قم", 34.6416, 50.8746], ["کرج", 35.8355, 50.9915], ["رشت", 37.2808, 49.5832],
    ["کرمان", 30.2839, 57.0834], ["یزد", 31.8974, 54.3569], ["بندرعباس", 27.1832, 56.2666],
    ["زاهدان", 29.4963, 60.8629], ["ارومیه", 37.5527, 45.0760], ["همدان", 34.7983, 48.5148],
    ["کرمانشاه", 34.3142, 47.0650], ["ساری", 36.5633, 53.0601], ["بوشهر", 28.9234, 50.8203],
    ["گرگان", 36.8415, 54.4436], ["سنندج", 35.3113, 46.9960]
  ];

  /* زوایای استاندارد ایران */
  const ANG = { fajr: 17.7, isha: 14, maghrib: 4.5, sunrise: 0.833 };

  const fix = (a, b) => { const r = a - b * Math.floor(a / b); return r < 0 ? r + b : r; };

  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }

  function sunPos(jd) {
    const D = jd - 2451545.0;
    const g = fix(357.529 + 0.98560028 * D, 360);
    const q = fix(280.459 + 0.98564736 * D, 360);
    const L = fix(q + 1.915 * Math.sin(g * D2R) + 0.020 * Math.sin(2 * g * D2R), 360);
    const e = 23.439 - 0.00000036 * D;
    const decl = Math.asin(Math.sin(e * D2R) * Math.sin(L * D2R)) * R2D;
    let RA = Math.atan2(Math.cos(e * D2R) * Math.sin(L * D2R), Math.cos(L * D2R)) * R2D / 15;
    RA = fix(RA, 24);
    return { decl: decl, eqt: q / 15 - RA };
  }

  /* ساعت زاویه‌ای برای یک ارتفاع خورشید (ساعت، نسبت به ظهر) */
  function hourAngle(angle, lat, decl) {
    const cosH = (-Math.sin(angle * D2R) - Math.sin(lat * D2R) * Math.sin(decl * D2R)) /
      (Math.cos(lat * D2R) * Math.cos(decl * D2R));
    if (!isFinite(cosH) || cosH > 1 || cosH < -1) return null;
    return Math.acos(cosH) * R2D / 15;
  }

  const pad = (n) => (n < 10 ? "0" + n : "" + n);
  const fmt = (min) => {
    if (min === null || min === undefined || !isFinite(min)) return "—";
    let m = Math.round(min) % 1440;
    if (m < 0) m += 1440;
    return pad(Math.floor(m / 60)) + ":" + pad(m % 60);
  };

  const P = {};

  /* ------------------------------- settings ------------------------------- */
  P.settings = function () {
    let s = {};
    try { s = (K.store.settings() || {}).prayer || {}; } catch (e) { s = {}; }
    const city = s.city || "تهران";
    const found = CITIES.find((c) => c[0] === city);
    return {
      city: city,
      lat: typeof s.lat === "number" ? s.lat : (found ? found[1] : CITIES[0][1]),
      lng: typeof s.lng === "number" ? s.lng : (found ? found[2] : CITIES[0][2]),
      show: s.show !== false
    };
  };

  P.save = function (patch) {
    const cur = P.settings();
    const next = Object.assign({}, cur, patch);
    try { K.store.setSetting("prayer", next); } catch (e) { }
    K.bus.emit("prayer", next);
    return next;
  };

  /* ------------------------------- compute -------------------------------- */
  P.compute = function (date, opt) {
    const o = opt || P.settings();
    const lat = o.lat, lng = o.lng;
    const jd = julian(date.getFullYear(), date.getMonth() + 1, date.getDate()) - lng / (15 * 24);
    const sp = sunPos(jd);
    const tz = -date.getTimezoneOffset() / 60;
    const noon = 12 + tz - lng / 15 - sp.eqt;

    const before = (ang) => { const h = hourAngle(ang, lat, sp.decl); return h === null ? null : (noon - h) * 60; };
    const after = (ang) => { const h = hourAngle(ang, lat, sp.decl); return h === null ? null : (noon + h) * 60; };

    /* عصر: سایه به اندازهٔ ۱ برابر (مذهب شافعی/رسم ایران) */
    const shadow = 1;
    const angAsr = -Math.atan(1 / (shadow + Math.tan(Math.abs(lat - sp.decl) * D2R))) * R2D;

    return {
      fajr: before(ANG.fajr),
      sunrise: before(ANG.sunrise),
      dhuhr: noon * 60,
      asr: after(angAsr),
      maghrib: after(ANG.maghrib),
      isha: after(ANG.isha),
      decl: sp.decl,
      noon: noon * 60
    };
  };

  P.LIST = [
    { k: "fajr", t: "اذان صبح", i: "moon" },
    { k: "sunrise", t: "طلوع آفتاب", i: "sun" },
    { k: "dhuhr", t: "اذان ظهر", i: "sun" },
    { k: "asr", t: "عصر", i: "clock" },
    { k: "maghrib", t: "اذان مغرب", i: "moon" },
    { k: "isha", t: "عشاء", i: "moon" }
  ];

  P.today = function (opt) { return P.compute(K.today(), opt); };

  /* اذان بعدی و زمان باقی‌مانده (دقیقه) */
  P.next = function (opt) {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const t = P.compute(now, opt);
    for (const item of P.LIST) {
      const v = t[item.k];
      if (v !== null && v > nowMin) return { key: item.k, title: item.t, at: v, left: Math.round(v - nowMin) };
    }
    /* همه گذشته → اذان صبح فردا */
    const tmr = K.addDays(now, 1);
    const t2 = P.compute(tmr, opt);
    const f = t2.fajr;
    return { key: "fajr", title: "اذان صبح فردا", at: f, left: f === null ? null : Math.round(1440 - nowMin + f), tomorrow: true };
  };

  /* --------------------------------- card --------------------------------- */
  P.card = function () {
    const s = P.settings();
    const t = P.today(s);
    const nx = P.next(s);
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();

    const rows = P.LIST.map((item) => {
      const v = t[item.k];
      const isNext = nx && nx.key === item.k && !nx.tomorrow;
      const past = v !== null && v <= nowMin;
      return '<div class="pt-row' + (isNext ? " on" : "") + (past && !isNext ? " past" : "") + '">' +
        '<span class="pt-ico">' + K.icon(item.i) + "</span>" +
        '<span class="pt-name">' + K.esc(item.t) + "</span>" +
        '<b class="pt-time">' + K.fa(fmt(v)) + "</b>" +
        (isNext ? '<span class="badge b-ok">' + (nx.left !== null ? K.fa(nx.left) + " دقیقه" : "بعدی") + "</span>" : "") +
        "</div>";
    }).join("");

    return U.card({
      title: "اوقات شرعی",
      icon: "moon",
      actions: '<span class="chip">' + K.icon("pin") + K.esc(s.city) + "</span>" +
        '<button class="btn btn-s btn-g btn-ico" id="pt-set" title="تغییر شهر">' + K.icon("settings") + "</button>",
      body: '<div class="pt-wrap">' + rows + "</div>" +
        '<div class="hint" style="margin-top:9px;line-height:1.8">' +
        (nx ? "اذان بعدی: <b style=\"color:var(--text)\">" + K.esc(nx.title) + "</b>" +
          (nx.left !== null ? " — " + K.fa(nx.left) + " دقیقهٔ دیگر" : "") : "") +
        "</div>"
    });
  };

  /* --------------------------------- modal -------------------------------- */
  P.dialog = function () {
    const s = P.settings();
    const m = K.modal({
      title: "اوقات شرعی", icon: "moon", slim: true,
      body: '<div class="field"><label>شهر</label>' +
        U.select({
          id: "pt-city", value: s.city,
          options: CITIES.map((c) => ({ v: c[0], t: c[0] })).concat([{ v: "__custom", t: "مختصات دستی" }])
        }) + "</div>" +
        '<div class="grid2" style="margin-top:10px">' +
        '<div class="field"><label>عرض جغرافیایی</label><input class="inp" id="pt-lat" value="' + s.lat + '" style="direction:ltr;text-align:end"></div>' +
        '<div class="field"><label>طول جغرافیایی</label><input class="inp" id="pt-lng" value="' + s.lng + '" style="direction:ltr;text-align:end"></div>' +
        "</div>" +
        '<label style="display:flex;gap:9px;align-items:center;margin-top:12px;cursor:pointer"><input type="checkbox" id="pt-show"' + (s.show ? " checked" : "") + "><span>نمایش در داشبورد</span></label>" +
        '<p class="hint" style="margin-top:10px;line-height:1.9">محاسبه آفلاین و بدون اینترنت انجام می‌شود. ' +
        "اوقات تقریبی است (±۱ دقیقه)؛ برای احتیاط، چند دقیقه بعد از اذان شروع کن.</p>",
      foot: '<button class="btn" data-close>انصراف</button><div class="sp"></div><button class="btn btn-p" id="pt-ok">ذخیره</button>'
    });

    const citySel = m.body.querySelector("#pt-city");
    const latEl = m.body.querySelector("#pt-lat"), lngEl = m.body.querySelector("#pt-lng");
    citySel.addEventListener("change", () => {
      const c = CITIES.find((x) => x[0] === citySel.value);
      if (c) { latEl.value = c[1]; lngEl.value = c[2]; }
    });

    m.foot.querySelector("#pt-ok").onclick = () => {
      const city = citySel.value === "__custom" ? (s.city || "دستی") : citySel.value;
      const lat = Number(latEl.value), lng = Number(lngEl.value);
      P.save({
        city: city, lat: isFinite(lat) ? lat : s.lat, lng: isFinite(lng) ? lng : s.lng,
        show: m.body.querySelector("#pt-show").checked
      });
      m.close();
      K.toast("اوقات شرعی به‌روز شد", "ok");
      K.renderPage();
    };
  };

  K.prayer = P;
  K.prayer.CITIES = CITIES;
  K.prayer.fmt = fmt;
})(window.K);
