-- KarYar sync — D1 schema (zero-knowledge encrypted blobs)
-- Apply locally : npx wrangler d1 execute karyar-sync --local  --file=worker/migrations/0001_init.sql --config worker/wrangler.jsonc
-- Apply remote  : npx wrangler d1 execute karyar-sync --remote --file=worker/migrations/0001_init.sql --config worker/wrangler.jsonc

CREATE TABLE IF NOT EXISTS sync_blobs (
  id         TEXT PRIMARY KEY,          -- sha256("karyar-sync-id:" + code), client-derived
  auth_hash  TEXT NOT NULL,             -- sha256("karyar-sync-auth:" + code)
  blob       TEXT NOT NULL,             -- AES-GCM ciphertext (base64), server cannot decrypt
  updated_at INTEGER NOT NULL,          -- client clock, ms
  device     TEXT,                      -- optional device label
  size       INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sync_updated ON sync_blobs(updated_at);
