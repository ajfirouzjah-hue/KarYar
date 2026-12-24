/* ==========================================================================
   31 — ICS export (خروجی تقویم)
   H2 — تقویم کاریار → فایل .ics → گوگل‌کلندر / اپل / هر برنامه‌ی تقویم
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const DAY = 86400000;

  const pad = (n) => String(n).padStart(2, "0");

  /* ------------------------------ escaping ------------------------------- */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/\\/g, "\\\\")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,")
      .replace(/\r?\n/g, "\\n");
  }

  /* تا کردن خطوط بلندتر از ۷۵ بایت (UTF-8) طبق RFC 5545 */
  function fold(line) {
    let enc = null;
    try { enc = new TextEncoder(); } catch (e) { enc = null; }
    const bytes = (s) => (enc ? enc.encode(s).length : s.length);
    if (bytes(line) <= 75) return line;
    let out = "", cur = "", curLen = 0;
    for (const ch of line) {
      const l = bytes(ch);
      if (curLen + l > 74) { out += cur + "\r\n "; cur = ""; curLen = 1; }
      cur += ch; curLen += l;
    }
    return out + cur;
  }

  /* YYYY-MM-DD → 20261102 */
  function dtDate(iso) { return String(iso || "").replace(/-/g, ""); }
  /* YYYY-MM-DD + HH:MM → 20261102T170000 */
  function dtTime(iso, time) {
    const t = String(time || "").trim();
    if (!/^\d{1,2}:\d{2}/.test(t)) return null;
    const p = t.split(":");
    return dtDate(iso) + "T" + pad(p[0]) + pad(p[1]) + "00";
  }
  function stampUTC(d) {
    const x = d || new Date();
    return x.getUTCFullYear() + pad(x.getUTCMonth() + 1) + pad(x.getUTCDate()) + "T" +
      pad(x.getUTCHours()) + pad(x.getUTCMinutes()) + pad(x.getUTCSeconds()) + "Z";
  }

  /* ------------------------------- sources -------------------------------- */
  const SOURCES = [
    {
      id: "events", label: "رویدادها و کلاس‌ها", on: true,
      collect: function (fromKey, toKey) {
        return K.store.col("events")
          .filter((e) => e.date && e.date >= fromKey && e.date <= toKey)
          .map((e) => ({
            uid: "ev-" + e.id, date: e.date, time: e.time,
            summary: e.title,
            desc: (e.kind === "class" ? "کلاس" : e.kind === "deadline" ? "مهلت" : "رویداد") + (e.note ? " — " + e.note : ""),
            cat: e.kind === "class" ? "کلاس" : "رویداد"
          }));
      }
    },
    {
      id: "projects", label: "مهلت پروژه‌ها", on: true,
      collect: function (fromKey, toKey) {
        return K.store.col("projects")
          .filter((p) => p.deadline && p.stage !== "s8" && p.deadline >= fromKey && p.deadline <= toKey)
          .map((p) => ({
            uid: "pr-" + p.id, date: p.deadline, time: "18:00",
            summary: "مهلت: " + p.title,
            desc: "پیشرفت " + (p.progress || 0) + "٪ · " + ((K.store.stage(p.stage) || {}).name || ""),
            cat: "مهلت پروژه"
          }));
      }
    },
    {
      id: "tasks", label: "کارها", on: true,
      collect: function (fromKey, toKey) {
        return K.store.col("tasks")
          .filter((t) => !t.done && t.due && t.due >= fromKey && t.due <= toKey)
          .map((t) => ({
            uid: "tk-" + t.id, date: t.due, time: "09:00",
            summary: "کار: " + t.title,
            desc: t.prio === "high" ? "اولویت بالا" : "",
            cat: "کار"
          }));
      }
    },
    {
      id: "jobs", label: "تحویل پذیرش کارها", on: true,
      collect: function (fromKey, toKey) {
        return K.store.col("jobs")
          .filter((j) => j.due && j.status !== "delivered" && j.status !== "canceled" && j.due >= fromKey && j.due <= toKey)
          .map((j) => ({
            uid: "jb-" + j.id, date: j.due, time: "12:00",
            summary: "تحویل: " + j.title,
            desc: (j.customer ? "مشتری: " + j.customer : "") + (j.phone ? " — " + j.phone : ""),
            cat: "پذیرش کار"
          }));
      }
    },
    {
      id: "subs", label: "تمدید اشتراک‌ها و اقساط", on: false,
      collect: function (fromKey, toKey) {
        const out = [];
        K.store.col("subs").forEach((s) => {
          if ((s.status || "active") !== "active" || !s.next) return;
          if (s.next < fromKey || s.next > toKey) return;
          out.push({ uid: "sb-" + s.id, date: s.next, time: "10:00", summary: "تمدید: " + s.name, desc: K.money(s.price || 0), cat: "اشتراک" });
        });
        K.store.col("installments").forEach((p) => {
          if (!K.fin || !K.fin.instSchedule) return;
          K.fin.instSchedule(p).forEach((r) => {
            if (r.paidAt || !r.due || r.due < fromKey || r.due > toKey) return;
            out.push({ uid: "in-" + p.id + "-" + r.n, date: r.due, time: "10:00", summary: "قسط " + r.n + ": " + p.title, desc: K.money(r.amount || 0), cat: "قسط" });
          });
        });
        return out;
      }
    }
  ];
  K.ics = K.ics || {};
  K.ics.sources = SOURCES;

  /* -------------------------------- build -------------------------------- */
  /* opts: { sources: ["events",...], days: 0|30|90, from, to } */
  K.ics.build = function (opts) {
    opts = opts || {};
    const t = K.today();
    const fromKey = opts.from || K.fmtG(new Date(t.getTime() - 30 * DAY));
    const toKey = opts.to || (opts.days === 0
      ? "9999-12-31"
      : K.fmtG(new Date(t.getTime() + (opts.days || 90) * DAY)));
    const wanted = opts.sources || SOURCES.filter((s) => s.on).map((s) => s.id);

    let items = [];
    SOURCES.forEach((s) => {
      if (wanted.indexOf(s.id) < 0) return;
      try { items = items.concat(s.collect(fromKey, toKey) || []); } catch (e) { console.error(e); }
    });
    items.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

    const now = stampUTC(new Date());
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//KarYar//کاریار//FA",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "X-WR-CALNAME:" + esc("کاریار"),
      "X-WR-TIMEZONE:Asia/Tehran"
    ];

    items.forEach((it) => {
      const st = dtTime(it.date, it.time);
      lines.push("BEGIN:VEVENT");
      lines.push("UID:" + it.uid + "@karyar");
      lines.push("DTSTAMP:" + now);
      if (st) { lines.push("DTSTART:" + st); lines.push("DURATION:PT1H"); }
      else lines.push("DTSTART;VALUE=DATE:" + dtDate(it.date));
      lines.push("SUMMARY:" + esc(it.summary));
      if (it.desc) lines.push("DESCRIPTION:" + esc(it.desc));
      if (it.cat) lines.push("CATEGORIES:" + esc(it.cat));
      lines.push("TRANSP:TRANSPARENT");
      lines.push("END:VEVENT");
    });

    lines.push("END:VCALENDAR");
    return lines.join("\r\n").replace(/\r\n/g, "\n").split("\n").map(fold).join("\r\n") + "\r\n";
  };

  K.ics.count = function (opts) {
    const txt = K.ics.build(opts);
    return (txt.match(/BEGIN:VEVENT/g) || []).length;
  };

  K.ics.download = function (opts) {
    const txt = K.ics.build(opts);
    const n = (txt.match(/BEGIN:VEVENT/g) || []).length;
    if (!n) { K.toast("چیزی برای خروجی نیست — بازه یا منابع را عوض کن", "err"); return 0; }
    const name = "karyar-" + K.fmtG(K.today()).replace(/-/g, "") + ".ics";
    K.dl(name, txt, "text/calendar;charset=utf-8");
    K.toast(K.fa(n) + " رویداد در فایل " + name + " ذخیره شد", "ok");
    return n;
  };

  /* -------------------------------- dialog -------------------------------- */
  const S = { days: 90, on: null };

  K.ics.dialog = function () {
    if (!S.on) { S.on = {}; SOURCES.forEach((s) => { S.on[s.id] = s.on; }); }
    const rangeOpts = [
      { v: "30", t: "۳۰ روز آینده" },
      { v: "90", t: "۹۰ روز آینده" },
      { v: "365", t: "یک سال آینده" },
      { v: "0", t: "همه (بدون محدودیت)" }
    ];

    const body =
      '<div class="field" style="margin-bottom:12px"><label>چه چیزی صادر شود؟</label>' +
      SOURCES.map((s) =>
        '<label style="display:flex;align-items:center;gap:9px;padding:6px 2px;cursor:pointer">' +
        '<input type="checkbox" data-src="' + s.id + '"' + (S.on[s.id] ? " checked" : "") + ">" +
        "<span>" + K.esc(s.label) + "</span></label>").join("") +
      "</div>" +
      U.field({ label: "بازه‌ی زمانی", control: U.select({ id: "ics-range", value: String(S.days), options: rangeOpts }) }) +
      '<p class="hint" style="margin-top:12px;line-height:1.9">فایل <b>.ics</b> را در گوگل‌کلندر (Settings ← Import &amp; export) ' +
      "یا اپل کلندر باز کن. هر رویداد یک‌بار وارد می‌شود؛ برای به‌روزرسانی، قبلی را پاک کن.</p>";

    const m = K.modal({
      title: "خروجی تقویم (ICS)", icon: "download", body: body,
      foot: '<span class="hint" id="ics-count" style="margin-inline-end:auto"></span>' +
        '<button class="btn" data-close>انصراف</button>' +
        '<button class="btn btn-p" id="ics-go">' + K.icon("download") + "دانلود فایل</button>"
    });

    const opts = () => ({
      sources: SOURCES.filter((s) => S.on[s.id]).map((s) => s.id),
      days: Number(S.days) || 0
    });
    const refresh = () => {
      const n = K.ics.count(opts());
      const el = (m.foot || m.body).querySelector("#ics-count");
      if (el) el.textContent = n ? K.fa(n) + " رویداد آماده است" : "با این تنظیمات چیزی نیست";
    };

    m.body.querySelectorAll("[data-src]").forEach((c) => {
      c.onchange = () => { S.on[c.dataset.src] = c.checked; refresh(); };
    });
    const sel = m.body.querySelector("#ics-range");
    if (sel) sel.onchange = () => { S.days = Number(sel.value) || 0; refresh(); };
    refresh();

    m.foot.querySelector("#ics-go").onclick = () => {
      const n = K.ics.download(opts());
      if (n) m.close();
    };
    return m;
  };
})(window.K);
