# خلاصهٔ پاک‌سازی YEREVANHUB برای مالک پروژه

شاخهٔ `codex/task-27-safe-code-cleanup` از شاخهٔ پیش‌فرض `codex/task-26-marketing-promotions-campaigns` در Commit `45a06378a412170f9fb85dd19199bbd35775a2ee` ساخته شد. وضعیت این نسخه **قابل بازبینی و هنوز تأییدنشده برای انتشار** است.

- فایل `server/db.ts`، نمونهٔ اولیهٔ ذخیره‌سازی در فایل JSON، مصرف‌کننده‌ای در سرور، مهاجرت یا بازیابی فعلی نداشت و حذف شد. بررسی نسخه‌های ۱، ۲ و ۳ و بازیابی QA24 با دیتابیس موقت انجام شد.
- فایل `src/components/admin/AdminOverview.tsx`، متن‌های منسوخ در `src/i18n/admin.ts` و CSS وابسته در `src/index.css` حذف شدند. نمای فعال `CentralAdminOverview` و متن‌های مورد استفادهٔ چهار زبان باقی ماندند. مسیرهای نقش‌ها در منوی دسکتاپ و موبایل از یک مجموعه دکمه استفاده می‌کنند.
- ۴۵ تصویر تولیدشدهٔ موقت از `.aistudio/` حذف شد. فایل‌های تاریخی از طریق Commit مبنا قابل بازیابی‌اند.
- اعلان مستقیم `autoprefixer` و `esbuild` حذف شد. `tsx` همچنان `esbuild` را به‌صورت وابستگی غیرمستقیم نصب می‌کند. پشتیبانی Vercel، Blob و پیش‌نمایش میزبان حفظ شد و انتشار خودکار Vercel از این شاخه غیرفعال شد.

ساخت، بررسی TypeScript و کنترل SQLite در هر دو نسخه گذشت. همهٔ ۳۳۷ آزمون Node در اجرای بدون پراکسی و با هم‌زمانی محدود قبول شدند. گردش کامل Chromium، آزمون واکنش‌گرایی سراسری و جست‌وجوی iPad هنوز تأیید نشده‌اند. نتیجهٔ هر آزمون و مراحل بررسی staging در گزارش‌های زیر آمده‌اند. VPS اصلی و داده‌های آن دست‌نخورده‌اند.

## گزارش‌ها

- [بررسی معماری، مسیرها و قابلیت‌ها](FULL_CODE_AUDIT.md)
- [شواهد حذف کد](DEAD_CODE_REGISTER.md) و [مسیر دقیق فایل‌های حذف‌شده](DELETED_FILES_REGISTER.md)
- [وابستگی‌ها](DEPENDENCY_AUDIT.md) و [کد تکراری](DUPLICATE_CODE_REPORT.md)
- [امنیت](SECURITY_REGRESSION_REPORT.md) و [دیتابیس و بازیابی](DATABASE_SAFETY_REPORT.md)
- [مقایسهٔ قبل و بعد](BEFORE_AFTER_METRICS.md)، [نتایج آزمون](REGRESSION_TEST_RESULTS.md) و [محدودیت‌ها](KNOWN_LIMITATIONS.md)
- [بررسی staging و بازگشت نسخه](ROLLBACK_GUIDE_FA.md)
