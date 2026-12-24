#!/usr/bin/env node
/* ==========================================================================
   Generate (or inspect) the KarYar seller key pair.

   Outputs:
     licensing/keys-private/seller-key.json  <- SECRET. Never commit / never ship.
     licensing/public-key.txt                <- safe to commit; embedded in the app.

   Usage:
     node scripts/license-keys.mjs            (create if missing, else show info)
     node scripts/license-keys.mjs --force    (rotate keys — old licenses break!)
   ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const L = require(path.join(ROOT, "licensing", "license-core.js"));

const PRIV_DIR = path.join(ROOT, "licensing", "keys-private");
const KEY_FILE = path.join(PRIV_DIR, "seller-key.json");
const PUB_FILE = path.join(ROOT, "licensing", "public-key.txt");
const FORCE = process.argv.includes("--force");

async function main() {
  if (fs.existsSync(KEY_FILE) && !FORCE) {
    const k = JSON.parse(fs.readFileSync(KEY_FILE, "utf8"));
    console.log("✓ کلید فروشنده موجود است:");
    console.log("  kid        :", k.kid);
    console.log("  public key :", k.publicKey);
    console.log("  fingerprint:", L.keyId(k.publicKey));
    console.log("  created    :", k.createdAt);
    if (!fs.existsSync(PUB_FILE)) {
      fs.writeFileSync(PUB_FILE, k.publicKey + "\n", "utf8");
      console.log("  → licensing/public-key.txt نوشته شد");
    }
    return;
  }
  if (FORCE && fs.existsSync(KEY_FILE)) {
    const bak = KEY_FILE.replace(/\.json$/, `.backup-${Date.now()}.json`);
    fs.copyFileSync(KEY_FILE, bak);
    console.log("! کلید قبلی پشتیبان شد:", path.relative(ROOT, bak));
    console.log("! توجه: لایسنس‌های صادرشده با کلید قبلی دیگر معتبر نیستند.");
  }
  fs.mkdirSync(PRIV_DIR, { recursive: true });
  const kp = await L.generateKeyPair();
  kp.product = "karyar";
  kp.note = "SELLER PRIVATE KEY — keep offline, never publish. Rotating it invalidates every issued license.";
  fs.writeFileSync(KEY_FILE, JSON.stringify(kp, null, 2), "utf8");
  fs.writeFileSync(PUB_FILE, kp.publicKey + "\n", "utf8");
  console.log("✓ کلید فروشنده ساخته شد:");
  console.log("  private :", path.relative(ROOT, KEY_FILE), "(محرمانه — در گیت نیست)");
  console.log("  public  :", path.relative(ROOT, PUB_FILE));
  console.log("  public key :", kp.publicKey);
  console.log("  fingerprint:", L.keyId(kp.publicKey));
}

main().catch((e) => { console.error("✗", e.message); process.exit(1); });
