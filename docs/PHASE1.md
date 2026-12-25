# 🛠 فاز ۱ — ساختار پروژه و ابزارها

> اجرا شده در ۱۴۰۵/۰۹/۰۴ بر مبنای `Prompt Asli.txt` فاز ۱ و خط مبنای فاز ۰.
> نسخهٔ کد: v2.4.0 «طلوع» · بدون تغییر در رفتار یا خروجی کاربری.

---

## ۱. بررسی وضعیت قبل از شروع

| مورد فاز ۱ | وضعیت پیشین | اقدام |
|---|---|---|
| ساختار `src/{core,services,modules,platform,styles}` | ✅ موجود (v2.3.0) | حفظ |
| بیلد Node تک‌فایلی + PWA (`scripts/build.mjs`) | ✅ موجود | توسعه با تزریق locale |
| تست‌ها (`tests/`) | ✅ ۱۳ فایل سازمان‌دهی به `tests/unit` + `tests/e2e` |
| `tsconfig.json` (strict) | ❌ نبود | ✅ اضافه شد |
| ESLint با قوانین امنیتی | ❌ نبود | ✅ اضافه شد |
| Prettier | ❌ نبود | ✅ اضافه شد |
| `locales/fa.json`, `locales/en.json` + i18n | ❌ نبود | ✅ اضافه شد |
| بودجهٔ باندل (JS < 300 KB gzip) | عملاً رعایت می‌شد، ولی ابزار اندازه‌گیری نداشت | ✅ `scripts/budget.mjs` |
| اسکریپت‌های `typecheck`, `lint`, `audit` | ❌ نبودند | ✅ اضافه شدند |
| CI با ابزارهای کیفیت | ❌ فقط build/test | ✅ به‌روزرسانی شد |

---

## ۲. تصمیم فنی اصلی: حفظ معماری تک‌فایلی IIFE

طرح جامع، **React + TypeScript + Vite** را به‌عنوان پیش‌فرض پیشنهاد می‌کند، اما صریحاً اجازهٔ تغییر با دلیل فنی می‌دهد («اگر دلیل قوی داری تغییر بده و ثبت کن»). با توجه به قواعد غیرقابل‌مذاکرهٔ پروژه، تصمیم گرفته شد **معماری فعلی حفظ شود** و لایهٔ ابزارها به‌صورت غیرمخرب اضافه گردد:

| دلیل | توضیح |
|---|---|
| محصول دیجیتال در حال فروش | کاریار v2.4.0 تک‌فایل HTML رمزنگاری‌شده است؛ بازنویسی کامل به React/Vite تمام ۱۳ مجموعه تست و ۲۸ route و ۴۷ collection را در معرض رگرسیون قرار می‌دهد و با قانون ۱ («بدون حذف قابلیت») و قاعدهٔ کاربر («تغییرات ساختاری بدون تأیید صریح») همخوان نیست |
| پرتابل و آفلاین `file://` | IIFE با `window.K` بدون سرور و بدون ماژول ES اجرا می‌شود (محدودیت پروتکل `file://`) |
| صفر وابستگی در زمان اجرا | تمام وابستگی‌های جدید **فقط devDependency**اند و وارد فایل نهایی نمی‌شوند |
| بودجهٔ باندل | JS اولیه **۲۳۰٫۳ KB gzip** است، یعنی ۶۹٫۷ KB کمتر از سقف ۳۰۰ KB |
| مسیر مهاجرت تدریجی | `types/karyar.d.ts` قرارداد تایپ‌شدهٔ `window.K` و مدل داده را فراهم می‌کند تا ماژول‌های آینده بتوانند تک‌تک به TypeScript migrated شوند (فاز ۲) |

---

## ۳. وابستگی‌های جدید (پین‌شده، dev فقط)

