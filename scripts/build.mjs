#!/usr/bin/env node
/* ==========================================================================
   KarYar build — bundles src/ into ONE portable HTML file + PWA web output.

   Layers (concatenated in this exact order):
     styles/   *.css  -> design system + themes + a11y
     core/     *.js   -> util, crypto, store, shell, ui, look
     services/ *.js   -> filedb, prayer
     modules/  *.js   -> feature pages (10..99)
     platform/ *.js   -> license, sync, pwa, a11y, version (40..99)

   Usage:
     node scripts/build.mjs [--no-web] [--enforce] [--out <dir>]
   ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "src");
const DIST = path.join(ROOT, "dist");
const ASSETS = path.join(ROOT, "assets");
const CONFIG = path.join(ROOT, "config", "app.config.json");

const args = process.argv.slice(2);
const FLAG = (name) => args.includes(name);
const OPT = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const OUT_DIR = path.resolve(ROOT, OPT("--out", "dist"));

const read = (p) => fs.readFileSync(p, "utf8");
const readJson = (p, def) => {
  try { return JSON.parse(read(p)); } catch { return def; }
};
const list = (dir, ext) => {
  const d = path.join(SRC, dir);
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter((f) => f.endsWith(ext)).sort().map((f) => path.join(d, f));
};

/* ------------------------------- metadata -------------------------------- */
const VERSION = readJson(path.join(ROOT, "version.json"), {});
const VERSION_TXT = fs.existsSync(path.join(ROOT, "VERSION")) ? read(path.join(ROOT, "VERSION")).trim() : "";
const version = VERSION.version || VERSION_TXT || "0.0.0";
if (VERSION_TXT && VERSION_TXT !== version) {
  console.warn(`  ! VERSION (${VERSION_TXT}) != version.json (${version}) — version.json wins`);
}
const appConfig = readJson(CONFIG, {});

