# تغییرات نسخهٔ 2.3.0 «افق»

## [v2.3.0] — ۱۴۰۵/۱۰/۰۳ (نسخهٔ افق — آمادهٔ انتشار، وب، ابر و لایسنس) 🌅

> **هدف:** نسخه‌ای قابل ارائه در گیت‌هاب، آمادهٔ استقرار روی Cloudflare Workers،
> با ساختار ماژولار، نسخه‌بندی شفاف، لایسنس آفلاین، PWA، همگام‌سازی ابری و بسته‌بندی کامل ویندوز/وب/اندروید.

### 🏗 معماری و ساختار
- بازآرایی کامل پوشه‌ها به لایه‌های `src/core` · `src/services` · `src/modules` · `src/platform` · `src/styles`
- بیلدر جدید `scripts/build.mjs` (Node) با تزریق نسخه، شناسهٔ بیلد، کلید عمومی لایسنس و گیت نحوی `node --check`
- رفع باگ ظریف `String.replace` که در بیلدهای Node الگوی `$$` را خراب می‌کرد (استفاده از replacer function)
- `version.json` + `VERSION` به‌عنوان منبع واحد نسخه؛ `dist/build-info.json` برای هر بیلد
- `scripts/release.mjs` برای ساخت پوشهٔ هر نسخه همراه `CHANGELOG.md` و `SHA256SUMS.txt`
- چانج‌لاگ اختصاصی برای هر نسخه در `releases/archive/vX.Y.Z/CHANGELOG.md` و `releases/v2.3.0/CHANGELOG.md`

### 🎨 تم‌ها و ظاهر
- شش پوستهٔ رنگی حرفه‌ای: نیلی، زمرد، انار، کهربا، اقیانوس، گرافیت — هر کدام در دو حالت روشن و تاریک
- انتخابگر پوسته با نمونه‌رنگ در پنل «نمایش و دسترسی» و تنظیمات، با `aria-pressed`
- اصلاح کنتراست دکمه‌های اصلی در تم تاریک برای پوسته‌های روشن

### ♿ دسترسی‌پذیری
- اسکیپ‌لینک «پرش به محتوای اصلی» + فوکوس واقعی روی `#app`
- حلقهٔ فوکوس واضح (`:focus-visible`) برای دکمه‌ها، ورودی‌ها، تب‌ها و آیتم‌های منو
- مودال‌ها: `role="dialog"`، `aria-modal`، `aria-labelledby`، تلهٔ فوکوس Tab/Shift+Tab و بازگشت فوکوس
- `aria-current="page"` برای صفحهٔ فعال، `aria-label` خودکار برای دکمه‌های آیکونی
- احترام به `prefers-reduced-motion` و `forced-colors`، هدف لمسی بزرگ‌تر در دستگاه‌های لمسی
- `tests/platform.test.js` برای بررسی خودکار این موارد

### 🔐 لایسنس آفلاین (Ed25519)
- `licensing/license-core.js` — هستهٔ مشترک برنامه، ابزار فروشنده و Worker (یک منبع حقیقت)
- قالب `KRY1.<payload>.<signature>` با نسخهٔ قالب مستقل از نسخهٔ برنامه (`minApp`/`maxApp` اختیاری)
- دورهٔ آزمایشی یک‌ماهه از اولین اجرا؛ دروازهٔ فعال‌سازی با `enforceLicense`
- `licensing/LicenseGen.html` — ابزار مستقل فروشنده: صدور ۱/۳/۶/۱۲ ماهه و همیشگی، فهرست صادرشده‌ها، پشتیبان کلید، بررسی کد
- `licensing/LicenseGen-private.html` (محلی، دارای کلید جاسازی‌شده — هرگز منتشر نشود)
- `scripts/issue-license.mjs` برای صدور از خط فرمان و `scripts/license-keys.mjs` برای مدیریت کلید
- صفحهٔ «درباره» نمایش وضعیت لایسنس و دکمهٔ مدیریت؛ لایسنس در گاوصندوق ذخیره می‌شود تا با پشتیبان منتقل شود

### ☁️ همگام‌سازی ابری و Cloudflare Worker
- `worker/` با `wrangler.jsonc`، سرویس‌های `index.js` / `sync.js` / `license.js` / `http.js` و مهاجرت D1
- APIها: `GET /api/health`، `GET /api/version`، `GET/PUT/DELETE /api/sync/:id`، `POST /api/license/verify`، `GET /api/license/info`
- همگام‌سازی zero-knowledge: مشتق‌سازی کلید از کد همگام‌سازی در مرورگر (PBKDF2 150k + AES-256-GCM)؛ سرور فقط متن رمز را می‌بیند
- حل تعارض خوش‌بینانه (409) و ادغام هوشمند هنگام دریافت
- سرویس‌ورکر آفلاین‌محور PWA + مانیفست فارسی RTL + آیکون‌های ۱۹۲/۵۱۲/maskable + `_headers` امنیتی
- دکمهٔ «نصب» PWA در نوار بالا و اعلان نسخهٔ جدید

### 🔄 انتقال داده بین پلتفرم‌ها
- `K.transfer`: خروجی JSON پرتابل (`.karyar.json`) و ورود با دو حالت «ادغام هوشمند» یا «جایگزینی»
- ادغام بر اساس `id` و `updatedAt`؛ تنظیمات محلی و لایسنس هرگز بازنویسی نمی‌شود
- پشتیبانی از فایل‌های پشتیبان رمزنگاری‌شدهٔ قبلی (`.karyar`) بدون تغییر فرمت

### 📦 بسته‌بندی و پلتفرم‌ها
- نسخهٔ پرتابل: `dist/KarYar-2.3.0-portable.zip` (HTML + لانچر + راهنما + آیکون)
- نصب‌کنندهٔ ویندوز: `dist/KarYar-Setup-2.3.0.exe` (خوداستخراج، بدون نیاز به دسترسی ادمین، شورتکات دسکتاپ/استارت‌منو، ورودی حذف برنامه)
- `uninstall.cmd` برای حذف تمیز
- پیکربندی Capacitor + ورک‌فلو `Android APK` برای ساخت APK اختیاری در گیت‌هاب
- ورک‌فلوهای CI، انتشار نسخه و استقرار خودکار روی Cloudflare Workers

### 🧪 تست
- `tests/unit.test.mjs` — ۱۴ بررسی هستهٔ لایسنس
- `tests/platform.test.js` — ۴۳ بررسی (تم، دسترسی، لایسنس، انتقال داده، PWA، نسخه)
- `tests/sync.e2e.test.js` — تست دو-دستگاهی همگام‌سازی روی Worker واقعی + D1 محلی
- مقاوم‌سازی تست `ui.test.js` در برابر زمان‌بندی انیمیشن
- اجرای همهٔ ۱۰ تست قبلی بدون خطا (۴۲۹ بررسی)

### 📚 مستندات
- README حرفه‌ای، `docs/ARCHITECTURE.md`، `docs/DEPLOY_CLOUDFLARE.md`، `docs/LICENSE_SYSTEM.md`،
  `docs/VERSIONING.md`، `docs/PHASES.md`، `docs/A11Y_AUDIT.md`، `docs/DATA_TRANSFER.md`،
  `docs/ROADMAP_2030.md`، `docs/RESEARCH_NOTES.md`

---
