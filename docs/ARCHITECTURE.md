# 🏗 معماری کاریار (v2.3.0)

## نگاه کلی

کاریار یک اپلیکیشن **تک‌فایلی** است که در زمان بیلد از لایه‌های مستقل ساخته می‌شود. همهٔ ماژول‌ها در فضای نام جهانی `K` ثبت می‌شوند و در یک IIFE محافظت‌شده اجرا می‌شوند؛ هر ماژول در بیلد داخل `try/catch` قرار می‌گیرد تا خطای یک ماژول کل برنامه را از کار نیندازد.

```
src/
├── shell.html          قالب HTML با جای‌نگهدارها
├── styles/
│   ├── 00-app.css      طراحی پایه (متغیرهای CSS، اجزا)
│   ├── 10-themes.css   ۶ پوستهٔ رنگی × روشن/تاریک
│   └── 20-a11y.css     فوکوس، اسکیپ‌لینک، کاهش انیمیشن، هدف لمسی
├── core/
│   ├── 01-util.js      موتور تاریخ (شمسی/قمری/میلادی)، ابزار، آیکون، مودال، toast، دانلود
│   ├── 02-crypto.js    پاکت AES-GCM + PBKDF2 (۳۱۰k) + کد بازیابی
│   ├── 03-store.js     گاوصندوق، چند پروفایل، CRUD، snapshot، پشتیبان، حذف نرم
│   ├── 04-shell.js     بوت، جادوگر راه‌اندازی، صفحهٔ قفل، ناوبری، پالت فرمان، میانبرها
│   ├── 05-ui.js        کیت UI: کارت، KPI، نمودار، انتخابگر تاریخ، کانبان، جدول
│   └── 06-look.js      تم، پوسته، اندازهٔ متن، کنتراست، چیدمان، منوی جمع‌شده
├── services/
│   ├── 07-filedb.js    ذخیرهٔ لحظه‌ای روی دیسک (File System Access)
│   └── 08-prayer.js    اوقات شرعی آفلاین (محاسبهٔ نجومی)
├── modules/            10..33 صفحات برنامه — هر کدام K.pages[route] را ثبت می‌کند
└── platform/
    ├── 40-license.js   وضعیت لایسنس، فعال‌سازی، دروازه، پنل
    ├── 41-sync.js      همگام‌سازی ابری zero-knowledge
    ├── 42-transfer.js  خروجی/ورود JSON پرتابل + ادغام هوشمند
    ├── 43-pwa.js       ثبت service worker، دکمهٔ نصب
    └── 44-a11y.js      تلهٔ فوکوس مودال، aria-current، aria-label
```

## چرخهٔ بیلد (`scripts/build.mjs`)

1. خواندن `version.json` + `VERSION` و `config/app.config.json`
2. ساخت `@font-face` با base64 از `assets/fonts/*.woff2`
3. الحاق CSS به ترتیب: `styles/*.css`
4. الحاق JS به ترتیب لایه‌ها: `core` → `services` → `modules` → (`licensing/license-core.js` + `platform`)
5. گیت نحوی: نوشتن باندل در فایل موقت و اجرای `node --check` — بیلد با خطای نحوی متوقف می‌شود
6. تزریق `window.__KARYAR__ = { version, build, commit, enforce, publicKey, syncBase, … }`
7. خروجی‌ها:
   - `dist/KarYar.html` — تک‌فایل قابل اجرا با دوبار کلیک
   - `dist/KarYar.bat` — لانچر پنجره‌ای ویندوز
   - `dist/web/` — `index.html` + `manifest.webmanifest` + `sw.js` + `icons/` + `_headers` + `offline.html`
   - `dist/build-info.json`

> ⚠️ **درس مهم:** در `String.replace` جاوااسکریپت، الگوهای `$$`، `$&` و `` $` `` در رشتهٔ جایگزین تفسیر می‌شوند و `K.$$` را خراب می‌کنند. در بیلد همیشه از **تابع جایگزین** استفاده می‌شود: `.replace(token, () => value)`.

## الگوهای کد

- **فضای نام `K`**: هر ماژول `(function (K) { "use strict"; … })(window.K);`
- **رخدادها**: `K.bus.on/off/emit` — رویدادهای `change:<collection>`، `settings`، `locked`، `reloaded`، `license`
- **ذخیره‌سازی**: `K.store` با API یکنواخت (`col`, `get`, `insert`, `update`, `remove`, `restore`, `purge`, `raw`, `applyImport`)
- **حذف نرم**: `remove` رکورد را به `__trash` منتقل می‌کند؛ کد صفحات چیزی از آن نمی‌داند
- **صفحات**: `K.pages[route] = function(root, params) { … }` و ناوبری با `K.go(route, params)`
- **مودال**: `K.modal({title, icon, body, foot, onClose})` → `{bg, el, body, foot, close}`؛ لایهٔ A11y به‌طور خودکار `role=dialog` و تلهٔ فوکوس را اضافه می‌کند
- **بیلد امن برای آینده**: هیچ ماژولی شمارهٔ نسخه را hardcode نمی‌کند؛ از `window.__KARYAR__` می‌خواند

## پلتفرم‌ها

| پلتفرم | مکانیزم | داده |
|---|---|---|
| ویندوز پرتابل | `KarYar.html` + `KarYar.bat` | پروفایل مرورگر (localStorage) یا فایل داده |
| ویندوز نصبی | `KarYar-Setup-*.exe` (IExpress) → `%LOCALAPPDATA%\Programs\KarYar` | همان |
| وب / PWA | Cloudflare Worker (ASSETS) | localStorage/IndexedDB مرورگر + همگام‌سازی ابری اختیاری |
| اندروید | PWA (Add to Home Screen) یا APK Capacitor | همان وب |

## چرا تک‌فایل؟

- اجرای بدون نصب و بدون سرور روی هر ویندوزی با یک مرورگر
- پشتیبان‌گیری و انتقال ساده (یک فایل)
- سازگاری بلندمدت: تنها وابستگی، یک مرورگر مبتنی بر Chromium است که در ۵–۶ سال آینده هم پشتیبانی می‌شود

## بدهی‌های فنی شناخته‌شده (صادقانه)

- کد صفحات (ماژول‌های ۱۰..۳۳) تاریخی و بزرگ است؛ در نسخه‌های بعدی می‌توان هر صفحه را به زیرپوشهٔ خودش برد.
- تست‌های مرورگری مسیر Chrome را hardcode می‌کنند (به‌جز `platform.test.js` که `CHROME_PATH` را می‌خواند).
- بررسی لایسنس سمت کلاینت قابل دور زدن توسط کاربر حرفه‌ای است (ماهیت اپ آفلاین).
