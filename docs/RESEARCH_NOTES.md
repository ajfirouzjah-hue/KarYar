# 🔍 یادداشت تحقیق و تصمیم‌های معماری (نسخهٔ ۲٫۳٫۰)

## پرسش‌های تحقیق

1. بهترین روش سرو یک اپ تک‌فایل + API روی Cloudflare Workers چیست؟
2. همگام‌سازی ابری چطور بدون اعتماد به سرور ممکن می‌شود؟
3. لایسنس آفلاین با چه الگوریتمی و چطور سازگار با نسخه‌های آینده؟
4. اپ در ۲۰۲۶ روی اندروید/وب چطور نصب‌پذیر می‌شود؟
5. کدام قابلیت‌ها برای یک مدیر کار شخصی بیشترین ارزش را دارند؟

## یافته‌ها

### ۱) Cloudflare Workers + Static Assets
- Workers اکنون **Static Assets** بومی دارد: در `wrangler.jsonc` با `assets.directory` و `assets.binding` (مثلاً `ASSETS`) و `env.ASSETS.fetch(request)`.
- `run_worker_first` را می‌توان آرایه‌ای از الگوها داد: `["/api/*"]` تا فقط API به Worker برسد و بقیه مستقیم از لبه سرو شود.
- `not_found_handling: "single-page-application"` برای SPA.
- D1 با `[[d1_databases]]` / `d1_databases` و `migrations_dir`؛ مهاجرت با `wrangler d1 execute --file` یا `wrangler d1 migrations apply`.
- منبع: مستندات رسمی Cloudflare (Configuration and Bindings · D1 Get Started)، بررسی‌شده در ۲۰۲۶-۱۲-۲۴.

### ۲) همگام‌سازی zero-knowledge
- الگو: مشتق‌سازی کلید از یک «کد همگام‌سازی» در مرورگر:
  - `id = sha256("karyar-sync-id:" + code)` → کلید رکورد در سرور
  - `auth = sha256("karyar-sync-auth:" + code)` → احراز هویت بدون ارسال کد
  - `key = PBKDF2(code, salt ثابت, 150k, SHA-256)` → AES-256-GCM
- سرور فقط `{id, auth_hash, blob, updated_at}` را می‌بیند.
- تعارض: LWW با بررسی `updatedAt` و پاسخ `409` وقتی نسخهٔ ابری جدیدتر است.
- جایگزین‌های بررسی‌شده: رمزنگاری سمت سرور (رد شد: اعتماد به اپراتور)، Git به‌عنوان ذخیره‌ساز (رد شد: پیچیدگی و توکن)، WebRTC P2P (رد شد: پیچیدگی و نیاز به سرور سیگنالینگ). مدل «کد مشترک + بلاب رمز» ساده‌ترین مدل قابل فهم برای کاربر غیرفنی است.

### ۳) لایسنس
- **Ed25519** در WebCrypto استاندارد شده و در Chrome 113+، Firefox 129+، Safari 17+، Node 22 و Cloudflare Workers در دسترس است.
- امضا روی `KRY1.<payload>`؛ payload شامل `v` (نسخهٔ قالب)، `product`، `plan`، `expires`، `minApp/maxApp` اختیاری.
- مزیت نسبت به JWT: بدون کتابخانه، بدون هدر/الگوریتم قابل تغییر، اندازهٔ کوچک‌تر، و بررسی ساده.
- بررسی شد که Node 22 `crypto.subtle` از Ed25519 پشتیبانی می‌کند (آزمون عملی در همین پروژه).
- محدودیت شناخته‌شده: بررسی سمت کلاینت قابل دور زدن است؛ برای فروش آفلاین پذیرفته شد و در مستندات شفاف ذکر شد.

### ۴) PWA در ۲۰۲۶
- نصب‌پذیری به: HTTPS، manifest با `name`/`short_name`/`start_url`/`display: standalone`/آیکون ۱۹۲ و ۵۱۲ (و maskable)، و service worker با handler رویداد `fetch` نیاز دارد.
- برای اپ آفلاین‌محور: cache-first برای پوسته، network-first برای ناوبری، و هرگز کش‌نکردن `/api/*`.
- `beforeinstallprompt` در Chromium اجازهٔ نمایش دکمهٔ نصب سفارشی می‌دهد.
- برای APK مستقل: Capacitor 7 روی همان خروجی `dist/web`؛ ساخت نیازمند Android SDK/JDK است، بنابراین به ورک‌فلو گیت‌هاب سپرده شد.

### ۵) قابلیت‌های باارزش برای مدیر کار شخصی
از ماتریس ۹۹ ویژگی موجود (`docs/01_FEATURE_MATRIX.md`) و تجربهٔ کاربر، این‌ها در ۲٫۳٫۰ اضافه/تقویت شد:
- **چند-پلتفرمی بودن و انتقال داده** (بزرگ‌ترین درد: داده در یک دستگاه حبس نشود)
- **همگام‌سازی امن** بدون سپردن داده به سرور
- **لایسنس و فروش** (مدل درآمدی خود کاربر)
- **تم‌های حرفه‌ای و دسترسی‌پذیری** (استفادهٔ روزانه طولانی)
- **نصب روی اندروید** (ثبت سریع در محل کار/کافی‌نت)

قابلیت‌های بررسی‌شده و **عمداً اضافه‌نشده** در این نسخه:
- هوش مصنوعی محلی/ابری: نیاز به کلید API و حریم خصوصی؛ در نقشهٔ راه ۳٫۰
- تقویم دوطرفه با Google Calendar: نیاز به OAuth و سرور؛ فعلاً خروجی `.ics` کافی است
- ویرایش هم‌زمان چندکاربره: پیچیدگی CRDT؛ فعلاً ادغام بر اساس `updatedAt`

## تصمیم‌های کلیدی و دلیل

| تصمیم | دلیل |
|---|---|
| نگه‌داشتن معماری تک‌فایل | سادگی توزیع، آفلاین کامل، سازگاری بلندمدت |
| بیلد Node به‌جای Python | هم‌خانواده با ابزارهای وب/Cloudflare و حذف دوگانگی |
| `licensing/` به‌جای `license/` | تضاد نام با فایل `LICENSE` در ویندوز (فایل‌سیستم غیرحساس) |
| کلید عمومی در بیلد، خصوصی در `keys-private/` | انتشار عمومی مخزن بدون افشای کلید امضا |
| `enforceLicense: false` پیش‌فرض | جلوگیری از قطع دسترسی کاربران فعلی؛ برای فروش `true` شود |
| PWA + ورک‌فلو APK | نصب فوری روی اندروید بدون فروشگاه، و مسیر APK بدون وابستگی محلی |

## منابع

- Cloudflare Docs — Workers Static Assets: Configuration and Bindings، Routing، `run_worker_first`
- Cloudflare Docs — D1: Get started، Wrangler configuration، CLI commands
- MDN / W3C WebCrypto — Ed25519، PBKDF2، AES-GCM
- web.dev — PWA installability criteria، service worker caching strategies
- ماتریس ویژگی‌های داخلی پروژه (`docs/01_FEATURE_MATRIX.md`) و چانج‌لاگ نسخه‌های ۱٫۲–۲٫۲
