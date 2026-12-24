# ✅ STATUS — کاریار (KarYar)

> گزارش وضعیت پروژه. نسخه: **v2.3.0 «افق»** · تاریخ: 2026-12-24 · مخزن: https://github.com/ajfirouzjah-hue/KarYar

## 📊 اطلاعات کلی

| | |
|---|---|
| **پروژه** | کاریار — میزکار حرفه‌ای مدیریت کار، مشتری، مالی و استودیوی بازی |
| **نسخهٔ فعلی** | v2.3.0 «افق» (Horizon) |
| **وضعیت** | ✅ آمادهٔ انتشار در گیت‌هاب و استقرار روی Cloudflare Workers |
| **معماری** | تک‌فایل HTML + PWA + Cloudflare Worker (D1 اختیاری) |
| **پلتفرم‌ها** | ویندوز پرتابل · ویندوز نصبی · وب/PWA · اندروید (PWA؛ APK از CI) |

## ✅ کارهای نسخهٔ ۲٫۳٫۰

- [x] بازآرایی ساختار به `src/{core,services,modules,platform,styles}` + بیلد Node (`scripts/build.mjs`)
- [x] رفع باگ `String.replace` / `$$` در باندل و گیت نحوی `node --check`
- [x] ۶ پوستهٔ رنگی × روشن/تاریک + انتخابگر در پنل «نمایش و دسترسی»
- [x] دسترسی‌پذیری: اسکیپ‌لینک، `:focus-visible`، `role=dialog`/`aria-modal`/`aria-labelledby`، تلهٔ فوکوس، `aria-current`، `prefers-reduced-motion`، `forced-colors`
- [x] لایسنس آفلاین Ed25519: `licensing/license-core.js`، `40-license.js`، `LicenseGen.html` (عمومی و private)، `scripts/issue-license.mjs`
- [x] دورهٔ آزمایشی ۳۰ روزه + دروازهٔ فعال‌سازی با `enforceLicense`
- [x] Cloudflare Worker: `worker/src/{index,sync,license,http}.js`، `wrangler.jsonc`، مهاجرت D1
- [x] همگام‌سازی ابری zero-knowledge (PBKDF2 150k + AES-256-GCM) + ماژول `41-sync.js` + تب تنظیمات
- [x] PWA: manifest فارسی RTL، service worker نسخه‌دار، آیکون‌های ۱۹۲/۵۱۲/maskable/ico، `_headers`، دکمهٔ نصب
- [x] انتقال داده: `42-transfer.js` (JSON پرتابل + ادغام هوشمند + پشتیبان رمزنگاری‌شده)
- [x] بسته‌بندی ویندوز: `KarYar-2.3.0-portable.zip` و `KarYar-Setup-2.3.0.exe` (IExpress) + `uninstall.cmd`
- [x] مسیر اندروید: PWA + `capacitor.config.json` + ورک‌فلو `android.yml`
- [x] ورک‌فلوهای CI / Deploy Cloudflare / Release
- [x] تست‌ها: `unit.test.mjs` (۱۴) · `platform.test.js` (۴۳) · `sync.e2e.test.js` (۶) · ۱۰ تست رگرسیون (۴۲۹)
- [x] مستندات: README + ۹ سند در `docs/` + Changelog هر نسخه در کنار آن (`releases/.../CHANGELOG.md`)

## 📦 نسخهٔ جاری (خروجی‌ها)

| خروجی | مسیر |
|---|---|
| اپ تک‌فایل | `releases/v2.3.0/KarYar-2.3.0.html` |
| پرتابل | `releases/v2.3.0/KarYar-2.3.0-portable.zip` |
| نصبی ویندوز | `releases/v2.3.0/KarYar-Setup-2.3.0.exe` |
| وب/PWA | `dist/web/` (بیلد) → Cloudflare Worker |
| لایسنس‌ساز عمومی | `releases/v2.3.0/LicenseGen-2.3.0.html` |
| لایسنس‌ساز با کلید | `licensing/LicenseGen-private.html` (محلی، منتشر نمی‌شود) |
| کلید خصوصی | `licensing/keys-private/seller-key.json` (محرمانه) |

## ⏳ کارهای باقی‌مانده (نیازمند اقدام مالک)

- [ ] `npx wrangler login` و `npm run deploy` برای آدرس آنلاین (یا اتصال مخزن به Cloudflare Workers Builds)
- [ ] (اختیاری) ساخت D1 برای همگام‌سازی: `npx wrangler d1 create karyar-sync`
- [ ] صدور لایسنس تست برای تسترها (`LicenseGen-private.html` یا `scripts/issue-license.mjs`)
- [ ] ساخت APK از ورک‌فلو `Android APK` در گیت‌هاب (نیاز به Android SDK ندارد، در CI ساخته می‌شود)

## 🔗 ارجاع‌ها

- معماری: `docs/ARCHITECTURE.md`
- استقرار: `docs/DEPLOY_CLOUDFLARE.md`
- لایسنس: `docs/LICENSE_SYSTEM.md`
- نسخه‌بندی: `docs/VERSIONING.md`
- فازبندی: `docs/PHASES.md`
- چانج‌لاگ کامل: `CHANGELOG.md` و `releases/v2.3.0/CHANGELOG.md`
