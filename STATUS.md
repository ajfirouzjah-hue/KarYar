# ✅ STATUS — کاریار (KarYar)

> گزارش وضعیت پروژه. نسخه: **v2.4.0 «طلوع»** · تاریخ: 2026-12-25 · مخزن: https://github.com/ajfirouzjah-hue/KarYar

## 📊 اطلاعات کلی

| | |
|---|---|
| **پروژه** | کاریار — میزکار حرفه‌ای مدیریت کار، مشتری، مالی و استودیوی بازی |
| **نسخهٔ فعلی** | v2.4.0 «طلوع» (Sunrise) |
| **وضعیت** | ✅ رابط بازطراحی‌شده، فازهای ۰، ۱، ۲، ۳ و ۴ طرح جامع تکمیل، CI سبز، آرتیفکت‌ها همخوان |
| **معماری** | تک‌فایل HTML + PWA + Cloudflare Worker (D1 اختیاری) |
| **پلتفرم‌ها** | ویندوز پرتابل · ویندوز نصبی · وب/PWA · اندروید (PWA؛ APK از CI) |

## ✅ کارهای نسخهٔ ۲٫۴٫۰ «طلوع»

- [x] سند طراحی رابط `docs/UI_DESIGN.md` (چیدمان، ناوبری، سبک بصری، تعاملات، RTL/دسترسی)
- [x] بازطراحی سیستم بصری: بستر کاغذی گرم، نور محیطی، نشان و هدر سایدبار، ریبون تاریخ، پیل خزانه، KPI، دکمه، تب، مودال
- [x] هماهنگی ۶ پوستهٔ رنگی با متغیرهای تازه در روشن/تاریک
- [x] مسیرفعلی (Breadcrumb)، چیپ تاریخ شمسی، نشان `Ctrl K`، ناوبری پایین موبایل، انیمیشن ورود صفحه
- [x] حفظ کامل ۷ گروه، ۳۰+ صفحه، میانبرها، مدل داده و رفتارها
- [x] تصاویر واقعی محصول در `assets/screenshots/` (روشن، تاریک، کارها، تقویم، موبایل)
- [x] راهنمای استفادهٔ فارسی `docs/USER-GUIDE.fa.md` + تصاویر در README
- [x] ارتقای نسخه و بسته‌بندی `releases/v2.4.0/` (تک‌فایل، پرتابل zip، نصبی exe، لایسنس‌ساز، SHA256SUMS)
- [x] تست: `npm run build` ✓ · `npm run test` ✓ (۱۳/۱۳ فایل، ۰ ناموفق)
- [x] فاز ۰ طرح جامع: `DATA-MODEL.md` (۴۷ collection)، `SECURITY-AUDIT-0.md`، `BEHAVIOR-CHECKLIST.md`، `PROGRESS.md`، golden dataset (۱۸۰ رکورد + round-trip)، `console-audit` (۲۸ route / ۰ خطا)، `npm audit` (۰ آسیب‌پذیری)
- [x] فاز ۱ طرح جامع: `tsconfig.json` (strict)، `types/karyar.d.ts`، ESLint امنیتی، Prettier، `locales/fa+en` + `K.i18n`، `tests/unit` + `tests/e2e`، `scripts/budget.mjs` (۲۳۰٫۳ KB gzip)، CI، `docs/PHASE1.md` — تست ۱۵/۱۵ سبز
- [x] فاز ۲ طرح جامع: `src/core/00-pure.js` (`K.pure`)، واگذاری منطق خالص، `tests/unit/pure.test.mjs` (۳۱) + `tests/e2e/shell-i18n.test.js` (۱۰)، مهاجرت i18n پوسته، `docs/PHASE2.md` — تست ۱۷/۱۷ سبز
- [x] فاز ۳ طرح جامع: CSP هش‌محور (meta + `_headers`)، حذف inline handler، `K.pure.validate`، محدودیت تلاش ورود، `K.safeLog`/`K.redact`، `scripts/secret-scan.mjs`، `THREAT-MODEL.md` (STRIDE)، `SECURITY-AUDIT-3.md` (۰ ریسک بحرانی/بالا)، تست امنیتی ۳۷ بررسی — ۱۹/۱۹ سبز
- [x] فاز ۴ طرح جامع: SQLite (`db/migrations/0001_init.sql` + `scripts/db.mjs`)، مهاجرت golden با checksum و rollback، پشتیبان v2 رمزنگاری‌شده، `K.repo` (صفحه‌بندی/version/تراکنش)، UUID v7، ۱۳ بررسی سلامت داده، کارایی ۱۰۰k (< 1ms) — ۲۱/۲۱ سبز

## 📦 نسخهٔ جاری (خروجی‌ها)

| خروجی | مسیر |
|---|---|
| اپ تک‌فایل | `releases/v2.4.0/KarYar-2.4.0.html` |
| پرتابل | `releases/v2.4.0/KarYar-2.4.0-portable.zip` |
| نصبی ویندوز | `releases/v2.4.0/KarYar-Setup-2.4.0.exe` |
| وب/PWA | `dist/web/` (بیلد) → Cloudflare Worker |
| لایسنس‌ساز عمومی | `releases/v2.4.0/LicenseGen-2.4.0.html` |
| تصاویر محصول | `assets/screenshots/` |
| راهنمای کاربر | `docs/USER-GUIDE.fa.md` |

## ⏳ کارهای باقی‌مانده (نیازمند اقدام مالک)

- [ ] `npx wrangler login` و `npm run deploy` برای آدرس آنلاین (یا اتصال مخزن به Cloudflare Workers Builds)
- [ ] (اختیاری) ساخت D1 برای همگام‌سازی: `npx wrangler d1 create karyar-sync`
- [ ] صدور لایسنس تست برای تسترها (`licensing/LicenseGen-private.html` یا `scripts/issue-license.mjs`)
- [ ] ساخت APK از ورک‌فلو `Android APK` در گیت‌هاب (در CI ساخته می‌شود)

## 🔗 ارجاع‌ها

- طراحی رابط: `docs/UI_DESIGN.md`
- راهنمای استفاده: `docs/USER-GUIDE.fa.md`
- معماری: `docs/ARCHITECTURE.md`
- استقرار: `docs/DEPLOY_CLOUDFLARE.md`
- لایسنس: `docs/LICENSE_SYSTEM.md`
- نسخه‌بندی: `docs/VERSIONING.md`
- فازبندی: `docs/PHASES.md`
- چانج‌لاگ کامل: `CHANGELOG.md` و `releases/v2.4.0/CHANGELOG.md`
