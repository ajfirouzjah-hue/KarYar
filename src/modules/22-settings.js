/* ==========================================================================
   22 — Settings: profile, security, backup, data, appearance
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const S = { tab: "profile" };

  const SHORTCUTS = [
    ["Ctrl + K", "جست‌وجوی سراسری / پالت فرمان"],
    ["Ctrl + S", "ذخیرهٔ فوری"],
    ["Ctrl + N", "پروژهٔ جدید"],
    ["Alt + ۱", "داشبورد"], ["Alt + ۲", "پروژه‌ها"], ["Alt + ۳", "کارها"], ["Alt + ۴", "تقویم"],
    ["Alt + ۵", "مشتریان"], ["Alt + ۶", "مالی"], ["Alt + ۷", "استودیوی بازی"],
    ["Alt + L", "قفل کردن برنامه"],
    ["Ctrl + +/−", "بزرگ/کوچک کردن متن"],
    ["Ctrl + ۰", "بازگشت اندازهٔ متن به عادی"],
    ["Esc", "بستن پنجره / پالت"],
    ["Enter", "ثبت سریع در کادرهای سریع"]
  ];

  K.pages.settings = {
    render: function (root) {
      const tabs = [["profile", "پروفایل و برند", "userPlus"], ["security", "امنیت", "shield"], ["users", "کاربران", "users"], ["backup", "پشتیبان‌گیری", "db"], ["sync", "همگام‌سازی ابری", "cloud"], ["appearance", "ظاهر و دسترسی", "sliders"], ["taxonomy", "دسته‌بندی و برچسب", "tag"], ["data", "داده‌ها", "layers"], ["about", "درباره", "info"]];
      root.innerHTML = '<div class="tabs" style="margin-bottom:14px" id="stabs">' +
        tabs.map((t) => '<button class="tab' + (S.tab === t[0] ? " on" : "") + '" data-t="' + t[0] + '">' + K.icon(t[2]) + " " + t[1] + "</button>").join("") +
        "</div><div id='sbody'></div>";
      const body = root.querySelector("#sbody");
      ({ profile: tabProfile, security: tabSecurity, users: tabUsers, backup: tabBackup, sync: tabSync, appearance: tabAppearance, taxonomy: tabTaxonomy, data: tabData, about: tabAbout })[S.tab](body);
      root.querySelector("#stabs").addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (b) { S.tab = b.dataset.t; K.renderPage(); } });
    }
  };

  /* -------------------------------- users -------------------------------- */
  function tabUsers(body) {
    const reg = K.store.registry();
    const activeId = K.store.activeId();
    const row = (p) => {
      const isActive = p.id === activeId;
      const created = p.created ? K.fmtJ(new Date(p.created), "md") : "—";
      return '<div class="row">' +
        '<i style="width:26px;height:26px;border-radius:8px;flex:none;display:inline-block;background:' + K.attr(p.color || "#4f46e5") + '"></i>' +
        '<div class="row-main"><div class="row-t">' + K.esc(p.name) +
        (isActive ? ' <span class="badge b-ok">همین حالا</span>' : "") + "</div>" +
        '<div class="row-s">ساخته‌شده ' + K.esc(created) + "</div></div>" +
        (isActive ? "" : '<button class="btn btn-s btn-g" data-u-sw="' + p.id + '">' + K.icon("logout") + "ورود</button>") +
        '<button class="btn btn-s btn-g btn-ico" data-u-ren="' + p.id + '" title="تغییر نام">' + K.icon("edit") + "</button>" +
        (reg.list.length > 1 ? '<button class="btn btn-s btn-g btn-ico btn-d" data-u-del="' + p.id + '" title="حذف کاربر">' + K.icon("trash") + "</button>" : "") +
        "</div>";
    };

    body.innerHTML = U.card({
      title: "کاربران این دستگاه", icon: "users",
      actions: '<span class="chip b">' + K.fa(reg.list.length) + " کاربر</span>",
      body: '<div style="margin-bottom:12px">' + reg.list.map(row).join("") + "</div>" +
        '<button class="btn btn-p" id="u-add">' + K.icon("plus") + "افزودن کاربر</button>"
    }) +
      '<div class="card" style="margin-top:14px"><div class="card-body" style="padding:12px 14px;display:flex;gap:9px">' +
      '<span style="color:var(--info)">' + K.icon("info") + "</span>" +
      '<div class="hint" style="line-height:1.95">هر کاربر <b>رمز و دادهٔ جدا</b> دارد و هیچ‌کس دادهٔ دیگری را نمی‌بیند. ' +
      "حذف کاربر، فقط دادهٔ همان کاربر را از این مرورگر پاک می‌کند؛ اگر برای او «فایل داده» وصل کرده بودی، آن فایل روی دیسک می‌ماند.</div></div></div>";

    body.querySelector("#u-add").onclick = () => addUserModal();

    body.addEventListener("click", async (e) => {
      const sw = e.target.closest("[data-u-sw]");
      if (sw) { K.switchUser(sw.dataset.uSw); return; }

      const ren = e.target.closest("[data-u-ren]");
      if (ren) {
        const p = reg.list.find((x) => x.id === ren.dataset.uRen);
        const m = K.modal({
          title: "تغییر نام کاربر", icon: "edit", slim: true,
          body: '<input class="inp" id="rn" value="' + K.attr(p.name) + '">',
          foot: '<button class="btn" data-close>انصراف</button><div class="sp"></div><button class="btn btn-p" id="rn-ok">ذخیره</button>'
        });
        m.foot.querySelector("#rn-ok").onclick = () => {
          K.store.renameProfile(p.id, m.body.querySelector("#rn").value);
          m.close(); K.renderPage();
        };
        return;
      }

      const del = e.target.closest("[data-u-del]");
      if (del) {
        const p = reg.list.find((x) => x.id === del.dataset.uDel);
        const yes = await K.confirm({
          title: "حذف کاربر",
          body: "کاربر «" + p.name + "» و همهٔ داده‌های رمزشده‌اش از این مرورگر پاک می‌شود. این کار قابل بازگشت نیست. اگر فایل دادهٔ او روی دیسک است، آن دست‌نخورده می‌ماند.",
          danger: true, ok: "حذف کن"
        });
        if (!yes) return;
        const r = K.store.deleteProfile(p.id);
        if (!r.ok) { K.toast("آخرین کاربر را نمی‌شود حذف کرد", "err"); return; }
        K.toast("کاربر حذف شد", "ok");
        if (r.active !== K.store.activeId()) { K.store.lock(); K.lockScreen(); return; }
        K.renderPage();
      }
    });
  }

  function addUserModal() {
    const m = K.modal({
      title: "افزودن کاربر", icon: "users", slim: true,
      body: '<p class="hint" style="margin-bottom:10px">برای این کاربر یک رمز جدا بگذار. بعد از ساخت، یک کد بازیابی هم می‌گیری.</p>' +
        '<input class="inp" id="nu-name" placeholder="نام کاربر (مثلاً: همکار)" style="margin-bottom:8px">' +
        '<input class="inp" id="nu-p1" type="password" placeholder="رمز عبور" style="margin-bottom:8px" autocomplete="new-password">' +
        '<input class="inp" id="nu-p2" type="password" placeholder="تکرار رمز" autocomplete="new-password">' +
        '<div id="nu-err" class="badge b-dang" style="display:none;margin-top:10px;height:auto;padding:7px 10px"></div>',
      foot: '<button class="btn" data-close>انصراف</button><div class="sp"></div><button class="btn btn-p" id="nu-ok">بساز</button>'
    });
    const err = (t) => { const el = m.body.querySelector("#nu-err"); el.style.display = "flex"; el.textContent = t; };
    m.foot.querySelector("#nu-ok").onclick = async () => {
      const name = m.body.querySelector("#nu-name").value.trim();
      const a = m.body.querySelector("#nu-p1").value, b = m.body.querySelector("#nu-p2").value;
      if (a.length < 8) return err("رمز باید حداقل ۸ کاراکتر باشد");
      if (a !== b) return err("دو رمز یکسان نیستند");
      const btn = m.foot.querySelector("#nu-ok");
      btn.disabled = true; btn.textContent = "در حال ساخت…";
      try {
        const res = await K.store.addProfile(name, a);
        m.close();
        K.toast("کاربر «" + res.profile.name + "» ساخته شد", "ok");
        K.renderPage();
        setTimeout(() => K.showCodeOnce(res.code), 350);
      } catch (e) {
        btn.disabled = false; btn.textContent = "بساز";
        err("خطا: " + e.message);
      }
    };
  }

  function tabProfile(body) {
    const p = K.store.profile();
    body.innerHTML = '<div class="grid2">' +
      U.card({
        title: "اطلاعات شخصی", icon: "userPlus",
        body: '<div class="grid2">' +
          U.field({ label: "نام و نام خانوادگی", control: '<input class="inp" id="pf-name" value="' + K.attr(p.name || "") + '">' }) +
          U.field({ label: "عنوان شغلی", control: '<input class="inp" id="pf-title" value="' + K.attr(p.title || "") + '">' }) +
          U.field({ label: "نام برند / استودیو", control: '<input class="inp" id="pf-brand" value="' + K.attr(p.brand || "") + '">' }) +
          U.field({ label: "شهر", control: '<input class="inp" id="pf-city" value="' + K.attr(p.city || "") + '">' }) +
          U.field({ label: "تلفن", control: '<input class="inp" id="pf-phone" value="' + K.attr(p.phone || "") + '" style="direction:ltr;text-align:end">' }) +
          U.field({ label: "ایمیل", control: '<input class="inp" id="pf-email" value="' + K.attr(p.email || "") + '" style="direction:ltr;text-align:end">' }) +
          U.field({ label: "وب‌سایت", control: '<input class="inp" id="pf-web" value="' + K.attr(p.website || "") + '" style="direction:ltr;text-align:end">' }) +
          U.field({ label: "نرخ ساعتی (تومان)", control: '<input class="inp" id="pf-rate" type="number" value="' + (p.hourlyRate || "") + '" style="direction:ltr;text-align:end">' }) +
          '<div class="span2">' + U.field({ label: "معرفی کوتاه (در فاکتورها نمایش داده می‌شود)", control: '<textarea class="inp" id="pf-bio" style="min-height:80px">' + K.esc(p.bio || "") + "</textarea>" }) + "</div>" +
          '<div class="span2"><button class="btn btn-p" id="pf-save">' + K.icon("save") + "ذخیرهٔ اطلاعات</button></div>" +
          "</div>"
      }) +
      U.card({
        title: "نمای فاکتور شما", icon: "file",
        body: '<div class="inv-doc" style="background:var(--surface-2);color:var(--text);padding:20px;border-radius:12px">' +
          '<div style="display:flex;align-items:center;gap:11px">' +
          '<div class="side-mark" style="width:44px;height:44px;font-size:20px">' + K.esc((p.brand || p.name || "ک").slice(0, 1)) + "</div>" +
          "<div><b>" + K.esc(p.brand || p.name || "نام برند شما") + "</b>" +
          '<div class="hint">' + K.esc(p.title || "عنوان شغلی") + "</div>" +
          '<div class="hint" style="direction:ltr;text-align:start">' + K.esc(p.phone || "") + (p.email ? " — " + K.esc(p.email) : "") + "</div></div></div>" +
          (p.bio ? '<p style="font-size:12.5px;margin-top:11px;line-height:2;color:var(--text-2)">' + K.esc(p.bio) + "</p>" : "") +
          "</div>"
      }) +
      "</div>";
    body.querySelector("#pf-save").onclick = () => {
      Object.assign(K.store.data.profile, {
        name: K.$("#pf-name").value.trim(), title: K.$("#pf-title").value.trim(), brand: K.$("#pf-brand").value.trim(),
        city: K.$("#pf-city").value.trim(), phone: K.$("#pf-phone").value.trim(), email: K.$("#pf-email").value.trim(),
        website: K.$("#pf-web").value.trim(), hourlyRate: Number(K.$("#pf-rate").value) || 0, bio: K.$("#pf-bio").value.trim()
      });
      K.store.touch(); K.renderNav(); K.renderPage(); K.toast("اطلاعات ذخیره شد", "ok");
    };
  }

  function tabSecurity(body) {
    const vault = K.store.vaultMeta() || {};
    const st = K.store.storageInfo();
    body.innerHTML = '<div class="grid2">' +
      U.card({
        title: "وضعیت امنیت", icon: "shield",
        body: '<div class="row" style="cursor:default"><span style="color:var(--ok)">' + K.icon("checkCircle") + '</span><div class="row-main"><div class="row-s">الگوریتم رمزنگاری</div><div class="row-t">AES-256-GCM با کلید مشتق‌شده از PBKDF2-SHA256</div></div></div>' +
          '<div class="row" style="cursor:default"><span style="color:var(--ok)">' + K.icon("checkCircle") + '</span><div class="row-main"><div class="row-s">تعداد تکرار مشتق‌سازی کلید</div><div class="row-t">' + K.fa((vault.iter || 310000).toLocaleString("en-US")) + " تکرار</div></div></div>" +
          '<div class="row" style="cursor:default"><span style="color:var(--ok)">' + K.icon("checkCircle") + '</span><div class="row-main"><div class="row-s">ذخیره‌سازی</div><div class="row-t">کاملاً محلی — ' + K.fa(st.kb) + " کیلوبایت روی همین دستگاه</div></div></div>" +
          '<div class="row" style="cursor:default"><span style="color:var(--ok)">' + K.icon("checkCircle") + '</span><div class="row-main"><div class="row-s">ارسال به اینترنت</div><div class="row-t">هیچ‌گونه</div></div></div>' +
          '<div class="row" style="cursor:default"><span style="color:var(--ok)">' + K.icon("checkCircle") + '</span><div class="row-main"><div class="row-s">آخرین ذخیره‌سازی</div><div class="row-t">' + (K.store.lastSave ? K.fmtT(new Date(K.store.lastSave)) : "—") + "</div></div></div>"
      }) +
      U.card({
        title: "تغییر رمز عبور", icon: "key",
        body: '<div class="field" style="margin-bottom:10px"><label>رمز فعلی</label><input type="password" class="inp" id="sc-old" autocomplete="current-password"></div>' +
          '<div class="field" style="margin-bottom:10px"><label>رمز جدید</label><input type="password" class="inp" id="sc-new" autocomplete="new-password"></div>' +
          '<div class="field" style="margin-bottom:12px"><label>تکرار رمز جدید</label><input type="password" class="inp" id="sc-new2" autocomplete="new-password"></div>' +
          '<div class="prog" style="margin-bottom:10px"><i id="sc-bar" style="width:0"></i></div>' +
          '<button class="btn btn-p btn-block" id="sc-go">' + K.icon("save") + "تغییر رمز عبور</button>" +
          '<p class="hint" style="margin-top:9px">پس از تغییر رمز، تمام فایل‌های پشتیبان قدیمی همچنان با رمز قبلی خود باز می‌شوند.</p>'
      }) +
      "</div>" +
      '<div style="margin-top:14px" class="grid2">' +
      U.card({
        title: "کد بازیابی اضطراری", icon: "alert",
        body: '<p class="hint" style="line-height:2;margin-bottom:11px">اگر رمز عبور را فراموش کنید، تنها راه دسترسی به داده‌ها این کد است. کد فعلی را جای امنی نگه داشته‌اید؟</p>' +
          '<button class="btn btn-block" id="sc-regen">' + K.icon("refresh") + "ساخت کد بازیابی جدید</button>"
      }) +
      U.card({
        title: "قفل خودکار", icon: "lock",
        body: U.field({
          label: "قفل شدن پس از بی‌فعالیتی", control: U.select({
            id: "sc-lock", value: String(K.store.settings().lockMinutes),
            options: [{ v: "0", t: "هرگز" }, { v: "1", t: "۱ دقیقه" }, { v: "5", t: "۵ دقیقه" }, { v: "15", t: "۱۵ دقیقه" }, { v: "30", t: "۳۰ دقیقه" }, { v: "60", t: "۱ ساعت" }]
          })
        }) + '<button class="btn btn-block" id="sc-lockgo" style="margin-top:12px">' + K.icon("lock") + "قفل کردن همین حالا</button>"
      }) +
      "</div>";

    const np = body.querySelector("#sc-new");
    np.addEventListener("input", () => {
      const s = K.crypto.strength(np.value);
      const b = body.querySelector("#sc-bar");
      b.style.width = s.pct + "%"; b.style.background = s.color;
    });
    body.querySelector("#sc-go").onclick = async () => {
      const o = body.querySelector("#sc-old").value, n = body.querySelector("#sc-new").value, n2 = body.querySelector("#sc-new2").value;
      if (n.length < 6) return K.toast("رمز جدید حداقل ۶ کاراکتر", "err");
      if (n !== n2) return K.toast("تکرار رمز مطابقت ندارد", "err");
      try { await K.store.changePassword(o, n); K.toast("رمز عبور تغییر کرد", "ok"); }
      catch (e) { K.toast(e.message === "bad-password" ? "رمز فعلی نادرست است" : "خطا: " + e.message, "err"); }
    };
    body.querySelector("#sc-regen").onclick = async () => {
      if (!await K.confirm({ body: "کد بازیابی جدید ساخته شود؟ کد قبلی دیگر کار نخواهد کرد.", danger: true, ok: "ساخت کد جدید" })) return;
      const code = await K.store.regenerateRecovery();
      const m = K.modal({
        title: "کد بازیابی جدید", icon: "key", slim: true,
        body: '<p class="hint" style="margin-bottom:10px">این کد فقط یک‌بار نمایش داده می‌شود. همین حالا آن را ذخیره کنید.</p>' +
          '<div style="direction:ltr;text-align:center;font-size:17px;font-weight:700;letter-spacing:.12em;padding:16px;border-radius:12px;background:var(--surface-2);border:1px dashed var(--brand);font-family:ui-monospace,monospace" id="rc">' + K.esc(code) + "</div>",
        foot: '<button class="btn" id="rc-cp">' + K.icon("copy") + "کپی</button><button class='btn' id='rc-dl'>" + K.icon("download") + "ذخیره در فایل</button><div class='sp'></div><button class='btn btn-p' data-close>متوجه شدم</button>"
      });
      m.foot.querySelector("#rc-cp").onclick = () => K.copy(code);
      m.foot.querySelector("#rc-dl").onclick = () => K.dl("karyar-recovery-code.txt", "کاریار — کد بازیابی اضطراری\n\n" + code + "\n\nتاریخ: " + K.fmtJ(new Date(), "long") + "\n", "text/plain;charset=utf-8");
    };
    body.querySelector("#sc-lock").onchange = (e) => { K.store.setSetting("lockMinutes", Number(e.target.value)); K.toast("ذخیره شد", "ok"); };
    body.querySelector("#sc-lockgo").onclick = () => K.lockNow();
  }

  function tabBackup(body) {
    const snaps = K.store.snapList();
    const st = K.store.storageInfo();
    body.innerHTML = '<div class="grid2">' +
      U.card({
        title: "پشتیبان‌گیری رمزنگاری‌شده", icon: "download",
        body: '<p class="hint" style="line-height:2;margin-bottom:12px">یک فایل مستقل با رمز دلخواه بسازید. این فایل را می‌توانید روی درایو، فلش یا فضای ابری خود نگه دارید. برای بازیابی، هم رمز فایل و هم خود فایل لازم است.</p>' +
          '<div class="field" style="margin-bottom:9px"><label>رمز فایل پشتیبان</label><input type="password" class="inp" id="bk-pw" autocomplete="new-password"></div>' +
          '<div class="field" style="margin-bottom:12px"><label>تکرار رمز</label><input type="password" class="inp" id="bk-pw2" autocomplete="new-password"></div>' +
          '<button class="btn btn-p btn-block" id="bk-go">' + K.icon("save") + "ساخت فایل پشتیبان</button>" +
          '<div style="display:flex;gap:8px;margin-top:9px">' +
          '<button class="btn btn-s" id="bk-plain" style="flex:1">' + K.icon("file") + "خروجی JSON خوانا</button>" +
          '<button class="btn btn-s" id="bk-open" style="flex:1">' + K.icon("upload") + "بازیابی از فایل</button></div>" +
          '<button class="btn btn-s btn-block" id="bk-transfer" style="margin-top:8px">' + K.icon("refresh") + "انتقال داده بین دستگاه‌ها (ویندوز / وب / اندروید)</button>" +
          '<div class="badge b-warn" style="margin-top:12px;height:auto;padding:9px 11px;line-height:1.9">' + K.icon("alert") + "<span>هر چند وقت یک‌بار پشتیبان بگیرید — به‌ویژه پیش از تغییرات بزرگ.</span></div>"
      }) +
      U.card({
        title: "وضعیت ذخیره‌سازی", icon: "db",
        body: '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">حجم کل داده‌ها</div><div class="row-t">' + K.fa(st.kb) + " کیلوبایت</div></div></div>" +
          '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">نسخه‌های خودکار نگه‌داشته‌شده</div><div class="row-t">' + K.fa(snaps.length) + " نسخه</div></div></div>" +
          '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">آخرین تغییر</div><div class="row-t">' + K.ago(K.store.data.meta.updated) + "</div></div></div>" +
          '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">تعداد بازبینی‌ها</div><div class="row-t">' + K.fa(K.store.data.meta.rev || 0) + "</div></div></div>" +
          '<div class="row" style="cursor:default"><div class="row-main"><div class="row-s">فشرده‌سازی/بهینه‌سازی</div><div class="row-t"><button class="btn btn-s" id="bk-snap">' + K.icon("camera" in K.ICONS ? "camera" : "save") + "گرفتن نسخهٔ فوری</button></div></div></div>"
      }) +
      "</div>" +
      '<div style="margin-top:14px">' + U.card({
        title: "نسخه‌های خودکار داخلی", icon: "clock",
        actions: '<span class="hint">حداکثر ' + K.fa(K.store.settings().snapKeep || 8) + " نسخه</span>",
        body: snaps.length ? snaps.map((s) => '<div class="row" data-key="' + s.key + '"><span style="color:var(--text-3)">' + K.icon("clock") + "</span>" +
          '<div class="row-main"><div class="row-t">' + K.esc(s.label) + '</div><div class="row-s">' + K.fmtJ(new Date(s.at), "long") + " — " + K.fmtT(new Date(s.at)) + " — " + K.fa((s.size / 1024).toFixed(0)) + " کیلوبایت</div></div>" +
          '<button class="btn btn-s" data-restore="' + s.key + '">بازیابی</button><button class="btn btn-s btn-d" data-del="' + s.key + '">' + K.icon("trash") + "</button></div>").join("")
          : U.empty("clock", "نسخه‌ای ثبت نشده", "به‌صورت خودکار پیش از عملیات مهم نسخه گرفته می‌شود.")
      }) + "</div>";

    body.querySelector("#bk-go").onclick = async () => {
      const a = body.querySelector("#bk-pw").value, b = body.querySelector("#bk-pw2").value;
      if (a.length < 6) return K.toast("رمز فایل حداقل ۶ کاراکتر", "err");
      if (a !== b) return K.toast("تکرار رمز مطابقت ندارد", "err");
      const txt = await K.store.exportEncrypted(a);
      K.dl("karyar-backup-" + K.fmtG(new Date()) + ".karyar", txt);
      K.toast("فایل پشتیبان ساخته شد", "ok");
    };
    body.querySelector("#bk-plain").onclick = async () => {
      if (await K.confirm({ body: "خروجی JSON خوانا همهٔ اطلاعات را بدون رمز ذخیره می‌کند و برای انتقال بین دستگاه‌ها و نسخه‌ها مناسب است. ادامه می‌دهید؟", danger: true, ok: "خروجی بگیر" }))
        { if (K.transfer) K.transfer.exportPlain(); else { K.dl("karyar-plain-" + K.fmtG(new Date()) + ".json", JSON.stringify(K.store.data, null, 1)); K.toast("خروجی ساخته شد", "ok"); } }
    };
    body.querySelector("#bk-transfer").onclick = () => { if (K.transfer) K.transfer.panel(); else K.toast("ماژول انتقال داده موجود نیست", "err"); };
    body.querySelector("#bk-open").onclick = () => K.backupDialog();
    body.querySelector("#bk-snap").onclick = async () => { await K.store.snapshot("دستی"); K.toast("نسخه گرفته شد", "ok"); K.renderPage(); };
    body.addEventListener("click", async (e) => {
      const r = e.target.closest("[data-restore]");
      if (r) { if (await K.confirm({ body: "وضعیت فعلی با این نسخه جایگزین شود؟", danger: true, ok: "بازیابی" })) { await K.store.restoreSnap(r.dataset.restore); K.toast("بازیابی شد", "ok"); } return; }
      const d = e.target.closest("[data-del]");
      if (d) { localStorage.removeItem(d.dataset.del); K.renderPage(); K.toast("نسخه حذف شد", "ok"); }
    });
  }

  function tabSync(body) {
    if (K.sync && K.sync.render) K.sync.render(body);
    else body.innerHTML = '<p class="hint">ماژول همگام‌سازی در این ساخت موجود نیست.</p>';
  }

  function tabAppearance(body) {
    const s = K.store.settings();
    body.innerHTML = K.look.controls() +
      '<div class="grid2" style="margin-top:14px">' +
      U.card({
        title: "ساعت کاری و پول", icon: "clock",
        body: '<div class="field"><label>ساعت‌های کاری</label><div style="display:flex;gap:8px">' +
          '<input class="inp" id="ap-ws" value="' + K.attr(s.workStart) + '" placeholder="۰۹:۰۰" style="direction:ltr;text-align:end">' +
          '<input class="inp" id="ap-we" value="' + K.attr(s.workEnd) + '" placeholder="۱۸:۰۰" style="direction:ltr;text-align:end"></div></div>' +
          '<div class="field" style="margin-top:12px"><label>واحد پول</label><input class="inp" id="ap-cur" value="' + K.attr(s.currency) + '"></div>' +
          '<div class="field" style="margin-top:12px"><label>روز شروع هفته</label>' + U.select({ id: "ap-wk", value: String(s.weekStart), options: K.WD.map((w, i) => ({ v: i, t: w })) }) + "</div>"
      }) +
      U.card({
        title: "هشدارها و یادآورها", icon: "bell",
        body: '<div class="field"><label>آستانهٔ هشدار مهلت (روز)</label><input class="inp" id="ap-dw" type="number" value="' + (s.deadlineWarn || 3) + '" style="direction:ltr;text-align:end"></div>' +
          '<div class="field" style="margin-top:12px"><label>تعداد نسخه‌های خودکار نگه‌داشته‌شده</label><input class="inp" id="ap-snap" type="number" value="' + (s.snapKeep || 8) + '" style="direction:ltr;text-align:end"></div>' +
          '<label style="display:flex;gap:9px;align-items:center;margin-top:12px;cursor:pointer"><input type="checkbox" id="ap-snd"' + (s.sound ? " checked" : "") + "><span>پخش صدای اعلان پومودورو</span></label>" +
          '<label style="display:flex;gap:9px;align-items:center;margin-top:9px;cursor:pointer"><input type="checkbox" id="ap-hol"' + (s.showHolidays ? " checked" : "") + "><span>نمایش تعطیلات در تقویم</span></label>" +
          '<button class="btn btn-p btn-block" id="ap-save" style="margin-top:14px">' + K.icon("save") + "ذخیرهٔ تنظیمات</button>"
      }) +
      "</div>" +
      '<div style="margin-top:14px">' + U.card({
        title: "میانبرهای صفحه‌کلید", icon: "zap",
        body: '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:9px">' +
          SHORTCUTS.map((x) => '<div style="display:flex;align-items:center;gap:9px;padding:7px 10px;background:var(--surface-2);border-radius:9px"><span class="kbd">' + K.esc(x[0]) + '</span><span style="font-size:12.5px;color:var(--text-2)">' + K.esc(x[1]) + "</span></div>").join("") + "</div>"
      }) + "</div>";

    K.look.bind(body);
    body.querySelector("#ap-save").onclick = () => {
      const st = K.store.settings();
      st.workStart = K.$("#ap-ws").value; st.workEnd = K.$("#ap-we").value; st.currency = K.$("#ap-cur").value || "تومان";
      st.weekStart = Number(K.$("#ap-wk").value); st.deadlineWarn = K.clamp(Number(K.$("#ap-dw").value) || 3, 1, 60);
      st.snapKeep = K.clamp(Number(K.$("#ap-snap").value) || 8, 2, 30); st.sound = K.$("#ap-snd").checked;
      st.showHolidays = K.$("#ap-hol").checked;
      K.store.touch(); K.toast("تنظیمات ذخیره شد", "ok");
    };
  }

  function tabTaxonomy(body) {
    const cats = K.store.col("categories");
    const tags = K.store.tagList();
    body.innerHTML = '<div class="grid2">' +
      U.card({
        title: "دسته‌بندی خدمات", icon: "layers",
        actions: '<button class="btn btn-s" id="tx-add">' + K.icon("plus") + "افزودن</button>",
        body: '<div id="tx-cats">' + cats.map((c, i) =>
          '<div style="display:flex;gap:8px;align-items:center;margin-bottom:7px" data-c="' + i + '">' +
          '<input type="color" value="' + K.attr(c.color) + '" data-cc="' + i + '" style="width:36px;height:34px;border:1px solid var(--line);border-radius:8px;background:none;padding:2px">' +
          '<input class="inp" data-cn="' + i + '" value="' + K.attr(c.name) + '">' +
          '<span style="color:var(--text-3)">' + K.icon(c.icon || "dot") + "</span>" +
          '<button class="btn btn-g btn-ico btn-s" data-crm="' + i + '">' + K.icon("trash") + "</button></div>").join("") + "</div>" +
          '<button class="btn btn-p btn-block" id="tx-save" style="margin-top:8px">' + K.icon("save") + "ذخیرهٔ دسته‌بندی‌ها</button>"
      }) +
      U.card({
        title: "برچسب‌ها", icon: "tag",
        body: '<p class="hint" style="margin-bottom:10px">برچسب‌ها به‌صورت خودکار از پروژه‌ها و کارها جمع می‌شوند. می‌توانید موارد پرکاربرد را از اینجا اضافه کنید.</p>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">' + tags.map((t) => '<span class="tag" data-rt="' + K.attr(t) + '" style="cursor:pointer">' + K.esc(t) + " ×</span>").join("") + "</div>" +
          '<div style="display:flex;gap:8px"><input class="inp" id="tx-tag" placeholder="برچسب جدید…"><button class="btn btn-p" id="tx-tagadd">افزودن</button></div>'
      }) +
      "</div>";
    const host = body.querySelector("#tx-cats");
    function readCats() {
      const out = [];
      K.$$("[data-c]", host).forEach((r) => {
        const i = r.dataset.c;
        out.push({ id: (cats[i] || {}).id || K.uid("c"), name: r.querySelector('[data-cn="' + i + '"]').value.trim() || "بدون نام", color: r.querySelector('[data-cc="' + i + '"]').value, icon: (cats[i] || {}).icon || "dot" });
      });
      return out;
    }
    host.addEventListener("click", (e) => { const r = e.target.closest("[data-crm]"); if (r) { const l = readCats(); l.splice(+r.dataset.crm, 1); K.store.data.categories = l; K.store.touch(); K.renderPage(); } });
    body.querySelector("#tx-add").onclick = () => { const l = readCats(); l.push({ id: K.uid("c"), name: "دستهٔ جدید", color: K.colorFor("new" + Date.now()), icon: "dot" }); K.store.data.categories = l; K.store.touch(); K.renderPage(); };
    body.querySelector("#tx-save").onclick = () => { K.store.data.categories = readCats(); K.store.touch(); K.toast("دسته‌بندی‌ها ذخیره شد", "ok"); K.renderPage(); };
    body.querySelector("#tx-tagadd").onclick = () => {
      const v = body.querySelector("#tx-tag").value.trim(); if (!v) return;
      K.store.addTag(v); K.renderPage(); K.toast("برچسب افزوده شد", "ok");
    };
    body.addEventListener("click", (e) => {
      const rt = e.target.closest("[data-rt]");
      if (rt) {
        const t = rt.dataset.rt;
        K.store.data.tags = (K.store.data.tags || []).filter((x) => x !== t);
        ["tasks", "projects", "notes", "snippets"].forEach((col) => K.store.col(col).forEach((o) => {
          if ((o.tags || []).includes(t)) K.store.update(col, o.id, { tags: o.tags.filter((x) => x !== t) });
        }));
        K.store.touch(); K.renderPage();
      }
    });
  }

  function tabData(body) {
    const d = K.store.data;
    const counts = [
      ["پروژه‌ها", d.projects.length], ["کارها", d.tasks.length], ["زیرکارها", d.subtasks.length],
      ["مخاطبین", d.contacts.length], ["شرکت‌ها", d.companies.length], ["سرنخ‌ها", d.deals.length],
      ["تعامل‌ها", d.interactions.length], ["فاکتورها", d.invoices.length], ["تراکنش‌ها", d.transactions.length],
      ["رکوردهای زمان", d.timeLogs.length], ["کلاس‌ها", d.classes.length], ["شاگردان", d.students.length],
      ["بازی‌ها", d.games.length], ["ویژگی‌ها", d.features.length], ["باگ‌ها", d.bugs.length],
      ["دارایی هنری", d.gameAssets.length], ["بیلدها", d.builds.length], ["یادداشت‌ها", d.notes.length],
      ["اسنیپت‌ها", d.snippets.length], ["لایسنس‌ها", d.licenses.length], ["رویدادها", d.events.length], ["کمپین‌ها", d.campaigns.length]
    ];
    body.innerHTML = '<div class="kpis" style="margin-bottom:14px">' +
      U.kpi({ label: "پروژه‌ها", icon: "kanban", value: K.fa(d.projects.length) }) +
      U.kpi({ label: "کارها", icon: "checkSquare", value: K.fa(d.tasks.length) }) +
      U.kpi({ label: "مخاطبین", icon: "users", value: K.fa(d.contacts.length) }) +
      U.kpi({ label: "بازی‌ها", icon: "gamepad", value: K.fa(d.games.length) }) +
      "</div>" +
      '<div class="grid2">' +
      U.card({
        title: "فایل داده", icon: "db",
        body: '<p class="hint" style="line-height:1.95;margin-bottom:10px">' +
          "پیش‌فرض، داده‌ها فقط در حافظهٔ همین مرورگر ذخیره می‌شوند. با اتصال به یک فایل، " +
          "هر تغییر همان لحظه روی دیسک نوشته می‌شود — بدون سرور و بدون دیتابیس.</p>" +
          '<button class="btn btn-block btn-p" id="dt-file">' + K.icon("db") + "مدیریت فایل داده</button>" +
          '<div class="hint" style="margin-top:8px">' + K.esc(K.fileData && K.fileData.info ? (K.fileData.info().hasHandle ? "وضعیت: متصل — " + (K.fileData.info().name || "") : "وضعیت: متصل نیست") : "وضعیت: نامشخص") + "</div>"
      }) +
      U.card({ title: "فهرست داده‌ها", icon: "layers", body: '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:9px">' + counts.map((c) => '<div style="display:flex;justify-content:space-between;padding:8px 11px;background:var(--surface-2);border-radius:9px"><span style="font-size:12.5px;color:var(--text-2)">' + K.esc(c[0]) + "</span><b>" + K.fa(c[1]) + "</b></div>").join("") + "</div>" }) +
      U.card({
        title: "بهبود و نگهداری", icon: "shield",
        body: '<button class="btn btn-block" id="dt-health" style="margin-bottom:9px">' + K.icon("checkCircle") + "بررسی سلامت داده</button>" +
          '<button class="btn btn-block" id="dt-trash" style="margin-bottom:9px">' + K.icon("trash") + "سطل بازیافت" +
          (K.store.trashCount() ? ' <span class="badge b-warn" style="margin-inline-start:6px">' + K.fa(K.store.trashCount()) + "</span>" : "") + "</button>" +
          '<div class="hint">سلامت داده ناسازگاری‌ها را پیدا می‌کند. موارد حذف‌شده تا وقتی در سطل بازیافت‌اند، کاملاً قابل بازگشت هستند.</div>'
      }) +
      U.card({
        title: "عملیات داده", icon: "settings",
        body: '<button class="btn btn-block" id="dt-demo" style="margin-bottom:9px">' + K.icon("wand") + "افزودن دادهٔ نمونه (برای آشنایی)</button>" +
          '<button class="btn btn-block" id="dt-all" style="margin-bottom:9px">' + K.icon("download") + "خروجی کامل JSON</button>" +
          '<button class="btn btn-block btn-d" id="dt-clear" style="margin-bottom:9px">' + K.icon("trash") + "پاک کردن همهٔ داده‌ها (با نگه‌داشتن رمز)</button>" +
          '<button class="btn btn-block btn-d" id="dt-destroy">' + K.icon("alert") + "حذف کامل گاوصندوق و شروع از صفر</button>" +
          '<div class="badge b-warn" style="margin-top:12px;height:auto;padding:9px 11px;line-height:1.9">' + K.icon("alert") + "<span>پیش از عملیات حذف، از داده‌های خود پشتیبان بگیرید. این عملیات قابل بازگشت نیست.</span></div>"
      }) +
      "</div>" +
      '<div id="health-out" style="margin-top:14px"></div>';

    const hOut = body.querySelector("#health-out");
    body.querySelector("#dt-health").onclick = () => {
      hOut.innerHTML = K.health.panel();
      if (!K.health.count()) K.toast("داده‌ها سالم است", "ok");
      hOut.scrollIntoView({ behavior: "smooth", block: "nearest" });
    };
    body.querySelector("#dt-trash").onclick = () => K.go("trash");
    body.querySelector("#dt-file").onclick = () => K.fileData.panel();
    body.querySelector("#dt-demo").onclick = async () => {
      if (await K.confirm({ body: "دادهٔ نمونه به برنامه اضافه شود؟ (ممکن است موارد تکراری ایجاد شود)", ok: "افزودن" })) {
        const before = K.store.clone(K.store.data);
        K.seedFn(K.store.data);
        await K.store.save(true); K.renderPage(); K.renderNav(); K.toast("دادهٔ نمونه افزوده شد", "ok");
      }
    };
    body.querySelector("#dt-all").onclick = () => { K.dl("karyar-full-" + K.fmtG(new Date()) + ".json", JSON.stringify(K.store.data, null, 1)); K.toast("خروجی ساخته شد", "ok"); };
    body.querySelector("#dt-clear").onclick = async () => {
      if (await K.confirm({ body: "همهٔ داده‌ها پاک شود؟ رمز عبور شما حفظ می‌شود و برنامه به حالت خالی برمی‌گردد.", danger: true, ok: "پاک کن" })) {
        await K.store.snapshot("پیش از پاک‌سازی کامل");
        K.store.data = K.defaults();
        await K.store.save(true); K.renderPage(); K.renderNav(); K.toast("همهٔ داده‌ها پاک شد", "ok");
      }
    };
    body.querySelector("#dt-destroy").onclick = async () => {
      if (await K.confirm({ title: "حذف کامل گاوصندوق", body: "کل گاوصندوق، رمز عبور و همهٔ داده‌ها برای همیشه حذف می‌شوند. این کار قابل بازگشت نیست.", danger: true, ok: "حذف کامل" })) {
        K.store.destroy();
        K.toast("گاوصندوق حذف شد — برنامه بازنشانی می‌شود", "warn");
        setTimeout(() => location.reload(), 900);
      }
    };
  }

  function tabAbout(body) {
    const p = K.store.profile();
    const B = (typeof window !== "undefined" && window.__KARYAR__) || {};
    body.innerHTML = '<div class="grid2">' +
      U.card({
        title: "دربارهٔ کاریار", icon: "info",
        body: '<div style="display:flex;align-items:center;gap:13px;margin-bottom:14px">' +
          '<div class="side-mark" style="width:54px;height:54px;font-size:26px;border-radius:17px">ک</div>' +
          '<div><b style="font-size:16px">کاریار</b><div class="hint">میزکار حرفه‌ای پروژه، مشتری و استودیوی بازی</div>' +
          '<div class="hint">نسخهٔ ' + K.esc(B.version || "2.3.0") + (B.codename ? " «" + K.esc(B.codename) + "»" : "") + " — پرتابل، وب و آفلاین</div>" +
          '<div class="hint" style="font-family:ui-monospace,monospace;font-size:10.5px">build ' + K.esc(B.build || "dev") + " · " + K.esc(B.stamp || "") + "</div></div></div>" +
          '<p style="font-size:13px;line-height:2.1;color:var(--text-2)">کاریار یک نرم‌افزار تک‌فایلی است: هیچ نصبی لازم ندارد، به اینترنت وابسته نیست و تمام داده‌ها با رمزنگاری AES-256 روی همین دستگاه ذخیره می‌شوند. برای انتقال به رایانهٔ دیگر، کافی است همین فایل را همراه فایل پشتیبان ببرید.</p>' +
          '<div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">' +
          '<button class="btn" id="ab-guide">' + K.icon("book") + "راهنمای استفاده</button>" +
          '<button class="btn" id="ab-game">' + K.icon("gamepad") + "راهنمای تولید بازی</button>" +
          '<button class="btn" id="ab-backup">' + K.icon("db") + "پشتیبان‌گیری</button></div>"
      }) +
      U.card({
        title: "لایسنس برنامه", icon: "key",
        body: '<div id="ab-lic">' + K.icon("clock") + " در حال بررسی وضعیت لایسنس…</div>" +
          '<p class="hint" style="margin-top:10px;line-height:2">دورهٔ آزمایشی یک‌ماهه از اولین اجرا شروع می‌شود. لایسنس آفلاین است و با تغییر نسخهٔ برنامه معتبر می‌ماند.</p>' +
          '<button class="btn btn-p" id="ab-license" style="margin-top:12px">' + K.icon("key") + "مدیریت و فعال‌سازی لایسنس</button>"
      }) +
      U.card({
        title: "شروع سریع", icon: "zap",
        body: '<div class="tl">' +
          [["۱", "پروفایل خود را در تب «پروفایل و برند» کامل کنید تا فاکتورها آماده شوند."],
          ["۲", "دسته‌بندی خدمات و مراحل پایپ‌لاین را مطابق کار خود تنظیم کنید."],
          ["۳", "پروژه‌های فعلی را در بخش «پروژه‌ها» وارد کنید و مهلت هرکدام را مشخص کنید."],
          ["۴", "برای هر پروژه کار و زیرکار بسازید تا پیشرفت شفاف شود."],
          ["۵", "در بخش مالی، فاکتور صادر کنید و پرداخت‌ها را ثبت نمایید."],
          ["۶", "برای پروژه‌های بازی، بخش «استودیو بازی» را از مرحلهٔ ایده شروع کنید."],
          ["۷", "هر هفته یک بار از داده‌ها پشتیبان بگیرید."]]
            .map((x) => '<div class="tl-i ok"><div class="row-t">' + K.esc(x[0]) + " — " + K.esc(x[1]) + "</div></div>").join("") +
          "</div>"
      }) +
      "</div>";
    body.querySelector("#ab-backup").onclick = () => { S.tab = "backup"; K.renderPage(); };
    body.querySelector("#ab-game").onclick = () => { K.go("games"); setTimeout(() => { const b = K.$("#g-guide"); if (b) b.click(); }, 200); };
    body.querySelector("#ab-guide").onclick = () => userGuide();
    const licBtn = body.querySelector("#ab-license");
    if (licBtn) licBtn.onclick = () => K.license && K.license.panel();
    if (K.license && K.license.status) {
      K.license.status().then((st) => {
        const el = body.querySelector("#ab-lic"); if (!el) return;
        const badge = (cls, icon, txt) => '<div class="badge ' + cls + '" style="height:auto;padding:8px 11px;line-height:1.9">' + K.icon(icon) + "<span>" + K.esc(txt) + "</span></div>";
        if (st.state === "licensed") el.innerHTML = badge("b-ok", "checkCircle", "لایسنس فعال" + (st.payload && st.payload.holder ? " — " + st.payload.holder : "") + (st.expires ? " — تا " + K.fmtJ(new Date(st.expires), "long") : " — بدون انقضا"));
        else if (st.state === "trial") el.innerHTML = badge("b-warn", "clock", "دورهٔ آزمایشی — " + K.fa(st.daysLeft) + " روز باقی‌مانده");
        else el.innerHTML = badge("b-dang", "alert", st.message || "لایسنس فعال نیست");
      }).catch(() => { });
    }
  }

  function userGuide() {
    K.modal({
      title: "راهنمای استفادهٔ کاریار", icon: "book", wide: true,
      body: '<div style="line-height:2.2;font-size:13px">' +
        '<h3 style="margin-bottom:8px">شروع کار</h3>' +
        "<p>کاریار یک فایل مستقل است. با دوبار کلیک روی آن باز می‌شود و همهٔ داده‌ها داخل همان مرورگر ذخیره می‌شوند. برای انتقال به رایانهٔ دیگر، فایل کاریار را همراه یک «فایل پشتیبان» ببرید و آن را در بخش «تنظیمات ← پشتیبان‌گیری» بازیابی کنید.</p>" +
        '<h3 style="margin:14px 0 8px">امنیت</h3>' +
        "<p>داده‌ها با AES-256 رمزنگاری می‌شوند. رمز عبور شما روی هیچ سروری ذخیره نمی‌شود. اگر رمز را فراموش کنید، «کد بازیابی اضطراری» تنها راه دسترسی است؛ آن را جای امنی نگه دارید. برنامه پس از بی‌فعالیتی به‌صورت خودکار قفل می‌شود.</p>" +
        '<h3 style="margin:14px 0 8px">تقویم</h3>' +
        "<p>تقویم شمسی، قمری و میلادی را همزمان نشان می‌دهد. تعطیلات ثابت شمسی از پیش ثبت شده‌اند و می‌توانید در تقویم ← دکمهٔ «تعطیلات»، مناسبت‌های قمری را هم خودتان اضافه کنید.</p>" +
        '<h3 style="margin:14px 0 8px">پایپ‌لاین پروژه</h3>' +
        "<p>هر پروژه در یکی از مراحل پایپ‌لاین قرار می‌گیرد. کارت‌ها را با کشیدن و رها کردن بین ستون‌ها جابه‌جا کنید. با دکمهٔ «مراحل» می‌توانید نام، رنگ و ترتیب مراحل را کامل تغییر دهید.</p>" +
        '<h3 style="margin:14px 0 8px">استودیوی بازی</h3>' +
        "<p>برای هر بازی، پایپ‌لاین نُه‌مرحله‌ای تولید فعال می‌شود: از ایده و سند طراحی تا برش عمودی، آلفا، بتا، انتشار و پشتیبانی زنده. در هر مرحله چک‌لیست استاندارد ساخته می‌شود. بک‌لاگ ویژگی‌ها با امتیاز داستان، باگ‌ها با شدت، دارایی‌های هنری با پایپ‌لاین آرت و چک‌لیست انتشار فروشگاه‌ها در همین بخش هستند.</p>" +
        '<h3 style="margin:14px 0 8px">نکته‌های کارآمدی</h3>' +
        "<ul style='padding-inline-start:18px;list-style:disc'><li>Ctrl+K را بزنید: جست‌وجوی سراسری و اجرای سریع هر فرمانی.</li>" +
        "<li>در بخش «کارها» کادر ثبت سریع را ببینید: بنویسید و Enter بزنید.</li>" +
        "<li>«صندوق ورودی» برای تخلیهٔ ذهن است؛ بعداً هر مورد را به کار، پروژه یا یادداشت تبدیل کنید.</li>" +
        "<li>در بخش زمان، کرنومتر را روی پروژه بگذارید تا گزارش ساعات کار خودکار ساخته شود.</li>" +
        "<li>هر صورت‌حساب را می‌توانید چاپ کنید یا به PDF ذخیره کنید.</li></ul>" +
        "</div>",
      foot: '<div class="sp"></div><button class="btn" data-close>بستن</button>'
    });
  }
})(window.K);
