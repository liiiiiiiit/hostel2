# نصب و بازگشت امن — فقط Staging

این دستورها برای VPS مالک و محیط مستقل `test.yerevanhub.ir` هستند، نه Production (`yerevanhub.ir`). این بخش اجرای خودکار نیست. ابتدا نتایج نهایی PR #29 و SHA آزموده‌شده را بررسی کنید. گیت‌های دستی TASK 24 پابرجا هستند.

1. قبل از ارتقا، وضعیت فعلی و SHA قبلی را ثبت کنید. اگر مسیرها/کاربران با تنظیمات VPS شما متفاوت است توقف کنید. `git status --porcelain` باید خالی باشد. پورت‌ها طبق شواهد مالک: 3001 اصلی و 3002 آزمایشی.

```bash
sudo -u hostel2-staging -H git --no-pager -C /opt/hostel2-staging/app log -1 --oneline
sudo -u hostel2-staging -H git -C /opt/hostel2-staging/app status --porcelain
sudo systemctl is-active hostel2-staging hostel2-staging-egress hostel2-staging-backup.timer
curl -fsS http://127.0.0.1:3002/api/health
```

2. مطابق [راهنمای کامل و بررسی بازیابی TASK 23](../qa/task-23/DEPLOYMENT_ROLLBACK_RUNBOOK_FA.md)، بکاپ رمزگذاری‌شدهٔ تازه و تأییدشده از staging تهیه و در مقصد خالی جداگانه restore کنید. آرشیو و SHA نسخهٔ قبلی را حفظ کنید. هیچ دادهٔ اصلی به staging منتقل نکنید.
3. دستورهای ارتقای بخش `CENTRAL_ADMIN_STAGING_FA.md` و `STAGING_SETUP_FA.md` را با شاخهٔ `codex/task-25-admin-ui-ux-redesign` و SHA ثابت بررسی‌شده جایگزین کنید. هنگام دریافت کد و وابستگی‌ها سرویس staging و همهٔ writerهای آن خاموش باشند، با رویهٔ موجود مالک و محافظ egress که فوراً بعد از دریافت فعال می‌شود. هیچ سرویس production متوقف نمی‌شود. روی checkout تمیز، `git fetch origin refs/heads/codex/task-25-admin-ui-ux-redesign` و `git switch --detach 226fccb9f8761db7fabc189355ef9a93e3134aee` (کد دقیق آزموده‌شده، نه HEAD متغیر)، `npm ci --include=dev`، `npm run lint`، `npm run build`. هیچ فرمان reset یا حذف پایگاه داده اجرا نکنید. اگر دریافت یا Build شکست خورد، راه‌اندازی نسخهٔ نیمه‌کاره ممنوع است.
4. پس از تأیید بازگشت محافظ egress، با محیط staging و کاربر `hostel2-staging` دستور `npm run db:check` (با `DOTENV_CONFIG_PATH=/etc/hostel2-staging/staging.env`) را اجرا کنید. این بازطراحی نسبت به TASK 24 مهاجرت یا تغییر schema ندارد. اگر آمادگی schema یا integrity کنترل‌شده ناموفق بود، توقف و بررسی؛ guard را دور نزنید.
5. فقط پس از موفقیت تمام کنترل‌ها و اجازهٔ مالک، سرویس staging را شروع کنید و وضعیت آن را بررسی کنید:

```bash
sudo systemctl start hostel2-staging.service
curl --retry 15 --retry-connrefused --retry-delay 1 -fsS http://127.0.0.1:3002/api/health
sudo systemctl status hostel2-staging.service --no-pager -l
curl -u staging -I https://test.yerevanhub.ir/fa/
sudo -u hostel2-staging -H git --no-pager -C /opt/hostel2-staging/app log -1 --oneline
```

انتظار: `{"status":"ok"}`، HTTPS 200 پس از Basic Auth، `X-App-Environment: staging` و `X-Robots-Tag: noindex...`. تایمر بکاپ را مطابق وضعیت قبلی فعال کنید. ورود مدیر، منو، رزرو، moderation، registry، هر چهار زبان و حالت تاریک/روشن روی موبایل و iPad واقعی با داده ساختگی کنترل شود. تست بار روی VPS اجرا نشود.

## بازگشت کد

در صورت خطا، فقط staging را متوقف و محافظ egress را فعال نگه دارید. شواهد و بکاپ جدید را حفظ کنید. پیش از برگشت، نسخهٔ ثبت‌شده قبلی را در checkout جدا با DB بازیابی‌شده بررسی و سازگاری schema را تأیید کنید. چون TASK 25 نسبت به TASK 24 migration جدید ندارد، اگر نسخهٔ پیشین همان TASK 24 است، برگشت کد پس از کنترل سازگاری امکان‌پذیر است. در رویهٔ ارتقا SHA سابق را به‌جای SHA جدید انتخاب و `npm ci`، Build و `db:check` را دوباره اجرا کنید. هیچ restore روی DB زنده یا rollback پایین‌برندهٔ schema انجام ندهید. شکست rollback نیازمند تصمیم و بررسی مالک است؛ تولید همچنان دست‌نخورده باقی می‌ماند.
