# 🔒 فاز ۳ — امنیت (Secure by Design)

> اجرا شده در ۱۴۰۵/۱۰/۱۰ بر مبنای `Prompt Asli.txt` فاز ۳، پس از تیک سبز فاز ۲ (CI `b0458f1`).
> بدون حذف یا تغییر رفتار قابلیت‌ها؛ خزانهٔ v1 سازگار ماند.

---

## ۱. بررسی وضعیت پیش از شروع

| بند فاز ۳ طرح جامع | وضعیت پیشین | اقدام |
|---|---|---|
| ۱. حذف `innerHTML` با دادهٔ ورودی | ۱۳۱ `innerHTML` + ۷ `insertAdjacentHTML` (همه با `K.esc`) | 🔸 کاهش ریسک با CSP هش‌محور + تست XSS؛ بازنویسی کامل DOM API موکول (مستند) |
| ۲. CSP سخت‌گیرانه | ❌ نبود | ✅ CSP هش‌محور در `<meta>` + هدر `_headers` |
| ۳. اعتبارسنجی ورودی | فقط بررسی‌های پراکنده | ✅ `K.pure.validate` در همهٔ مرزها |
| ۴. رمزنگاری و قفل | PBKDF2 310k + AES-GCM + IV ۹۶بیتی ✅؛ بدون محدودیت تلاش ❌ | ✅ محدودیت تلاش تصاعدی؛ حفظ سازگاری فرمت v1 |
| ۵. عدم ذخیرهٔ اطلاعات حساس در localStorage | ✅ (DEK هرگز ذخیره نمی‌شود) | ✅ ممیزی + تست |
| ۶. Tauri/Electron capabilities | N/A (پوستهٔ دسکتاپ Tauri در فاز ۵) | ⏭️ موکول به فاز ۵ |
| ۷. npm audit + اسکن راز در CI | audit ✅؛ اسکن راز ❌ | ✅ `scripts/secret-scan.mjs` در CI |
| ۸. لاگ بدون دادهٔ حساس | `console.error(e)` خام | ✅ `K.safeLog` + `K.redact` + ESLint `no-console` |
| ۹. مدل تهدید STRIDE | ❌ نبود | ✅ `docs/THREAT-MODEL.md` |

---

## ۲. تصمیم‌های فنی

| تصمیم | دلیل |
|---|---|
| **CSP هش‌محور** به‌جای `'self'` | برنامه تک‌فایلی است و اسکریپت/استایل inline دارد؛ هش SHA-256 دقیق همان بلوک‌ها را مجاز می‌کند و هر اسکریپت/هندلر تزریقی را مسدود می‌کند (بدون `unsafe-inline` برای script و بدون `unsafe-eval`) |
| **نرمال‌سازی LF پیش از هش** | HTML parser پیش از محاسبهٔ هش، `CRLF` را به `LF` تبدیل می‌کند؛ بدون این کار CSP اسکریپت اصلی را بلاک می‌کرد |
| **CSP در `_headers` هم با همان هش** | اگر هدر HTTP سیاست متفاوتی داشت، تقاطع دو سیاست اسکریپت inline را بلاک می‌کرد؛ هدر با همان `csp` تولید می‌شود (+ `frame-ancestors 'none'`) |
| **حذف `oninput` درون‌خطی** | با CSP بدون `unsafe-inline` هندلرهای inline کار نمی‌کنند؛ با `data-live` و یک شنوندهٔ تفویضی جایگزین شدند |
| **اعتبارسنج سبک `K.pure.validate` به‌جای zod** | حفظ تک‌فایلی و صفر وابستگی اجرایی؛ API مشابه (`clean`, `int`, `str`, `isoDate`, `importData`) |
| **محدودیت تلاش: آستانهٔ ۵ خطا** | تست‌های موجود یک تلاش اشتباه دارند؛ آستانهٔ ۵ سازگاری را حفظ می‌کند و پس از آن تأخیر `5s×2^(n−5)` تا سقف ۳۰۰ ثانیه |
| **عدم تغییر فرمت خزانه (Argon2id/AAD/version-byte)** | خزانه‌های فروخته‌شدهٔ v1 باید خوانده شوند؛ تغییر فرمت در فاز ۴ با مهاجرت نسخه‌دار انجام می‌شود |
| **`K.safeLog`** | تنها مسیر مجاز لاگ خطا؛ ایمیل و اعداد بلند redact و پیام به ۳۰۰ کاراکتر برش داده می‌شود |

