# 🗺 فازبندی پروژه (تا نسخهٔ ۲٫۴٫۰)

این سند فازهای ارتقای نسخهٔ ۲٫۲ → ۲٫۳ و وضعیت واقعی هر فاز را نشان می‌دهد.
همچنین فازهای ۰ و ۱ «طرح جامع» (`Prompt Asli.txt`) در [`PROGRESS.md`](PROGRESS.md) و [`PHASE1.md`](PHASE1.md) ثبت شده‌اند.

| فاز | عنوان | خروجی اصلی | وضعیت |
|---|---|---|---|
| ۰ | تحقیق و تصمیم‌های معماری | بررسی Cloudflare Workers Static Assets، D1، WebCrypto Ed25519، PWA → `docs/RESEARCH_NOTES.md` | ✅ انجام شد |
| ۱ | بازآرایی ساختار و بیلد نسخه‌دار | `src/{core,services,modules,platform,styles}`، `scripts/build.mjs`، `version.json`، رفع باگ `$$` | ✅ انجام شد |
| ۲ | تم‌های حرفه‌ای و دسترسی‌پذیری | ۶ پوسته × روشن/تاریک، اسکیپ‌لینک، فوکوس، تلهٔ فوکوس، `aria-*`، کاهش انیمیشن | ✅ انجام شد |
| ۳ | لایسنس آفلاین Ed25519 + ابزار فروشنده | `licensing/license-core.js`، `LicenseGen.html`، ماژول `40-license.js`، تست‌های واحد | ✅ انجام شد |
| ۴ | Cloudflare Worker + همگام‌سازی ابری | `worker/`، D1 migration، APIها، `41-sync.js`، تست e2e دو-دستگاهی | ✅ انجام شد |
| ۵ | PWA و خروجی وب | manifest، service worker، آیکون‌ها، `_headers`، `dist/web/`، دکمهٔ نصب | ✅ انجام شد |
| ۶ | انتقال داده بین پلتفرم‌ها | `42-transfer.js` (JSON پرتابل + ادغام هوشمند + پشتیبان رمزنگاری‌شده) | ✅ انجام شد |
| ۷ | بسته‌بندی پرتابل/نصبی ویندوز + مسیر اندروید | zip پرتابل، `KarYar-Setup-2.3.0.exe`، `uninstall.cmd`، Capacitor + ورک‌فلو APK | ✅ انجام شد (APK نیازمند CI/Android SDK) |
| ۸ | تست و اعتبارسنجی | ۱۴ تست واحد + ۴۳ تست پلتفرم + ۶ تست e2e همگام‌سازی + ۴۲۹ تست رگرسیون | ✅ انجام شد |
| ۹ | مستندسازی و انتشار نسخه‌ها | README، ۹ سند فنی، Changelog هر نسخه در کنار آن، `releases/v2.3.0/` | ✅ انجام شد |
| ۱۰ | آپلود به گیت‌هاب و آمادگی کلادفلر | مخزن `ajfirouzjah-hue/KarYar` با ساختار جدید، ورک‌فلوهای CI/Deploy/Release | ✅ انجام شد |
| ۱۱ | استقرار واقعی روی حساب Cloudflare + صدور لایسنس تست برای کاربران | آدرس آنلاین + لایسنس تست | ⏳ نیازمند ورود شما به Cloudflare (wrangler login) — گام‌ها در `docs/DEPLOY_CLOUDFLARE.md` |
| ۱۲ | ساخت APK امضاشده | فایل `.apk` | ⏳ نیازمند Android SDK/کی‌استور یا اجرای ورک‌فلو `Android APK` در گیت‌هاب |

## ترتیب پیشنهادی برای ادامه

1. `npx wrangler login` و سپس `npm run deploy` (یا وصل‌کردن مخزن به Cloudflare Workers Builds).
2. (اختیاری) ساخت D1 و فعال‌کردن همگام‌سازی.
3. صدور لایسنس تست برای هر تستر با `licensing/LicenseGen-private.html` یا `scripts/issue-license.mjs`.
4. برای APK: اجرای ورک‌فلو `Android APK` در تب Actions گیت‌هاب و دانلود artifact.
