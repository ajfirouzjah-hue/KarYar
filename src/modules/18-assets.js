/* ==========================================================================
   18 — Assets (fonts, plugins, textures) & Licenses
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const A = { tab: "lic", q: "" };

  const KINDS = ["فونت", "پلاگین", "قالب", "بافت", "براش", "صدا", "موسیقی", "اسپرایت", "مدل سه‌بعدی", "آیکون", "تصویر", "سایر"];

  K.pages.assets = {
    render: function (root) {
      const tabs = [["lic", "لایسنس و اشتراک", "key"], ["assets", "دارایی‌های کاری", "box"]];
      const lic = K.store.col("licenses");
      const expiring = lic.filter((l) => { const n = K.daysLeft(l.end); return n !== null && n <= 30; });
      const yearlyCost = K.sum(lic, (l) => l.price || 0);

      root.innerHTML = U.toolbar(
        '<div class="tabs" id="atabs">' + tabs.map((t) => '<button class="tab' + (A.tab === t[0] ? " on" : "") + '" data-t="' + t[0] + '">' + K.icon(t[2]) + " " + t[1] + "</button>").join("") + "</div>" +
        '<div class="sp"></div>' +
        '<div class="search-box"><span>' + K.icon("search") + '</span><input class="inp" id="aq" value="' + K.attr(A.q) + '" placeholder="جست‌وجو…"></div>' +
        (expiring.length ? '<span class="badge b-warn">' + K.icon("alert") + K.fa(expiring.length) + " نزدیک انقضا</span>" : "") +
        '<span class="chip b">' + K.icon("wallet") + "هزینه سالانه " + K.moneyShort(yearlyCost) + "</span>" +
        '<button class="btn btn-p" id="a-new">' + K.icon("plus") + (A.tab === "lic" ? "لایسنس جدید" : "دارایی جدید") + "</button>"
      ) + '<div id="abody"></div>';

      const body = root.querySelector("#abody");
      if (A.tab === "lic") licView(body); else assetView(body);

      root.querySelector("#atabs").addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (b) { A.tab = b.dataset.t; K.renderPage(); } });
      const q = root.querySelector("#aq");
      q.addEventListener("input", K.debounce(() => { A.q = q.value; K.renderPage(); setTimeout(() => { const n = K.$("#aq"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 10); }, 300));
      root.querySelector("#a-new").onclick = () => A.tab === "lic" ? K.assets.newLicense() : K.assets.newAsset();
    }
  };

  function licView(body) {
    let list = K.store.col("licenses").slice();
    if (A.q) list = list.filter((x) => JSON.stringify(x).toLowerCase().includes(A.q.toLowerCase()));
    list.sort((a, b) => (K.daysLeft(a.end) ?? 9999) - (K.daysLeft(b.end) ?? 9999));

    const expired = list.filter((l) => K.daysLeft(l.end) < 0);
    const soon = list.filter((l) => { const n = K.daysLeft(l.end); return n >= 0 && n <= 30; });
    const ok = list.filter((l) => K.daysLeft(l.end) > 30);

    body.innerHTML = '<div class="kpis" style="margin-bottom:14px">' +
      U.kpi({ label: "کل لایسنس‌ها", icon: "key", value: K.fa(list.length) }) +
      U.kpi({ label: "منقضی‌شده", icon: "alert", value: K.fa(expired.length), k: expired.length ? "k-danger" : "k-ok" }) +
      U.kpi({ label: "نزدیک انقضا (۳۰ روز)", icon: "clock", value: K.fa(soon.length), k: soon.length ? "k-warn" : "k-ok" }) +
      U.kpi({ label: "فعال", icon: "checkCircle", value: K.fa(ok.length), k: "k-ok" }) +
      "</div>" +
      '<div class="card">' + U.table([{ t: "نام" }, { t: "فروشنده" }, { t: "کلید" }, { t: "شروع" }, { t: "انقضا" }, { t: "مانده" }, { t: "هزینه", cls: "num" }, { t: "تمدید" }, { t: "" }],
        list.map((l) => {
          const n = K.daysLeft(l.end);
          return '<tr data-lic="' + l.id + '">' +
            U.td("<b>" + K.esc(l.name) + "</b>" + (l.note ? '<div class="row-s">' + K.esc(l.note) + "</div>" : "")) +
            U.td(K.esc(l.vendor || "—")) +
            U.td(l.key ? '<span style="direction:ltr;display:inline-block;font-family:ui-monospace,monospace;font-size:11.5px;cursor:pointer" data-copy="' + K.attr(l.key) + '">' + K.esc(l.key.replace(/.(?=.{4})/g, "•")) + " " + K.icon("copy") + "</span>" : '<span class="hint">—</span>') +
            U.td(l.start ? K.fmtJ(K.fromKey(l.start), "mid") : "—") +
            U.td(l.end ? K.fmtJ(K.fromKey(l.end), "mid") : "—") +
            U.td('<span class="badge ' + (n < 0 ? "b-dang" : n <= 30 ? "b-warn" : "b-ok") + '">' + (n < 0 ? K.fa(-n) + " روز گذشته" : K.fa(n) + " روز") + "</span>") +
            U.td(K.money(l.price), "num") +
            U.td(l.autoRenew ? '<span class="badge b-info">' + K.icon("repeat") + "خودکار</span>" : '<span class="hint">دستی</span>') +
            U.td('<button class="btn btn-g btn-ico btn-s" data-del="' + l.id + '">' + K.icon("trash") + "</button>") + "</tr>";
        }), { empty: "لایسنسی ثبت نشده", emptyIcon: "key" }) + "</div>";

    body.addEventListener("click", (e) => {
      const cp = e.target.closest("[data-copy]");
      if (cp) { e.stopPropagation(); K.copy(cp.dataset.copy); return; }
      const del = e.target.closest("[data-del]");
      if (del) { e.stopPropagation(); K.confirm({ body: "این لایسنس حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("licenses", del.dataset.del); K.renderPage(); } }); return; }
      const r = e.target.closest("[data-lic]"); if (r) K.assets.newLicense({ id: r.dataset.lic });
    });
  }

  function assetView(body) {
    let list = K.store.col("assets").slice();
    if (A.q) list = list.filter((x) => JSON.stringify(x).toLowerCase().includes(A.q.toLowerCase()));
    const byKind = K.groupBy(list, (x) => x.kind || "سایر");
    const kinds = Object.keys(byKind);
    body.innerHTML = '<div class="kpis" style="margin-bottom:14px">' +
      U.kpi({ label: "کل دارایی‌ها", icon: "box", value: K.fa(list.length) }) +
      U.kpi({ label: "دسته‌بندی‌ها", icon: "layers", value: K.fa(kinds.length), k: "k-info" }) +
      U.kpi({ label: "فونت‌ها", icon: "type", value: K.fa(list.filter((x) => x.kind === "فونت").length), k: "k-violet" }) +
      U.kpi({ label: "افزونه و قالب", icon: "code", value: K.fa(list.filter((x) => x.kind === "پلاگین" || x.kind === "قالب").length), k: "k-ok" }) +
      "</div>" +
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(276px,1fr));gap:13px">' +
      (list.length ? list.map((a) => '<div class="card pad" data-a="' + a.id + '" style="cursor:pointer">' +
        '<div style="display:flex;gap:10px;align-items:flex-start">' +
        '<span style="color:var(--brand);flex:none">' + K.icon(a.kind === "فونت" ? "type" : a.kind === "صدا" || a.kind === "موسیقی" ? "music" : a.kind === "اسپرایت" || a.kind === "تصویر" ? "image" : "box") + "</span>" +
        '<div style="flex:1;min-width:0"><b style="display:block">' + K.esc(a.name) + '</b><div class="hint">' + K.esc(a.kind || "سایر") + "</div></div>" +
        '<button class="btn btn-g btn-ico btn-s" data-del="' + a.id + '">' + K.icon("trash") + "</button></div>" +
        (a.license ? '<div style="margin-top:9px"><span class="tag">' + K.icon("key") + " " + K.esc(a.license) + "</span></div>" : "") +
        (a.path ? '<div class="hint" style="margin-top:6px;direction:ltr;text-align:start;overflow:hidden;text-overflow:ellipsis">' + K.esc(a.path) + "</div>" : "") +
        (a.note ? '<p class="hint" style="margin-top:6px">' + K.esc(a.note) + "</p>" : "") +
        "</div>").join("") : '<div class="card">' + U.empty("box", "دارایی‌ای ثبت نشده", "فونت‌ها، پلاگین‌ها، بافت‌ها و اسپرایت‌های خود را اینجا فهرست کنید.") + "</div>") +
      "</div>";
    body.addEventListener("click", (e) => {
      const del = e.target.closest("[data-del]");
      if (del) { e.stopPropagation(); K.confirm({ body: "این دارایی حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("assets", del.dataset.del); K.renderPage(); } }); return; }
      const r = e.target.closest("[data-a]"); if (r) K.assets.newAsset({ id: r.dataset.a });
    });
  }

  K.assets = K.assets || {};
  K.assets.newLicense = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("licenses", pre.id) : null;
    const l = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش لایسنس" : "لایسنس جدید", icon: "key", ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        U.field({ label: "نام نرم‌افزار / دارایی", req: true, control: '<input class="inp" data-name="name" value="' + K.attr(l.name || "") + '" placeholder="مثلاً: Adobe Creative Cloud" autofocus>' }) +
        U.field({ label: "فروشنده", control: '<input class="inp" data-name="vendor" value="' + K.attr(l.vendor || "") + '">' }) +
        '<div class="span2">' + U.field({ label: "کلید / سریال", control: '<input class="inp" data-name="key" value="' + K.attr(l.key || "") + '" style="direction:ltr;text-align:end" placeholder="XXXX-XXXX-XXXX">' }) + "</div>" +
        U.field({ label: "تعداد کاربر", control: '<input class="inp" data-name="seats" type="number" value="' + (l.seats || 1) + '" style="direction:ltr;text-align:end">' }) +
        U.field({ label: "هزینه (تومان)", control: '<input class="inp" data-name="price" type="number" value="' + (l.price || "") + '" style="direction:ltr;text-align:end">' }) +
        U.dateField({ id: "lc-s", label: "تاریخ شروع", value: l.start || "" }) +
        U.dateField({ id: "lc-e", label: "تاریخ انقضا", value: l.end || "" }) +
        '<div class="span2"><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="lc-auto"' + (l.autoRenew ? " checked" : "") + "><span>تمدید خودکار</span></label></div>" +
        '<div class="span2">' + U.field({ label: "یادداشت", control: '<textarea class="inp" data-name="note" style="min-height:60px">' + K.esc(l.note || "") + "</textarea>" }) + "</div>" +
        "</div>",
      after: (mm) => U.bindDates(mm.body),
      onSubmit: (fd) => {
        if (!fd.name) { K.toast("نام لازم است", "err"); return false; }
        fd.start = U.dateValue("lc-s"); fd.end = U.dateValue("lc-e");
        fd.autoRenew = K.$("#lc-auto").checked;
        if (edit) K.store.update("licenses", edit.id, fd); else K.store.insert("licenses", fd);
        K.toast("لایسنس ذخیره شد", "ok"); K.renderPage();
      }
    });
  };

  K.assets.newAsset = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("assets", pre.id) : null;
    const a = edit || pre;
    const m = U.formModal({
      title: edit ? "ویرایش دارایی" : "دارایی جدید", icon: "box", ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        U.field({ label: "نام دارایی", req: true, control: '<input class="inp" data-name="name" value="' + K.attr(a.name || "") + '" autofocus>' }) +
        U.field({ label: "نوع", control: U.select({ data: 'data-name="kind"', value: a.kind || "سایر", options: KINDS.map((k) => ({ v: k, t: k })) }) }) +
        U.field({ label: "لایسنس / اجازه‌نامه", control: '<input class="inp" data-name="license" value="' + K.attr(a.license || "") + '" placeholder="SIL OFL، تجاری، شخصی…">' }) +
        U.field({ label: "مسیر فایل", control: '<input class="inp" data-name="path" value="' + K.attr(a.path || "") + '" style="direction:ltr;text-align:end" placeholder="D:\\Assets\\...">' }) +
        '<div class="span2">' + U.field({ label: "یادداشت", control: '<textarea class="inp" data-name="note" style="min-height:70px">' + K.esc(a.note || "") + "</textarea>" }) + "</div>" +
        "</div>",
      onSubmit: (fd) => {
        if (!fd.name) { K.toast("نام لازم است", "err"); return false; }
        if (edit) K.store.update("assets", edit.id, fd); else K.store.insert("assets", fd);
        K.toast("دارایی ذخیره شد", "ok"); K.renderPage();
      }
    });
  };
})(window.K);