---

## ۳. فایل‌های تغییریافته/جدید

- `src/core/00-pure.js` — افزودن `K.pure.validate` (`clean`, `safeKey`, `isPlain`, `str`, `int`, `isoDate`, `importData`)
- `src/core/01-util.js` — شنوندهٔ تفویضی `data-live`؛ `K.redact` و `K.safeLog`
- `src/core/03-store.js` — `clean()` در `unlock`/`unlockWithRecovery`/`create`/`importEncrypted`/`applyImport`؛ محدودیت تلاش (`karyar.auth.guard`) و `authGuard()`/`resetAuthGuard()`
- `src/core/04-shell.js` — پیام فارسی محدودیت تلاش در صفحهٔ قفل و بازیابی
- `src/core/05-ui.js` · `src/modules/33-ideas.js` — جایگزینی `oninput` با `data-live`
- `src/modules/29-intel.js` · `src/modules/31-ics.js` · `src/platform/43-pwa.js` · `src/platform/44-a11y.js` — لاگ امن
- `src/platform/42-transfer.js` — اعتبارسنجی `parse()`
- `src/shell.html` — جای‌نگهدار `<!--__CSP__-->`
- `scripts/build.mjs` — تولید CSP هش‌محور + نوشتن `_headers` با CSP
- `packaging/pwa/_headers` — جای‌نگهدار CSP برای `index.html`
- `scripts/secret-scan.mjs` **(جدید)** — اسکن راز فایل‌های tracked
- `tests/unit/security.test.mjs` **(جدید)** — ۱۷ بررسی
- `tests/e2e/security.test.js` **(جدید)** — ۲۰ بررسی (CSP، XSS، تزریق فایل، قفل/باز کردن، rate limit)
- `tests/prayer.test.js` — مقاوم‌سازی تست زمان‌وابسته (بعد از عشاء هیچ ردیف «بعدی» امروز نیست)
- `eslint.config.mjs` — قانون `no-console` (به‌جز error)
- `.github/workflows/ci.yml` — مرحلهٔ `security:scan`
- `package.json` — `security:scan`، افزودن `secret-scan.mjs` به `format`/`format:check`
- `docs/THREAT-MODEL.md` · `docs/SECURITY-AUDIT-3.md` · `docs/PHASE3.md` **(جدید)**

---

## ۴. دروازهٔ فاز ۳ (نتایج واقعی)

| دستور | نتیجه |
|---|---|
| `npm run typecheck` | ✅ ۰ خطا |
| `npm run lint` | ✅ ۰ خطا |
| `npm run format:check` | ✅ |
| `npm run security:scan` | ✅ ۰ مورد مشکوک (۱۸۸ فایل tracked) |
| `npm run build` | ✅ ۱٬۲۵۷ KB + PWA، CSP در meta و `_headers` |
| `npm run budget` | ✅ ۲۳۳٫۳ KB gzip < ۳۰۰ KB |
| `npm run test` | ✅ **۱۹/۱۹ فایل تست**، ۰ ناموفق (شامل ۳۷ بررسی امنیتی جدید) |
| `npm run console:audit` | ✅ ۲۸ route، ۰ خطا/نقض CSP |
| `npm audit` | ✅ ۰ آسیب‌پذیری |
| `docs/SECURITY-AUDIT-3.md` | ✅ ۰ ریسک بحرانی/بالا باز |

---

## ۵. وضعیت و آمادگی برای تأیید
- **انجام‌شده:** بندهای ۲، ۳، ۴ (rate limit + حفظ رمزنگاری)، ۵، ۷، ۸، ۹ به‌طور کامل؛ بند ۱ با کنترل جبرانی CSP (کاهش ریسک) و مستندسازی.
- **باقی‌ماندهٔ مستند:** بازنویسی کامل ۱۳۸ مورد `innerHTML`/`insertAdjacentHTML` به DOM API (ریسک متوسط با CSP مهار شده)؛ Argon2id/AAD/version-byte در فاز ۴؛ Tauri capabilities در فاز ۵.
- **آمادگی:** ✅ دروازهٔ داخلی سبز؛ پس از سبزشدن CI روی گیت‌هاب، فاز ۳ تیک سبز می‌گیرد و آمادهٔ تأیید نهایی شماست. فاز ۴ تا تأیید صریح آغاز نمی‌شود.
