#!/usr/bin/env node
/* ==========================================================================
   Build licensing/LicenseGen.html (seller tool, self-contained, offline).

   Default : public version — the private key is NOT embedded; the seller
             imports licensing/keys-private/seller-key.json once (stored in the
             browser's localStorage). Safe to publish on GitHub.
   --embed : private convenience copy -> licensing/LicenseGen-private.html with
             the key inlined. NEVER commit or share this file.
   ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EMBED = process.argv.includes("--embed");
const read = (p) => fs.readFileSync(p, "utf8");
const readJson = (p, d) => { try { return JSON.parse(read(p)); } catch { return d; } };

const version = readJson(path.join(ROOT, "version.json"), {}).version || "0.0.0";
const core = read(path.join(ROOT, "licensing", "license-core.js"));
const template = read(path.join(ROOT, "licensing", "LicenseGen.template.html"));
const keyFile = path.join(ROOT, "licensing", "keys-private", "seller-key.json");

let embedded = "null";
let outName = "LicenseGen.html";
if (EMBED) {
  if (!fs.existsSync(keyFile)) { console.error("✗ کلید فروشنده پیدا نشد. اول npm run license:keys را اجرا کنید."); process.exit(1); }
  const k = JSON.parse(read(keyFile));
  embedded = JSON.stringify({ alg: k.alg, kid: k.kid, publicKey: k.publicKey, privateKey: k.privateKey, createdAt: k.createdAt });
  outName = "LicenseGen-private.html";
}

const html = template
  .replace("/*__LICENSE_CORE__*/", () => core)
  .replace("__EMBED_KEY__", () => embedded)
  .replaceAll("__APP_VERSION__", () => version);

const out = path.join(ROOT, "licensing", outName);
fs.writeFileSync(out, html, "utf8");
console.log(`✓ ${path.relative(ROOT, out)} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)` + (EMBED ? " — کلید خصوصی جاسازی شد (محرمانه)" : " — عمومی (کلید جاسازی نشده)"));
