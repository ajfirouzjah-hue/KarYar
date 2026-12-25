# 🧰 کاریار — KarYar

> میزکار حرفه‌ای، آفلاین و رمزنگاری‌شدهٔ مدیریت پروژه، مشتری، مالی و استودیوی بازی — فارسی، راست‌به‌چپ، تک‌فایل و قابل نصب روی ویندوز، وب و اندروید.

<p align="right">
  <img alt="version" src="https://img.shields.io/badge/version-2.4.0-4f46e5">
  <img alt="codename" src="https://img.shields.io/badge/نسخه-طلوع-7c5cff">
  <img alt="platform" src="https://img.shields.io/badge/platform-Windows%20%7C%20Web%20%7C%20Android-0d9488">
  <img alt="license" src="https://img.shields.io/badge/license-Proprietary-d97706">
  <img alt="offline" src="https://img.shields.io/badge/offline-first-success">
</p>

---

## 🖼 تصویر محصول نهایی (v2.4.0 «طلوع»)

<p align="center">
  <img alt="کاریار — داشبورد نسخهٔ طلوع" src="assets/screenshots/dashboard-light.png" width="860">
</p>

| روشن | تاریک | موبایل |
|---|---|---|
| ![داشبورد روشن](assets/screenshots/dashboard-light.png) | ![داشبورد تاریک](assets/screenshots/dashboard-dark.png) | ![موبایل](assets/screenshots/mobile-dashboard.png) |

📖 **راهنمای کامل استفاده (فارسی):** [`docs/USER-GUIDE.fa.md`](docs/USER-GUIDE.fa.md)
🎨 **سند طراحی رابط:** [`docs/UI_DESIGN.md`](docs/UI_DESIGN.md)

---

## ✨ کاریار چیست؟

کاریار یک نرم‌افزار **تک‌فایلی** برای مدیریت همه‌جانبهٔ کارهای روزانهٔ یک فریلنسر/استودیوی کوچک است: پروژه‌ها، وظیفه‌ها، تقویم سه‌تقویمی، CRM، مالی و فاکتور، قیمت‌گذاری، زمان، تدریس، دارایی‌ها، یادداشت‌ها، استودیوی بازی‌سازی، اشتراک‌ها، اقساط، خدمات کافی‌نت، کمپین‌های تبلیغاتی، سطل بازیافت، هوش کاری، پشتیبانی پس از تحویل و ایده‌بانک.

- 🔐 **رمزنگاری AES-256-GCM** با PBKDF2 (۳۱۰٬۰۰۰ تکرار) + کد بازیابی اضطراری
- 📴 **کاملاً آفلاین** — هیچ درخواستی به اینترنت لازم نیست؛ فونت وزیرمتن جاسازی شده است
- 🧩 **۳۰+ ماژول** با معماری لایه‌ای و بیلد تک‌فایل
- 🎨 **۶ پوستهٔ رنگی** در دو حالت روشن/تاریک + تم خودکار سیستم
- ♿ **دسترسی‌پذیر** — اسکیپ‌لینک، فوکوس واضح، تلهٔ فوکوس مودال، `aria-*`، کاهش انیمیشن
- 💻 **پرتابل و نصبی** روی ویندوز ۱۰/۱۱ (و هر مرورگر مبتنی بر Chromium روی ویندوز ۷+)
- 🌐 **وب‌اپ / PWA** روی Cloudflare Workers با نصب روی اندروید و دسکتاپ
- ☁️ **همگام‌سازی ابری zero-knowledge** (اختیاری) — سرور فقط متن رمز را می‌بیند
- 🔑 **لایسنس آفلاین Ed25519** با دورهٔ آزمایشی ۱ ماهه و ابزار لایسنس‌ساز مستقل
- 🔄 **انتقال داده** بین همهٔ پلتفرم‌ها با فایل JSON پرتابل یا پشتیبان رمزنگاری‌شده

---

## 🚀 شروع سریع

### برای کاربر نهایی

| پلتفرم | فایل | توضیح |
|---|---|---|
| 💻 ویندوز (نصبی) | `KarYar-Setup-2.4.0.exe` | نصب در `%LOCALAPPDATA%\Programs\KarYar` + شورتکات دسکتاپ و استارت‌منو، بدون نیاز به دسترسی ادمین |
| 💻 ویندوز (پرتابل) | `KarYar-2.4.0-portable.zip` | از حالت فشرده خارج کنید و `KarYar.bat` را اجرا کنید |
| 🌐 وب / PWA | آدرس مستقر روی Cloudflare | در Chrome/Edge باز کنید و «نصب برنامه» را بزنید |
| 📱 اندروید | همان آدرس وب | منوی مرورگر ← «افزودن به صفحهٔ اصلی» (PWA)؛ یا APK اختیاری از ورک‌فلو |

