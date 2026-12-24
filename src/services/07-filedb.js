/* ==========================================================================
   07 — Data file (فایل داده)
   ذخیره‌سازی روی دیسک با File System Access API — بدون SQL و بدون سرور.
   هر ذخیره‌سازی، همان لحظه در یک فایل .json رمزنگاری‌شده نوشته می‌شود.
   localStorage به‌عنوان کش می‌ماند؛ فایل، نسخهٔ قابل‌حمل و مقاوم در برابر پاک‌شدن است.
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const DB_NAME = "karyar-fs";
  const DB_STORE = "kv";
  /* هر کاربر فایل دادهٔ خودش را دارد */
  const dbKey = () => "dataFile:" + (K.store.activeId ? K.store.activeId() : "p1");
  const vaultKey = () => (K.store.vaultKey ? K.store.vaultKey() : "karyar.vault.v1");

  const S = { handle: null, state: "off", name: "", lastWrite: 0, error: "", writing: false, busy: false };

  const supported = () => !!(window.showSaveFilePicker && window.showOpenFilePicker && window.indexedDB);
  const readLS = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };

  /* ------------------------------ IndexedDB ------------------------------- */
  function dbOpen() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => { try { r.result.createObjectStore(DB_STORE); } catch (e) { } };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function idbGet(k) {
    const db = await dbOpen();
    return new Promise((res, rej) => {
      const t = db.transaction(DB_STORE, "readonly").objectStore(DB_STORE).get(k);
      t.onsuccess = () => res(t.result);
      t.onerror = () => rej(t.error);
    });
  }
  async function idbSet(k, v) {
    const db = await dbOpen();
    return new Promise((res, rej) => {
      const tx = db.transaction(DB_STORE, "readwrite");
      tx.objectStore(DB_STORE).put(v, k);
      tx.oncomplete = () => res(true);
      tx.onerror = () => rej(tx.error);
    });
  }
  async function idbDel(k) {
    const db = await dbOpen();
    return new Promise((res, rej) => {
      const tx = db.transaction(DB_STORE, "readwrite");
      tx.objectStore(DB_STORE).delete(k);
      tx.oncomplete = () => res(true);
      tx.onerror = () => rej(tx.error);
    });
  }

  /* -------------------------------- payload -------------------------------- */
  function payload() {
    return {
      app: "کاریار",
      kind: "karyar-data-file",
      v: 1,
      updated: K.nowISO(),
      vault: readLS(vaultKey()),
      data: readLS(K.store.dataKey ? K.store.dataKey() : "karyar.data.v1")
    };
  }

  /* --------------------------------- write --------------------------------- */
  async function writeNow() {
    if (!S.handle) return false;
    if (S.writing) return false;
    S.writing = true;
    try {
      const w = await S.handle.createWritable();
      await w.write(new Blob([JSON.stringify(payload())], { type: "application/json" }));
      await w.close();
      S.lastWrite = Date.now();
      S.state = "on";
      S.error = "";
      try { K.store.setUI("fileUpdated", S.lastWrite); } catch (e) { }
      paint();
      return true;
    } catch (e) {
      S.state = "err";
      S.error = (e && e.message) || String(e);
      paint();
      return false;
    } finally {
      S.writing = false;
    }
  }

  const writeSoon = K.debounce(() => { if (S.handle) writeNow(); }, 600);

  /* --------------------------------- read ---------------------------------- */
  async function readFile() {
    if (!S.handle) return null;
    try {
      const f = await S.handle.getFile();
      const txt = await f.text();
      if (!txt.trim()) return null;
      const o = JSON.parse(txt);
      return (o && o.kind === "karyar-data-file") ? o : null;
    } catch (e) {
      return null;
    }
  }

  function adopt(o) {
    if (!o || !o.vault || !o.data) return false;
    localStorage.setItem(vaultKey(), JSON.stringify(o.vault));
    localStorage.setItem(K.store.dataKey(), JSON.stringify(o.data));
    return true;
  }

  /* --------------------------------- state --------------------------------- */
  function paint() {
    const btn = K.$("#file-btn");
    if (!btn) return;
    const map = {
      on: ["var(--ok)", "فایل داده متصل است — هر تغییر همان لحظه ذخیره می‌شود"],
      off: ["var(--text-3)", "فایل داده متصل نیست — داده‌ها فقط در مرورگرند"],
      need: ["var(--warn)", "فایل داده هست ولی دسترسی تأیید نشده — کلیک کن"],
      conflict: ["var(--warn)", "فایل داده با گاوصندوق فعلی فرق دارد — انتخاب کن"],
      err: ["var(--danger)", "نوشتن در فایل ناموفق بود — کلیک کن"],
      unsupported: ["var(--text-3)", "این مرورگر از فایل داده پشتیبانی نمی‌کند"]
    };
    const m = map[S.state] || map.off;
    btn.style.color = m[0];
    btn.title = m[1] + (S.name ? " (" + S.name + ")" : "");
  }

  function statusText() {
    if (!supported()) return "این مرورگر از فایل داده پشتیبانی نمی‌کند (کروم یا اج لازم است).";
    if (S.state === "on") return "متصل به «" + (S.name || "فایل داده") + "»" + (S.lastWrite ? " — آخرین نوشتن: " + K.fmtT(new Date(S.lastWrite)) : "");
    if (S.state === "need") return "فایل «" + S.name + "» ثبت شده ولی مرورگر اجازهٔ دسترسی را تأیید نکرده.";
    if (S.state === "conflict") return "داخل فایل، گاوصندوق دیگری هست. باید انتخاب کنی کدام بماند.";
    if (S.state === "err") return "خطا در نوشتن: " + S.error;
    return "متصل نیست — داده‌ها فقط در حافظهٔ همین مرورگر ذخیره می‌شوند.";
  }

  /* ---------------------------------- init --------------------------------- */
  async function init() {
    if (!supported()) { S.state = "unsupported"; paint(); return S.state; }
    try {
      const h = await idbGet(dbKey());
      if (!h) { S.state = "off"; paint(); return S.state; }
      S.handle = h;
      S.name = h.name || "فایل داده";
      const perm = await h.queryPermission({ mode: "readwrite" });
      if (perm !== "granted") { S.state = "need"; paint(); return S.state; }

      const o = await readFile();
      const localVault = readLS(vaultKey());
      if (o && o.vault && localVault && o.vault.salt !== localVault.salt) {
        S.state = "conflict";
        paint();
        return S.state;
      }
      const fileUpd = o ? (new Date(o.updated || 0).getTime() || 0) : 0;
      const localUpd = Number(K.store.ui().fileUpdated || 0);
      if (o && (!localVault || fileUpd > localUpd + 2000)) adopt(o);

      S.state = "on";
      paint();
      return S.state;
    } catch (e) {
      S.state = "off";
      paint();
      return S.state;
    }
  }

  /* -------------------------------- actions -------------------------------- */
  async function attachNew() {
    if (!supported()) { K.toast("این مرورگر پشتیبانی نمی‌کند — از کروم یا اج استفاده کن", "err"); return; }
    try {
      const h = await window.showSaveFilePicker({
        suggestedName: "karyar-data.json",
        types: [{ description: "دادهٔ کاریار", accept: { "application/json": [".json"] } }]
      });
      S.handle = h;
      S.name = h.name || "karyar-data.json";
      /* اگر ذخیرهٔ دسترسی در IndexedDB ممکن نبود، اتصال همین جلسه هم کار می‌کند */
      try { await idbSet(dbKey(), h); } catch (e) { }
      const ok = await writeNow();
      K.toast(ok ? "فایل داده ساخته شد — از این به بعد هر تغییر همان لحظه ذخیره می‌شود" : "فایل ساخته شد ولی نوشتن ناموفق بود", ok ? "ok" : "err");
      return ok;
    } catch (e) {
      if (e && e.name === "AbortError") return false;
      K.toast("انتخاب فایل انجام نشد", "err");
      return false;
    }
  }

  async function attachExisting() {
    if (!supported()) { K.toast("این مرورگر پشتیبانی نمی‌کند", "err"); return false; }
    try {
      const arr = await window.showOpenFilePicker({
        multiple: false,
        types: [{ description: "دادهٔ کاریار", accept: { "application/json": [".json"] } }]
      });
      const h = arr[0];
      if (!h) return false;
      let perm = await h.queryPermission({ mode: "readwrite" });
      if (perm !== "granted") perm = await h.requestPermission({ mode: "readwrite" });
      if (perm !== "granted") { K.toast("بدون اجازهٔ دسترسی نمی‌شود", "err"); return false; }

      S.handle = h;
      S.name = h.name || "فایل داده";
      try { await idbSet(dbKey(), h); } catch (e) { }

      const o = await readFile();
      if (o && (o.vault || o.data)) {
        const yes = await K.confirm({
          title: "این فایل داده دارد",
          body: "داده‌های داخل فایل بارگذاری شوند؟ اگر «نه» را بزنی، فایل با داده‌های فعلی همین مرورگر بازنویسی می‌شود.",
          ok: "بارگذاری از فایل"
        });
        if (yes) {
          adopt(o);
          K.toast("در حال بارگذاری داده‌های فایل…", "ok");
          setTimeout(() => location.reload(), 700);
          return true;
        }
      }
      const ok = await writeNow();
      K.toast(ok ? "به فایل وصل شد" : "وصل شد ولی نوشتن ناموفق بود", ok ? "ok" : "err");
      return ok;
    } catch (e) {
      if (e && e.name === "AbortError") return false;
      K.toast("باز کردن فایل انجام نشد", "err");
      return false;
    }
  }

  async function loadFromFile() {
    const o = await readFile();
    if (!o) { K.toast("فایل خالی است یا دادهٔ کاریار ندارد", "err"); return; }
    const yes = await K.confirm({
      title: "بارگذاری از فایل",
      body: "داده‌های فعلی همین مرورگر با محتوای فایل جایگزین می‌شوند. ادامه؟",
      danger: true, ok: "بارگذاری"
    });
    if (!yes) return;
    adopt(o);
    K.toast("بارگذاری شد", "ok");
    setTimeout(() => location.reload(), 600);
  }

  async function detach() {
    const yes = await K.confirm({
      title: "قطع اتصال فایل",
      body: "فایل روی دیسک پاک نمی‌شود؛ فقط کاریار دیگر در آن نمی‌نویسد. داده‌ها در مرورگر می‌مانند.",
      ok: "قطع کن"
    });
    if (!yes) return;
    S.handle = null;
    S.name = "";
    S.state = "off";
    try { await idbDel(dbKey()); } catch (e) { }
    paint();
    K.toast("اتصال قطع شد", "info");
  }

  /* --------------------------------- panel --------------------------------- */
  function panel() {
    const btn = (id, icon, label, cls) =>
      '<button class="btn btn-block ' + (cls || "") + '" id="' + id + '" style="margin-bottom:8px">' + K.icon(icon) + label + "</button>";

    const connected = !!S.handle;
    const body =
      '<div class="card" style="margin-bottom:12px"><div class="card-body" style="padding:12px 14px;display:flex;gap:10px;align-items:flex-start">' +
      '<span style="color:' + (S.state === "on" ? "var(--ok)" : S.state === "err" ? "var(--danger)" : "var(--warn)") + '">' + K.icon("db") + "</span>" +
      '<div><b style="font-size:13px">' + K.esc(statusText()) + "</b>" +
      '<div class="hint" style="margin-top:4px;line-height:1.9">فایل، همان دادهٔ رمزنگاری‌شده است؛ بدون رمز عبور خوانا نیست. ' +
      "می‌توانی در فلش یا فضای ابری نگهش داری.</div></div></div></div>" +
      (supported()
        ? btn("fd-new", "save", "ساخت فایل دادهٔ تازه", "btn-p") +
          btn("fd-open", "upload", "اتصال به فایل موجود", "") +
          (connected ? btn("fd-load", "download", "بارگذاری از همین فایل", "") + btn("fd-write", "refresh", "نوشتن فوری روی فایل", "") + btn("fd-off", "logout", "قطع اتصال", "btn-d") : "")
        : '<div class="badge b-warn" style="height:auto;padding:10px;line-height:1.9">این مرورگر از File System Access پشتیبانی نمی‌کند. از Chrome یا Edge استفاده کن.</div>') +
      '<p class="hint" style="margin-top:10px;line-height:1.95">' +
      "بدون فایل هم کاریار کار می‌کند؛ ولی با پاک‌شدن حافظهٔ مرورگر، داده‌ها می‌روند. با فایل، هر تغییر همان لحظه روی دیسک نوشته می‌شود.</p>";

    const m = K.modal({
      title: "فایل داده", icon: "db", wide: true, body: body,
      foot: '<div class="sp"></div><button class="btn" data-close>بستن</button>'
    });

    const on = (id, fn) => { const el = m.body.querySelector("#" + id); if (el) el.onclick = async () => { await fn(); m.close(); setTimeout(() => panel(), 150); }; };
    on("fd-new", attachNew);
    on("fd-open", attachExisting);
    on("fd-load", loadFromFile);
    on("fd-write", async () => { const ok = await writeNow(); K.toast(ok ? "روی فایل نوشته شد" : "نوشتن ناموفق بود", ok ? "ok" : "err"); });
    on("fd-off", detach);
    return m;
  }

  K.fileData = {
    supported: supported,
    init: init,
    write: writeNow,
    writeSoon: writeSoon,
    read: readFile,
    adopt: adopt,
    attachNew: attachNew,
    attachExisting: attachExisting,
    loadFromFile: loadFromFile,
    detach: detach,
    panel: panel,
    paint: paint,
    status: () => S.state,
    info: () => ({ state: S.state, name: S.name, lastWrite: S.lastWrite, error: S.error, hasHandle: !!S.handle })
  };

  /* هر ذخیره‌سازی → نوشتن در فایل */
  K.bus.on("saved", () => { if (S.handle && S.state !== "conflict") writeSoon(); });
})(window.K);
