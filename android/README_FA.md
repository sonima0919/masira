# مسیرا برای اندروید

فایل نصب در `out/Masira-Android.apk` ساخته می‌شود. نسخه به اندروید ۹ یا جدیدتر و Android System WebView نیاز دارد. صفحهٔ اول، کتابخانه، کتاب‌خوان و آزمون‌ها از همان مسیرا باز می‌شوند و داده‌های مهمان در سرور متصل ذخیره می‌شوند.

## اتصال معمولی

پس از نصب، آدرس HTTPS سرور مسیرا را در برنامه وارد کن. تصحیح هوش مصنوعی هم از سرویس تنظیم‌شده روی همان سرور استفاده می‌کند.

## پیش‌نمایش با کامپیوتر

۱. گوشی را با کابل USB وصل کن و مجوز USB debugging را روی گوشی تأیید کن.

۲. در پاورشل، از پوشهٔ اصلی پروژه این فرمان را اجرا کن.

```powershell
pwsh -NoProfile -ExecutionPolicy Bypass -File .\android\preview-usb.ps1 -Install
```

۳. در اپ روی «پیش‌نمایش با USB» بزن. برای استفاده از این حالت، مسیرا باید روی کامپیوتر در دسترس باشد و کابل وصل بماند.

## ساخت دوباره

اسکریپت ساخت به JDK 17 یا جدیدتر، Android SDK Platform 36 و Android SDK Build Tools 36.0.0 نیاز دارد.

```powershell
pwsh -NoProfile -ExecutionPolicy Bypass -File .\android\build.ps1 -Sdk 'C:\path\to\Android\Sdk' -Java 'C:\path\to\jdk'
```

کلید امضای بسته در `.private/android` نگه‌داری می‌شود. همان کلید را برای ساخت به‌روزرسانی‌های این اپ حفظ کن.