> فایل‌های منتشرشده در پوشهٔ [`releases/v2.4.0/`](releases/v2.4.0/) قرار دارند.

### برای توسعه‌دهنده

```bash
npm install            # وابستگی‌های توسعه (playwright-core, typescript, eslint, prettier)
npm run build          # dist/KarYar.html + dist/web/ (PWA)
npm run typecheck      # بررسی TypeScript strict (قرارداد window.K)
npm run lint           # ESLint با قوانین امنیتی
npm run budget         # بودجهٔ باندل: JS اولیه < 300 KB gzip
npm run test           # ۱۵ فایل تست واحد + مرورگری
npm run dev            # بیلد + پیش‌نمایش وب روی http://localhost:8787
npm run license:build  # ساخت ابزار لایسنس‌ساز عمومی در licensing/LicenseGen.html
npm run release        # ساخت releases/v<نسخه>/ با Changelog و SHA256SUMS
```

جزئیات فاز ۱ (پیکربندی، تصمیم فنی و دروازه): [`docs/PHASE1.md`](docs/PHASE1.md)

نیازمندی‌ها: **Node.js 22+** و **Python 3.10+** (فقط برای ساخت آیکون‌ها). برای تست‌های مرورگری، Chrome یا Edge روی سیستم لازم است.

---

## 🗂 ساختار پروژه

```
KarYar/
├── src/
│   ├── shell.html              قالب تک‌فایلی (جای‌نگهدارهای بیلد)
│   ├── styles/                 طراحی: 00-app.css · 10-themes.css · 20-a11y.css
│   ├── core/                   هسته: 01-util · 02-crypto · 03-store · 04-shell · 05-ui · 06-look
│   ├── services/               07-filedb · 08-prayer
│   ├── modules/                10..33 صفحات برنامه (داشبورد، پروژه، مالی، CRM، …)
│   └── platform/               40-license · 41-sync · 42-transfer · 43-pwa · 44-a11y
├── assets/fonts/               وزیرمتن (woff2)
├── assets/screenshots/         تصاویر محصول نهایی (v2.4.0)
├── locales/                    fa.json (RTL) · en.json (LTR)
├── types/                      karyar.d.ts · contracts.ts (قرارداد TypeScript)
├── eslint.config.mjs · tsconfig.json · .prettierrc.json
├── scripts/                    build.mjs · budget.mjs · serve.mjs · release.mjs · make-icons.py
│                               license-keys.mjs · issue-license.mjs · build-licensegen.mjs
│                               build-installer.mjs
├── licensing/                  license-core.js (مشترک) · LicenseGen.template.html
│                               LicenseGen.html (عمومی) · keys-private/ (محرمانه، در گیت نیست)
├── worker/                     Cloudflare Worker: src/ · migrations/ · wrangler.jsonc
├── packaging/
│   ├── pwa/                    manifest · sw.js · _headers · icons/
│   ├── windows/                KarYar.bat · install.cmd · uninstall.cmd
│   └── android/                capacitor.config.json
├── config/app.config.json      تنظیمات بیلد (اجرای لایسنس، آدرس همگام‌سازی، …)
├── dist/                       خروجی بیلد (در گیت نیست)
├── releases/                   v2.4.0/ (نسخهٔ جاری) · archive/vX.Y.Z/ (نسخه‌های قبلی + Changelog هرکدام)
├── docs/                       مستندات فنی
└── tests/                      unit.test.mjs · platform.test.js · sync.e2e.test.js · ۱۰ تست قدیمی
```

جزئیات معماری: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)

---

## ☁️ استقرار روی Cloudflare Workers

```bash
npx wrangler login
npm run build
npm run deploy         # = build + wrangler deploy --config worker/wrangler.jsonc
```

- اپ استاتیک (`dist/web`) از طریق binding به نام `ASSETS` سرو می‌شود و فقط `/api/*` به Worker می‌رسد.
- **همگام‌سازی ابری** به D1 نیاز دارد: `npx wrangler d1 create karyar-sync`، قرار دادن `database_id` در `worker/wrangler.jsonc` و اجرای مهاجرت. بدون D1، همه‌چیز کار می‌کند و فقط همگام‌سازی پیام «غیرفعال» می‌دهد.
- استقرار خودکار از گیت‌هاب: ورک‌فلو `.github/workflows/deploy-cloudflare.yml` با دو Secret: `CLOUDFLARE_API_TOKEN` و `CLOUDFLARE_ACCOUNT_ID`.

راهنمای گام‌به‌گام: [`docs/DEPLOY_CLOUDFLARE.md`](docs/DEPLOY_CLOUDFLARE.md)

