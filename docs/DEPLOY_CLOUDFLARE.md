# ☁️ استقرار روی Cloudflare Workers

کاریار یک Worker واحد است که هم اپ استاتیک (PWA) و هم API را سرو می‌کند:

- `/` و فایل‌های استاتیک → binding `ASSETS` از پوشهٔ `dist/web`
- `/api/*` → کد Worker (`worker/src/index.js`)

## پیش‌نیاز

- حساب Cloudflare (پلن رایگان کافی است)
- Node.js 22+
- ورود به wrangler: `npx wrangler login`

## گام ۱ — بیلد

```bash
npm install
npm run build          # dist/web ساخته می‌شود
```

## گام ۲ — استقرار (بدون D1)

```bash
npx wrangler deploy --config worker/wrangler.jsonc
```

خروجی یک آدرس مثل `https://karyar.<subdomain>.workers.dev` می‌دهد. همین حالا:
- اپ وب + PWA کار می‌کند (نصب روی اندروید/دسکتاپ)
- `GET /api/health` و `GET /api/version` پاسخ می‌دهند
- `POST /api/license/verify` لایسنس را با Ed25519 بررسی می‌کند
- همگام‌سازی ابری پیام «غیرفعال» می‌دهد (چون D1 وصل نیست)

## گام ۳ — فعال‌کردن همگام‌سازی ابری (D1)

```bash
npx wrangler d1 create karyar-sync
```

خروجی شامل `database_id` است. در `worker/wrangler.jsonc` بلوک `d1_databases` را از حالت کامنت خارج کنید و `database_id` را جای‌گذاری کنید:

```jsonc
"d1_databases": [
  {
    "binding": "DB",
    "database_name": "karyar-sync",
    "database_id": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
    "migrations_dir": "migrations"
  }
]
```

سپس جدول را بسازید و دوباره مستقر کنید:

```bash
npx wrangler d1 execute karyar-sync --remote --file=worker/migrations/0001_init.sql --config worker/wrangler.jsonc
npx wrangler deploy --config worker/wrangler.jsonc
```

بررسی: `GET /api/health` باید `"sync": true` بدهد.

## گام ۴ — دامنهٔ اختصاصی (اختیاری)

در داشبورد Cloudflare → Workers & Pages → `karyar` → Settings → Domains & Routes → Add Custom Domain. چون اپ PWA است، HTTPS اجباری است (Cloudflare خودش فراهم می‌کند).

## گام ۵ — استقرار خودکار از گیت‌هاب

دو راه دارید:

**الف) GitHub Actions** (آماده در مخزن): در Settings → Secrets and variables → Actions دو Secret بسازید:
- `CLOUDFLARE_API_TOKEN` (توکن با مجوز Workers Scripts:Edit و D1:Edit)
- `CLOUDFLARE_ACCOUNT_ID`

هر push روی `main` ورک‌فلو `.github/workflows/deploy-cloudflare.yml` را اجرا می‌کند.

**ب) Workers Builds** (داشبورد Cloudflare): مخزن را وصل کنید و:
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy --config worker/wrangler.jsonc`

## API

| متد | مسیر | توضیح |
|---|---|---|
| GET | `/api/health` | `{ok, version, sync, time}` |
| GET | `/api/version` | نسخه و کانال |
| GET | `/api/sync/:id` | دریافت بلاب (هدر `x-karyar-auth`) |
| PUT | `/api/sync/:id` | ذخیرهٔ بلاب `{auth, blob, updatedAt, device}` — تعارض → `409` |
| DELETE | `/api/sync/:id` | حذف بلاب |
| POST | `/api/license/verify` | `{token, appVersion}` → `{valid, payload, daysLeft}` |
| GET | `/api/license/info` | الگوریتم، fingerprint کلید، نسخه |

`:id` = ۳۲ کاراکتر هگز = `sha256("karyar-sync-id:" + code)` که کلاینت می‌سازد. سرور کد همگام‌سازی یا کلید رمزنگاری را هرگز نمی‌بیند.

## متغیرها (`worker/wrangler.jsonc` → `vars`)

| نام | مقدار فعلی | کاربرد |
|---|---|---|
| `APP_VERSION` | `2.3.0` | نسخهٔ گزارش‌شده در API و بررسی `minApp` |
| `LICENSE_PUBKEY` | کلید عمومی Ed25519 | تأیید لایسنس سمت سرور |
| `CHANNEL` | `stable` | کانال انتشار |
| `MIN_APP` | `2.0.0` | کمینهٔ نسخهٔ سازگار |
| `DOCS_URL` | آدرس مخزن | لینک راهنما |

> با هر نسخهٔ جدید، `APP_VERSION` را در `worker/wrangler.jsonc` هم به‌روز کنید (در `docs/VERSIONING.md` چک‌لیست آمده است).

## عیب‌یابی

| نشانه | علت | راه‌حل |
|---|---|---|
| `sync: false` در health | D1 وصل نیست | گام ۳ |
| `sync_disabled` | `env.DB` تعریف نشده | بلوک `d1_databases` را از کامنت خارج کنید |
| `bad_auth` | کد همگام‌سازی دو دستگاه یکی نیست | همان کد را وارد کنید |
| `409 conflict` | نسخهٔ ابری جدیدتر است | در برنامه «فقط دریافت» یا «همگام‌سازی الآن» را بزنید |
| پنل کلادفلر خطای assets می‌دهد | `dist/web` ساخته نشده | `npm run build` قبل از deploy |
| صفحهٔ سفید بعد از آپدیت | سرویس‌ورکر نسخهٔ قبلی را کش کرده | صفحه را دو بار بازخوانی کنید (اعلان نسخهٔ جدید نمایش داده می‌شود) |

## محدودیت‌های صادقانه

- محدودیت حجم درخواست Worker: بلاب تا ~۱٫۵MB (قید `MAX_BLOB` در `worker/src/sync.js`). دادهٔ معمول کاریار بسیار کوچک‌تر است.
- محدودیت D1 در پلن رایگان: ۵ میلیون خواندن/روز و ۱۰۰ هزار نوشتن/روز — برای کاربران شخصی بیش از کافی.
- محدودیت نرخ (rate limit) روی API پیاده نشده است؛ در صورت نیاز می‌توان روی Cloudflare WAF/RL افزود.
- هیچ داده‌ای روی سرور رمزگشایی نمی‌شود، پس بازیابی رمز عبور گاوصندوق از سمت سرور ممکن نیست (طراحی عمدی).
