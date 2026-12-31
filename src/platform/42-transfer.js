/* ==========================================================================
   42 — Data transfer (انتقال داده بین پلتفرم‌ها)
   - خروجی JSON پرتابل (.karyar.json) — بین ویندوز، وب، اندروید و نسخه‌های قدیمی
   - ورود با دو حالت: «جایگزینی» یا «ادغام هوشمند» (بر اساس id و updatedAt)
   - خروجی/ورود پشتیبان رمزنگاری‌شده (.karyar) نیز از همین پنل
   ========================================================================== */
(function (K) {
  "use strict";

  const MAGIC = "KARYAR-DATA";
  const FORMAT = 1;
  const META_KEYS = ["settings", "profile", "tags"];

  function appInfo() {
    const B = window.__KARYAR__ || {};
    return { version: B.version || "0.0.0", build: B.build || "", schema: B.schema || 1 };
  }

  function counts(data) {
    const out = {};
    Object.keys(data || {}).forEach((k) => {
      const v = data[k];
      if (Array.isArray(v)) out[k] = v.length;
      else if (k === "__trash") out[k] = v.length;
    });
    return out;
  }

  /* ------------------------------- envelope ------------------------------- */
  function build() {
    const data = K.store.raw();
    if (!data) throw new Error("قفل است");
    return {
      magic: MAGIC,
      v: FORMAT,
      app: appInfo(),
      exportedAt: K.nowISO(),
      counts: counts(data),
      data: data
    };
  }

  function exportPlain(name) {
    const env = build();
    const file = (name || "karyar-data-" + K.fmtG(new Date()) + ".karyar.json");
    K.dl(file, JSON.stringify(env, null, 1), "application/json;charset=utf-8");
    K.toast("فایل داده ساخته شد — روی هر دستگاه دیگری واردش کنید", "ok");
    return env;
  }

  function parse(text) {
    let obj;
    try { obj = JSON.parse(String(text || "")); } catch (e) { return { ok: false, error: "فایل JSON خوانده نشد." }; }
    if (!obj || typeof obj !== "object") return { ok: false, error: "ساختار فایل درست نیست." };
    if (obj.magic !== MAGIC) {
      /* پشتیبان قدیمی رمزنگاری‌شده؟ */
      if (obj.magic === "KARYAR-BACKUP") return { ok: false, encrypted: true, error: "این فایل پشتیبان رمزنگاری‌شده است؛ رمز آن را وارد کنید." };
      return { ok: false, error: "این فایل، فایل دادهٔ کاریار نیست." };
    }
    if (Number(obj.v) > FORMAT) return { ok: false, error: "این فایل با نسخهٔ جدیدتری از کاریار ساخته شده است. برنامه را به‌روز کنید." };
    /* فاز ۳: اعتبارسنجی ساختاری + پاک‌سازی کلیدهای خطرناک (__proto__/constructor/prototype) */
    const v = K.pure.validate.importData(obj);
    if (!v.ok) return { ok: false, error: v.error };
    return { ok: true, data: v.data, meta: obj, counts: counts(v.data) };
  }

  /* -------------------------------- merge --------------------------------- */
  function byId(arr) {
    const m = new Map();
    (arr || []).forEach((x) => { if (x && x.id) m.set(x.id, x); });
    return m;
  }
  function ts(x) { const t = Date.parse((x && (x.updatedAt || x.createdAt)) || 0); return isNaN(t) ? 0 : t; }

  function merge(local, incoming) {
    const out = JSON.parse(JSON.stringify(local || {}));
    Object.keys(incoming || {}).forEach((key) => {
      const inc = incoming[key];
      if (key === "settings") {
        /* تنظیمات محلی اولویت دارد؛ فقط کلیدهای غایب اضافه می‌شوند.
           لایسنس و شروع دورهٔ آزمایشی هرگز از فایل دیگری بازنویسی نمی‌شود. */
        const s = Object.assign({}, inc, out.settings || {});
        ["licenseKey", "trialStart"].forEach((k) => { if (out.settings && out.settings[k] !== undefined) s[k] = out.settings[k]; });
        out.settings = s;
        return;
      }
      if (key === "profile") {
        if (!out.profile || !out.profile.name) out.profile = Object.assign({}, out.profile || {}, inc);
        return;
      }
      if (key === "tags") {
        out.tags = Array.from(new Set([].concat(out.tags || [], inc || [])));
        return;
      }
      if (key === "__trash") {
        const seen = new Set((out.__trash || []).map((t) => (t.rec && t.rec.id) + "|" + t.col));
        out.__trash = (out.__trash || []).concat((inc || []).filter((t) => !seen.has((t.rec && t.rec.id) + "|" + t.col)));
        return;
      }
      if (Array.isArray(inc)) {
        const base = Array.isArray(out[key]) ? out[key] : [];
        const map = byId(base);
        inc.forEach((item) => {
          if (!item || !item.id) return;
          const cur = map.get(item.id);
          if (!cur) base.push(item);
          else if (ts(item) > ts(cur)) Object.assign(cur, item);
        });
        out[key] = base;
        return;
      }
      if (out[key] === undefined) out[key] = inc;
    });
    return out;
  }

  async function applyImport(data, mode) {
    const local = K.store.raw() || {};
    const next = mode === "merge" ? merge(local, data) : data;
    await K.store.applyImport(next);
    return counts(next);
  }

  /* -------------------------------- panel --------------------------------- */
  function panel() {
    const c = counts(K.store.raw() || {});
    const total = Object.values(c).reduce((a, b) => a + b, 0);
    const m = K.modal({
      title: "انتقال داده بین دستگاه‌ها", icon: "db", wide: true,
      body:
        '<div class="grid2">' +
        '<div class="card"><div class="card-head"><span class="nav-ico">' + K.icon("upload") + '</span><h3>خروجی گرفتن</h3></div>' +
        '<p class="hint" style="line-height:2">یک فایل خوانا از همهٔ داده‌ها بسازید و آن را در ویندوز، وب یا اندروید وارد کنید.</p>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">' +
        '<button class="btn btn-p" id="tr-plain">' + K.icon("db") + "فایل داده (JSON)</button>" +
        '<button class="btn" id="tr-enc">' + K.icon("lock") + "پشتیبان رمزنگاری‌شده</button>" +
        "</div>" +
        '<p class="hint" style="margin-top:10px">' + K.fa(total) + " مورد در " + K.fa(Object.keys(c).length) + " بخش</p></div>" +

        '<div class="card"><div class="card-head"><span class="nav-ico">' + K.icon("download") + '</span><h3>ورود از فایل</h3></div>' +
        '<p class="hint" style="line-height:2">فایل <span class="mono">.karyar.json</span> یا پشتیبان <span class="mono">.karyar</span> را انتخاب کنید.</p>' +
        '<div class="seg" id="tr-mode" style="width:100%;margin-top:10px">' +
        '<button data-v="merge" class="on" style="flex:1">ادغام هوشمند</button>' +
        '<button data-v="replace" style="flex:1">جایگزینی کامل</button></div>' +
        '<input type="file" id="tr-file" accept=".json,.karyar,application/json" class="inp" style="margin-top:10px;padding:8px">' +
        '<input type="password" id="tr-pw" class="inp" placeholder="رمز فایل پشتیبان (اگر رمزنگاری‌شده است)" style="margin-top:8px" hidden>' +
        '<button class="btn btn-p btn-block" id="tr-go" style="margin-top:10px">' + K.icon("check") + "ورود داده</button></div>" +
        "</div>" +
        '<p class="hint" style="margin-top:12px;line-height:2">ادغام هوشمند: موارد جدید اضافه می‌شوند و در تداخل، نسخهٔ جدیدتر (بر اساس آخرین ویرایش) برنده است. تنظیمات محلی و لایسنس این دستگاه دست‌نخورده می‌ماند.</p>',
      foot: '<div class="sp"></div><button class="btn" data-close>بستن</button>'
    });

    let mode = "merge";
    m.body.querySelector("#tr-mode").addEventListener("click", (e) => {
      const b = e.target.closest("[data-v]"); if (!b) return;
      mode = b.dataset.v;
      m.body.querySelectorAll("#tr-mode button").forEach((x) => x.classList.toggle("on", x === b));
    });
    m.body.querySelector("#tr-plain").onclick = () => exportPlain();
    m.body.querySelector("#tr-enc").onclick = () => { m.close(); K.backupDialog ? K.backupDialog() : (function () { const b = K.$("#bk-open"); if (b) b.click(); })(); };

    m.body.querySelector("#tr-go").onclick = async () => {
      const f = m.body.querySelector("#tr-file").files[0];
      if (!f) { K.toast("اول یک فایل انتخاب کنید", "warn"); return; }
      const text = await f.text();
      const pw = m.body.querySelector("#tr-pw").value;
      try {
        let res;
        if (/\.karyar$/i.test(f.name) || (() => { try { return JSON.parse(text).magic === "KARYAR-BACKUP"; } catch (e) { return false; } })()) {
          if (!pw) { m.body.querySelector("#tr-pw").hidden = false; K.toast("این فایل رمز دارد — رمز را وارد کنید", "warn"); return; }
          const data = await K.store.importEncrypted(text, pw);
          const c2 = await applyImport(data, "replace");
          m.close(); K.toast("پشتیبان بازیابی شد (" + K.fa(Object.values(c2).reduce((a, b) => a + b, 0)) + " مورد)", "ok");
          return;
        }
        res = parse(text);
        if (!res.ok) { K.toast(res.error || "فایل نامعتبر است", "err"); return; }
        const ok = await K.confirm({
          title: mode === "merge" ? "ادغام داده‌ها" : "جایگزینی کامل داده‌ها",
          body: mode === "merge" ? "موارد جدید اضافه و نسخه‌های جدیدتر جایگزین می‌شوند. داده‌های فعلی پاک نمی‌شوند." : "همهٔ داده‌های فعلی با محتوای این فایل جایگزین می‌شود. یک نسخهٔ پشتیبان خودکار قبل از جایگزینی گرفته می‌شود.",
          ok: "ادامه", danger: mode === "replace"
        });
        if (!ok) return;
        const c3 = await applyImport(res.data, mode);
        m.close(); K.toast("داده‌ها وارد شد (" + K.fa(Object.values(c3).reduce((a, b) => a + b, 0)) + " مورد)", "ok");
      } catch (e) {
        K.toast(e && e.message === "bad-password" ? "رمز فایل اشتباه است" : "ورود داده ناموفق بود", "err");
      }
    };
    return m;
  }

  K.transfer = { MAGIC, FORMAT, build, exportPlain, parse, merge, applyImport, panel, counts };
})(window.K);
