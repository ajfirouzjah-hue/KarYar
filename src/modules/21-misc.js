/* ==========================================================================
   21 — Marketing campaigns & Inbox (quick capture)
   ========================================================================== */
(function (K) {
  "use strict";
  const U = K.ui;


  /* ================================ INBOX ================================= */
  const I = { show: "open" };
  K.pages.inbox = {
    render: function (root) {
      let list = K.store.col("inbox").slice();
      if (I.show === "open") list = list.filter((x) => !x.done);
      else if (I.show === "done") list = list.filter((x) => x.done);
      list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

      root.innerHTML = U.toolbar(
        '<div class="seg" id="iv"><button data-v="open" class="' + (I.show === "open" ? "on" : "") + '">باز</button>' +
        '<button data-v="done" class="' + (I.show === "done" ? "on" : "") + '">پردازش‌شده</button>' +
        '<button data-v="all" class="' + (I.show === "all" ? "on" : "") + '">همه</button></div>' +
        '<div class="sp"></div>' +
        '<span class="chip b">' + K.fa(K.store.col("inbox").filter((x) => !x.done).length) + " مورد باز</span>"
      ) +
        '<div class="card" style="margin-bottom:14px"><div class="card-body" style="padding:12px 14px">' +
        '<div style="display:flex;gap:9px;align-items:center"><span style="color:var(--brand)">' + K.icon("inbox") + "</span>" +
        '<input class="inp" id="iq" placeholder="هر چیزی که ذهنت را مشغول کرده اینجا بنویس و Enter بزن…" style="border:0;background:transparent;box-shadow:none">' +
        '<span class="kbd">Enter</span></div></div></div>' +
        (list.length ? '<div class="card" style="padding:6px 8px">' + list.map((x) =>
          '<div class="row" data-i="' + x.id + '">' +
          '<button class="btn btn-g btn-ico btn-s" data-done="' + x.id + '" style="color:' + (x.done ? "var(--ok)" : "var(--text-3)") + '">' + K.icon(x.done ? "checkCircle" : "check") + "</button>" +
          '<div class="row-main"><div class="row-t" style="' + (x.done ? "text-decoration:line-through;color:var(--text-3)" : "") + '">' + K.esc(x.text) + "</div>" +
          '<div class="row-s">' + K.ago(x.createdAt) + (x.tags || []).map((t) => '<span class="tag">' + K.esc(t) + "</span>").join("") + "</div></div>" +
          '<div class="row-acts">' +
          '<button class="btn btn-g btn-ico btn-s" data-conv="task" data-id="' + x.id + '" title="تبدیل به کار">' + K.icon("checkSquare") + "</button>" +
          '<button class="btn btn-g btn-ico btn-s" data-conv="project" data-id="' + x.id + '" title="تبدیل به پروژه">' + K.icon("kanban") + "</button>" +
          '<button class="btn btn-g btn-ico btn-s" data-conv="note" data-id="' + x.id + '" title="تبدیل به یادداشت">' + K.icon("book") + "</button>" +
          '<button class="btn btn-g btn-ico btn-s" data-del="' + x.id + '">' + K.icon("trash") + "</button></div></div>").join("") + "</div>"
          : '<div class="card">' + U.empty("inbox", "صندوق ورودی خالی است", "ایده‌ها، سفارش‌های تلفنی و نکته‌های پراکنده را سریع اینجا ثبت کنید و بعداً به کار یا پروژه تبدیل کنید.") + "</div>");

      const qi = root.querySelector("#iq");
      qi.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" || !qi.value.trim()) return;
        K.store.insert("inbox", { text: qi.value.trim(), done: false });
        qi.value = ""; K.toast("ثبت شد", "ok"); K.renderPage(); K.renderNav();
        setTimeout(() => { const n = K.$("#iq"); if (n) n.focus(); }, 30);
      });
      root.querySelector("#iv").addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b) { I.show = b.dataset.v; K.renderPage(); } });
      root.addEventListener("click", (e) => {
        const dn = e.target.closest("[data-done]");
        if (dn) { const x = K.store.get("inbox", dn.dataset.done); K.store.update("inbox", dn.dataset.done, { done: !x.done }); K.renderPage(); K.renderNav(); return; }
        const del = e.target.closest("[data-del]"); if (del) { K.store.remove("inbox", del.dataset.del); K.renderPage(); K.renderNav(); return; }
        const cv = e.target.closest("[data-conv]");
        if (cv) {
          const x = K.store.get("inbox", cv.dataset.id); if (!x) return;
          const kind = cv.dataset.conv;
          if (kind === "task") { K.store.insert("tasks", { title: x.text, done: false, prio: "med", projectId: "", cat: "", due: "", tags: [], est: 0, spent: 0 }); }
          else if (kind === "project") { K.store.insert("projects", { title: x.text, stage: "s1", category: "c_inner", price: 0, paid: 0, progress: 0, priority: "med", checklist: [], links: [], tags: [] }); }
          else { K.store.insert("notes", { title: x.text, body: "", tags: [], pinned: false }); }
          K.store.update("inbox", x.id, { done: true });
          K.toast("تبدیل شد", "ok"); K.renderPage(); K.renderNav();
        }
      });
    }
  };
  K.inbox = { new: function () { K.go("inbox"); setTimeout(() => { const i = K.$("#iq"); if (i) i.focus(); }, 160); } };
})(window.K);
