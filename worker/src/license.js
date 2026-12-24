/* ==========================================================================
   KarYar Worker — license verification (Ed25519)
   Uses the shared license-core.js so app / tool / server stay in sync.
   ========================================================================== */
import { json, error, readJson } from "./http.js";
import KaryarLicense from "../../licensing/license-core.js";

export async function handleLicenseVerify(request, env) {
  let body;
  try { body = await readJson(request, 16 * 1024); } catch (e) { return error(400, "bad_request", "درخواست نامعتبر"); }
  const token = String(body.token || "").trim();
  if (!token) return error(400, "bad_request", "کد لایسنس لازم است");
  const pub = env.LICENSE_PUBKEY || "";
  if (!pub) return error(503, "license_disabled", "کلید عمومی لایسنس روی سرور تنظیم نشده است");

  const res = await KaryarLicense.verify(token, pub);
  if (!res.ok) return json({ ok: false, valid: false, reason: res.reason });
  const pol = KaryarLicense.checkPolicy(res.payload, { appVersion: body.appVersion || env.APP_VERSION || "0.0.0" });
  return json({
    ok: true,
    valid: pol.ok,
    reason: pol.reason,
    daysLeft: pol.daysLeft,
    payload: res.payload
  });
}

export function handleLicenseInfo(env) {
  return json({
    ok: true,
    algorithm: "Ed25519",
    format: "KRY1",
    keyId: env.LICENSE_PUBKEY ? KaryarLicense.keyId(env.LICENSE_PUBKEY) : null,
    appVersion: env.APP_VERSION || "0.0.0"
  });
}
