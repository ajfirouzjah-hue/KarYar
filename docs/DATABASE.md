# 🗄 پایگاه دادهٔ کاریار — SQLite و لایهٔ Repository (فاز ۴)

> موتور: SQLite (از طریق `node:sqlite` در Node 22 — بدون وابستگی خارجی) · WAL · forward-only.
> تاریخ: ۱۴۰۵/۱۰/۱۰ · نسخهٔ مبنا: v2.4.0.

---

## ۱. تصمیم معماری (تطبیق با محصول تک‌فایلی)

برنامهٔ فروخته‌شده یک تک‌فایل HTML آفلاین است (localStorage + فایل رمزنگاری‌شده). افزودن
SQLite درون مرورگر (wa-sqlite WASM) بودجهٔ باندل (۳۰۰KB gzip) و سادگی `file://` را می‌شکست.
بنابراین فاز ۴ به دو لایه تقسیم شد:

| لایه | محل | نقش |
|---|---|---|
| **SQLite (Node/CI/دسکتاپ)** | `db/migrations/`, `scripts/db.mjs` | اسکیمای کامل، migrations، مهاجرت از فایل قدیمی، پشتیبان/بازیابی، کارایی ۱۰۰k |
| **Repository (درون برنامه)** | `src/core/00-repo.js` (`K.repo`) | interface واحد `DataStore` برای featureها: صفحه‌بندی، version، حذف نرم، تراکنش |
| **UUID v7** | `K.pure.ids.uuidv7()` + `scripts/db.mjs` | کلید اصلی زمان‌مرتب (RFC 9562) |

featureها در آینده فقط با `K.repo` کار می‌کنند (نه مستقیم با ساختار ذخیره‌سازی)؛ `K.store` قدیمی برای سازگاری حفظ شد.

---

## ۲. اسکیما (`db/migrations/0001_init.sql`)

- `schema_migrations(version, name, applied_at)` — ثبت migrationهای اعمال‌شده.
- `kv(key, value, updated_at)` — داده‌های غیرمجموعه‌ای (`meta`, `profile`, `settings`, `counters`, …).
- `records(collection, id, seq, data JSON, created_at, updated_at, deleted_at, version)` — نگه‌دارندهٔ **بی‌اتلاف** همهٔ ۴۷ مجموعه (+`stages`, `categories`, `holidays`, `__trash`, `tags`). `seq` ترتیب اصلی آرایه را حفظ می‌کند تا checksum دقیقاً قابل مقایسه باشد.
- **جداول تایپ‌دار** برای «لیست‌های اصلی» با ستون‌های واقعی، CHECK و FK و ایندکس:
  `companies`, `contacts`, `projects`, `tasks`, `invoices`, `transactions`, `time_logs`, `events`, `jobs`.
  - CHECK: `projects.stage IN ('s1'..'s8')`، `priority IN ('low','med','high')`، `progress BETWEEN 0 AND 100`، `invoices.status IN ('unpaid','partial','paid','draft')`، `transactions.kind IN ('in','out')`، `jobs.status IN ('received','progress','ready','delivered','canceled')`، `done IN (0,1)`.
  - FK: `projects.client_id → contacts(id) ON DELETE SET NULL`، `projects.company_id → companies(id) ON DELETE SET NULL`، `tasks.project_id → projects(id) ON DELETE SET NULL`، `invoices.project_id/contact_id → … SET NULL`، `transactions.project_id → … SET NULL`، `time_logs.project_id/task_id → … SET NULL`.
  - ایندکس‌ها: `ix_projects_stage`، `ix_projects_deadline`، `ix_tasks_project`، `ix_tasks_due`، `ix_tasks_done_due`، `ix_invoices_status_due`، `ix_transactions_date`، `ix_transactions_kind`، `ix_events_date`، `ix_jobs_status_due`، `ix_records_collection/seq/deleted` — همگی (جزئی) با `WHERE deleted_at IS NULL`.

## ۳. Migrations (forward-only)
`scripts/db.mjs` → `migrate(db)`:
1. جدول `schema_migrations` را می‌سازد.
2. فایل‌های `db/migrations/NNNN_name.sql` را به ترتیب عددی اعمال می‌کند.
3. هر migration داخل `BEGIN IMMEDIATE … COMMIT` است؛ خطا → `ROLLBACK` و پیام مشخص.
4. بار دوم چیزی اعمال نمی‌شود (idempotent).