function gitCommit() {
  try {
    return execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch { return "nogit"; }
}

/* Public key embedded in the app. Priority:
   1) licensing/keys-private/seller-key.json (local seller build)
   2) licensing/public-key.txt (committed — CI / public builds) */
function licensePublicKey() {
  const priv = readJson(path.join(ROOT, "licensing", "keys-private", "seller-key.json"), null);
  if (priv && priv.publicKey) return priv.publicKey;
  const txt = path.join(ROOT, "licensing", "public-key.txt");
  if (fs.existsSync(txt)) return read(txt).trim();
  return "";
}

/* --------------------------------- fonts --------------------------------- */
const FONTS = [
  ["Vazirmatn-Regular.woff2", 400],
  ["Vazirmatn-Medium.woff2", 500],
  ["Vazirmatn-Bold.woff2", 700]
];

function fontCss() {
  return FONTS.map(([name, weight]) => {
    const f = path.join(ASSETS, "fonts", name);
    if (!fs.existsSync(f)) { console.warn(`  ! missing font ${name}`); return ""; }
    const b64 = fs.readFileSync(f).toString("base64");
    return `@font-face{font-family:'Vazirmatn';font-style:normal;font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${b64}) format('woff2');}`;
  }).filter(Boolean).join("\n");
}

/* ------------------------------- collectors ------------------------------ */
function collect(dir, ext) {
  const files = list(dir, ext);
  if (!files.length) console.warn(`  ! no .${ext} in src/${dir}`);
  const parts = files.map((f) => {
    let body = read(f);
    const name = path.basename(f);
    console.log(`  + ${path.relative(SRC, f).padEnd(30)} ${(fs.statSync(f).size / 1024).toFixed(1).padStart(7)} KB`);
    if (ext === ".js") {
      // One broken module must never take down the whole app.
      body = `try{\n${body}\n}catch(__e){console.error('[KarYar] module ${name} failed:',__e);window.__KARYAR_LOAD_ERRORS=(window.__KARYAR_LOAD_ERRORS||[]).concat(['${name}: '+((__e&&__e.message)||__e)]);}`;
    }
    return `/* ===== ${name} ===== */\n${body}`;
  });
  return parts.join("\n\n");
}

function syntaxCheck(js) {
  const tmp = path.join(ROOT, "scripts", ".bundle-check.js");
  fs.writeFileSync(tmp, js, "utf8");
  try {
    execFileSync(process.execPath, ["--check", tmp], { stdio: ["ignore", "pipe", "pipe"] });
    console.log("  ✓ JS syntax OK (node --check)");
    return true;
  } catch (e) {
    console.error("\n  ✗ syntax error in bundle — build aborted");
    console.error(String(e.stderr || e.message).slice(0, 2500));
    return false;
  } finally {
    try { fs.unlinkSync(tmp); } catch { /* ignore */ }
  }
}

/* --------------------------------- build --------------------------------- */
function build() {
  console.log(`\nKarYar build — v${version}${VERSION.codename ? " («" + VERSION.codename + "»)" : ""}`);
  const stamp = new Date().toISOString().replace("T", " ").slice(0, 16);
  const commit = gitCommit();
  const buildId = crypto.createHash("sha256").update(`${version}:${commit}:${stamp}`).digest("hex").slice(0, 12);

  console.log("  fonts:"); const fonts = fontCss();
  console.log("  styles:"); const css = collect("styles", ".css");
  console.log("  scripts:");
  // license-core.js is shared by app / LicenseGen / Worker — single source of truth.
  const licenseCorePath = path.join(ROOT, "licensing", "license-core.js");
  const licenseCore = fs.existsSync(licenseCorePath)
    ? "/* ===== license-core.js (shared) ===== */\n" + read(licenseCorePath) + "\n\n"
    : "";
  const platformJs = licenseCore + collect("platform", ".js");
  const js = ["core", "services", "modules"].map((d) => collect(d, ".js")).concat([platformJs]).join("\n\n");
  if (!syntaxCheck(js)) process.exit(1);
  if (/<\/script/i.test(js)) console.warn("  ! WARNING: '</script' found inside JS bundle");

  const localesDir = path.join(ROOT, "locales");
  const locales = {};
  if (fs.existsSync(localesDir)) {
    for (const f of fs.readdirSync(localesDir).filter((x) => x.endsWith(".json")).sort()) {
      locales[path.basename(f, ".json")] = readJson(path.join(localesDir, f), {});
    }
    console.log(`  locales: ${Object.keys(locales).join(", ") || "(هیچ)"}`);
  }

  const buildInfo = {
    version,
    codename: VERSION.codename || "",
    channel: VERSION.channel || "stable",
    build: buildId,
    stamp,
    commit,
    schema: VERSION.schema || 1,
    minApp: VERSION.minApp || "2.0.0",
    enforce: FLAG("--enforce") ? true : !!appConfig.enforceLicense,
    trialDays: appConfig.trialDays || 30,
    publicKey: licensePublicKey(),
    syncBase: appConfig.syncBase || "/api",
    defaultServer: appConfig.defaultServer || "",
    supportUrl: appConfig.supportUrl || "",
    docsUrl: appConfig.docsUrl || "",
    locales
  };

  const inject = `/*__BUILD_INFO__*/window.__KARYAR__=${JSON.stringify(buildInfo)};`;
  const shell = read(path.join(SRC, "shell.html"));
  // NOTE: always pass a replacer FUNCTION — a plain string would let JS treat
  // "$$", "$&", "$`" inside the bundle as replacement patterns (breaks K.$$).
  const assembled = shell
    .replace("/*__FONT_CSS__*/", () => fonts)
    .replace("/*__APP_CSS__*/", () => css)
    .replace("/*__APP_JS__*/", () => js)
    .replace("/*__BUILD_INFO__*/", () => inject)
    .replaceAll("__BUILD_STAMP__", () => stamp)
    .replaceAll("__APP_VERSION__", () => version)
    .replaceAll("__BUILD_ID__", () => buildId);

  /* فاز ۳ — CSP سخت‌گیرانهٔ هش‌محورสำหรับ تک‌فایل:
     تنها همان <script> و <style> دقیقاً مجازند؛ بدون unsafe-inline/unsafe-eval برای اسکریپت.
     inline style attributeها (پویا) توسط style-src-attr مجاز می‌شوند (اجرای JS ندارند).
     connect-src فقط https: برای همگام‌سازی ابری اختیاری. */
  /* HTML parser پیش از محاسبهٔ هش، CRLF را به LF نرمال می‌کند → هش روی متن نرمال‌شده */
  const norm = (s) => s.replace(/\r\n?/g, "\n");
  const sha = (s) => "sha256-" + crypto.createHash("sha256").update(norm(s), "utf8").digest("base64");
  const scriptBody = assembled.slice(assembled.indexOf("<script>") + 8, assembled.lastIndexOf("</script>"));
  const styleBody = assembled.slice(assembled.indexOf("<style>") + 7, assembled.indexOf("</style>"));
  const csp = [
    "default-src 'none'",
    `script-src '${sha(scriptBody)}'`,
    `style-src '${sha(styleBody)}' 'unsafe-inline'`,
    `style-src-elem '${sha(styleBody)}'`,
    "style-src-attr 'unsafe-inline'",
    "font-src data:",
    "img-src data: blob:",
    "connect-src 'self' https:",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'"
  ].join("; ");
  const html = assembled.replace("<!--__CSP__-->", () => '<meta http-equiv="Content-Security-Policy" content="' + csp + '">');

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const outFile = path.join(OUT_DIR, "KarYar.html");
  fs.writeFileSync(outFile, html, "utf8");
  console.log(`\n  => ${path.relative(ROOT, outFile)}  (${(fs.statSync(outFile).size / 1024).toLocaleString("en-US", { maximumFractionDigits: 0 })} KB, build ${buildId})`);

  // desktop launcher
  const launcher = path.join(ROOT, "packaging", "windows", "KarYar.bat");
  if (fs.existsSync(launcher)) fs.copyFileSync(launcher, path.join(OUT_DIR, "KarYar.bat"));

  // PWA web bundle
  if (!FLAG("--no-web")) buildWeb(html, buildInfo, csp);
  return buildInfo;
}

function buildWeb(html, info, csp) {
  const web = path.join(OUT_DIR, "web");
  fs.mkdirSync(web, { recursive: true });
  // Same single-file app, plus manifest + service worker registration hooks.
  fs.writeFileSync(path.join(web, "index.html"), html.replace("<!--__HEAD_EXTRA__-->", () => pwaHead()), "utf8");
  fs.writeFileSync(path.join(web, "offline.html"), offlinePage(), "utf8");

  const manifestSrc = path.join(ROOT, "packaging", "pwa", "manifest.webmanifest");
  if (fs.existsSync(manifestSrc)) {
    const m = read(manifestSrc)
      .replaceAll("__APP_VERSION__", () => info.version)
      .replaceAll("__THEME_COLOR__", "#4f46e5");
    fs.writeFileSync(path.join(web, "manifest.webmanifest"), m, "utf8");
  }

  const swSrc = path.join(ROOT, "packaging", "pwa", "sw.js");
  if (fs.existsSync(swSrc)) {
    const sw = read(swSrc).replaceAll("__APP_VERSION__", () => info.version);
    fs.writeFileSync(path.join(web, "sw.js"), sw, "utf8");
  }

  const iconsSrc = path.join(ROOT, "packaging", "pwa", "icons");
  if (fs.existsSync(iconsSrc)) {
    fs.mkdirSync(path.join(web, "icons"), { recursive: true });
    for (const f of fs.readdirSync(iconsSrc)) {
      fs.copyFileSync(path.join(iconsSrc, f), path.join(web, "icons", f));
    }
  }

  const headersSrc = path.join(ROOT, "packaging", "pwa", "_headers");
  if (fs.existsSync(headersSrc)) {
    /* همان CSP متا به‌صورت هدر HTTP هم اعمال می‌شود (defense-in-depth؛ frame-ancestors فقط در هدر معتبر است) */
    const headerCsp = csp + "; frame-ancestors 'none'";
    const hdr = read(headersSrc).replace("/*__CSP_HEADER__*/", () => "Content-Security-Policy: " + headerCsp);
    fs.writeFileSync(path.join(web, "_headers"), hdr, "utf8");
  }
  fs.writeFileSync(path.join(web, "robots.txt"), "User-agent: *\nAllow: /\n");

  console.log(`  => dist/web/  (index.html + manifest + sw.js + icons)`);
}

function pwaHead() {
  return [
    '<link rel="manifest" href="./manifest.webmanifest">',
    '<meta name="theme-color" content="#4f46e5">',
    '<meta name="mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
    '<meta name="apple-mobile-web-app-title" content="کاریار">',
    '<link rel="apple-touch-icon" href="./icons/icon-192.png">',
    '<link rel="icon" type="image/png" sizes="192x192" href="./icons/icon-192.png">'
  ].join("\n");
}

function offlinePage() {
  return `<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>کاریار — آفلاین</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0a0f1b;color:#e8eefb;font-family:Tahoma,sans-serif;text-align:center}div{max-width:360px;padding:24px}h1{font-size:20px;margin:0 0 8px}p{color:#9fb0cc;font-size:14px;line-height:1.9}</style></head>
<body><div><h1>اتصال اینترنت قطع است</h1><p>کاریار آفلاین کار می‌کند؛ کافی است یک‌بار صفحه را باز کرده باشید. اتصال را بررسی کنید و دوباره تلاش کنید.</p></div></body></html>`;
}

const info = build();
fs.writeFileSync(path.join(OUT_DIR, "build-info.json"), JSON.stringify(info, null, 2), "utf8");
