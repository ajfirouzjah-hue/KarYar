# 🔐 ممیزی امنیتی فاز ۳ (Secure by Design)

> پس از اجرای کنترل‌های فاز ۳ روی v2.4.0 — تاریخ: ۱۴۰۵/۱۰/۱۰.
> مکمل `SECURITY-AUDIT-0.md` (خط مبنا) و `THREAT-MODEL.md` (STRIDE).

---

## ۱. خلاصهٔ ریسک‌ها (بعد از فاز ۳)

| شناسه | ریسک | شدت پیشین | شدت فعلی | کنترل |
|---|---|---|---|---|
| R-01 | رندر قالب‌رشته‌ای با `innerHTML` | متوسط | 🟡 متوسط (کاهش‌یافته) | `K.esc` در ۵۸۳ نقطه + **CSP هش‌محور** که اجرای اسکریپت/هندلر تزریقی را مسدود می‌کند؛ تست XSS e2e |
| R-02 | نبود Content-Security-Policy | متوسط | ✅ **رفع شد** | CSP در `<meta>` + هدر `_headers` (تولید در بیلد با هش اسکریپت/استایل) |
| R-03 | `insertAdjacentHTML` در ۷ نقطه | کم–متوسط | 🟡 کم | همگی قطعهٔ ثابت UI بدون دادهٔ کاربر |
| R-04 | اعتبارسنجی ورودی در مرز | کم–متوسط | ✅ **رفع شد** | `K.pure.validate` روی import/backup/unlock/create |
| R-05 | قفل خودکار و پاک‌سازی کلید | پاس | ✅ پاس | `K.lockNow` + timeout |
| R-06 | نبود محدودیت تلاش ورود | متوسط | ✅ **رفع شد** | تأخیر تصاعدی پس از ۵ تلاش (`karyar.auth.guard`) |
| R-07 | لاگ‌های خام حاوی خطا | کم | ✅ **رفع شد** | `K.safeLog` + `K.redact`، ESLint `no-console` |
| R-08 | نبود اسکن راز در CI | کم | ✅ **رفع شد** | `scripts/secret-scan.mjs` در CI |
| R-09 | نبود مدل تهدید | کم | ✅ **رفع شد** | `docs/THREAT-MODEL.md` |

**ریسک «بحرانی»: ۰ · ریسک «بالا»: ۰ · ریسک «متوسط» باز: ۱ (R-01 با کنترل جبرانی CSP) · «کم»: ۱ (R-03)**

---

## ۲. کنترل‌های پیاده‌سازی‌شده در فاز ۳

### الف) CSP سخت‌گیرانهٔ هش‌محور (`scripts/build.mjs` + `src/shell.html` + `packaging/pwa/_headers`)
- `default-src 'none'` — هیچ منبع پیش‌فرضی مجاز نیست.
- `script-src 'sha256-<هش اسکریپت باندل>'` — بدون `unsafe-inline` و بدون `unsafe-eval`؛ فقط همان اسکریپت باندل اجرا می‌شود.
- `style-src 'sha256-<هش استایل>' 'unsafe-inline'` + `style-src-elem 'sha256-…'` + `style-src-attr 'unsafe-inline'` — بلوک `<style>` قفل هش است؛ ویژگی‌های `style="…"` پویا مجاز (اجرای JS ندارند).
- `font-src data:` · `img-src data: blob:` · `connect-src 'self' https:` · `worker-src 'self' blob:` · `manifest-src 'self'`
- `object-src 'none'` · `base-uri 'none'` · `form-action 'none'` · `frame-ancestors 'none'` (در هدر).
- **نکتهٔ فنی:** مرورگر هنگام پارس HTML، `CRLF` را به `LF` نرمال می‌کند؛ هش روی متن نرمال‌شده محاسبه می‌شود (در `build.mjs` پیاده شد).
- CSP در `dist/web/_headers` برای `index.html` هم با همان هش نوشته می‌شود (بدون تعارض meta/header).

