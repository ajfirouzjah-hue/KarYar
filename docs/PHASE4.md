# 🗄 فاز ۴ — پایگاه دادهٔ مطمئن و مهاجرت

> اجرا شده در ۱۴۰۵/۱۰/۱۰ بر مبنای `Prompt Asli.txt` فاز ۴، پس از تیک سبز فاز ۳ (CI `3ee9cc8`).
> بدون حذف قابلیت و با حفظ سازگاری کامل با خروجی و خزانهٔ v1.
> جزئیات فنی: `docs/DATABASE.md`.

---

## ۱. بررسی وضعیت پیش از شروع

| بند فاز ۴ طرح جامع | وضعیت پیشین | اقدام |
|---|---|---|
| ۱. موتور SQLite + رمزنگاری | ❌ نبود (localStorage + فایل رمزنگاری‌شده) | ✅ SQLite واقعی در Node (`node:sqlite`) + Repository درون‌برنامه‌ای؛ تصمیم معماری مستند شد |
| ۲. لایهٔ Repository واحد | ذخیره‌سازی مستقیم در featureها | ✅ `K.repo` (list صفحه‌بندی‌شده، get، insert، update، remove، restore، transaction، stats، health) |
| ۳. Schema با UUID v7 + ستون‌های زمانی + FK + CHECK + ایندکس | ❌ نبود | ✅ `db/migrations/0001_init.sql` — ۹ جدول تایپ‌دار + `records` + `kv` + `schema_migrations` |
| ۴. Migrations پیشرو با `schema_migrations` | ❌ نبود | ✅ `migrate()` — forward-only، تراکنشی، idempotent |
| ۵. تراکنش و WAL | ❌ نبود | ✅ `PRAGMA journal_mode=WAL`، `foreign_keys=ON`، تراکنش دور import و هر migration |
| ۶. مهاجرت از فایل قدیمی با پشتیبان و checksum | ❌ نبود | ✅ `migrateLegacy()` — رمزگشایی envelope، پشتیبان `.pre-migration.bak`، مقایسهٔ تعداد + SHA-256 هر collection، rollback |
| ۷. پشتیبان نسخه‌دار رمزنگاری‌شده + تست بازیابی | فقط اسنپ‌شات درون‌برنامه | ✅ `backupDb`/`restoreDb` فرمت v2 (magic + نسخه + PBKDF2 310k + AES-256-GCM) + تست در CI |
| ۸. سلامت داده (orphan/ارجاع شکسته/فیلد خالی) | ۸ بررسی | ✅ ۱۳ بررسی (۵ بررسی جدید: company، project-refs، teaching، duplicate-id، required-empty) |
| ۹. کارایی: ایندکس، صفحه‌بندی، ۱۰۰k | ❌ تست نبود | ✅ `perfTest()` ۱۰۰٬۰۰۰ کار + ۲۰٬۰۰۰ تراکنش؛ همهٔ کوئری‌ها < ۱ms (سقف ۲۰۰ms) |

---

## ۲. تصمیم‌های فنی

| تصمیم | دلیل |
|---|---|
| **`node:sqlite` (DatabaseSync) به‌جای better-sqlite3** | بدون وابستگی خارجی؛ Node 22 آن را دارد؛ در CI هم موجود است |
| **جدول `records` + جداول تایپ‌دار** | `records` همهٔ ۴۷ مجموعه را بی‌اتلاف (JSON کامل + `seq` برای ترتیب) نگه می‌دارد تا checksum دقیق قابل مقایسه باشد؛ جداول تایپ‌دار برای کوئری‌های اصلی، FK و CHECK واقعی‌اند |
| **حفظ `id` اصلی رکوردها در مهاجرت** | برای lossless بودن و مقایسهٔ checksum؛ رکوردهای جدید از `uuidv7()` استفاده می‌کنند |
| **ارجاع‌های شکسته → `null` هنگام import** | ارضای FK بدون از دست دادن دادهٔ اصلی (در `records` دست‌نخورده می‌ماند) |
| **پشتیبان v2 با magic و نسخه** | تشخیص فرمت و نسخه پیش از رمزگشایی؛ سازگار با الگوی envelope موجود |
| **Repository به‌صورت افزودنی** | `K.store` دست‌نخورده می‌ماند تا ۱۹+ فایل تست و ۳۰+ ماژول نشکنند؛ featureهای جدید از `K.repo` استفاده می‌کنند |
| **`version` و `deleted_at` در store** | `insert` نسخهٔ ۱ می‌دهد، `update` افزایش می‌دهد؛ سطل بازیافت `deleted_at` دارد — پایهٔ optimistic concurrency و حذف نرم |

