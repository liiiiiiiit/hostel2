# راهنمای ارتقا و بازگشت — فقط Staging ایزوله

این تسک هیچ استقراری روی VPS واقعی انجام نداده است. پورت واقعی Production طبق لاگ مالک 3001 و Staging برابر 3002 است؛ آن‌ها را تغییر ندهید. برای بررسی Production فقط [دستورهای خواندنی](VPS_READINESS_REPORT.md) را اجرا کنید. اجرای این راهنما فقط با اجازهٔ مالک برای محیط آزمایشی مستقل؛ برای Production مجاز نیست. هرگز DB و رسانه واقعی را برای اجرای تست کپی نکنید.

## پیش‌نیاز

- شاخه `codex/qa-task-23-performance-20261202` را بازبینی کنید و SHA آزمایش‌شده را ثبت کنید؛ برای ارتقا از شناسهٔ ثابت استفاده شود، نه HEAD متغیر.
- تنظیمات مستقل staging، HTTPS/Basic Auth، noindex، محافظ egress، Node 24، فضای دیسک، مسیرهای داده و کلید بکاپ قبلی را حفظ کنید. اگر مسیرها/کاربر با مستندات متفاوت‌اند کار متوقف شود.
- برنامه و همهٔ writerهای staging، timer و cron اختصاصی را فقط طبق رویهٔ تأییدشده متوقف کنید. هیچ سرویس production را متوقف نکنید. وضعیت قبلی واحدها را ثبت کنید. در checkout دارای تغییر محلی ادامه ندهید.

## ترتیب ارتقا

رویهٔ کامل مستند پروژه [CENTRAL_ADMIN_STAGING_FA.md](../../../CENTRAL_ADMIN_STAGING_FA.md) و [STAGING_SETUP_FA.md](../../../STAGING_SETUP_FA.md) را استفاده کنید؛ نام شاخه/SHA آن راهنما را با SHA بازبینی‌شده عوض کنید. محافظ شبکه staging صرفاً برای دانلود وابستگی توسط مالک طبق رویهٔ موجود و با تمام writerهای خاموش، سپس فوراً فعال می‌شود. هیچ برنامه‌ای با محافظ خاموش اجرا نشود.

1. با env مستقل و کاربر `hostel2-staging`، `scripts/backup.ts` بکاپ رمزگذاری‌شده بگیرد. گزارش JSON دارای `verified:true` و مسیر فایل و fingerprint باشد. `scripts/backup.ts verify <BACKUP_FILE>` باید موفق شود. کلید و آرشیو خصوصی باقی بمانند. مسیر بکاپ و SHA قبلی را ثبت کنید. از کپی خام SQLite در حال اجرا استفاده نکنید.
2. بکاپ را به یک مقصد خالی و مستقل زیر `/opt/hostel2-staging/data/` بازیابی و کنترل کنید؛ از مسیر live استفاده نکنید. نمونه زیر فقط پس از تأیید مالک و در staging، با فایل بکاپ مشخص‌شده و فعال بودن محافظ شبکه اجرا می‌شود.

```bash
sudo -u hostel2-staging -H bash <<'SH'
set -euo pipefail
umask 077
export PATH=/opt/hostel2-staging/node/bin:/usr/bin:/bin
export DOTENV_CONFIG_PATH=/etc/hostel2-staging/staging.env
export DOTENV_CONFIG_QUIET=true
cd /opt/hostel2-staging/app
read -r -p 'Path to reviewed verified staging .yhbak: ' BACKUP_FILE </dev/tty
test -f "$BACKUP_FILE"
node --import tsx scripts/backup.ts verify "$BACKUP_FILE"
RECOVER=$(mktemp -d /opt/hostel2-staging/data/qa23-recover-XXXXXX)
RESTORE_DATABASE_URL="file:$RECOVER/check.db" RESTORE_MEDIA_DIRECTORY="$RECOVER/uploads" \
  node --import tsx scripts/backup.ts restore "$BACKUP_FILE"
printf 'Separate recovery: %s\n' "$RECOVER"
SH
```

3. کد بازبینی‌شده را fetch و checkout detached کنید، `npm ci --include=dev`، `npm run lint` و `npm run build` را اجرا کنید. تست بار صرفاً در CI/محیط یک‌بارمصرف؛ روی staging واقعی نیز اجرا نشود. با محافظ egress روشن و بکاپ معتبر، `npm run db:migrate -- --offline --backup <BACKUP_FILE>` سپس `npm run db:check`. schemaReady=true، integrity=ok، FK=0. این تسک migration جدید اضافه نکرده است؛ اگر guard شکست خورد bypass نکنید.
4. سرویس staging را شروع کنید، با `curl --retry 10 --retry-connrefused --retry-delay 1 -fsS http://127.0.0.1:3002/api/health` بررسی کنید. HTTPS و Basic Auth/noindex، داده‌های قبلی و حساب‌های مجاز را کنترل کنید. تایمر و worker اختصاصی را فقط مطابق وضعیت قبلی بازگردانید. از worker production برای staging استفاده نکنید.

## اگر startup یا migration ناموفق بود

- سرویس staging و writerهای آن خاموش بمانند؛ محافظ egress فعال بماند. فقط لاگ خطاهای مربوط را بررسی کنید، اطلاعات حساس را منتشر نکنید. فایل DB موجود را حذف یا overwrite نکنید.
- یک بکاپ جدید از وضعیت کنونی در صورت امکان؛ نسخهٔ قبلی ثبت‌شده را در checkout/worktree جدا rebuild و سازگاری با نسخهٔ schema و بکاپ جدا را بررسی کنید. QA23 تغییر پرس‌وجوی read و نسخه وابستگی‌ها داشته؛ نسبت به Task22 همان schema است، ولی برگشت lockfile به نسخه قدیمی هشدارهای وابستگی را برمی‌گرداند. اصلاح رو به جلو ترجیح دارد. rollback از نسخه‌ای ناشناخته یا بازگشت عملی کد بدون بررسی جداگانه مجاز نیست. rollback دیتابیس یا restore روی مسیر live دستورالعمل این تسک نیست.
- پس از تأیید مالک و بررسی سازگاری، فقط **کد** قبلی از SHA ثبت‌شده انتخاب شود. رکوردهای بعد از بکاپ باید هنگام تصمیم بازیابی حفظ/تطبیق داده شوند. هیچ migration پایین‌برنده اجرا نکنید.

شواهد محلی: build، startup واقعی روی DB موقت، worker `--once` و داده‌های ثبت‌شده پس از بازکردن DB جدید موفق. تست‌های موجود persistence شامل rollback تراکنش قطع‌شده و restore مقصد جدا؛ full CI evidence در گزارش reliability. بازگشت واقعی کد Task22 در محیط جدا در این تسک انجام نشده و سازگاری schema تنها از diff و تست ماندگاری بررسی شده است. هیچ تأیید عملیاتی VPS ادعا نمی‌شود.