### ب) حذف inline event handler
- دو `oninput` درون‌خطی (`U.progressPicker` در `05-ui.js` و اسلایدرهای ایده‌ها در `33-ideas.js`) به `data-live="<id>-lbl"` + `data-live-suffix` تبدیل شدند.
- یک شنوندهٔ تفویضی `input` در `01-util.js` مقدار `K.fa(el.value)` را در برچسب می‌نویسد.

### ج) اعتبارسنجی مرزی (`K.pure.validate` در `00-pure.js`)
| تابع | کاربرد |
|---|---|
| `clean(v)` | کپی عمیق با حذف کلیدهای `__proto__`، `constructor`، `prototype`؛ سقف عمق ۳۲، طول آرایه/رشته ۲۰۰٬۰۰۰، اعداد غیرمتناهی → ۰ |
| `importData(obj)` | بررسی ساختار فایل ورودی: `data` شیء ساده، حداقل یک مجموعه، رکوردها شیء ساده، سقف ۵۰۰٬۰۰۰ رکورد |
| `int(v,min,max)` / `str(v,max)` / `isoDate(v)` | محدودسازی اعداد و رشته‌ها، بررسی قالب تاریخ `YYYY-MM-DD` |
- اعمال در مرزها: `K.transfer.parse`، `store.importEncrypted`، `store.applyImport`، `store.unlock`، `store.unlockWithRecovery`، `store.create`.

### د) محدودیت تلاش ورود (Rate limit محلی)
- `karyar.auth.guard` = `{ fails, until }` در localStorage (بدون دادهٔ حساس).
- خطاهای `bad-password`/`bad-code` شمارنده را افزایش می‌دهند؛ از ۵ خطا به بعد تأخیر `5s × 2^(n-5)` تا سقف ۳۰۰ ثانیه.
- `guardCheck()` پیش از هر تلاش، خطای `rate-limited:<ثانیه>` می‌دهد؛ صفحهٔ قفل و دیالوگ بازیابی پیام فارسی مناسب نمایش می‌دهند.
- `K.store.authGuard()` / `resetAuthGuard()` برای تست/نمایش.

### هـ) لاگ امن
- `K.redact(e)` ایمیل‌ها و اعداد بلند را حذف و پیام را به ۳۰۰ کاراکتر برش می‌دهد.
- `K.safeLog(tag, e)` تنها راه لاگ‌کردن خطا در `src/` است؛ ESLint `no-console` (به‌جز `error`) را هشدار می‌دهد.

### و) اسکن راز
- `scripts/secret-scan.mjs` فایل‌های tracked را برای کلید خصوصی، توکن‌های GitHub/AWS/OpenAI/Slack/Google و راز سخت‌کدشده بررسی می‌کند و مسیرهای ممنوع (`licensing/keys-private/`, `.env`, `.pem`, …) را رد می‌کند.
- در CI: `npm run security:scan`.

---

## ۳. تست‌های امنیتی (دروازه)

| فایل | پوشش | نتیجه |
|---|---|---|
| `tests/unit/security.test.mjs` | CSP meta/هدر، تطابق هش، نبود inline handler، نبود eval/console، اسکن راز | ✅ ۱۷/۱۷ |
| `tests/e2e/security.test.js` | CSP مانع اسکریپت تزریقی و `onerror`، XSS در عنوان کار (escape)، اعتبارسنجی JSON/`__proto__`، قفل/باز کردن، محدودیت تلاش | ✅ ۲۰/۲۰ |

---

## ۴. بازبینی مهندسی (۵ خط)
- **معماری:** تغییرات امنیتی در لایهٔ core/platform و بیلد؛ چرخهٔ وابستگی جدید ندارد؛ CSP در بیلد تولید می‌شود.
- **امنیت:** ۰ ریسک بحرانی/بالا؛ CSP هش‌محور، اعتبارسنجی مرزی، rate limit، لاگ redaction، اسکن راز.
- **داده:** خزانهٔ v1 سازگار ماند؛ `clean()` روی همهٔ مسیرهای ورود داده اعمال شد.
- **تست:** ۲ فایل امنیتی جدید (۳۷ بررسی) + ۱۷ فایل قبلی؛ ۲۸ route با CSP بدون خطا.
- **RTL/دسترسی:** بدون تغییر در رابط؛ پیام خطای محدودیت تلاش با `K.fa` و فارسی.