---

## ۳. فایل‌های جدید/تغییریافته

- `db/migrations/0001_init.sql` **(جدید)** — اسکیمای کامل
- `scripts/db.mjs` **(جدید)** — migrate، importData، readCollections، checksums، migrateLegacy، backupDb، restoreDb، perfTest، uuidv7 + CLI
- `src/core/00-pure.js` — `K.pure.ids.uuidv7()`
- `src/core/00-repo.js` **(جدید)** — `K.repo` (DataStore)
- `src/core/03-store.js` — `version` در insert/update، `deleted_at` در سطل بازیافت
- `src/modules/28-trash.js` — ۵ بررسی سلامت جدید (مجموع ۱۳)
- `tests/unit/db.test.mjs` **(جدید)** — ۲۵ بررسی
- `tests/e2e/repo.test.js` **(جدید)** — ۱۴ بررسی
- `types/karyar.d.ts` — `KRepo`، `KPure.ids`
- `package.json` — `db:migrate`، `db:perf`، `db:test`
- `docs/DATABASE.md` · `docs/PHASE4.md` **(جدید)**

---

## ۴. دروازهٔ فاز ۴ (نتایج واقعی)

| دستور | نتیجه |
|---|---|
| `npm run typecheck` | ✅ ۰ خطا |
| `npm run lint` | ✅ ۰ خطا |
| `npm run format:check` | ✅ |
| `npm run security:scan` | ✅ ۰ مورد مشکوک |
| `npm run build` | ✅ ۱٬۲۶۶ KB + PWA |
| `npm run budget` | ✅ ۲۳۵٫۵ KB gzip < ۳۰۰ KB |
| `npm run test` | ✅ **۲۱/۲۱ فایل تست** (شامل db.test.mjs و repo.test.js)، ۰ ناموفق |
| `npm run console:audit` | ✅ ۲۸ route، ۰ خطا |
| `npm audit` | ✅ ۰ آسیب‌پذیری |
| `npm run db:test` | ✅ ۲۵/۲۵ — مهاجرت golden با checksum ۴۷ مجموعه، rollback، بازیابی پشتیبان، ۱۰۰k < 200ms |
| CI گیت‌هاب | ✅ `success` روی `c106b12` (شامل db:test و repo.test.js) |

---

## ۵. وضعیت و آمادگی برای تأیید
- **انجام‌شده:** هر ۹ بند فاز ۴ (با تطبیق مستند بند ۱)؛ گیت‌های مهاجرت golden با checksum، بازیابی پشتیبان و کارایی ۱۰۰k همگی سبز.
- **باقی‌ماندهٔ مستند:** استفادهٔ مستقیم featureها از `K.repo` (featureهای موجود همچنان `K.store` را صدا می‌زنند — سازگاری)، ذخیره‌سازی SQLite درون مرورگر (wa-sqlite/OPFS) که با بودجهٔ باندل و `file://` سازگار نیست، و برنامهٔ پشتیبان خودکار روزانه/هفتگی در CLI (فعلاً اسنپ‌شات خودکار درون‌برنامه + پشتیبان دستی v2).
- **آمادگی:** ✅ فاز ۴ **تیک سبز** دریافت کرد (CI `c106b12` سبز، ۲۱/۲۱ تست، db:test ۲۵/۲۵). مطابق دستور، فاز ۵ (پوستهٔ دسکتاپ Tauri) تا تأیید صریح شما آغاز نمی‌شود.
