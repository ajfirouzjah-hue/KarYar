# 🔑 پوشهٔ لایسنس

| فایل | توضیح | در گیت؟ |
|---|---|---|
| `license-core.js` | هستهٔ مشترک امضا/بررسی (برنامه، ابزار فروشنده، Worker) | ✅ |
| `LicenseGen.template.html` | قالب ابزار لایسنس‌ساز | ✅ |
| `LicenseGen.html` | ابزار عمومی (کلید خصوصی داخلش نیست) | ✅ |
| `LicenseGen-private.html` | ابزار با کلید جاسازی‌شده — فقط برای خود فروشنده | ❌ |
| `public-key.txt` | کلید عمومی (در برنامه جاسازی می‌شود) | ✅ |
| `keys-private/seller-key.json` | کلید خصوصی + عمومی — محرمانه | ❌ |
| `keys-private/owner-license.txt` | لایسنس همیشگی مالک | ❌ |
| `keys-private/test-license.txt` | نمونه لایسنس تست ۱ ماهه | ❌ |

## ساخت و استفاده

```bash
npm run license:keys              # ساخت کلید (اگر نبود)
npm run license:build             # licensing/LicenseGen.html (عمومی)
npm run license:build -- --embed  # licensing/LicenseGen-private.html (با کلید)
node scripts/issue-license.mjs --plan pro --holder "نام" --months 12
```

سپس `LicenseGen-private.html` را در مرورگر باز کنید: فرم صدور، فهرست صادرشده‌ها، پشتیبان کلید و بررسی کد.

> اگر `LicenseGen.html` عمومی را باز کنید، یک‌بار از تب «کلید و پشتیبان» فایل `keys-private/seller-key.json` را وارد کنید؛ در حافظهٔ همان مرورگر می‌ماند.

جزئیات کامل: [`../docs/LICENSE_SYSTEM.md`](../docs/LICENSE_SYSTEM.md)
