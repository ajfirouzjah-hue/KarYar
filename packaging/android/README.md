# 📱 نسخهٔ اندروید

دو مسیر وجود دارد:

## ۱) PWA (پیشنهادی — بدون ساخت)

1. آدرس وب کاریار را در Chrome اندروید باز کنید.
2. منوی سه‌نقطه ← «افزودن به صفحهٔ اصلی» / «Install app».
3. آیکون کاریار روی صفحهٔ اصلی نصب می‌شود و آفلاین کار می‌کند.

## ۲) APK اختیاری (Capacitor)

فایل `capacitor.config.json` آماده است. ساخت APK نیازمند Android SDK + JDK 21 است؛
ساده‌ترین راه، اجرای ورک‌فلو `.github/workflows/android.yml` در گیت‌هاب است:

1. تب **Actions** → **Android APK (optional)** → **Run workflow**
2. پس از پایان، artifact با نام `karyar-apk` را دانلود کنید.

ساخت محلی (در صورت نصب Android SDK):

```bash
npm run build
cd packaging/android
npm install @capacitor/core@7 @capacitor/cli@7 @capacitor/android@7
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```

> توجه: APK ساخته‌شده امضای debug دارد و برای انتشار در فروشگاه باید با کی‌استور خودتان امضا شود.
