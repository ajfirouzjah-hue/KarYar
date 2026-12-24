#!/usr/bin/env node
/* ==========================================================================
   Assemble a release folder:  releases/v<version>/
     CHANGELOG.md            (extracted from the root CHANGELOG.md)
     KarYar-<ver>.html/.bat  (single-file app + launcher)
     KarYar-<ver>-portable.zip / KarYar-Setup-<ver>.exe  (if built)
     LicenseGen-<ver>.html   (public seller tool, no private key inside)
     SHA256SUMS.txt
   and prepend a row to releases/RELEASES.md.

   Usage: npm run build && npm run license:build && npm run release
   ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const V = JSON.parse(fs.readFileSync(path.join(ROOT, "version.json"), "utf8"));
const ver = V.version;
const outDir = path.join(ROOT, "releases", "v" + ver);

const sha = (p) => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");

function changelogSection() {
  const md = fs.readFileSync(path.join(ROOT, "CHANGELOG.md"), "utf8").replace(/\r\n/g, "\n");
  const start = md.indexOf(`## [v${ver}]`);
  if (start < 0) return `# v${ver}\n\n(بدون ورودی در CHANGELOG.md)\n`;
  const rest = md.slice(start);
  const next = rest.indexOf("\n## [v", 10);
  return "# تغییرات نسخهٔ " + ver + " «" + (V.codename || "") + "»\n\n" + (next > 0 ? rest.slice(0, next) : rest).trim() + "\n";
}

function main() {
  if (!fs.existsSync(path.join(DIST, "KarYar.html"))) { console.error("✗ dist/KarYar.html نیست — اول npm run build"); process.exit(1); }
  fs.mkdirSync(outDir, { recursive: true });

  fs.writeFileSync(path.join(outDir, "CHANGELOG.md"), changelogSection(), "utf8");

  const copies = [
    [path.join(DIST, "KarYar.html"), `KarYar-${ver}.html`],
    [path.join(DIST, "KarYar.bat"), `KarYar-${ver}.bat`],
    [path.join(DIST, `KarYar-${ver}-portable.zip`), `KarYar-${ver}-portable.zip`],
    [path.join(DIST, `KarYar-Setup-${ver}.exe`), `KarYar-Setup-${ver}.exe`],
    [path.join(ROOT, "licensing", "LicenseGen.html"), `LicenseGen-${ver}.html`]
  ];
  const written = [];
  for (const [src, name] of copies) {
    if (!fs.existsSync(src)) { console.log("  · skipped (not built):", name); continue; }
    fs.copyFileSync(src, path.join(outDir, name));
    written.push(name);
  }

  const sums = written.map((n) => `${sha(path.join(outDir, n))}  ${n}`).join("\n") + "\n";
  fs.writeFileSync(path.join(outDir, "SHA256SUMS.txt"), sums, "utf8");

  console.log(`\n✓ releases/v${ver}/`);
  for (const n of written) console.log("   ·", n, `(${(fs.statSync(path.join(outDir, n)).size / 1024).toFixed(0)} KB)`);
  console.log("   · SHA256SUMS.txt");

  /* RELEASES.md */
  const relPath = path.join(ROOT, "releases", "RELEASES.md");
  let rel = fs.existsSync(relPath) ? fs.readFileSync(relPath, "utf8") : "# 📋 RELEASES — نسخه‌های منتشرشده\n\n| نسخه | تاریخ | پلتفرم‌ها | تغییرات | مسیر |\n|---|---|---|---|---|\n";
  const row = `| v${ver} «${V.codename || ""}» | ${V.date || ""} | دسکتاپ · پرتابل · نصبی · وب/PWA · اندروید | ${V.codenameEn || ""} — انتشار بزرگ: تم‌ها، لایسنس، ابر، PWA | \`releases/v${ver}/\` |`;
  if (!rel.includes(`| v${ver} `)) {
    const lines = rel.split("\n");
    const sep = lines.findIndex((l) => /^\|[-| ]+\|$/.test(l));
    if (sep >= 0) lines.splice(sep + 1, 0, row); else lines.push(row);
    fs.writeFileSync(relPath, lines.join("\n"), "utf8");
  }
}

main();