## ۴. مهاجرت از فایل قدیمی (`migrateLegacy`)
ورودی: فایل `.karyar` رمزنگاری‌شده (envelope: PBKDF2-SHA256 ۳۱۰٬۰۰۰ + AES-256-GCM) با رمز کاربر، یا `.karyar.json` پرتابل، یا JSON خام.
1. **پشتیبان**: `<file>.pre-migration.bak` پیش از هر کار ساخته می‌شود.
2. رمزگشایی با WebCrypto (همان الگوریتم برنامه).
3. DB جدید ساخته و `migrate` اجرا می‌شود؛ همهٔ مجموعه‌ها در یک تراکنش وارد `records` و جداول تایپ‌دار می‌شوند (ارجاع‌های شکسته به والد ناموجود → `null` تا FK نشکند).
4. **تأیید**: برای هر collection تعداد رکورد و SHA-256 آرایهٔ رکوردها با منبع مقایسه می‌شود.
5. هر عدم تطابق یا خطا → حذف فایل DB (rollback) و خطای `migration mismatch (rolled back)` / `migration failed (rolled back)`.

## ۵. پشتیبان و بازیابی (`backupDb` / `restoreDb`)
- فرمت **نسخه‌دار v2**: `{ magic:"KARYAR-DB-BACKUP", v:2, iter:310000, salt, wrap, data }` — DEK تصادفی ۳۲ بایتی با KEK (PBKDF2 ۳۱۰k) wrap می‌شود؛ داده با DEK و AES-256-GCM رمز می‌شود (IV مستقل).
- `restoreDb` نسخه/ magic را بررسی، رمزگشایی، DB جدید با migrations می‌سازد و داده را وارد می‌کند؛ رمز اشتباه یا دست‌کاری → خطا.

## ۶. کارایی (۱۰۰٬۰۰۰ رکورد، `perfTest`)
| کوئری | زمان |
|---|---|
| صفحهٔ کارهای یک پروژه (`ORDER BY due LIMIT 50`) | ~۱ ms |
| کارهای باز بر اساس موعد | ~۰٫۳ ms |
| شمارش کارهای پروژه | ~۰٫۲ ms |
| صفحهٔ تراکنش‌ها بر اساس تاریخ | ~۰٫۲ ms |
| پروژه‌ها بر اساس ددلاین | ~۰٫۲ ms |
همه بسیار پایین‌تر از سقف ۲۰۰ms (گیت فاز).

## ۷. Repository در برنامه (`K.repo`)
| متد | رفتار |
|---|---|
| `list(col, {page,pageSize,sort,dir,filter,q})` | `{items,total,page,pageSize,pages}` — صفحه‌بندی و بارگذاری تنبل |
| `get(col,id)` | یک رکورد |
| `insert(col,obj)` | `id` با UUID v7 (اگر ندهند) + `version:1` |
| `update(col,id,patch,expectedVersion?)` | افزایش `version`؛ در صورت عدم تطابق → خطای `conflict` (optimistic concurrency) |
| `remove(col,id)` / `restore(col,id)` | حذف نرم به سطل بازیافت (با `deleted_at`) / بازیابی |
| `transaction(fn)` | در خطا داده به JSON قبلی برمی‌گردد |
| `stats(col)` / `health()` | شمارش رکورد و خلاصهٔ بررسی‌های سلامت |

`K.store.insert/update` نیز اکنون `version` را نگه می‌دارد و `update` آن را افزایش می‌دهد؛ سطل بازیافت `deleted_at` دارد.

## ۸. سلامت داده (ارتقای ماژول ۲۸)
۵ بررسی جدید به `K.health` اضافه شد: `orphan-company`، `orphan-project-refs` (فاکتور/تراکنش/زمان → پروژه/مخاطب)، `orphan-teaching` (کلاس→مکان، شاگرد→کلاس، پرداخت→شاگرد، حضور→کلاس/شاگرد)، `duplicate-id`، `required-empty`. مجموعاً ۱۳ بررسی.

## ۹. تست‌ها
- `tests/unit/db.test.mjs` — ۲۵ بررسی: migrations/idempotent/WAL/FK، UUID v7، CHECK/FK/`ON DELETE SET NULL`، مهاجرت golden با checksum ۴۷ مجموعه، rollback، رمز اشتباه، پشتیبان v2 و بازیابی، ۱۰۰k کارایی، حفظ `tags`.
- `tests/e2e/repo.test.js` — ۱۴ بررسی: صفحه‌بندی، فیلتر/q، `version`/conflict، حذف نرم/بازیابی، تراکنش موفق/ناموفق، health.