| وابستگی | نسخه | مجوز | دلیل |
|---|---|---|---|
| `typescript` | `5.9.3` | Apache-2.0 | `tsconfig.json` strict + بررسی قرارداد نوع |
| `eslint` | `9.39.5` | MIT | قوانین امنیتی (`no-eval`, `no-new-func`, …) |
| `prettier` | `3.10.3` | MIT | یکنواختی فرمت فایل‌های جدید |
| `globals` | `16.5.0` | MIT | تعریف سراسری‌های browser/node در ESLint |
| `playwright-core` | `^1.66.1` | Apache-2.0 | (پیشین) تست مرورگری |

`npm audit` → **۰ آسیب‌پذیری**.

---

## ۴. ساختار نهایی فاز ۱

```
tsconfig.json             strict: true, noEmit, checkJs: false (میراث JS)
types/karyar.d.ts          تعریف window.K، KData (۴۷ collection)، KCrypto، KStore
types/contracts.ts         بررسی تایپ golden dataset در برابر KData
eslint.config.mjs          قوانین امنیتی؛ innerHTML به‌صورت هشدار (R-01)
.prettierrc.json / .prettierignore
locales/fa.json (RTL) · locales/en.json (LTR)
src/core/00-i18n.js        K.i18n.t()/setLocale()/dir() — فارسی پیش‌فرض
scripts/budget.mjs         سقف ۳۰۰ KB gzip
tests/unit/tooling.test.mjs
tests/e2e/i18n.test.js
tests/fixtures/            (از فاز ۰)
.github/workflows/ci.yml   typecheck · lint · format:check · budget · audit
```

### اسکریپت‌های npm
`dev` · `build` · `typecheck` · `lint` · `lint:full` · `format` · `format:check` ·
`test` · `test:unit` · `test:unit:tooling` · `test:e2e` · `audit` · `budget` ·
`golden` · `console:audit` · `screenshots` · `release` · `deploy`

---

## ۵. دروازهٔ فاز ۱ (نتایج واقعی)

| دستور | نتیجه |
|---|---|
| `npm run typecheck` | ✅ ۰ خطا |
| `npm run lint` | ✅ ۰ خطا (۱۳۸ هشدار مستند R-01/R-03 برای فاز ۳) |
| `npm run format:check` | ✅ All matched files use Prettier code style |
| `npm run budget` | ✅ ۲۳۰٫۳ KB gzip < ۳۰۰ KB |
| `npm run build` | ✅ تک‌فایل ۱٬۲۴۶ KB + PWA |
| `npm run test` | ✅ **۱۵/۱۵ فایل تست**، ۰ ناموفق |
| `npm audit` | ✅ ۰ آسیب‌پذیری |

---

## ۶. موارد باقی‌مانده (به فاز ۲ موکول شد)

1. **مهاجرت تدریجی رشته‌های UI به `K.i18n.t()`** — فعلاً زیرساخت fa/en آماده است و رشته‌های موجود فارسی‌اند (قانون ۵؛ فاز ۲ طرح جامع).
2. **بازنویسی `innerHTML` به DOM API / JSX** — ۱۳۸ هشدار ESLint معادل R-01/R-03 در `SECURITY-AUDIT-0.md` (فاز ۳).
3. **افزودن CSP و zod** — فاز ۳ امنیت.
4. **TypeScript‌کردن تدریجی ماژول‌ها** — با قرارداد `types/karyar.d.ts`، فاز ۲.

### بازبینی مهندسی (۵ خط)
- **معماری:** لایهٔ ابزارها کاملاً جدای از بیلد اجرایی است؛ چرخه‌ای ایجاد نشد.
- **امنیت:** ۰ `eval`/`new Function`، ۰ آسیب‌پذیری، هشدارهای مستند R-01.
- **داده:** ۴۷ collection در `KData` و golden dataset تایپ و تأیید شد.
- **تست:** ۲ فایل تست جدید + ۱۳ فایل قبلی = ۱۵/۱۵ سبز.
- **RTL/دسترسی:** i18n فارسی/RTL پیش‌فرض، بدون تغییری در رابط «طلوع».
