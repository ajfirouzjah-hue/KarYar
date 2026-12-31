# 📈 PROGRESS — وضعیت تحویل فایل‌ها و فازها

> پیروی از پروتکل `EdamehDadan.txt`: پیش از ادامه، فهرست فایل‌های تحویل‌شده و وضعیت فاز فعلی.
> آخرین به‌روزرسانی: ۱۴۰۵/۰۹/۰۴ (۲۰۲۶-۱۲-۲۵) · نسخهٔ جاری: **v2.4.0 «طلوع»**

---

## وضعیت کلی

| فاز | عنوان | وضعیت |
|---|---|---|
| انتشار v2.3.0 | ساختار ماژولار، بیلد، ۶ پوسته، لایسنس، ابر، PWA | ✅ کامل و منتشر (تگ `v2.3.0`) |
| طراحی و انتشار v2.4.0 | بازطراحی رابط «طلوع»، تصویر محصول، راهنمای فارسی | ✅ کامل و منتشر (کامیت `5419a83`، تگ `v2.4.0`) |
| **فاز ۰ (طرح جامع `Prompt Asli.txt`)** | ممیزی و خط مبنا: مدل داده، ریسک‌ها، golden dataset، چک‌لیست رفتاری، اسکریپت خطاهای کنسول | ✅ **انجام شد** |
| **فاز ۱ (طرح جامع)** | ابزارها: tsconfig strict، ESLint امنیتی، Prettier، i18n، ساختار تست، بودجهٔ باندل، CI | ✅ **انجام شد** |
| **فاز ۲ (طرح جامع)** | جداسازی منطق خالص `K.pure`، تست golden dataset، گسترش i18n پوسته | ✅ **انجام شد** (تیک سبز CI `6f53a7a` پیش‌نیاز) |
| **فاز ۳ (طرح جامع)** | امنیت: CSP هش‌محور، اعتبارسنجی مرزی، محدودیت تلاش، لاگ امن، اسکن راز، مدل تهدید STRIDE | ✅ **انجام شد** (تیک سبز CI `3ee9cc8`) |
| **فاز ۴ (طرح جامع)** | پایگاه داده: SQLite/migrations/Repository، مهاجرت با checksum، پشتیبان v2، سلامت داده، ۱۰۰k کارایی | ✅ **انجام شد** (آمادهٔ تأیید؛ CI پس از پوش) |
| فاز ۵ (طرح جامع) | پوستهٔ دسکتاپ Tauri 2 (ویندوز/لینوکس) + بسته‌بندی و امضا | ⏳ بعدی (نیازمند تأیید صریح) |

---

## فهرست فایل‌های تحویل‌شده (v2.4.0)

### طراحی رابط و مستندات کاربر
- `docs/UI_DESIGN.md` — سند طراحی رابط «طلوع» (چیدمان، ناوبری، سبک بصری، تعاملات، RTL/دسترسی)
- `docs/USER-GUIDE.fa.md` — راهنمای کامل استفادهٔ فارسی
- `README.md` — به‌روزرسانی با تصویر محصول و لینک راهنما
- `STATUS.md` — وضعیت v2.4.0
- `CHANGELOG.md` + `releases/v2.4.0/CHANGELOG.md` — ثبت تغییرات
- `releases/RELEASES.md` — ردیف نسخهٔ ۲٫۴٫۰

### کد منبع (لایهٔ نمایش)
- `src/styles/00-app.css` — متغیرهای بنیادی و بستر کاغذی گرم
- `src/styles/10-themes.css` — هماهنگی ۶ پوسته با متغیرهای نور محیطی
- `src/styles/30-sunrise.css` **(جدید)** — لایهٔ پولیش، breadcrumb، ناوبری پایین موبایل
- `src/core/04-shell.js` — مسیرفعلی، چیپ تاریخ، ریبون، پیل خزانه، ناوبری موبایل

