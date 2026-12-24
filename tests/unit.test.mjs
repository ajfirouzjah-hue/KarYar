/* Unit tests for the shared license core (Node, no browser needed).
   Run: node tests/unit.test.mjs  (or npm run test:unit) */
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const L = require(path.join(ROOT, "licensing", "license-core.js"));

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; console.log("  ✅ " + name); }
  catch (e) { fail++; console.log("  ❌ " + name + " → " + (e && e.message)); }
}

const kp = await L.generateKeyPair();
const other = await L.generateKeyPair();

console.log("\n=== license-core ===");

await t("key pair has 32-byte raw public key and pkcs8 private key", () => {
  assert.equal(L.b64uToBytes(kp.publicKey).length, 32);
  assert.ok(L.b64uToBytes(kp.privateKey).length > 40);
  assert.equal(L.keyId(kp.publicKey).length, 8);
});

const issued = await L.issue({ plan: "pro", holder: "تستر", months: 12, note: "unit" }, kp.privateKey);

await t("issue → token starts with KRY1 and has 3 parts", () => {
  assert.ok(issued.token.startsWith("KRY1."));
  assert.equal(issued.token.split(".").length, 3);
  assert.equal(issued.payload.product, "karyar");
  assert.equal(issued.payload.v, 1);
});

await t("verify accepts a valid token", async () => {
  const r = await L.verify(issued.token, kp.publicKey);
  assert.equal(r.ok, true);
  assert.equal(r.payload.holder, "تستر");
});

await t("verify rejects a token signed with another key", async () => {
  const r = await L.verify(issued.token, other.publicKey);
  assert.equal(r.ok, false);
  assert.equal(r.reason, "bad-signature");
});

await t("verify rejects a tampered payload", async () => {
  const parts = issued.token.split(".");
  const p = JSON.parse(L.b64uToStr(parts[1]));
  p.plan = "lifetime"; p.expires = null;
  const forged = parts[0] + "." + L.strToB64u(JSON.stringify(p)) + "." + parts[2];
  const r = await L.verify(forged, kp.publicKey);
  assert.equal(r.ok, false);
  assert.equal(r.reason, "bad-signature");
});

await t("policy: valid license passes", () => {
  const r = L.checkPolicy(issued.payload, { appVersion: "2.3.0" });
  assert.equal(r.ok, true);
  assert.ok(r.daysLeft > 300);
});

await t("policy: expired license fails", () => {
  const r = L.checkPolicy(issued.payload, { appVersion: "2.3.0", now: "2030-01-01T00:00:00Z" });
  assert.equal(r.ok, false);
  assert.equal(r.reason, "expired");
});

await t("policy: minApp blocks old app, allows newer app", () => {
  const p = Object.assign({}, issued.payload, { minApp: "2.3.0" });
  assert.equal(L.checkPolicy(p, { appVersion: "2.2.0" }).ok, false);
  assert.equal(L.checkPolicy(p, { appVersion: "2.3.0" }).ok, true);
  assert.equal(L.checkPolicy(p, { appVersion: "9.9.9" }).ok, true, "future versions keep accepting old licenses");
});

await t("policy: lifetime license has no expiry", async () => {
  const r = await L.issue({ plan: "lifetime", holder: "مالک", months: -1 }, kp.privateKey);
  assert.equal(r.payload.expires, null);
  assert.equal(L.checkPolicy(r.payload, { appVersion: "9.0.0", now: "2040-01-01" }).ok, true);
});

await t("policy: wrong product rejected", () => {
  const p = Object.assign({}, issued.payload, { product: "other" });
  assert.equal(L.checkPolicy(p, { appVersion: "2.3.0" }).ok, false);
});

await t("format: unsupported payload version rejected", () => {
  const bad = "KRY1." + L.strToB64u(JSON.stringify({ v: 99, product: "karyar" })) + ".AAAA";
  assert.equal(L.parse(bad).reason, "unsupported-format");
});

await t("format: garbage rejected", () => {
  assert.equal(L.parse("hello").ok, false);
  assert.equal(L.parse("KRY1.!!!.!!").ok, false);
});

await t("trial durations: addMonths clamps end-of-month", () => {
  const d = L.addMonths(new Date("2026-01-31T00:00:00Z"), 1);
  assert.equal(d.toISOString().slice(0, 10), "2026-02-28");
});

await t("committed public key matches seller key (if present locally)", () => {
  const pubFile = path.join(ROOT, "licensing", "public-key.txt");
  const keyFile = path.join(ROOT, "licensing", "keys-private", "seller-key.json");
  if (!fs.existsSync(pubFile)) return; // nothing committed yet
  const pub = fs.readFileSync(pubFile, "utf8").trim();
  assert.equal(L.b64uToBytes(pub).length, 32);
  if (fs.existsSync(keyFile)) {
    const k = JSON.parse(fs.readFileSync(keyFile, "utf8"));
    assert.equal(k.publicKey, pub, "public-key.txt must match seller-key.json");
  }
});

console.log(`\n  ✅ موفق: ${pass}   ❌ ناموفق: ${fail}`);
process.exit(fail ? 1 : 0);
