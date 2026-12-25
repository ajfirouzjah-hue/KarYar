# 🗄 مدل دادهٔ کاریار — خط مبنا (فاز ۰)

> استخراج‌شده از کد منبع واقعی (`src/core/03-store.js` تابع `defaults()` و `seed()`،
> و اسکن تمام ماژول‌های `src/modules/`). تاریخ: ۱۴۰۵/۰۹/۰۴ · نسخهٔ مبنا: v2.4.0.
> هیچ حدس و دست‌کاری در این سند وجود ندارد؛ اعداد بر اساس اسکن واقعی کدند.

---

## ۱. شکل کلی مخزن

دادهٔ کاربر یک شیء JSON واحد است (`K.store.data`) با **۵۶ کلید سطح بالا**:

| گروه | تعداد | کلیدها |
|---|---:|---|
| نسخه | ۱ | `v` (عدد، مقدار فعلی `1`) |
| پیکربندی | ۴ | `meta` · `profile` · `settings` · `counters` |
| جداول مرجعی | ۳ | `stages` · `categories` · `holidays` |
| **مجموعه‌های داده** | **۴۷** | فهرست کامل در بخش ۲ |
| سطل بازیافت | ۱ | `__trash` |

### فرمت ذخیره‌سازی
- **Envelope encryption** (`src/core/02-crypto.js`):
  `password --PBKDF2-SHA256 (310,000)--> KEK --AES-256-GCM--> DEK` و `DEK --AES-256-GCM--> data`.
- IV تصادفی ۹۶ بیتی (`rnd(12)`) برای هر رمزنگاری؛ salt تصادفی برای KEK.
- کد بازیابی اضطراری ۴ گروه ۵ کاراکتری (مجموعهٔ بدون ابهام `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`) DEK را unwrap می‌کند.
- فایل، localStorage به‌عنوان کش و File System Access API (`src/services/07-filedb.js`)؛ تنظیمات ظاهری در localStorage.

---

## ۲. فهرست ۴۷ مجموعهٔ داده (collections)

ترتیب بر اساس `defaults()`:

| # | collection | حوزه | # | collection | حوزه |
|---:|---|---|---:|---|---|
| 1 | `projects` | پروژه | 25 | `builds` | استودیو بازی |
| 2 | `tasks` | کار | 26 | `gameAssets` | استودیو بازی |
| 3 | `subtasks` | کار | 27 | `storeChecks` | استودیو بازی |
| 4 | `contacts` | CRM | 28 | `designDocs` | استودیو بازی |
| 5 | `companies` | CRM | 29 | `subs` | اشتراک |
| 6 | `interactions` | CRM | 30 | `courses` | یادگیری |
| 7 | `deals` | CRM/فروش | 31 | `books` | یادگیری |
| 8 | `invoices` | مالی | 32 | `studyLogs` | یادگیری |
| 9 | `transactions` | مالی | 33 | `installments` | اقساط |
| 10 | `timeLogs` | زمان | 34 | `recurring` | هزینهٔ ثابت |
| 11 | `classes` | تدریس | 35 | `budgets` | بودجه |
| 12 | `students` | تدریس | 36 | `venues` | مکان تدریس |
| 13 | `attendance` | تدریس | 37 | `payments` | شهریه |
| 14 | `assets` | دارایی | 38 | `services` | کاتالوگ خدمات |
| 15 | `licenses` | دارایی/لایسنس | 39 | `jobs` | پذیرش کار (رسید) |
| 16 | `notes` | یادداشت | 40 | `campItems` | کمپین |
| 17 | `snippets` | یادداشت | 41 | `focus` | تمرکز/پومودورو |
| 18 | `events` | تقویم | 42 | `inbox` | صندوق ورودی |
| 19 | `campaigns` | بازاریابی | 43 | `activity` | گزارش فعالیت |
| 20 | `games` | استودیو بازی | 44 | `tags` | برچسب‌ها |
| 21 | `features` | استودیو بازی | 45 | `journal` | ژورنال |
| 22 | `bugs` | استودیو بازی | 46 | `quotes` | نقل‌قول |
| 23 | `sprints` | استودیو بازی | 47 | `ideas` | ایده‌بانک |
| 24 | `playtests` | استودیو بازی | | | |

> شمارهٔ ردیف‌ها ۱ تا ۴۷ است و با فهرست ۴۷ collection در `defaults()` یک‌به‌یک مطابقت دارد.

---

## ۳. کلیدها و فیلدهای اصلی (برگرفته از `seed()`)

### موجودیت‌های محوری و روابط