### تصاویر محصول و ابزار
- `assets/screenshots/dashboard-light.png` · `dashboard-dark.png` · `tasks-light.png` · `calendar-light.png` · `mobile-dashboard.png`
- `scripts/capture-screenshots.mjs` — تولید تصاویر واقعی از بیلد

### بیلد و نسخه
- `version.json` · `VERSION` · `package.json` · `packaging/pwa/manifest.webmanifest` → ۲٫۴٫۰
- `licensing/LicenseGen.html` — بازسازی با نسخهٔ جدید
- `releases/v2.4.0/` — `KarYar-2.4.0.html`، `.bat`، `-portable.zip`، `KarYar-Setup-2.4.0.exe`، `LicenseGen-2.4.0.html`، `SHA256SUMS.txt`

### انتشار
- گیت: کامیت `5419a83`، تگ `v2.4.0`، GitHub Release `v2.4.0` با آرتیفکت‌ها
- مخزن: https://github.com/ajfirouzjah-hue/KarYar

---

## فایل‌های تحویل‌شده در فاز ۰
- `docs/PROGRESS.md` · `docs/DATA-MODEL.md` · `docs/SECURITY-AUDIT-0.md` · `docs/BEHAVIOR-CHECKLIST.md`
- `tests/fixtures/golden-dataset.json` · `tests/fixtures/golden-encrypted.karyar` · `scripts/make-golden.mjs`
- `scripts/console-audit.mjs` · `docs/CONSOLE-AUDIT-0.json`
- `CHANGELOG.md` (بخش v2.4.0-phase0) · `package.json` (اسکریپت‌های جدید)

## فایل‌های تحویل‌شده در فاز ۱
- `docs/PHASE1.md` · `tsconfig.json` · `types/karyar.d.ts` · `types/contracts.ts`
- `eslint.config.mjs` · `.prettierrc.json` · `.prettierignore`
- `locales/fa.json` · `locales/en.json` · `src/core/00-i18n.js`
- `scripts/budget.mjs` · `tests/unit/tooling.test.mjs` · `tests/e2e/i18n.test.js`
- `scripts/build.mjs` (تزریق locale) · `tests/run-all.mjs` · `.github/workflows/ci.yml`
- `package.json` · `package-lock.json` · `CHANGELOG.md` (بخش v2.4.0-phase1)

## تکمیل نهایی (پس از فاز ۱)
- `.github/workflows/ci.yml` — **رفع شکست CI** (`7b3315c`): جابه‌جایی مرحلهٔ Build قبل از Bundle budget تا `dist/KarYar.html` در چک‌اوت تازه وجود داشته باشد
- `releases/v2.4.0/` — تازه‌سازی تمام آرتیفکت‌ها از بیلد نهایی شامل لایهٔ i18n و ابزارهای فاز ۱؛ تأیید `sha256sum -c` ✅

## فایل‌های تحویل‌شده در فاز ۲
- `docs/PHASE2.md` · `src/core/00-pure.js` (`K.pure`)
- واگذاری به `K.pure`: `src/core/01-util.js` · `src/modules/33-ideas.js` · `30-pricing.js` · `31-ics.js`
- `tests/unit/pure.test.mjs` (۳۱ بررسی) · `tests/e2e/shell-i18n.test.js` (۱۰ بررسی)
- `locales/fa.json` + `en.json` (گروه `shell`) · `src/core/04-shell.js` (i18n پوسته)
- `CHANGELOG.md` (بخش v2.4.0-phase2) · `types/karyar.d.ts` (`K.pure`)

