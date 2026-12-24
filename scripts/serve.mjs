#!/usr/bin/env node
/* Tiny static server for local preview of dist/web (and single-file dist).
   Usage: node scripts/serve.mjs [port]   (default 8787) */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WEB = path.join(ROOT, "dist", "web");
const PORT = Number(process.argv[2] || process.env.PORT || 8787);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8"
};

if (!fs.existsSync(WEB)) {
  console.error("dist/web نیست — اول `npm run build` را اجرا کنید.");
  process.exit(1);
}

http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  let rel = decodeURIComponent(url.pathname);
  if (rel === "/") rel = "/index.html";
  const file = path.join(WEB, path.normalize(rel).replace(/^(\.\.[/\\])+/, ""));
  if (!file.startsWith(WEB) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    // SPA fallback
    const idx = path.join(WEB, "index.html");
    if (fs.existsSync(idx)) {
      res.writeHead(200, { "Content-Type": MIME[".html"], "Cache-Control": "no-cache" });
      res.end(fs.readFileSync(idx));
      return;
    }
    res.writeHead(404); res.end("not found"); return;
  }
  res.writeHead(200, {
    "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream",
    "Cache-Control": "no-cache"
  });
  res.end(fs.readFileSync(file));
}).listen(PORT, () => {
  console.log(`KarYar web preview → http://localhost:${PORT}`);
  console.log("(API routes are not served here; use `npm run worker:dev` for the full Worker)");
});
