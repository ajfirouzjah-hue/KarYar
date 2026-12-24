/* ==========================================================================
   02 — Crypto layer
   Envelope encryption:  password --PBKDF2--> KEK --AES-GCM--> wraps DEK
   DEK (random 256-bit) encrypts the actual database with AES-256-GCM.
   An optional recovery key can unwrap the same DEK if the password is lost.
   ========================================================================== */
(function (K) {
  "use strict";

  const subtle = (window.crypto && window.crypto.subtle) ? window.crypto.subtle : null;
  const ITER = 310000;
  const te = new TextEncoder(), td = new TextDecoder();

  function rnd(n) { const a = new Uint8Array(n); window.crypto.getRandomValues(a); return a; }
  function b64(buf) {
    const b = new Uint8Array(buf); let s = "";
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function unb64(str) {
    const s = atob(str), a = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }

  const C = {
    available: () => !!subtle,
    ITER: ITER,

    async kek(password, salt, iter) {
      const base = await subtle.importKey("raw", te.encode(password), "PBKDF2", false, ["deriveKey"]);
      return subtle.deriveKey(
        { name: "PBKDF2", salt: salt, iterations: iter || ITER, hash: "SHA-256" },
        base, { name: "AES-GCM", length: 256 }, false, ["wrapKey", "unwrapKey", "encrypt", "decrypt"]
      );
    },

    newDEK() { return subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]); },

    async wrap(kekKey, dek) {
      const iv = rnd(12);
      const raw = await subtle.exportKey("raw", dek);
      const ct = await subtle.encrypt({ name: "AES-GCM", iv: iv }, kekKey, raw);
      return { iv: b64(iv), ct: b64(ct) };
    },

    async unwrap(kekKey, wrapped) {
      const raw = await subtle.decrypt({ name: "AES-GCM", iv: unb64(wrapped.iv) }, kekKey, unb64(wrapped.ct));
      return subtle.importKey("raw", raw, { name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
    },

    async encrypt(dek, obj) {
      const iv = rnd(12);
      const ct = await subtle.encrypt({ name: "AES-GCM", iv: iv }, dek, te.encode(JSON.stringify(obj)));
      return { iv: b64(iv), ct: b64(ct) };
    },

    async decrypt(dek, blob) {
      const pt = await subtle.decrypt({ name: "AES-GCM", iv: unb64(blob.iv) }, dek, unb64(blob.ct));
      return JSON.parse(td.decode(pt));
    },

    async sha(text) {
      const h = await subtle.digest("SHA-256", te.encode(text));
      return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, "0")).join("");
    },

    /* human-friendly recovery code: 4 groups of 5 chars from an unambiguous set */
    recoveryCode() {
      const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const r = rnd(24); let s = "";
      for (let i = 0; i < 24; i++) { if (i && i % 6 === 0) s += "-"; s += A[r[i] % A.length]; }
      return s;
    },

    strength(pw) {
      let s = 0;
      if (!pw) return { score: 0, label: "خالی", color: "var(--text-3)" };
      if (pw.length >= 8) s++; if (pw.length >= 12) s++; if (pw.length >= 16) s++;
      if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
      if (/\d/.test(pw)) s++;
      if (/[^A-Za-z0-9]/.test(pw)) s++;
      if (/^(.)\1+$/.test(pw) || /^(?:123|abc|qwe|admin|password)/i.test(pw)) s = 1;
      const map = [
        { label: "بسیار ضعیف", color: "#e5484d" }, { label: "ضعیف", color: "#e5484d" },
        { label: "متوسط", color: "#d98400" }, { label: "خوب", color: "#0b8ce8" },
        { label: "قوی", color: "#12a150" }, { label: "بسیار قوی", color: "#12a150" },
        { label: "عالی", color: "#12a150" }
      ];
      const i = K.clamp(s, 0, 6);
      return { score: i, label: map[i].label, color: map[i].color, pct: Math.round((i / 6) * 100) };
    }
  };

  K.crypto = C;
})(window.K);