## فایل‌های تحویل‌شده در فاز ۳
- `docs/PHASE3.md` · `docs/THREAT-MODEL.md` · `docs/SECURITY-AUDIT-3.md`
- `src/core/00-pure.js` (`K.pure.validate`) · `src/core/01-util.js` (`K.redact`/`K.safeLog` + `data-live`) · `src/core/03-store.js` (rate limit + clean) · `src/core/04-shell.js` (پیام محدودیت تلاش)
- `src/shell.html` · `scripts/build.mjs` (CSP هش‌محور) · `packaging/pwa/_headers`
- `scripts/secret-scan.mjs` · `tests/unit/security.test.mjs` · `tests/e2e/security.test.js`
- `eslint.config.mjs` (`no-console`) · `.github/workflows/ci.yml` (`security:scan`) · `package.json` · `types/karyar.d.ts`

## فایل‌های تحویل‌شده در فاز ۴
- `docs/PHASE4.md` · `docs/DATABASE.md` · `db/migrations/0001_init.sql` · `scripts/db.mjs`
- `src/core/00-repo.js` (`K.repo`) · `src/core/00-pure.js` (`uuidv7`) · `src/core/03-store.js` (version/deleted_at) · `src/modules/28-trash.js` (۵ بررسی سلامت جدید)
- `tests/unit/db.test.mjs` (۲۵) · `tests/e2e/repo.test.js` (۱۴) · `types/karyar.d.ts` · `package.json` (`db:*`)

## آخرین فایل تحویل‌شده
`docs/PHASE4.md` (سند کامل فاز ۴ و دروازه)

## فایل بعدی طبق ترتیب فاز
فاز ۵ طرح جامع: پوستهٔ دسکتاپ Tauri 2 (ویندوز/لینوکس)، بسته‌بندی و امضا — تغییر ساختاری بزرگ، نیازمند تأیید صریح Amin.

---

## نتایج دستورات اجرا‌شده (واقعی)
- `npm ci` ✅ · `npm run build` ✅ — تک‌فایل ۱٬۲۴۶ KB + PWA، گیت نحوی `node --check` OK
- `npm run test` ✅ — **۱۵/۱۵ فایل تست**، ۰ ناموفق
- `node scripts/build-installer.mjs` ✅ — portable.zip + Setup.exe
- `node scripts/capture-screenshots.mjs` ✅ — ۵ تصویر واقعی
- `git push origin main` و `git push origin v2.4.0` ✅ — تأییدشده با `git ls-remote`
- `npm run golden` ✅ — ۴۷ collection، ۱۸۰ رکورد، round-trip ۰ عدم تطابق
- `npm run console:audit` ✅ — ۲۸ route، ۰ خطای کنسول/صفحه
- `npm audit` ✅ — ۰ آسیب‌پذیری

### فاز ۱
- `npm run typecheck` ✅ · `npm run lint` ✅ (۰ خطا) · `npm run format:check` ✅
- `npm run budget` ✅ (۲۳۰٫۳ KB gzip < ۳۰۰ KB) · `npm run test` ✅ (۱۵/۱۵ فایل)

### تکمیل نهایی
- شبیه‌سازی کامل مراحل CI از چک‌اوت تازه (`npm ci` → typecheck → lint → format:check → build → budget → license:build → test:unit → platform.test.js → audit) ✅ تماماً سبز
- `sha256sum -c SHA256SUMS.txt` ✅ — ۵/۵ آرتیفکت نسخهٔ ۲٫۴٫۰ مطابقت دارند

### فاز ۲
- `npm run test` ✅ (۱۷/۱۷ فایل، شامل pure.test.mjs و shell-i18n.test.js) · `npm run budget` ✅ (۲۳۱٫۵ KB gzip) · `typecheck`/`lint`/`format:check` ✅

### فاز ۳
- `npm run test` ✅ (۱۹/۱۹ فایل، شامل ۳۷ بررسی امنیتی) · `npm run budget` ✅ (۲۳۳٫۳ KB gzip) · `security:scan` ✅ (۰ مورد) · `console:audit` ✅ (۲۸ route / ۰ خطا) · `typecheck`/`lint`/`format:check` ✅

> برای فایل بعدی بنویس: **ادامه**
