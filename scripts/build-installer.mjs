#!/usr/bin/env node
/* ==========================================================================
   Build Windows packaging artifacts:
     dist/KarYar-<ver>-portable.zip   (unzip anywhere → double-click KarYar.bat)
     dist/KarYar-Setup-<ver>.exe      (self-extracting installer via IExpress)

   No external downloads: IExpress ships with Windows.
   Run after `npm run build`.  Usage: node scripts/build-installer.mjs [--portable-only]
   ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WIN = path.join(ROOT, "packaging", "windows");
const DIST = path.join(ROOT, "dist");
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, "version.json"), "utf8"));
const ver = VERSION.version;
const PORTABLE_ONLY = process.argv.includes("--portable-only");

const appHtml = path.join(DIST, "KarYar.html");
if (!fs.existsSync(appHtml)) { console.error("✗ dist/KarYar.html نیست — اول npm run build"); process.exit(1); }

const README = `KarYar ${ver} («${VERSION.codename}»)
=====================================

Portable (green) edition — nothing to install.

1) Keep KarYar.html and KarYar.bat together in one folder.
2) Double-click KarYar.bat  (opens in its own window with Chrome/Edge).
   Or just double-click KarYar.html to open in your default browser.
3) Your data is encrypted with your password and stored inside the browser
   profile on this computer. Nothing is sent to the internet.

Move to another computer:
  KarYar.html + a data export file (JSON or .karyar backup) is all you need.
  Settings > Backup > "Portable JSON export"  /  "Data transfer between devices".

Web / Android:
  Open the hosted address in Chrome/Edge and choose "Install app".
  Use the same sync code (Settings > Cloud sync) to keep devices in step.

License:
  First run starts a 1-month trial. Activate a license in
  Settings > About > "Manage license".
`;

/* ------------------------------ portable zip ------------------------------ */
function buildPortable() {
  const stage = path.join(os.tmpdir(), "karyar-portable-stage");
  fs.rmSync(stage, { recursive: true, force: true });
  fs.mkdirSync(stage, { recursive: true });
  fs.copyFileSync(appHtml, path.join(stage, "KarYar.html"));
  fs.copyFileSync(path.join(WIN, "KarYar.bat"), path.join(stage, "KarYar.bat"));
  fs.copyFileSync(path.join(WIN, "uninstall.cmd"), path.join(stage, "uninstall.cmd"));
  fs.writeFileSync(path.join(stage, "README.txt"), README.replace(/\n/g, "\r\n"), "utf8");
  const ico = path.join(ROOT, "packaging", "pwa", "icons", "karyar.ico");
  if (fs.existsSync(ico)) fs.copyFileSync(ico, path.join(stage, "karyar.ico"));

  const zip = path.join(DIST, `KarYar-${ver}-portable.zip`);
  try { fs.unlinkSync(zip); } catch { }
  execFileSync("powershell", ["-NoProfile", "-Command",
    `Compress-Archive -Path '${stage}\\*' -DestinationPath '${zip}' -Force`], { stdio: "pipe" });
  console.log(`  ✓ ${path.relative(ROOT, zip)}  (${(fs.statSync(zip).size / 1024).toFixed(0)} KB)`);
  return zip;
}

/* --------------------------- self-extracting exe -------------------------- */
function buildSetup() {
  const stage = path.join(os.tmpdir(), "karyar-setup-stage");
  fs.rmSync(stage, { recursive: true, force: true });
  fs.mkdirSync(stage, { recursive: true });
  const files = ["KarYar.html", "KarYar.bat", "install.cmd", "uninstall.cmd"];
  fs.copyFileSync(appHtml, path.join(stage, "KarYar.html"));
  for (const f of ["KarYar.bat", "install.cmd", "uninstall.cmd"]) fs.copyFileSync(path.join(WIN, f), path.join(stage, f));
  const ico = path.join(ROOT, "packaging", "pwa", "icons", "karyar.ico");
  if (fs.existsSync(ico)) fs.copyFileSync(ico, path.join(stage, "karyar.ico"));
  fs.writeFileSync(path.join(stage, "README.txt"), README.replace(/\n/g, "\r\n"), "utf8");
  files.push("karyar.ico", "README.txt");

  const target = path.join(os.tmpdir(), `KarYar-Setup-${ver}.exe`);
  try { fs.unlinkSync(target); } catch { }
  const sedPath = path.join(os.tmpdir(), "karyar-setup.sed");
  const strings = files.map((f, i) => `FILE${i}="${f}"`).join("\r\n");
  const entries = files.map((_, i) => `%FILE${i}%=`).join("\r\n");
  const sed = [
    "[Version]", "Class=IEXPRESS", "SEDVersion=3",
    "[Options]", "PackagePurpose=InstallApp", "ShowInstallProgramWindow=1", "HideExtractAnimation=0",
    "UseLongFileName=1", "InsideCompressed=0", "CAB_FixedSize=0", "CAB_ResvCodeSigning=0", "RebootMode=N",
    "InstallPrompt=%InstallPrompt%", "DisplayLicense=%DisplayLicense%", "FinishMessage=%FinishMessage%",
    "TargetName=%TargetName%", "FriendlyName=%FriendlyName%", "AppLaunched=%AppLaunched%",
    "PostInstallCmd=%PostInstallCmd%", "AdminQuietInstCmd=%AdminQuietInstCmd%", "UserQuietInstCmd=%UserQuietInstCmd%",
    "SourceFiles=SourceFiles",
    "[Strings]",
    "InstallPrompt=",
    "DisplayLicense=",
    "FinishMessage=KarYar has been installed successfully.",
    `TargetName=${target}`,
    "FriendlyName=KarYar Setup",
    "AppLaunched=install.cmd",
    "PostInstallCmd=<None>",
    "AdminQuietInstCmd=",
    "UserQuietInstCmd=",
    strings,
    "[SourceFiles]",
    `SourceFiles0=${stage}\\`,
    "[SourceFiles0]",
    entries,
    ""
  ].join("\r\n");
  fs.writeFileSync(sedPath, sed, "utf8");

  const iexpress = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "iexpress.exe");
  if (!fs.existsSync(iexpress)) { console.warn("  ! iexpress.exe پیدا نشد — نصب‌کننده ساخته نشد"); return null; }
  try {
    execFileSync(iexpress, ["/N", "/Q", sedPath], { stdio: "pipe", timeout: 120000 });
  } catch (e) {
    console.warn("  ! ساخت نصب‌کننده ناموفق بود:", String(e.message || e).slice(0, 200));
    return null;
  }
  if (!fs.existsSync(target)) { console.warn("  ! خروجی IExpress ساخته نشد"); return null; }
  const out = path.join(DIST, `KarYar-Setup-${ver}.exe`);
  fs.copyFileSync(target, out);
  console.log(`  ✓ ${path.relative(ROOT, out)}  (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
  return out;
}

console.log(`\nKarYar Windows packaging — v${ver}`);
buildPortable();
if (!PORTABLE_ONLY) buildSetup();
