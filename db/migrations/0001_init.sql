-- ==========================================================================
-- KarYar DB — migration 0001_init (فاز ۴ طرح جامع)
-- موتور: SQLite · forward-only · WAL
-- طراحی: جدول «records» نگه‌دارندهٔ بی‌اتلاف همهٔ ۴۷ مجموعه + جداول تایپ‌دار
-- برای «لیست‌های اصلی» (پروژه، کار، فاکتور، تراکنش، مخاطب، رویداد، زمان).
-- همهٔ جداول: id (UUID v7)، created_at، updated_at، deleted_at، version.
-- ==========================================================================

CREATE TABLE IF NOT EXISTS schema_migrations (
  version    INTEGER PRIMARY KEY,
  name       TEXT    NOT NULL,
  applied_at TEXT    NOT NULL
);

-- کلید/مقدار برای داده‌های غیرمجموعه‌ای (meta, profile, settings, counters, ...)
CREATE TABLE IF NOT EXISTS kv (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TEXT
);

-- ذخیرهٔ بی‌اتلاف همهٔ رکوردهای ۴۷ مجموعه (JSON کامل هر رکورد)
CREATE TABLE IF NOT EXISTS records (
  collection  TEXT NOT NULL,
  id          TEXT NOT NULL,
  seq         INTEGER NOT NULL DEFAULT 0,
  data        TEXT NOT NULL CHECK (json_valid(data)),
  created_at  TEXT,
  updated_at  TEXT,
  deleted_at  TEXT,
  version     INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  PRIMARY KEY (collection, id)
);
CREATE INDEX IF NOT EXISTS ix_records_collection ON records (collection, updated_at DESC);
CREATE INDEX IF NOT EXISTS ix_records_seq ON records (collection, seq);
CREATE INDEX IF NOT EXISTS ix_records_deleted ON records (collection, deleted_at);

-- --------------------------- جداول تایپ‌دار (لیست‌های اصلی) ---------------------------

CREATE TABLE IF NOT EXISTS companies (
  id         TEXT PRIMARY KEY NOT NULL,
  name       TEXT NOT NULL CHECK (length(name) > 0),
  field      TEXT,
  phone      TEXT,
  site       TEXT,
  created_at TEXT,
  updated_at TEXT,
  deleted_at TEXT,
  version    INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1)
);

CREATE TABLE IF NOT EXISTS contacts (
  id         TEXT PRIMARY KEY NOT NULL,
  name       TEXT NOT NULL CHECK (length(name) > 0),
  company_id TEXT REFERENCES companies(id) ON DELETE SET NULL,
  role       TEXT,
  phone      TEXT,
  email      TEXT,
  created_at TEXT,
  updated_at TEXT,
  deleted_at TEXT,
  version    INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1)
);
CREATE INDEX IF NOT EXISTS ix_contacts_company ON contacts (company_id);
CREATE INDEX IF NOT EXISTS ix_contacts_name ON contacts (name);

CREATE TABLE IF NOT EXISTS projects (
  id          TEXT PRIMARY KEY NOT NULL,
  title       TEXT NOT NULL CHECK (length(title) > 0),
  category    TEXT,
  stage       TEXT NOT NULL CHECK (stage IN ('s1','s2','s3','s4','s5','s6','s7','s8')),
  priority    TEXT CHECK (priority IS NULL OR priority IN ('low','med','high')),
  client_id   TEXT REFERENCES contacts(id) ON DELETE SET NULL,
  company_id  TEXT REFERENCES companies(id) ON DELETE SET NULL,
  price       REAL NOT NULL DEFAULT 0 CHECK (price >= 0),
  paid        REAL NOT NULL DEFAULT 0 CHECK (paid >= 0),
  start_date  TEXT,
  deadline    TEXT,
  progress    INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  created_at  TEXT,
  updated_at  TEXT,
  deleted_at  TEXT,
  version     INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1)
);
CREATE INDEX IF NOT EXISTS ix_projects_stage ON projects (stage) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_projects_deadline ON projects (deadline) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_projects_client ON projects (client_id);

CREATE TABLE IF NOT EXISTS tasks (
  id         TEXT PRIMARY KEY NOT NULL,
  title      TEXT NOT NULL CHECK (length(title) > 0),
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  done       INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
  due        TEXT,
  prio       TEXT CHECK (prio IS NULL OR prio IN ('low','med','high')),
  created_at TEXT,
  updated_at TEXT,
  deleted_at TEXT,
  version    INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1)
);
CREATE INDEX IF NOT EXISTS ix_tasks_project ON tasks (project_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_tasks_due ON tasks (due) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_tasks_done_due ON tasks (done, due) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS invoices (
  id         TEXT PRIMARY KEY NOT NULL,
  no         TEXT,
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  contact_id TEXT REFERENCES contacts(id) ON DELETE SET NULL,
  status     TEXT NOT NULL CHECK (status IN ('unpaid','partial','paid','draft')),
  due        TEXT,
  total      REAL NOT NULL DEFAULT 0,
  paid       REAL NOT NULL DEFAULT 0,
  created_at TEXT,
  updated_at TEXT,
  deleted_at TEXT,
  version    INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1)
);
CREATE INDEX IF NOT EXISTS ix_invoices_status_due ON invoices (status, due) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_invoices_contact ON invoices (contact_id);

CREATE TABLE IF NOT EXISTS transactions (
  id         TEXT PRIMARY KEY NOT NULL,
  kind       TEXT NOT NULL CHECK (kind IN ('in','out')),
  amount     REAL NOT NULL DEFAULT 0,
  date       TEXT,
  cat        TEXT,
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  created_at TEXT,
  updated_at TEXT,
  deleted_at TEXT,
  version    INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1)
);
CREATE INDEX IF NOT EXISTS ix_transactions_date ON transactions (date DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_transactions_kind ON transactions (kind, date);
CREATE INDEX IF NOT EXISTS ix_transactions_project ON transactions (project_id);

CREATE TABLE IF NOT EXISTS time_logs (
  id         TEXT PRIMARY KEY NOT NULL,
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  task_id    TEXT REFERENCES tasks(id) ON DELETE SET NULL,
  start      TEXT,
  end        TEXT,
  mins       INTEGER NOT NULL DEFAULT 0,
  created_at TEXT,
  updated_at TEXT,
  deleted_at TEXT,
  version    INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1)
);
CREATE INDEX IF NOT EXISTS ix_time_logs_project ON time_logs (project_id);

CREATE TABLE IF NOT EXISTS events (
  id         TEXT PRIMARY KEY NOT NULL,
  title      TEXT NOT NULL CHECK (length(title) > 0),
  date       TEXT,
  created_at TEXT,
  updated_at TEXT,
  deleted_at TEXT,
  version    INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1)
);
CREATE INDEX IF NOT EXISTS ix_events_date ON events (date) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS jobs (
  id         TEXT PRIMARY KEY NOT NULL,
  no         TEXT,
  customer   TEXT,
  status     TEXT NOT NULL CHECK (status IN ('received','progress','ready','delivered','canceled')),
  total      REAL NOT NULL DEFAULT 0,
  paid       REAL NOT NULL DEFAULT 0,
  received   TEXT,
  due        TEXT,
  created_at TEXT,
  updated_at TEXT,
  deleted_at TEXT,
  version    INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1)
);
CREATE INDEX IF NOT EXISTS ix_jobs_status_due ON jobs (status, due) WHERE deleted_at IS NULL;
