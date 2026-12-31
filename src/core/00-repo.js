/* ==========================================================================
   00-repo — لایهٔ Repository (DataStore) · فاز ۴ طرح جامع
   یک interface واحد برای همهٔ featureها: list صفحه‌بندی‌شده، get، insert،
   update با کنترل هم‌زمانی خوش‌بینانه (version)، حذف نرم، بازیابی، تراکنش.
   featureها با این لایه کار می‌کنند، نه مستقیم با ساختار ذخیره‌سازی.
   ========================================================================== */
(function (K) {
  "use strict";

  function arr(col) { return K.store.col(col); }
  function nowIso() { return new Date().toISOString(); }

  const repo = {
    /* فهرست صفحه‌بندی‌شده + مرتب‌سازی + فیلتر ساده */
    list(col, opts) {
      opts = opts || {};
      const pageSize = Math.max(1, Math.min(500, Number(opts.pageSize) || 20));
      const page = Math.max(1, Number(opts.page) || 1);
      let items = arr(col).slice();
      if (typeof opts.filter === "function") items = items.filter(opts.filter);
      if (opts.q) {
        const q = String(opts.q).toLowerCase();
        items = items.filter((r) => JSON.stringify(r).toLowerCase().indexOf(q) >= 0);
      }
      if (opts.sort) {
        const key = opts.sort, dir = opts.dir === "desc" ? -1 : 1;
        items.sort((a, b) => {
          const x = a && a[key], y = b && b[key];
          if (x == null && y == null) return 0;
          if (x == null) return 1;
          if (y == null) return -1;
          return (x > y ? 1 : x < y ? -1 : 0) * dir;
        });
      }
      const total = items.length;
      const pages = Math.max(1, Math.ceil(total / pageSize));
      const start = (page - 1) * pageSize;
      return { items: items.slice(start, start + pageSize), total: total, page: page, pageSize: pageSize, pages: pages };
    },

    get(col, id) { return K.store.get(col, id); },

    insert(col, obj) {
      const o = Object.assign({ version: 1 }, obj || {});
      if (!o.id) o.id = K.pure.ids.uuidv7();
      return K.store.insert(col, o);
    },

    /* کنترل هم‌زمانی خوش‌بینانه: اگر expectedVersion داده شود و نخواند → خطای conflict */
    update(col, id, patch, expectedVersion) {
      const cur = K.store.get(col, id);
      if (!cur) return null;
      if (expectedVersion != null && Number(cur.version || 1) !== Number(expectedVersion)) {
        const err = new Error("conflict");
        err.code = "conflict";
        err.current = cur;
        throw err;
      }
      const next = Object.assign({}, patch, { version: Number(cur.version || 1) + 1 });
      return K.store.update(col, id, next);
    },

    remove(col, id) { return K.store.remove(col, id); },
    restore(col, id) { return K.store.restore(col, id); },

    /* تراکنش ساده: در صورت خطا، داده به وضعیت قبل برمی‌گردد */
    transaction(fn) {
      const snap = JSON.stringify(K.store.data);
      try { return fn(repo); }
      catch (e) {
        try { K.store.data = JSON.parse(snap); K.bus.emit("reloaded"); } catch (x) { /* ignore */ }
        throw e;
      }
    },

    stats(col) {
      const all = arr(col);
      const deleted = (K.store.data && K.store.data.__trash || []).filter((t) => t.col === col).length;
      return { total: all.length, deleted: deleted };
    },

    health() { return K.health && K.health.count ? { issues: K.health.count(), checks: K.health.checks.length } : { issues: 0, checks: 0 }; }
  };

  K.repo = repo;
})(window.K = window.K || {});
