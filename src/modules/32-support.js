/* ==========================================================================
   32 — Support (پشتیبانی پس از تحویل) ★6
   هر پروژه‌ی تحویل‌شده یک دوره‌ی پشتیبانی دارد؛ این ماژول پایان دوره را می‌شمارد،
   قبل از انقضا هشدار می‌دهد و تمدید را به درآمد تبدیل می‌کند.
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const DAY = 86400000;
  const DEFAULT_DAYS = 30;

  const num = (v) => { const n = Number(K.en(v)); return Number.isFinite(n) ? n : 0; };
  const faNum = (n, d) => K.fa(Number(n || 0).toFixed(d == null ? 0 : d));
  const addDays = (iso, n) => K.fmtG(new Date(K.fromKey(iso).getTime() + n * DAY));

  K.support = K.support || {};

  /* پروژه‌هایی که دوره‌ی پشتیبانی دارند یا تحویل شده‌اند */
  K.support.list = function () {
    return K.store.col("projects").filter((p) =>
      !!p.supportUntil || p.stage === "s7" || p.stage === "s8");
  };

  K.support.status = function (p) {
    if (!p.supportUntil) return { state: "none", days: null, cls: "b-mute", label: "تنظیم‌نشده", color: "var(--text-3)" };
    const n = K.daysLeft(p.supportUntil);
    if (n === null || !isFinite(n)) return { state: "none", days: null, cls: "b-mute", label: "تاریخ خراب", color: "var(--text-3)" };
    if (n < 0) return { state: "expired", days: n, cls: "b-dang", label: "منقضی", color: "var(--danger)" };
    if (n <= 14) return { state: "soon", days: n, cls: "b-warn", label: "در حال انقضا", color: "var(--warn)" };
    return { state: "active", days: n, cls: "b-ok", label: "فعال", color: "var(--ok)" };
  };

  /* تنظیم دوره: تاریخ تحویل + تعداد روز → تاریخ پایان */
  K.support.set = function (id, o) {
    const p = K.store.get("projects", id); if (!p) return null;
    o = o || {};
    const delivered = o.deliveredAt || p.deliveredAt || K.fmtG(K.today());
    const days = Math.max(0, Math.round(num(o.days)));
    const patch = { deliveredAt: delivered, supportDays: days, supportUntil: days ? addDays(delivered, days) : "" };
    if (o.price !== undefined) patch.supportPrice = Math.max(0, num(o.price));
    return K.store.update("projects", id, patch);
  };

  /* تمدید: از پایان فعلی (یا امروز اگر گذشته) به اضافه‌ی روزها */
  K.support.renew = function (id, days, price, opts) {
    const p = K.store.get("projects", id); if (!p) return null;
    opts = opts || {};
    const d = Math.max(0, Math.round(num(days)));
    if (!d) return null;
    const base = (p.supportUntil && K.daysLeft(p.supportUntil) > 0) ? p.supportUntil : K.fmtG(K.today());
    const until = addDays(base, d);
    const renewals = (p.renewals || []).concat([{ at: K.nowISO(), days: d, price: Math.max(0, num(price)) }]);
    const patch = { supportUntil: until, renewals: renewals };
    if (!p.deliveredAt) patch.deliveredAt = K.fmtG(K.today());
    K.store.update("projects", id, patch);

    /* درآمد پشتیبانی — مستقیم در مالی ثبت می‌شود */
    if (num(price) > 0 && opts.record !== false) {
      K.store.insert("transactions", {
        kind: "in", amount: Math.round(num(price)), date: K.fmtG(K.today()),
        cat: p.category || "", projectId: p.id,
        desc: "تمدید پشتیبانی — " + p.title, method: ""
      });
    }
    return until;
  };

  /* درآمد پشتیبانی در N روز گذشته */
  K.support.revenue = function (days) {
    const since = new Date(Date.now() - (days || 365) * DAY);
    let total = 0, count = 0;
    K.store.col("projects").forEach((p) => {
      (p.renewals || []).forEach((r) => {
        if (r.at && new Date(r.at) >= since) { total += num(r.price); count++; }
      });
    });
    return { total: total, count: count };
  };

  /* ------------------------------- dialog -------------------------------- */
  function editDialog(id, mode) {
    const p = K.store.get("projects", id); if (!p) return;
    const st = K.support.status(p);
    const isRenew = mode === "renew";
    const days = isRenew ? 30 : (p.supportDays || DEFAULT_DAYS);
    const price = isRenew ? (p.supportPrice || 0) : (p.supportPrice || 0);
    const delivered = p.deliveredAt || K.fmtG(K.today());

    const m = U.formModal({
      title: isRenew ? "تمدید پشتیبانی" : "تنظیم دورهٔ پشتیبانی",
      icon: "shield", ok: isRenew ? "تمدید کن" : "ذخیره",
      body:
        '<div class="hint" style="margin-bottom:12px">' + K.esc(p.title) +
        (p.supportUntil ? " — پایان فعلی: " + K.fmtJ(K.fromKey(p.supportUntil), "long") + " (" + K.esc(st.label) + ")" : "") + "</div>" +
        (isRenew ? "" : U.dateField({ id: "sp-date", label: "تاریخ تحویل", value: delivered })) +
        U.field({
          label: isRenew ? "چند روز تمدید شود؟" : "دورهٔ پشتیبانی (روز)",
          control: '<input class="inp" id="sp-days" type="number" min="0" step="5" value="' + days + '" style="direction:ltr;text-align:end">',
          hint: isRenew ? "از پایان فعلی (یا از امروز اگر گذشته باشد) اضافه می‌شود" : "۰ = بدون پشتیبانی"
        }) +
        U.field({
          label: "مبلغ تمدید (تومان)", hint: "اگر بیشتر از صفر باشد، به‌عنوان درآمد در مالی ثبت می‌شود",
          control: '<input class="inp" id="sp-price" type="number" min="0" step="100000" value="' + price + '" style="direction:ltr;text-align:end">'
        }) +
        (isRenew && (p.renewals || []).length
          ? '<p class="hint">تا حالا ' + faNum(p.renewals.length) + " بار تمدید شده — جمع " + K.money(K.sum(p.renewals, (r) => r.price)) + "</p>"
          : ""),
      onSubmit: () => {
        const d = num(K.$("#sp-days").value);
        const pr = num(K.$("#sp-price").value);
        if (isRenew) K.support.renew(id, d, pr);
        else K.support.set(id, { deliveredAt: U.dateValue("sp-date"), days: d, price: pr });
        K.toast(isRenew ? "پشتیبانی تمدید شد" : "دورهٔ پشتیبانی ذخیره شد", "ok");
        K.renderPage();
      }
    });
    return m;
  }
  K.support.edit = editDialog;

  /* -------------------------------- page --------------------------------- */
  const S = { filter: "all", q: "" };

  K.pages.support = {
    render: function (root) {
      const all = K.support.list().map((p) => ({ p: p, st: K.support.status(p) }));

      const counts = { all: all.length, active: 0, soon: 0, expired: 0, none: 0 };
      all.forEach((x) => { counts[x.st.state] = (counts[x.st.state] || 0) + 1; });

      const rev = K.support.revenue(365);
      const delivered = all.filter((x) => x.p.deliveredAt).length;
      const untended = all.filter((x) => !x.p.supportUntil).length;

      let items = all.slice();
      if (S.filter !== "all") items = items.filter((x) => x.st.state === S.filter);
      if (S.q) {
        const q = S.q.toLowerCase();
        items = items.filter((x) => {
          const c = x.p.clientId ? K.store.contact(x.p.clientId) : null;
          return ((x.p.title || "") + " " + (c ? c.name : "")).toLowerCase().indexOf(q) >= 0;
        });
      }
      /* نزدیک‌ترین به انقضا اول؛ منقضی‌ها قبل از همه */
      items.sort((a, b) => {
        const rank = (s) => s.state === "expired" ? 0 : s.state === "soon" ? 1 : s.state === "active" ? 2 : 3;
        const d = rank(a.st) - rank(b.st);
        if (d) return d;
        return (a.st.days === null ? 9999 : a.st.days) - (b.st.days === null ? 9999 : b.st.days);
      });

      const chip = (key, label, n) =>
        '<button class="chip' + (S.filter === key ? " b" : "") + '" data-sf="' + key + '">' +
        K.esc(label) + " (" + K.fa(n) + ")</button>";

      const bar = U.toolbar(
        '<div class="search-box"><span>' + K.icon("search") + '</span><input class="inp" id="sp-q" value="' + K.attr(S.q) + '" placeholder="جست‌وجوی پروژه یا مشتری…"></div>' +
        '<div class="sp"></div>' +
        '<button class="btn btn-s btn-g" id="sp-bulk">' + K.icon("wand") + "فعال‌سازی برای تحویل‌شده‌ها</button>" +
        '<button class="btn btn-p" id="sp-help">' + K.icon("info") + "پشتیبانی چیست؟</button>"
      );

      const kpis = '<div class="kpis" style="margin-bottom:14px">' +
        U.kpi({ label: "در پشتیبانی", icon: "shield", value: K.fa(counts.active || 0), k: "k-ok", foot: '<span class="hint">' + K.fa(delivered) + " پروژه تحویل‌شده</span>" }) +
        U.kpi({ label: "تا ۱۴ روز آینده", icon: "alert", value: K.fa(counts.soon || 0), k: counts.soon ? "k-warn" : "", foot: '<span class="hint">وقت تمدید است</span>' }) +
        U.kpi({ label: "منقضی‌شده", icon: "clock", value: K.fa(counts.expired || 0), k: counts.expired ? "k-danger" : "", foot: '<span class="hint">درآمد پنهان اینجاست</span>' }) +
        U.kpi({ label: "درآمد پشتیبانی (سال)", icon: "wallet", value: K.moneyShort(rev.total), k: "k-violet", foot: '<span class="hint">' + K.fa(rev.count) + " تمدید</span>" }) +
        "</div>";

      const filters = '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:13px">' +
        chip("all", "همه", counts.all) + chip("active", "فعال", counts.active || 0) +
        chip("soon", "در حال انقضا", counts.soon || 0) + chip("expired", "منقضی", counts.expired || 0) +
        chip("none", "تنظیم‌نشده", counts.none || 0) + "</div>";

      const rows = items.map((x) => {
        const p = x.p, st = x.st;
        const c = p.clientId ? K.store.contact(p.clientId) : null;
        const renewals = (p.renewals || []).length;
        return '<div class="row" data-sp="' + p.id + '">' +
          '<i class="dot" style="background:' + st.color + '"></i>' +
          '<div class="row-main">' +
          '<div class="row-t">' + K.esc(p.title) + "</div>" +
          '<div class="row-s">' +
          (c ? "<span>" + K.esc(c.name) + "</span>" : '<span class="hint">بدون مشتری</span>') +
          (p.deliveredAt ? "<span>تحویل " + K.fmtJ(K.fromKey(p.deliveredAt), "md") + "</span>" : "") +
          (p.supportUntil ? "<span>تا " + K.fmtJ(K.fromKey(p.supportUntil), "md") + "</span>" : "") +
          (renewals ? "<span>" + K.fa(renewals) + " تمدید</span>" : "") +
          "</div></div>" +
          '<span class="badge ' + st.cls + '">' +
          (st.days === null ? K.esc(st.label) : st.state === "expired" ? faNum(-st.days) + " روز گذشته" : faNum(st.days) + " روز") +
          "</span>" +
          '<button class="btn btn-s btn-g btn-ico" data-sp-edit="' + p.id + '" title="تنظیم">' + K.icon("sliders") + "</button>" +
          '<button class="btn btn-s btn-p" data-sp-renew="' + p.id + '">' + K.icon("refresh") + "تمدید</button>" +
          "</div>";
      }).join("");

      root.innerHTML = bar + kpis + filters +
        (items.length
          ? '<div class="card"><div class="card-body" style="padding:0">' + rows + "</div></div>"
          : '<div class="card">' + U.empty("shield", "چیزی با این فیلتر نیست",
              untended ? "چند پروژه هنوز دورهٔ پشتیبانی ندارند — با دکمهٔ «فعال‌سازی» شروع کن." : "پروژه‌ای در این وضعیت نیست.") + "</div>") +
        '<div class="card" style="margin-top:14px"><div class="card-body" style="padding:11px 14px;display:flex;gap:9px;align-items:center">' +
        '<span style="color:var(--info)">' + K.icon("info") + "</span>" +
        '<span class="hint">پشتیبانی رایگان فقط برای رفع ایراد است، نه کار جدید. وقتی دوره تمام شد، تمدید را با مبلغ مشخص پیشنهاد بده — همین‌جا ثبتش کن تا در مالی بیاید.</span>' +
        "</div></div>";

      const q = root.querySelector("#sp-q");
      if (q) q.addEventListener("input", K.debounce(() => { S.q = q.value; K.renderPage(); }, 300));
      root.querySelectorAll("[data-sf]").forEach((b) => { b.onclick = () => { S.filter = b.dataset.sf; K.renderPage(); }; });

      const bulk = root.querySelector("#sp-bulk");
      if (bulk) bulk.onclick = () => {
        const targets = K.support.list().filter((p) => !p.supportUntil);
        if (!targets.length) { K.toast("همهٔ پروژه‌های تحویل‌شده دوره دارند", "info"); return; }
        K.confirm({
          title: "فعال‌سازی دورهٔ پشتیبانی",
          body: "برای " + K.fa(targets.length) + " پروژه‌ی بدون دوره، " + K.fa(DEFAULT_DAYS) + " روز پشتیبانی از امروز ثبت می‌شود. بعداً می‌توانی هر کدام را دستی عوض کنی.",
          ok: "فعال کن"
        }).then((y) => {
          if (!y) return;
          targets.forEach((p) => K.support.set(p.id, { deliveredAt: p.deliveredAt || K.fmtG(K.today()), days: DEFAULT_DAYS, price: p.supportPrice || 0 }));
          K.toast(K.fa(targets.length) + " پروژه فعال شد", "ok");
          K.renderPage();
        });
      };

      const help = root.querySelector("#sp-help");
      if (help) help.onclick = () => K.modal({
        title: "دورهٔ پشتیبانی چطور کار می‌کند؟", icon: "info",
        body: '<div style="line-height:2.1;font-size:13px">' +
          "<p>هر پروژه‌ای که تحویل می‌دهی، یک دورهٔ پشتیبانی دارد (پیش‌فرض ۳۰ روز).</p>" +
          "<p><b>وضعیت‌ها:</b> فعال (بیش از ۱۴ روز) · در حال انقضا (۱۴ روز یا کمتر) · منقضی.</p>" +
          "<p><b>تمدید:</b> روز اضافه می‌کند و اگر مبلغ بگذاری، همان لحظه به‌عنوان درآمد در بخش مالی ثبت می‌شود — " +
          "این همان درآمد پنهانی است که معمولاً گم می‌شود.</p>" +
          "<p><b>پیشنهاد:</b> برای پروژه‌های کوچک ۳۰ روز، برای برندینگ ۹۰ روز، برای سایت ۶ ماه بگذار.</p>" +
          "</div>",
        foot: '<div class="sp"></div><button class="btn" data-close>فهمیدم</button>'
      });

      root.addEventListener("click", (e) => {
        const ed = e.target.closest("[data-sp-edit]");
        if (ed) { e.stopPropagation(); editDialog(ed.dataset.spEdit, "edit"); return; }
        const rn = e.target.closest("[data-sp-renew]");
        if (rn) { e.stopPropagation(); editDialog(rn.dataset.spRenew, "renew"); return; }
        const row = e.target.closest("[data-sp]");
        if (row) { K.go("projects"); setTimeout(() => K.projects.open(row.dataset.sp), 110); }
      });
    }
  };
})(window.K);