```
companies ──< contacts ──< projects ──< tasks ──< subtasks
                 │              │          │
                 ├──< deals     ├──< invoices ──< transactions
                 └──< interactions    │
                                       └──< timeLogs
classes ──< students ──< payments      games ──< features / bugs / sprints
   │          │                          │
venues     attendance              playtests / builds / gameAssets / storeChecks
services ──< jobs (items[].sid)
campaigns ──< campItems
```

### نمونهٔ فیلدهای کلیدی (الگوی واقعی)

| collection | فیلدهای برجسته |
|---|---|
| `projects` | `id`, `title`, `category`, `stage`, `clientId`, `companyId`, `price`, `paid`, `start`, `deadline`, `priority`, `progress`, `tags[]`, `desc`, `checklist[]`, `links[]`, `createdAt`, `updatedAt` |
| `tasks` | `id`, `title`, `projectId`, `cat`, `due`, `prio`, `done`, `group`, `tags[]`, `est`, `spent`, `doneAt`, `createdAt` |
| `subtasks` | `id`, `taskId`, `t`, `done` |
| `contacts` | `id`, `name`, `companyId`, `role`, `phone`, `email`, `tags[]`, `note`, `createdAt` |
| `invoices` | `id`, `no`, `projectId`, `contactId`, `date`, `due`, `status`, `items[{t,q,p}]`, `tax`, `discount`, `paid`, `note` |
| `transactions` | `id`, `kind` (`in`/`out`), `amount`, `date`, `cat`, `bcat`, `projectId`, `desc`, `method` |
| `timeLogs` | `id`, `projectId`, `taskId`, `start`, `end`, `mins`, `note` |
| `classes` / `students` / `venues` | `weekday`, `time`, `dur`, `venueId`, `students[]`, `price` / `contactId`, `classId`, `fee`, `paid` / `kind`, `rate`, `rateKind` |
| `services` / `jobs` | `name`, `cat`, `price`, `mins`, `active` / `no`, `customer`, `items[{sid,name,qty,price}]`, `device`, `serial`, `status`, `received`, `due`, `delivered`, `total`, `paid`, `warranty` |
| `games` | `title`, `engine`, `genre`, `platforms[]`, `stage`, `projectId`, `start`, `target`, `progress`, `pitch`, `audience`, `monetization`, `checklist[]` |

### قراردادهای تاریخ و شناسه
- **تاریخ‌ها:** رشتهٔ میلادی به فرمت `YYYY-MM-DD` (`K.fmtG`) ذخیره می‌شوند و هنگام نمایش به شمسی/قمری تبدیل می‌گردند؛ برخی فیلدها ISO timestamp کامل (`K.nowISO()` / `toISOString()`).
- **شناسه‌ها:** فعلاً رشته‌های کوتاه خوانا در seed (`pr1`, `t1`, `co1`) و `K.uid()` در زمان اجرا؛ **UUID v7 در فاز ۴ پیشنهاد می‌شود** (مهاجرت بدون تغییر رفتار فعلی).
- **حذف نرم:** `__trash` نگه‌دارندهٔ رکوردهای حذف‌شده برای بازیابی (`src/modules/28-trash.js`).

---

## ۴. رویدادها (Event bus)

`K.bus.emit` در کد منبع: `change` (۵)، `reloaded` (۲)، `license` (۲)، `theme`، `settings`، `saved`، `prayer`، `look`، `locked`، `dirty`.

---

## ۵. ملاحظات مهاجرت (فاز ۴)

1. فایل قدیمی رمزنگاری‌شدهٔ `.karyar` با همان رمز قابل خواندن است؛ فرمت envelope نباید شکسته شود.
2. پیش از مهاجرت: پشتیبان کامل + مقایسهٔ تعداد رکورد و checksum هر یک از ۴۷ collection.
3. `meta.rev` و `updatedAt` می‌توانند مبنای optimistic concurrency و merge قرار گیرند.
4. هیچ رکوردی پیش از تأیید مهاجرت حذف نشود (قانون ۲ طرح جامع).

---

## بازبینی مهندسی (۵ خط)
- **معماری:** مدل داده تک‌شیئی و بدون وابستگی چرخه‌ای است.
- **امنیت:** رمزنگاری envelope با IV تصادفی و PBKDF2 310k؛ جزئیات در `SECURITY-AUDIT-0.md`.
- **داده:** ۴۷ collection + ۳ جدول مرجعی + `__trash` به‌طور کامل فهرست شد.
- **تست:** golden dataset بر همین ساختار ساخته می‌شود تا مبنای مقایسهٔ مهاجرت باشد.
- **RTL/دسترسی:** تاریخ و اعداد از لایهٔ core تبدیل می‌شوند؛ مدل از نمایش جدا است.
