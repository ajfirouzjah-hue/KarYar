/* ==========================================================================
   KarYar Worker — zero-knowledge encrypted sync (D1)

   The server only ever stores:
     id         = sha256("karyar-sync-id:" + code)      (client-derived)
     auth_hash  = sha256("karyar-sync-auth:" + code)    (never the code)
     blob       = AES-GCM ciphertext of the user's data (key derived client-side)

   So the operator cannot read user data.
   ========================================================================== */
import { json, error, readJson, safeEqual } from "./http.js";

const ID_RE = /^[a-f0-9]{16,64}$/;
const MAX_BLOB = 1500 * 1024; // ~1.5 MB of base64 ciphertext

function noDb() {
  return error(503, "sync_disabled", "همگام‌سازی ابری روی این سرور فعال نیست. مالک سرور باید D1 را متصل کند.");
}

export async function handleSync(request, env, url) {
  if (!env.DB) return noDb();
  const id = url.pathname.slice("/api/sync/".length).replace(/\/+$/, "");
  if (!ID_RE.test(id)) return error(400, "bad_id", "شناسهٔ همگام‌سازی نامعتبر است");

  if (request.method === "GET") return getBlob(env, id, request);
  if (request.method === "PUT" || request.method === "POST") return putBlob(env, id, request);
  if (request.method === "DELETE") return deleteBlob(env, id, request);
  return error(405, "method_not_allowed", "متد پشتیبانی نمی‌شود");
}

async function getBlob(env, id, request) {
  const auth = request.headers.get("x-karyar-auth") || "";
  if (!auth) return error(401, "auth_required", "کد همگام‌سازی لازم است");
  const row = await env.DB.prepare("SELECT auth_hash, blob, updated_at, device FROM sync_blobs WHERE id = ?").bind(id).first();
  if (!row) return error(404, "not_found", "برای این کد هنوز داده‌ای ذخیره نشده است");
  if (!safeEqual(row.auth_hash, auth)) return error(403, "bad_auth", "کد همگام‌سازی اشتباه است");
  return json({ ok: true, blob: row.blob, updatedAt: row.updated_at, device: row.device || "" });
}

async function putBlob(env, id, request) {
  let body;
  try { body = await readJson(request, MAX_BLOB); } catch (e) { return error(413, "too_large", "حجم داده بیش از حد مجاز است"); }
  const auth = String(body.auth || request.headers.get("x-karyar-auth") || "");
  const blob = String(body.blob || "");
  const updatedAt = Number(body.updatedAt || Date.now());
  const device = String(body.device || "").slice(0, 64);
  if (!auth || auth.length < 32) return error(401, "auth_required", "کد همگام‌سازی لازم است");
  if (!blob || blob.length > MAX_BLOB) return error(413, "too_large", "حجم داده بیش از حد مجاز است");

  const cur = await env.DB.prepare("SELECT auth_hash, updated_at FROM sync_blobs WHERE id = ?").bind(id).first();
  if (cur && !safeEqual(cur.auth_hash, auth)) return error(403, "bad_auth", "کد همگام‌سازی اشتباه است");

  // last-write-wins with optimistic concurrency: refuse if server is newer
  if (cur && Number(cur.updated_at) > updatedAt) {
    return json({ ok: false, error: "conflict", updatedAt: cur.updated_at, message: "نسخهٔ ابری جدیدتر است؛ اول دریافت کنید." }, 409);
  }

  const now = Date.now();
  await env.DB.prepare(
    "INSERT INTO sync_blobs (id, auth_hash, blob, updated_at, device, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) " +
    "ON CONFLICT(id) DO UPDATE SET auth_hash = excluded.auth_hash, blob = excluded.blob, updated_at = excluded.updated_at, device = excluded.device, size = excluded.size"
  ).bind(id, auth, blob, updatedAt, device, blob.length, now).run();

  return json({ ok: true, updatedAt, size: blob.length });
}

async function deleteBlob(env, id, request) {
  let body = {};
  try { body = await readJson(request); } catch (e) { /* ignore */ }
  const auth = String(body.auth || request.headers.get("x-karyar-auth") || "");
  const cur = await env.DB.prepare("SELECT auth_hash FROM sync_blobs WHERE id = ?").bind(id).first();
  if (!cur) return json({ ok: true });
  if (!safeEqual(cur.auth_hash, auth)) return error(403, "bad_auth", "کد همگام‌سازی اشتباه است");
  await env.DB.prepare("DELETE FROM sync_blobs WHERE id = ?").bind(id).run();
  return json({ ok: true });
}
