/* ==========================================================================
   19 — Notes & Snippets
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;
  const N = { q: "", tag: "" };
  const S = { q: "" };

  /* tiny markdown -> html (safe subset) */
  function md(src) {
    let s = K.esc(src || "");
    s = s.replace(/```([\s\S]*?)```/g, (m, c) => '<pre style="background:var(--surface-2);padding:11px;border-radius:9px;overflow-x:auto;direction:ltr;text-align:start;font-size:12.5px">' + c.replace(/^\n/, "") + "</pre>");
    s = s.replace(/`([^`\n]+)`/g, '<code style="background:var(--surface-3);padding:1px 5px;border-radius:5px;direction:ltr;display:inline-block">$1</code>');
    s = s.replace(/^###\s?(.+)$/gm, '<h4 style="margin:12px 0 5px">$1</h4>');
    s = s.replace(/^##\s?(.+)$/gm, '<h3 style="margin:14px 0 6px;font-size:15px">$1</h3>');
    s = s.replace(/^#\s?(.+)$/gm, '<h2 style="margin:16px 0 7px;font-size:17px">$1</h2>');
    s = s.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    s = s.replace(/^\s*[-*•]\s+(.+)$/gm, '<li style="margin-inline-start:18px">$1</li>');
    s = s.replace(/^\s*(\d+)[.)]\s+(.+)$/gm, '<li style="margin-inline-start:18px">$2</li>');
    s = s.replace(/\n{2,}/g, "</p><p>");
    return "<p>" + s.replace(/\n/g, "<br>") + "</p>";
  }
  K.md = md;

  K.pages.notes = {
    render: function (root) {
      let list = K.store.col("notes").slice();
      if (N.q) list = list.filter((x) => (x.title + " " + x.body + " " + (x.tags || []).join(" ")).toLowerCase().includes(N.q.toLowerCase()));
      if (N.tag) list = list.filter((x) => (x.tags || []).includes(N.tag));
      list.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)));
      const tags = K.uniq(K.store.col("notes").reduce((a, x) => a.concat(x.tags || []), []));

      root.innerHTML = U.toolbar(
        '<div class="search-box"><span>' + K.icon("search") + '</span><input class="inp" id="nq" value="' + K.attr(N.q) + '" placeholder="جست‌وجو در یادداشت‌ها…"></div>' +
        U.select({ id: "ntag", placeholder: "همهٔ برچسب‌ها", value: N.tag, options: tags.map((t) => ({ v: t, t: t })) }) +
        '<div class="sp"></div><span class="chip b">' + K.fa(list.length) + " یادداشت</span>" +
        '<button class="btn btn-p" id="n-new">' + K.icon("plus") + "یادداشت جدید</button>"
      ) +
        (list.length ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(292px,1fr));gap:13px">' + list.map((n) =>
          '<div class="card pad" data-n="' + n.id + '" style="cursor:pointer;display:flex;flex-direction:column;gap:8px">' +
          '<div style="display:flex;align-items:flex-start;gap:8px"><b style="flex:1;line-height:1.7">' + K.esc(n.title) + "</b>" +
          (n.pinned ? '<span style="color:var(--warn)">' + K.icon("star") + "</span>" : "") + "</div>" +
          '<div style="font-size:12.5px;color:var(--text-2);line-height:2;max-height:104px;overflow:hidden">' + md((n.body || "").slice(0, 260)) + "</div>" +
          '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:auto">' + (n.tags || []).map((t) => '<span class="tag">' + K.esc(t) + "</span>").join("") + "</div>" +
          '<div class="hint" style="display:flex;gap:8px;align-items:center">' + K.ago(n.updatedAt || n.createdAt) +
          '<div style="flex:1"></div><button class="btn btn-g btn-ico btn-s" data-pin="' + n.id + '">' + K.icon("star") + '</button><button class="btn btn-g btn-ico btn-s" data-del="' + n.id + '">' + K.icon("trash") + "</button></div>" +
          "</div>").join("") + "</div>"
          : '<div class="card">' + U.empty("book", "یادداشتی وجود ندارد", "ایده‌ها، چک‌لیست‌ها و مستندات خود را اینجا نگه دارید.", '<button class="btn btn-p" id="n-new2">' + K.icon("plus") + "یادداشت جدید</button>") + "</div>");

      const q = root.querySelector("#nq");
      q.addEventListener("input", K.debounce(() => { N.q = q.value; K.renderPage(); setTimeout(() => { const n = K.$("#nq"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 10); }, 300));
      root.querySelector("#ntag").onchange = (e) => { N.tag = e.target.value; K.renderPage(); };
      const nn = root.querySelector("#n-new") || root.querySelector("#n-new2");
      if (nn) nn.onclick = () => K.notes.new();
      root.addEventListener("click", (e) => {
        const pin = e.target.closest("[data-pin]");
        if (pin) { e.stopPropagation(); const n = K.store.get("notes", pin.dataset.pin); K.store.update("notes", pin.dataset.pin, { pinned: !n.pinned }); K.renderPage(); return; }
        const del = e.target.closest("[data-del]");
        if (del) { e.stopPropagation(); K.confirm({ body: "این یادداشت حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("notes", del.dataset.del); K.renderPage(); } }); return; }
        const r = e.target.closest("[data-n]"); if (r) K.notes.open(r.dataset.n);
      });
    }
  };

  K.notes = K.notes || {};
  K.notes.open = function (id) { K.notes.new({ id: id }); };
  K.notes.new = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("notes", pre.id) : null;
    const n = edit || pre;
    const m = K.modal({
      title: edit ? "ویرایش یادداشت" : "یادداشت جدید", icon: "book", wide: true,
      body: '<div class="field" style="margin-bottom:10px"><input class="inp" id="nt" value="' + K.attr(n.title || "") + '" placeholder="عنوان یادداشت…" style="font-size:15px;font-weight:600;height:42px"></div>' +
        '<div class="grid2" style="align-items:start">' +
        '<div class="field"><label>متن (پشتیبانی از Markdown)</label><textarea class="inp" id="nb" style="min-height:330px;font-size:13px" placeholder="# عنوان&#10;متن…&#10;- مورد اول&#10;**پررنگ**">' + K.esc(n.body || "") + "</textarea></div>" +
        '<div class="field"><label>پیش‌نمایش</label><div id="np" class="card" style="min-height:330px;max-height:330px;overflow-y:auto;padding:14px;font-size:13px;line-height:2;background:var(--surface-2)"></div></div>' +
        "</div>" +
        '<div style="margin-top:10px">' + U.tagsInput("ntg", n.tags, K.uniq(K.store.col("notes").reduce((a, x) => a.concat(x.tags || []), []))) + "</div>",
      foot: '<button class="btn btn-g" id="n-pin">' + K.icon("star") + (n.pinned ? "برداشتن سنجاق" : "سنجاق کردن") + "</button>" +
        '<button class="btn btn-g" id="n-tpl">' + K.icon("wand") + "قالب‌های آماده</button>" +
        '<div class="sp"></div><button class="btn" data-close>انصراف</button><button class="btn btn-p" id="n-ok">ذخیره</button>',
      after: (mm) => {
        const ta = mm.body.querySelector("#nb"), pv = mm.body.querySelector("#np");
        const upd = () => { pv.innerHTML = md(ta.value) || '<span class="hint">پیش‌نمایش…</span>'; };
        ta.addEventListener("input", upd); upd();
        U.bindTags(mm.body);
        mm.foot.querySelector("#n-pin").onclick = () => {
          const cur = edit ? edit.pinned : n.pinned;
          if (edit) { K.store.update("notes", edit.id, { pinned: !cur }); mm.close(); K.renderPage(); }
          else { n.pinned = !cur; mm.foot.querySelector("#n-pin").innerHTML = K.icon("star") + (n.pinned ? "برداشتن سنجاق" : "سنجاق کردن"); }
        };
        mm.foot.querySelector("#n-tpl").onclick = () => {
          K.menu(mm.foot.querySelector("#n-tpl"), TEMPLATES.map((t) => ({ label: t.t, icon: "file", on: () => { ta.value = t.b; upd(); mm.body.querySelector("#nt").value = mm.body.querySelector("#nt").value || t.t; } })));
        };
        const save = () => {
          const title = mm.body.querySelector("#nt").value.trim() || "بدون عنوان";
          const data = { title: title, body: ta.value, tags: U.tagsFrom(mm.body.querySelector("#ntg").value), pinned: edit ? edit.pinned : !!n.pinned };
          if (edit) K.store.update("notes", edit.id, data); else K.store.insert("notes", data);
          mm.close(); K.renderPage(); K.toast("یادداشت ذخیره شد", "ok");
        };
        mm.foot.querySelector("#n-ok").onclick = save;
        mm.body.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") save(); });
      }
    });
  };

  const TEMPLATES = [
    { t: "چک‌لیست تحویل پروژه", b: "# چک‌لیست تحویل پروژه\n\n- [ ] خروجی نهایی در دو فرمت\n- [ ] نسخهٔ کم‌حجم برای وب\n- [ ] فایل منبع باز و مرتب\n- [ ] فونت‌ها و لایسنس‌ها\n- [ ] راهنمای استفاده\n- [ ] ارسال به مشتری و دریافت تأییدیه\n" },
    { t: "بریف پروژهٔ گرافیک", b: "# بریف پروژه\n\n**مشتری:** \n**هدف پروژه:** \n**مخاطب:** \n**سبک بصری:** \n**رنگ‌های مورد نظر:** \n**خروجی‌های مورد نیاز:** \n**مهلت:** \n**بودجه:** \n\n## نکات مهم\n- \n" },
    { t: "مستند طراحی بازی (GDD)", b: "# سند طراحی بازی\n\n## ۱. خلاصهٔ اجرایی\n## ۲. ژانر و پلتفرم\n## ۳. حلقهٔ اصلی گیم‌پلی\n## ۴. مکانیک‌ها\n## ۵. داستان و شخصیت‌ها\n## ۶. سبک هنری\n## ۷. صدا و موسیقی\n## ۸. رابط کاربری\n## ۹. اقتصاد و پیشرفت\n## ۱۰. مشخصات فنی\n## ۱۱. زمان‌بندی\n## ۱۲. ریسک‌ها\n" },
    { t: "شیت طراحی کاراکتر", b: "# شیت طراحی کاراکتر\n\n**نام کاراکتر:** \n**نقش در داستان:** \n**سن / جنسیت:** \n**قد و اندام:** \n**رنگ‌بندی:** \n**پوشاک و تجهیزات:** \n**ویژگی شخصیتی:** \n\n## نمای سه‌گانه\n- نمای روبرو\n- نمای نیم‌رخ\n- نمای پشت\n\n## حالت‌های احساسی\n- عادی، خشم، ترس، شادی\n" },
    { t: "گزارش جلسه با مشتری", b: "# گزارش جلسه\n\n**تاریخ:** \n**حاضران:** \n**موضوع:** \n\n## موارد مطرح‌شده\n- \n\n## تصمیم‌ها\n- \n\n## کارهای بعدی\n- [ ] \n" },
    { t: "برنامهٔ کمپین تبلیغاتی", b: "# کمپین تبلیغاتی\n\n**هدف کمپین:** \n**مخاطب هدف:** \n**بازهٔ زمانی:** \n**بودجه:** \n\n## کانال‌ها\n- اینستاگرام\n- تلگرام\n\n## تقویم محتوا\n| تاریخ | کانال | نوع محتوا |\n|---|---|---|\n|  |  |  |\n\n## شاخص‌های موفقیت\n- \n" }
  ];

  /* ------------------------------ snippets ------------------------------- */
  K.pages.snippets = {
    render: function (root) {
      let list = K.store.col("snippets").slice();
      if (S.q) list = list.filter((x) => JSON.stringify(x).toLowerCase().includes(S.q.toLowerCase()));
      root.innerHTML = U.toolbar(
        '<div class="search-box"><span>' + K.icon("search") + '</span><input class="inp" id="sq" value="' + K.attr(S.q) + '" placeholder="جست‌وجوی اسنیپت…"></div>' +
        '<div class="sp"></div><span class="chip b">' + K.fa(list.length) + " اسنیپت</span>" +
        '<button class="btn btn-p" id="s-new">' + K.icon("plus") + "اسنیپت جدید</button>"
      ) + (list.length ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:13px">' + list.map((s) =>
        '<div class="card" data-s="' + s.id + '"><div class="card-head"><h3>' + K.esc(s.title) + "</h3><span class='tag'>" + K.esc(s.lang || "متن") + '</span><div class="sp"></div>' +
        '<button class="btn btn-g btn-ico btn-s" data-copy="' + s.id + '">' + K.icon("copy") + '</button><button class="btn btn-g btn-ico btn-s" data-del="' + s.id + '">' + K.icon("trash") + "</button></div>" +
        '<pre style="margin:0;padding:13px;background:var(--surface-2);border-radius:0 0 var(--r) var(--r);direction:ltr;text-align:start;font-size:12.5px;overflow-x:auto;max-height:190px;font-family:ui-monospace,Menlo,monospace">' + K.esc((s.body || "").slice(0, 700)) + "</pre>" +
        ((s.tags || []).length ? '<div style="padding:9px 13px;display:flex;gap:5px;flex-wrap:wrap">' + s.tags.map((t) => '<span class="tag">' + K.esc(t) + "</span>").join("") + "</div>" : "") +
        "</div>").join("") + "</div>"
        : '<div class="card">' + U.empty("code", "اسنیپتی وجود ندارد", "قطعه‌کدها، متن‌های آماده و دستورهای پرکاربرد را ذخیره کنید.") + "</div>");

      const q = root.querySelector("#sq");
      q.addEventListener("input", K.debounce(() => { S.q = q.value; K.renderPage(); setTimeout(() => { const n = K.$("#sq"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 10); }, 300));
      root.querySelector("#s-new").onclick = () => K.snippets.new();
      root.addEventListener("click", (e) => {
        const cp = e.target.closest("[data-copy]");
        if (cp) { e.stopPropagation(); const s = K.store.get("snippets", cp.dataset.copy); K.copy(s.body || ""); return; }
        const del = e.target.closest("[data-del]");
        if (del) { e.stopPropagation(); K.confirm({ body: "این اسنیپت حذف شود؟", danger: true, ok: "حذف" }).then((y) => { if (y) { K.store.remove("snippets", del.dataset.del); K.renderPage(); } }); return; }
        const r = e.target.closest("[data-s]"); if (r) K.snippets.new({ id: r.dataset.s });
      });
    }
  };

  K.snippets = K.snippets || {};
  K.snippets.new = function (pre) {
    pre = pre || {};
    const edit = pre.id ? K.store.get("snippets", pre.id) : null;
    const s = edit || pre;
    const LANGS = ["css", "html", "javascript", "php", "python", "sql", "bash", "json", "متن", "سایر"];
    const m = U.formModal({
      title: edit ? "ویرایش اسنیپت" : "اسنیپت جدید", icon: "code", wide: true, ok: edit ? "ذخیره" : "افزودن",
      body: '<div class="grid2">' +
        U.field({ label: "عنوان", req: true, control: '<input class="inp" data-name="title" value="' + K.attr(s.title || "") + '" autofocus>' }) +
        U.field({ label: "زبان / نوع", control: U.select({ data: 'data-name="lang"', value: s.lang || "متن", options: LANGS.map((l) => ({ v: l, t: l })) }) }) +
        '<div class="span2">' + U.field({ label: "محتوا", control: '<textarea class="inp" data-name="body" style="min-height:220px;direction:ltr;text-align:start;font-family:ui-monospace,Menlo,monospace;font-size:12.5px">' + K.esc(s.body || "") + "</textarea>" }) + "</div>" +
        '<div class="span2">' + U.tagsInput("sg-t", s.tags, ["وب", "وردپرس", "المنتور", "بازی", "طراحی"]) + "</div>" +
        "</div>",
      after: (mm) => U.bindTags(mm.body),
      onSubmit: (fd) => {
        if (!fd.title) { K.toast("عنوان لازم است", "err"); return false; }
        fd.tags = U.tagsFrom(K.$("#sg-t").value);
        if (edit) K.store.update("snippets", edit.id, fd); else K.store.insert("snippets", fd);
        K.toast("اسنیپت ذخیره شد", "ok"); K.renderPage();
      }
    });
  };
})(window.K);
