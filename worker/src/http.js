/* ==========================================================================
   KarYar Worker — HTTP helpers
   ========================================================================== */
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,x-karyar-auth",
  "Access-Control-Max-Age": "86400"
};

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...CORS }
  });
}

export function error(status, code, message) {
  return json({ ok: false, error: code, message }, status);
}

export function preflight() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function readJson(request, maxBytes = 2 * 1024 * 1024) {
  const len = Number(request.headers.get("content-length") || 0);
  if (len > maxBytes) throw new Error("payload_too_large");
  const text = await request.text();
  if (text.length > maxBytes) throw new Error("payload_too_large");
  try { return JSON.parse(text || "{}"); } catch { throw new Error("bad_json"); }
}

/* constant-time-ish string compare */
export function safeEqual(a, b) {
  const x = String(a || ""), y = String(b || "");
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}
