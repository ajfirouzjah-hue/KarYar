/* ==========================================================================
   05 — UI kit: charts, Jalali date picker, kanban, tables, forms
   ========================================================================== */
(function (K) {
  "use strict";
  const U = {};

  /* ------------------------------ fragments ------------------------------ */
  U.kpi = (o) => '<div class="kpi ' + (o.k || "") + '">' +
    '<div class="kpi-top">' + K.ico(o.icon || "dot") + "<span>" + K.esc(o.label) + "</span></div>" +
    '<div class="kpi-val">' + o.value + (o.unit ? "<small>" + K.esc(o.unit) + "</small>" : "") + "</div>" +
    (o.foot ? '<div class="kpi-foot">' + o.foot + "</div>" : "") + "</div>";

  U.card = (o) => '<section class="card ' + (o.cls || "") + '"' + (o.id ? ' id="' + o.id + '"' : "") + ">" +
    (o.title === undefined ? "" : '<div class="card-head">' + (o.icon ? K.ico(o.icon) : "") + "<h3>" + K.esc(o.title) + "</h3>" +
      '<div class="sp"></div>' + (o.actions || "") + "</div>") +
    (o.pad === false ? (o.body || "") : '<div class="card-body">' + (o.body || "") + "</div>") + "</section>";

  U.empty = (icon, title, sub, action) => '<div class="empty">' + K.icon(icon || "inbox") + "<b>" + K.esc(title) + "</b>" +
    (sub ? "<p>" + K.esc(sub) + "</p>" : "") + (action ? '<div style="margin-top:14px">' + action + "</div>" : "") + "</div>";

  U.avatar = (name, cls, color) => '<div class="avatar ' + (cls || "") + '" style="background:' + (color || K.colorFor(name)) + '">' + K.esc(K.initials(name)) + "</div>";

  U.bar = (pct, color) => '<div class="prog"><i style="width:' + K.clamp(pct, 0, 100) + "%" + (color ? ";background:" + color : "") + '"></i></div>';

  U.ring = (pct, size, stroke, color, label) => {
    size = size || 74; stroke = stroke || 8;
    const r = (size - stroke) / 2, c = 2 * Math.PI * r, mid = size / 2;
    const off = c - (K.clamp(pct, 0, 100) / 100) * c;
    const txt = String(label == null ? K.fa(Math.round(pct)) + "٪" : label);
    /* shrink the label so it always fits inside the ring */
    const fs = Math.min(size / 4.2, (size * 0.74) / Math.max(3, txt.length * 0.62));
    return '<svg class="ring" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + " " + size + '">' +
      '<g transform="rotate(-90 ' + mid + " " + mid + ')">' +
      '<circle cx="' + mid + '" cy="' + mid + '" r="' + r + '" stroke="var(--surface-3)" stroke-width="' + stroke + '"/>' +
      '<circle cx="' + mid + '" cy="' + mid + '" r="' + r + '" stroke="' + (color || "var(--brand)") + '" stroke-width="' + stroke + '" stroke-dasharray="' + c + '" stroke-dashoffset="' + off + '" stroke-linecap="round"/>' +
      "</g>" +
      '<text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" style="font-size:' + fs.toFixed(1) + 'px;font-weight:700;fill:var(--text)">' + K.esc(txt) + "</text></svg>";
  };

  U.chip = (label, color, dot) => '<span class="chip"' + (color ? ' style="background:' + K.hex2rgba(color, .13) + ";color:" + color + '"' : "") + ">" +
    (dot ? '<i class="dot" style="background:' + color + '"></i>' : "") + K.esc(label) + "</span>";

  U.badge = (label, kind, icon) => '<span class="badge ' + (kind || "b-mute") + '">' + (icon ? K.icon(icon) : "") + "<span>" + K.esc(label) + "</span></span>";

  U.stat = (o) => '<div style="display:flex;align-items:center;gap:11px">' + (o.avatar || "") +
    '<div style="flex:1;min-width:0"><div class="row-t">' + K.esc(o.title) + "</div>" + (o.sub ? '<div class="row-s">' + o.sub + "</div>" : "") + "</div>" +
    (o.right || "") + "</div>";

  U.toolbar = (inner) => '<div class="toolbar">' + inner + "</div>";

  U.select = (o) => {
    const opts = (o.options || []).map((x) => '<option value="' + K.attr(x.v) + '"' + (String(x.v) === String(o.value) ? " selected" : "") + ">" + K.esc(x.t) + "</option>").join("");
    return '<select class="inp' + (o.cls ? " " + o.cls : "") + '"' + (o.id ? ' id="' + o.id + '"' : "") + (o.data ? " " + o.data : "") + ">" +
      (o.placeholder ? '<option value="">' + K.esc(o.placeholder) + "</option>" : "") + opts + "</select>";
  };

  U.field = (o) => '<div class="field' + (o.cls ? " " + o.cls : "") + '">' +
    (o.label ? "<label>" + K.esc(o.label) + (o.req ? ' <span style="color:var(--danger)">*</span>' : "") + "</label>" : "") +
    (o.control || "") + (o.hint ? '<p class="hint">' + o.hint + "</p>" : "") + "</div>";

  U.tagsInput = (id, value, all) => '<div class="field"><label>برچسب‌ها</label>' +
    '<input class="inp" id="' + id + '" value="' + K.attr((value || []).join("، ")) + '" placeholder="با ویرگول جدا کنید — مثلاً: کاراکتر، فوری">' +
    (all && all.length ? '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px">' + all.slice(0, 14).map((t) => '<button type="button" class="tag" data-tag="' + K.attr(t) + '">+ ' + K.esc(t) + "</button>").join("") + "</div>" : "") + "</div>";

  /* ------------------------------ charts --------------------------------- */
  U.barChart = function (o) {
    const data = o.data || [];
    const h = o.height || 190, pad = { t: 14, b: 26, l: 8, r: 8 };
    const w = 640;
    const max = Math.max(1, ...data.map((d) => d.value));
    const bw = (w - pad.l - pad.r) / Math.max(1, data.length);
    const bar = Math.min(38, bw * 0.62);
    const nice = (v) => (v >= 1e9 ? (v / 1e9).toFixed(1) + "B" : v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : v >= 1e3 ? Math.round(v / 1e3) + "K" : String(Math.round(v)));
    let s = '<svg class="chart" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" style="height:' + h + 'px">';
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + ((h - pad.t - pad.b) * i) / 4;
      s += '<line class="grid-l" x1="' + pad.l + '" y1="' + y + '" x2="' + (w - pad.r) + '" y2="' + y + '" stroke-dasharray="3 4"/>';
      s += '<text x="' + (w - pad.r) + '" y="' + (y - 3) + '" text-anchor="end">' + K.fa(nice(max * (1 - i / 4))) + "</text>";
    }
    data.forEach((d, i) => {
      const x = pad.l + i * bw + (bw - bar) / 2;
      const bh = Math.max(2, ((h - pad.t - pad.b) * d.value) / max);
      const y = h - pad.b - bh;
      const col = d.color || "var(--brand)";
      s += '<rect x="' + x + '" y="' + y + '" width="' + bar + '" height="' + bh + '" rx="5" fill="' + col + '" opacity=".92"><title>' + K.esc(d.label) + ": " + K.fa(K.sep(d.value)) + "</title></rect>";
      s += '<text x="' + (x + bar / 2) + '" y="' + (h - 8) + '" text-anchor="middle">' + K.esc(d.label) + "</text>";
    });
    s += "</svg>";
    return s;
  };

  U.lineChart = function (o) {
    const series = o.series || [];
    const labels = o.labels || [];
    const h = o.height || 200, w = 640, pad = { t: 16, b: 26, l: 10, r: 42 };
    const allV = series.reduce((a, s) => a.concat(s.points), []);
    const max = Math.max(1, ...allV), min = 0;
    const n = Math.max(1, labels.length - 1);
    const X = (i) => pad.l + ((w - pad.l - pad.r) * i) / n;
    const Y = (v) => pad.t + (h - pad.t - pad.b) * (1 - (v - min) / (max - min));
    const nice = (v) => (v >= 1e9 ? (v / 1e9).toFixed(1) + "B" : v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : v >= 1e3 ? Math.round(v / 1e3) + "K" : String(Math.round(v)));
    let s = '<svg class="chart" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" style="height:' + h + 'px">';
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + ((h - pad.t - pad.b) * i) / 4;
      s += '<line class="grid-l" x1="' + pad.l + '" y1="' + y + '" x2="' + (w - pad.r) + '" y2="' + y + '" stroke-dasharray="3 4"/>';
      s += '<text x="' + (w - 4) + '" y="' + (y - 3) + '" text-anchor="end">' + K.fa(nice(max * (1 - i / 4))) + "</text>";
    }
    series.forEach((se, si) => {
      const col = se.color || "var(--brand)";
      const pts = se.points.map((v, i) => [X(i), Y(v)]);
      const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
      if (se.fill !== false && series.length === 1) {
        s += '<defs><linearGradient id="lg' + si + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="' + col + '" stop-opacity=".28"/><stop offset="100%" stop-color="' + col + '" stop-opacity="0"/></linearGradient></defs>';
        s += '<path d="' + d + " L" + X(se.points.length - 1) + " " + (h - pad.b) + " L" + X(0) + " " + (h - pad.b) + ' Z" fill="url(#lg' + si + ')"/>';
      }
      s += '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>';
      pts.forEach((p, i) => { s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3" fill="var(--surface)" stroke="' + col + '" stroke-width="2"><title>' + K.esc(labels[i] || "") + ": " + K.fa(K.sep(se.points[i])) + "</title></circle>"; });
    });
    labels.forEach((l, i) => { if (labels.length <= 14 || i % Math.ceil(labels.length / 12) === 0) s += '<text x="' + X(i) + '" y="' + (h - 8) + '" text-anchor="middle">' + K.esc(l) + "</text>"; });
    s += "</svg>";
    if (series.length > 1) s += '<div class="legend">' + series.map((x) => "<span><i style=\"background:" + (x.color || "var(--brand)") + "\"></i>" + K.esc(x.name) + "</span>").join("") + "</div>";
    return s;
  };

  U.donut = function (o) {
    const data = (o.data || []).filter((d) => d.value > 0);
    const size = o.size || 168, th = o.thickness || 20;
    const total = K.sum(data, (d) => d.value) || 1;
    const r = (size - th) / 2, c = 2 * Math.PI * r;
    let off = 0, s = '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + " " + size + '" style="transform:rotate(-90deg)">';
    s += '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="var(--surface-3)" stroke-width="' + th + '"/>';
    data.forEach((d) => {
      const len = (d.value / total) * c;
      s += '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + (d.color || "var(--brand)") + '" stroke-width="' + th + '" stroke-dasharray="' + len + " " + (c - len) + '" stroke-dashoffset="' + -off + '" stroke-linecap="butt"><title>' + K.esc(d.label) + ": " + K.fa(K.sep(d.value)) + "</title></circle>";
      off += len;
    });
    s += "</svg>";
    return s;
  };

  U.legend = (data) => '<div class="legend">' + data.map((d) => '<span><i style="background:' + (d.color || "var(--brand)") + '"></i>' + K.esc(d.label) + (d.extra ? " — " + d.extra : "") + "</span>").join("") + "</div>";

  U.spark = function (points, color) {
    const w = 120, h = 34, max = Math.max(1, ...points), n = Math.max(1, points.length - 1);
    const d = points.map((v, i) => (i ? "L" : "M") + ((w * i) / n).toFixed(1) + " " + (h - 3 - ((h - 6) * v) / max).toFixed(1)).join(" ");
    return '<svg class="spark" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none"><path d="' + d + '" fill="none" stroke="' + (color || "var(--brand)") + '" stroke-width="2" stroke-linecap="round"/></svg>';
  };

  /* --------------------------- Jalali date picker ------------------------ */
  U.dateField = (o) => {
    const iso = o.value || "";
    const d = iso ? K.fromKey(iso) : null;
    return '<div class="field' + (o.cls ? " " + o.cls : "") + '">' + (o.label ? "<label>" + K.esc(o.label) + "</label>" : "") +
      '<div style="position:relative"><input class="inp jdate" id="' + o.id + '" data-iso="' + K.attr(iso) + '" ' +
      'value="' + K.attr(d ? K.fmtJ(d, "long") : "") + '" placeholder="' + K.esc(o.placeholder || "انتخاب تاریخ شمسی") + '" ' +
      'style="padding-inline-end:36px;cursor:pointer" readonly>' +
      '<span style="position:absolute;inset-inline-end:11px;top:9px;color:var(--text-3);pointer-events:none">' + K.icon("calendar") + "</span></div>" +
      (o.hint ? '<p class="hint">' + o.hint + "</p>" : "") + "</div>";
  };
  U.dateValue = (id) => { const el = K.$("#" + id); return el ? (el.dataset.iso || "") : ""; };
  U.dateSet = (id, iso) => {
    const el = K.$("#" + id); if (!el) return;
    el.dataset.iso = iso || "";
    el.value = iso ? K.fmtJ(K.fromKey(iso), "long") : "";
  };

  U.pickDate = function (opts) {
    const cur = opts.value ? K.fromKey(opts.value) : K.today();
    let view = K.toJ(cur);
    let sel = opts.value || "";
    const m = K.modal({
      title: opts.title || "انتخاب تاریخ", icon: "calendar", slim: true, focus: false,
      body: '<div id="dp"></div>' +
        '<div style="display:flex;gap:8px;margin-top:12px">' +
        '<button class="btn btn-s" id="dp-today" style="flex:1">امروز</button>' +
        '<button class="btn btn-s" id="dp-tom" style="flex:1">فردا</button>' +
        '<button class="btn btn-s" id="dp-week" style="flex:1">هفتهٔ بعد</button>' +
        '<button class="btn btn-s btn-d" id="dp-clear" style="flex:1">پاک کردن</button></div>',
      foot: '<div class="sp"></div><button class="btn" data-close>انصراف</button><button class="btn btn-p" id="dp-ok">تأیید</button>'
    });
    function paint() {
      const first = K.toG(view.jy, view.jm, 1);
      const len = K.jMonthLen(view.jy, view.jm);
      const startCol = (first.getDay() + 1) % 7;
      const hj = K.toH(first);
      let html = '<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">' +
        '<button class="btn btn-g btn-ico btn-s" id="dp-prev">' + K.icon("chevronR") + "</button>" +
        '<div style="flex:1;text-align:center"><b style="font-size:14px">' + K.esc(K.J_MONTHS[view.jm - 1]) + " " + K.fa(view.jy) + "</b>" +
        '<div class="hint" style="font-size:10px">' + (hj ? K.esc(K.H_MONTHS[hj.hm - 1]) + " " + K.fa(hj.hy) : "") + "</div></div>" +
        '<button class="btn btn-g btn-ico btn-s" id="dp-next">' + K.icon("chevronL") + "</button></div>" +
        '<div class="cal-grid" style="gap:3px">' + K.WD_S.map((w) => '<div class="cal-dow" style="padding:3px 0">' + w + "</div>").join("");
      for (let i = 0; i < startCol; i++) {
        const dd = K.addDays(first, -(startCol - i));
        html += '<div class="cal-cell out" style="min-height:34px;padding:2px;align-items:center;justify-content:center;cursor:default">' + '<span style="font-size:11px;color:var(--text-3)">' + K.fa(K.toJ(dd).jd) + "</span></div>";
      }
      for (let i = 1; i <= len; i++) {
        const date = K.toG(view.jy, view.jm, i);
        const key = K.fmtG(date);
        const isToday = key === K.fmtG(K.today());
        const isSel = key === sel;
        const dow = (date.getDay() + 1) % 7;
        html += '<div class="cal-cell' + (isToday ? " today" : "") + '" data-d="' + key + '" style="min-height:34px;padding:2px;align-items:center;justify-content:center;' +
          (isSel ? "background:var(--brand);border-color:var(--brand)" : "") + (dow === 6 && !isSel ? ";background:var(--danger-soft)" : "") + '">' +
          '<span style="font-size:12.5px;font-weight:600;' + (isSel ? "color:#fff" : "") + '">' + K.fa(i) + "</span></div>";
      }
      html += "</div>";
      m.body.querySelector("#dp").innerHTML = html;
      const p = m.body.querySelector("#dp-prev"), n = m.body.querySelector("#dp-next");
      p.onclick = () => { view.jm--; if (view.jm < 1) { view.jm = 12; view.jy--; } paint(); };
      n.onclick = () => { view.jm++; if (view.jm > 12) { view.jm = 1; view.jy++; } paint(); };
      m.body.querySelector("#dp").addEventListener("click", (e) => {
        const c = e.target.closest("[data-d]"); if (!c) return;
        sel = c.dataset.d; paint();
      });
    }
    paint();
    m.body.querySelector("#dp-today").onclick = () => { sel = K.fmtG(K.today()); view = K.toJ(K.today()); paint(); };
    m.body.querySelector("#dp-tom").onclick = () => { sel = K.fmtG(K.addDays(K.today(), 1)); view = K.toJ(K.fromKey(sel)); paint(); };
    m.body.querySelector("#dp-week").onclick = () => { sel = K.fmtG(K.addDays(K.today(), 7)); view = K.toJ(K.fromKey(sel)); paint(); };
    m.body.querySelector("#dp-clear").onclick = () => { m.close(); if (opts.onPick) opts.onPick(""); };
    m.foot.querySelector("#dp-ok").onclick = () => { m.close(); if (opts.onPick) opts.onPick(sel); };
  };

  U.bindDates = function (root) {
    (root || document).addEventListener("click", (e) => {
      const el = e.target.closest(".jdate"); if (!el) return;
      U.pickDate({ value: el.dataset.iso, title: (el.closest(".field") || {}).textContent, onPick: (iso) => U.dateSet(el.id, iso) });
    });
  };
  U.bindTags = function (root) {
    (root || document).addEventListener("click", (e) => {
      const b = e.target.closest("[data-tag]"); if (!b) return;
      const inp = b.closest(".field").querySelector("input"); if (!inp) return;
      const cur = inp.value.split(/[،,]/).map((s) => s.trim()).filter(Boolean);
      const t = b.dataset.tag;
      if (!cur.includes(t)) cur.push(t);
      inp.value = cur.join("، ");
    });
  };

  /* -------------------------------- kanban ------------------------------- */
  U.kanban = function (root, o) {
    const cols = o.cols || [];
    let html = '<div class="kb' + (o.fit ? " kb-fit" : "") + '" id="' + (o.id || "kb") + '">';
    cols.forEach((c) => {
      const items = c.items || [];
      const sum = K.sum(items, (x) => (o.sumOf ? o.sumOf(x) : 0));
      /* سرصفحهٔ دوخطی برای قیف فروش (با شمارهٔ مرحله) */
      const head = (c.n !== undefined)
        ? '<div class="kb-head">' + (c.n ? '<span class="kb-step">' + K.esc(c.n) + "</span>" : "") +
          '<div style="flex:1"></div>' +
          '<span class="kb-count">' + K.fa(items.length) + "</span>" +
          (o.onAdd ? '<button class="btn btn-g btn-ico btn-s" data-add="' + K.attr(c.id) + '">' + K.icon("plus") + "</button>" : "") +
          "</div>" +
          '<div class="kb-name"><i class="dot" style="background:' + (c.color || "var(--brand)") + '"></i><b>' + K.esc(c.name) + "</b></div>"
        : '<div class="kb-head"><i class="dot" style="background:' + (c.color || "var(--brand)") + '"></i>' +
          "<b>" + K.esc(c.name) + '</b><span class="kb-count">' + K.fa(items.length) + "</span>" +
          '<div style="flex:1"></div>' +
          (c.wip && items.length > c.wip ? '<span class="badge b-warn" title="محدودیت کار همزمان">' + K.fa(items.length) + "/" + K.fa(c.wip) + "</span>" : "") +
          (o.onAdd ? '<button class="btn btn-g btn-ico btn-s" data-add="' + K.attr(c.id) + '">' + K.icon("plus") + "</button>" : "") +
          "</div>";
      html += '<div class="kb-col" data-col="' + K.attr(c.id) + '">' +
        head +
        '<div class="kb-body" data-drop="' + K.attr(c.id) + '">' +
        (items.length ? items.map((x) => '<div class="kb-card" draggable="true" data-id="' + K.attr(x.id) + '">' + o.card(x, c) + "</div>").join("")
          : '<div class="hint" style="text-align:center;padding:14px 4px">خالی</div>') +
        "</div>" +
        (sum ? '<div style="padding:7px 12px;border-top:1px solid var(--line)" class="hint">جمع: <b style="color:var(--text)">' + K.moneyShort(sum) + " تومان</b></div>" : "") +
        "</div>";
    });
    html += "</div>";
    root.insertAdjacentHTML("beforeend", html);
    const kb = K.$("#" + (o.id || "kb"), root);
    let dragId = null;

    kb.addEventListener("dragstart", (e) => {
      const card = e.target.closest(".kb-card"); if (!card) return;
      dragId = card.dataset.id; card.classList.add("drag");
      e.dataTransfer.effectAllowed = "move";
      try { e.dataTransfer.setData("text/plain", dragId); } catch (x) { }
    });
    kb.addEventListener("dragend", (e) => {
      const card = e.target.closest(".kb-card"); if (card) card.classList.remove("drag");
      K.$$(".kb-body", kb).forEach((b) => b.classList.remove("over"));
    });
    kb.addEventListener("dragover", (e) => {
      const body = e.target.closest("[data-drop]"); if (!body) return;
      e.preventDefault(); e.dataTransfer.dropEffect = "move";
      K.$$(".kb-body", kb).forEach((b) => b.classList.toggle("over", b === body));
    });
    kb.addEventListener("drop", (e) => {
      const body = e.target.closest("[data-drop]"); if (!body) return;
      e.preventDefault(); body.classList.remove("over");
      const id = dragId || e.dataTransfer.getData("text/plain");
      if (id && o.onMove) o.onMove(id, body.dataset.drop);
      dragId = null;
    });
    kb.addEventListener("click", (e) => {
      const add = e.target.closest("[data-add]"); if (add) { if (o.onAdd) o.onAdd(add.dataset.add); return; }
      const card = e.target.closest(".kb-card"); if (card) { if (o.onCard) o.onCard(card.dataset.id); return; }
    });
    return kb;
  };

  /* -------------------------------- table -------------------------------- */
  U.table = function (cols, rows, o) {
    o = o || {};
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      cols.map((c) => '<th' + (c.w ? ' style="width:' + c.w + '"' : "") + (c.cls ? ' class="' + c.cls + '"' : "") + ">" + K.esc(c.t) + "</th>").join("") +
      "</tr></thead><tbody>" + (rows.length ? rows.join("") : '<tr><td colspan="' + cols.length + '">' + U.empty(o.emptyIcon || "inbox", o.empty || "موردی ثبت نشده") + "</td></tr>") + "</tbody></table></div>";
  };
  U.td = (v, cls) => "<td" + (cls ? ' class="' + cls + '"' : "") + ">" + v + "</td>";

  /* -------------------------------- forms -------------------------------- */
  U.formModal = function (o) {
    const m = K.modal({
      title: o.title, icon: o.icon, wide: o.wide, slim: o.slim,
      body: '<form id="frm" autocomplete="off">' + o.body + "</form>",
      foot: (o.foot === null ? null : (o.foot || "") + '<div class="sp"></div>' +
        '<button class="btn" data-close>انصراف</button>' +
        '<button class="btn btn-p" id="frm-ok">' + K.esc(o.ok || "ذخیره") + "</button>")
    });
    if (o.after) o.after(m);
    if (o.onSubmit) {
      const ok = () => {
        const fd = {};
        K.$$("#frm [data-name]", m.body).forEach((el) => {
          let v = el.dataset.iso !== undefined && el.classList.contains("jdate") ? el.dataset.iso : el.value;
          if (el.type === "checkbox") v = el.checked;
          if (el.type === "number") v = el.value === "" ? 0 : Number(K.en(el.value));
          fd[el.dataset.name] = v;
        });
        const r = o.onSubmit(fd, m);
        if (r !== false) m.close();
      };
      const b = m.foot.querySelector("#frm-ok"); if (b) b.onclick = ok;
      m.body.querySelector("#frm").addEventListener("submit", (e) => { e.preventDefault(); ok(); });
      m.body.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.tagName !== "TEXTAREA") { e.preventDefault(); ok(); } });
    }
    return m;
  };

  U.tagsFrom = (s) => String(s || "").split(/[،,]/).map((x) => x.trim()).filter(Boolean);

  U.priorityBadge = (p) => {
    const map = { high: ["بالا", "b-dang", "up"], med: ["متوسط", "b-warn", "dot"], low: ["پایین", "b-mute", "down"] };
    const x = map[p] || map.low;
    return U.badge(x[0], x[1], x[2]);
  };

  U.progressPicker = (id, val) =>
    '<div class="field"><label>پیشرفت: <b id="' + id + '-lbl">' + K.fa(val || 0) + '٪</b></label>' +
    '<input type="range" min="0" max="100" step="5" value="' + (val || 0) + '" class="inp" id="' + id + '" data-name="progress" style="height:30px;padding:0" oninput="K.$(\'#' + id + '-lbl\').textContent=K.fa(this.value)+\'٪\'"></div>';

  /* --------------------------- multi-select list ------------------------- */
  U.checkList = function (items, selected, name) {
    return '<div class="field"><label>انتخاب موارد</label><div style="max-height:170px;overflow-y:auto;border:1px solid var(--line);border-radius:var(--r-sm);padding:6px">' +
      (items.length ? items.map((x) => '<label style="display:flex;align-items:center;gap:8px;padding:5px 7px;border-radius:7px;cursor:pointer">' +
        '<input type="checkbox" data-multi="' + K.attr(name || "sel") + '" value="' + K.attr(x.id) + '"' + ((selected || []).includes(x.id) ? " checked" : "") + "><span>" + K.esc(x.t) + "</span></label>").join("") : '<p class="hint" style="padding:8px">موردی موجود نیست</p>') +
      "</div></div>";
  };
  U.multiValue = (root, name) => K.$$('[data-multi="' + (name || "sel") + '"]', root).filter((c) => c.checked).map((c) => c.value);

  /* ------------------------------ checklist ------------------------------ */
  U.checklistEditor = function (list, idp) {
    const rows = (list || []).map((c, i) =>
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px" data-cl="' + i + '">' +
      '<button type="button" class="btn btn-g btn-ico btn-s" data-toggle="' + i + '" title="وضعیت">' + K.icon(c.done ? "checkCircle" : "check") + "</button>" +
      '<input class="inp" data-clt="' + i + '" value="' + K.attr(c.t) + '" placeholder="عنوان مرحله">' +
      '<button type="button" class="btn btn-g btn-ico btn-s" data-del="' + i + '">' + K.icon("trash") + "</button></div>").join("");
    return '<div class="field"><label>چک‌لیست مراحل</label><div id="' + idp + '">' + rows + "</div>" +
      '<button type="button" class="btn btn-s" id="' + idp + '-add" style="margin-top:4px">' + K.icon("plus") + "افزودن مرحله</button></div>";
  };

  U.readChecklist = function (idp) {
    const out = [];
    K.$$("#" + idp + " [data-cl]").forEach((row) => {
      const t = row.querySelector("[data-clt]").value.trim();
      if (!t) return;
      const btn = row.querySelector("[data-toggle]");
      out.push({ id: K.uid("k"), t: t, done: btn.dataset.done === "1" });
    });
    return out;
  };
  U.bindChecklist = function (root, idp) {
    const host = root.querySelector("#" + idp); if (!host) return;
    host.addEventListener("click", (e) => {
      const t = e.target.closest("[data-toggle]");
      if (t) { const i = t.dataset.toggle; const done = t.dataset.done === "1"; t.dataset.done = done ? "0" : "1"; t.innerHTML = K.icon(done ? "check" : "checkCircle"); return; }
      const d = e.target.closest("[data-del]");
      if (d) { host.querySelector('[data-cl="' + d.dataset.del + '"]').remove(); }
    });
    const add = root.querySelector("#" + idp + "-add");
    if (add) add.onclick = () => {
      const i = host.children.length;
      host.insertAdjacentHTML("beforeend", '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px" data-cl="' + i + '">' +
        '<button type="button" class="btn btn-g btn-ico btn-s" data-toggle="' + i + '">' + K.icon("check") + "</button>" +
        '<input class="inp" data-clt="' + i + '" placeholder="عنوان مرحله">' +
        '<button type="button" class="btn btn-g btn-ico btn-s" data-del="' + i + '">' + K.icon("trash") + "</button></div>");
      host.querySelector('[data-clt="' + i + '"]').focus();
    };
    K.$$("[data-toggle]", host).forEach((b) => { const c = b.closest("[data-cl]").querySelector("[data-clt]"); if (c) b.dataset.done = "0"; });
  };

  /* ------------------------------ print ---------------------------------- */
  U.printNode = function (html, title) {
    const w = window.open("", "_blank", "width=900,height=1000");
    if (!w) { K.toast("پنجرهٔ چاپ باز نشد — پاپ‌آپ را فعال کنید", "err"); return; }
    const css = Array.from(document.querySelectorAll("style")).map((s) => s.textContent).join("\n");
    w.document.write("<!DOCTYPE html><html lang='fa' dir='rtl'><head><meta charset='utf-8'><title>" + K.esc(title || "چاپ") + "</title><style>" + css + "</style>" +
      "<style>body{background:#fff;overflow:visible;padding:24px;font-family:Vazirmatn,Tahoma,sans-serif}.no-print{display:none}</style></head><body>" + html + "</body></html>");
    w.document.close();
    setTimeout(() => { w.focus(); w.print(); }, 500);
  };

  /* ------------------------------ tags cloud ----------------------------- */
  U.tagPicker = (id, all) => '<input class="inp" id="' + id + '" list="' + id + '-list" placeholder="برچسب‌ها (با ویرگول)">' +
    '<datalist id="' + id + '-list">' + (all || []).map((t) => '<option value="' + K.attr(t) + '">').join("") + "</datalist>";

  K.ui = U;
})(window.K);
