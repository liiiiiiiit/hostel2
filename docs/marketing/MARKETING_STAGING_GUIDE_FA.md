# استقرار TASK 26 — فقط Staging (Ubuntu VPS)

نسخه کد مورد آزمون `1ad37a498c8e862af1506ea70faeb239326f43eb`، شاخه `codex/task-26-marketing-promotions-campaigns`، [PR 30](https://github.com/liiiiiiiit/hostel2/pull/30). قبل از اجرا نتایج نهایی و تأیید مالک را کنترل کنید. این تسک برخلاف TASK25 **مهاجرت افزایشی marketing-v1 دارد**. مسیرهای شناخته‌شده VPS مالک: `/opt/hostel2-staging/app`، کاربر `hostel2-staging`، env `/etc/hostel2-staging/staging.env`، پورت 3002. این راهنما سایت اصلی/worker اصلی را تغییر نمی‌دهد. اگر تنظیمات واقعی متفاوت‌اند توقف کنید. مطابق [راهنمای ایزوله‌سازی Staging](../../STAGING_SETUP_FA.md) و [راهنمای بکاپ TASK23](../qa/task-23/DEPLOYMENT_ROLLBACK_RUNBOOK_FA.md) عمل کنید. در هیچ مرحله‌ای اطلاعات env/کلید/آرشیو خصوصی منتشر نشود.

## 1. بررسی و توقف

```bash
sudo -u hostel2-staging -H git --no-pager -C /opt/hostel2-staging/app log -1 --oneline
sudo -u hostel2-staging -H git -C /opt/hostel2-staging/app status --porcelain
sudo systemctl list-units --all 'hostel2-staging*' --no-pager
curl -fsS http://127.0.0.1:3002/api/health
```

اگر Git تغییرات محلی دارد، ادامه ندهید. فقط پس از تأیید مالک، همه نویسنده‌های staging (web, worker/cron اختصاصی در صورت وجود) و تایمر بکاپ را متوقف کنید. در صورت فعال بودن backup service صبر کنید تمام شود. سرویس production را دست نزنید.

```bash
sudo systemctl stop hostel2-staging-backup.timer
sudo systemctl is-active hostel2-staging-backup.service
sudo systemctl stop hostel2-staging.service
```

## 2. بکاپ تازه و بازیابی مقصد جدا

```bash
sudo -u hostel2-staging -H bash <<'SH'
set -euo pipefail
umask 077
export PATH=/opt/hostel2-staging/node/bin:/usr/bin:/bin
export DOTENV_CONFIG_PATH=/etc/hostel2-staging/staging.env
export DOTENV_CONFIG_QUIET=true
export BACKUP_RETENTION_DAYS=
cd /opt/hostel2-staging/app
test -z "$(git status --porcelain)"
RELEASE_DIR=$(mktemp -d /opt/hostel2-staging/backups/task26-XXXXXX)
git rev-parse HEAD > "$RELEASE_DIR/previous.sha"
node --import tsx scripts/backup.ts > "$RELEASE_DIR/backup.json"
BACKUP_FILE=$(node -e 'const r=require(process.argv[1]);if(!r.verified||!r.file)throw Error("Backup failed");console.log(r.file)' "$RELEASE_DIR/backup.json")
node --import tsx scripts/backup.ts verify "$BACKUP_FILE"
RECOVERY=$(mktemp -d /opt/hostel2-staging/data/task26-recovery-XXXXXX)
RESTORE_DATABASE_URL="file:$RECOVERY/check.db" RESTORE_MEDIA_DIRECTORY="$RECOVERY/uploads" node --import tsx scripts/backup.ts restore "$BACKUP_FILE"
printf '%s\n' "$BACKUP_FILE" > "$RELEASE_DIR/backup.path"
printf 'Verified backup and separate recovery; release records: %s\n' "$RELEASE_DIR"
SH
```

مسیر `RELEASE_DIR` را ثبت کنید. تا پایان موفقیت این مرحله ادامه ندهید و هیچ نویسنده را قبل از migration روشن نکنید؛ fingerprint بکاپ باید تازه بماند. بازیابی روی دیتابیس جاری انجام نشده است.

## 3. دریافت و ساخت کد

از رویه موجود `CENTRAL_ADMIN_STAGING_FA.md` مرحله دانلود استفاده کنید: فقط با تمام writerهای Staging متوقف و محافظ egress موقتاً در بازه دانلود طبق رویه مالک تغییر وضعیت یابد؛ همیشه قبل از startup آن را فعال و تأیید کنید. کاربر/مسیر مستقل را حفظ کنید؛ هیچ env یا داده‌ای از Production کپی نشود. نسخه دقیق و شاخه جدید:

```bash
sudo -u hostel2-staging -H bash <<'SH'
set -euo pipefail
export PATH=/opt/hostel2-staging/node/bin:/usr/bin:/bin
export GIT_PAGER=cat
cd /opt/hostel2-staging/app
test -z "$(git status --porcelain)"
git fetch origin refs/heads/codex/task-26-marketing-promotions-campaigns
git switch --detach 1ad37a498c8e862af1506ea70faeb239326f43eb
npm ci --include=dev
npm run lint
npm run build
SH
```

در شکست دانلود یا build ادامه ندهید. محافظ شبکه staging باید دوباره فعال باشد. هیچ تست مخرب یا load test روی VPS اجرا نکنید.

## 4. مهاجرت محافظت‌شده و بررسی

این مرحله الزامی است؛ از فایل بکاپی که مرحله ۲ ایجاد کرده و مسیر دقیق آن را چاپ کرده، استفاده کنید. `BACKUP_FILE` باید فایل آرشیو تأییدشده همان دیتابیس باشد، نه نسخه قدیمی یا فایل JSON.

```bash
sudo systemctl start hostel2-staging-egress.service
sudo systemctl is-active hostel2-staging-egress.service
sudo -u hostel2-staging -H bash <<'SH'
set -euo pipefail
export PATH=/opt/hostel2-staging/node/bin:/usr/bin:/bin
export DOTENV_CONFIG_PATH=/etc/hostel2-staging/staging.env
export DOTENV_CONFIG_QUIET=true
export REQUIRE_MIGRATION_BACKUP=true
cd /opt/hostel2-staging/app
read -r -p 'Verified staging .yhbak path: ' BACKUP_FILE </dev/tty
test -f "$BACKUP_FILE"
node --import tsx scripts/backup.ts verify "$BACKUP_FILE"
node --import tsx ops/staging/check.ts
npm run db:migrate -- --offline --backup "$BACKUP_FILE"
npm run db:check
SH
```

انتظار: `marketing: true`، `schemaReady: true`، `foreignKeyViolations: 0` و `integrity_check: ok`، نسخه‌های schema 1–3 حفظ می‌شوند. اگر guard شکست خورد آن را دور نزنید؛ همه writerها متوقف بمانند و بکاپ fresh/مسیر صحیح/سازگاری بررسی شود.

## 5. راه‌اندازی Staging

```bash
sudo nginx -t
sudo systemctl start hostel2-staging.service
curl --retry 15 --retry-connrefused --retry-delay 1 -fsS http://127.0.0.1:3002/api/health
sudo systemctl status hostel2-staging.service --no-pager -l
curl -u staging -I https://test.yerevanhub.ir/fa/
```

فقط پس از health موفق/HTTPS 200 و `X-App-Environment: staging` و noindex، تایمر را طبق وضعیت قبلی شروع کنید: `sudo systemctl start hostel2-staging-backup.timer`. با حساب مدیر واقعی Staging منوی بازاریابی را ببینید و [نمونه کریسمس](CAMPAIGN_MANAGEMENT_GUIDE_FA.md) را فقط روی هاستل‌های ساختگی بسازید. هیچ کمپین خودکار در production ساخته نمی‌شود.

## Rollback و پیشگیری از خطای مالی

اطلاعات قبلی و بکاپ جدا را حفظ کنید. نسخه قدیمی TASK25 سیاست کمپین مرتبط با کوپن را نمی‌شناسد. بازگشت کد بعد از ایجاد/اتصال کمپین ممکن است کد مرتبط را خارج از بازه هدف فعال کند. بنابراین پس از استفاده، **اصلاح رو به جلو ترجیح قطعی دارد**. پیش از هر rollback مالک باید تمامی کدهای مرتبط را از طریق ابزار مجاز نسخه جدید غیرفعال و بررسی کند، بکاپ جدید بگیرد و نسخه قبلی را مقابل کپی بازیابی‌شده جدا آزمایش کند. اگر نسخه جدید در دسترس نیست، سرویس staging را خاموش نگه دارید و برای اصلاح تصمیم بگیرید؛ سیاست‌ها را دور نزنید. اگر هنوز هیچ کمپین/کد مرتبطی ایجاد نشده، بازگشت صرفاً کد پس از تأیید سازگاری و بازیابی در مقصد جدا امکان‌پذیر است. SHA قبلی ثبت‌شده را استفاده و دوباره `npm ci` / Build / db:check اجرا کنید. هیچ حذف جدول، down migration یا restore روی DB فعلی مجاز نیست. Production فقط پس از پذیرش واقعی Staging و تمام کنترل‌های دستی قبلی و اجازه صریح مالک.
