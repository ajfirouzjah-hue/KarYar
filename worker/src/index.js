/* ==========================================================================
   KarYar Worker — entry point
   Routes:
     /api/*   -> JSON API (health, version, sync, license verify)
     others   -> static assets (dist/web) via the ASSETS binding
   ========================================================================== */
import { json, preflight, error } from "./http.js";
import { handleSync } from "./sync.js";
import { handleLicenseVerify, handleLicenseInfo } from "./license.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (!url.pathname.startsWith("/api/")) {
      // Static assets (PWA). Falls back to SPA handling configured in wrangler.jsonc.
      return env.ASSETS.fetch(request);
    }

    if (request.method === "OPTIONS") return preflight(request);

    try {
      if (url.pathname === "/api/health" && request.method === "GET") {
        return json({
          ok: true,
          app: "karyar",
          version: env.APP_VERSION || "0.0.0",
          sync: !!env.DB,
          time: new Date().toISOString()
        });
      }

      if (url.pathname === "/api/version" && request.method === "GET") {
        return json({
          app: "karyar",
          version: env.APP_VERSION || "0.0.0",
          channel: env.CHANNEL || "stable",
          minApp: env.MIN_APP || "2.0.0",
          docs: env.DOCS_URL || "https://github.com/ajfirouzjah-hue/KarYar"
        });
      }

      if (url.pathname.startsWith("/api/sync/")) {
        return await handleSync(request, env, url);
      }

      if (url.pathname === "/api/license/verify" && request.method === "POST") {
        return await handleLicenseVerify(request, env);
      }

      if (url.pathname === "/api/license/info" && request.method === "GET") {
        return handleLicenseInfo(env);
      }

      return error(404, "not_found", "مسیر پیدا نشد");
    } catch (e) {
      return error(500, "server_error", String((e && e.message) || e));
    }
  }
};