---

## 🔑 لایسنس

| موضوع | مقدار |
|---|---|
| الگوریتم | Ed25519 (WebCrypto) |
| قالب کد | `KRY1.<base64url(payload)>.<base64url(signature)>` |
| دورهٔ آزمایشی | ۳۰ روز از اولین اجرا |
| دوره‌های فروش | ۱، ۳، ۶، ۱۲ ماه و همیشگی |
| سازگاری | لایسنس به نسخهٔ برنامه گره نمی‌خورد؛ فقط `minApp`/`maxApp` اختیاری |

- **فروشنده:** `licensing/LicenseGen.html` (ابزار مستقل و آفلاین) یا `node scripts/issue-license.mjs`
- **کاربر:** تنظیمات ← درباره ← «مدیریت و فعال‌سازی لایسنس»
- **کلید خصوصی** در `licensing/keys-private/seller-key.json` است و در گیت‌هاب نیست. از آن پشتیبان بگیرید.

راهنمای کامل: [`docs/LICENSE_SYSTEM.md`](docs/LICENSE_SYSTEM.md)

---

## 🧪 تست

```bash
npm run test:unit          # ۱۴ بررسی هستهٔ لایسنس (Node)
node tests/platform.test.js  # ۴۳ بررسی: تم، دسترسی، لایسنس، انتقال داده، PWA
npm run test               # همهٔ فایل‌های تست
```

| فایل | حوزه |
|---|---|
| `tests/unit.test.mjs` | امضا، انقضا، سیاست نسخه، قالب |
| `tests/platform.test.js` | تم‌ها، A11y، لایسنس، انتقال داده، PWA، نسخه |
| `tests/sync.e2e.test.js` | همگام‌سازی دو-دستگاهی روی Worker واقعی (نیاز به `SYNC_URL`) |
| `tests/{ui,views,intel,growth,extras,filedata,users,prayer,rescue,trash-and-health}.test.js` | تست‌های رگرسیون نسخه‌های ۱٫۲ تا ۲٫۲ |

---

## 📚 مستندات

| سند | موضوع |
|---|---|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | لایه‌ها، چرخهٔ بیلد، الگوهای کد |
| [`docs/DEPLOY_CLOUDFLARE.md`](docs/DEPLOY_CLOUDFLARE.md) | استقرار Worker، D1، دامنه، CI/CD |
| [`docs/LICENSE_SYSTEM.md`](docs/LICENSE_SYSTEM.md) | نحوهٔ کار لایسنس و لایسنس‌ساز |
| [`docs/VERSIONING.md`](docs/VERSIONING.md) | نسخه‌بندی، Changelog هر نسخه، انتشار |
| [`docs/PHASES.md`](docs/PHASES.md) | فازبندی پروژه و وضعیت هر فاز |
| [`docs/A11Y_AUDIT.md`](docs/A11Y_AUDIT.md) | بازبینی دسترسی‌پذیری و کاربردی بودن |
| [`docs/DATA_TRANSFER.md`](docs/DATA_TRANSFER.md) | انتقال داده بین ویندوز/وب/اندروید |
| [`docs/ROADMAP_2030.md`](docs/ROADMAP_2030.md) | ماندگاری ۵–۶ ساله و مسیر آینده |
| [`docs/RESEARCH_NOTES.md`](docs/RESEARCH_NOTES.md) | تحقیق انجام‌شده و منابع تصمیم‌ها |

---

## 🔒 امنیت و حریم خصوصی

- داده‌ها فقط روی دستگاه شما و با کلید مشتق‌شده از رمز شما رمزنگاری می‌شوند؛ سازنده به آن دسترسی ندارد.
- همگام‌سازی ابری **zero-knowledge** است: سرور شناسهٔ مشتق‌شده، هش احراز هویت و بلاب AES-GCM را نگه می‌دارد و کلید رمزنگاری هرگز ارسال نمی‌شود.
- لایسنس به‌صورت آفلاین و با امضای Ed25519 بررسی می‌شود.
- بررسی لایسنس سمت کلاینت «بازدارنده» است نه امنیت مطلق؛ برای مدل فروش آفلاین کافی است و در مستندات صادقانه توضیح داده شده است.

---

## 📄 مجوز

نرم‌افزار اختصاصی — © ۱۴۰۵ / ۲۰۲۶ امین فیروزجاه. استفادهٔ تجاری نیازمند لایسنس است. جزئیات: [`LICENSE`](LICENSE)

> این مخزن برای شفافیت، پیگیری خطا و همکاری منتشر شده است؛ دسترسی به کد به معنای مجوز استفادهٔ تجاری فراتر از شرایط بالا نیست.
