# دليل تشغيل نظام ARTech لإدارة الصيدليات على IIS وMicrosoft SQL Server

هذا المجلد يحتوي على الملفات المطلوبة لتجهيز ونشر النظام عند أكثر من عميل على خادم **Windows Server + IIS + SQL Server**.

> **ملاحظة مهمة:** داخل بيئة AI Studio السحابية يعمل التطبيق حالياً على **Cloud SQL (PostgreSQL)** مع مصادقة Google لتخزين ومزامنة بيانات جميع المستخدمين لحظياً بدلاً من `localStorage`. أما هذا المجلد فمخصص لنسخة الاستضافة المحلية/الذاتية على **IIS + SQL Server**.

---

## المحتويات
1. `web.config` — إعدادات IIS لتوجيه مسارات Angular (SPA) وعمل Reverse Proxy لمسارات `/api/*` نحو خدمة Node.js المحلية.
2. `sql-server-schema.sql` — سكريبت إنشاء قاعدة البيانات `ARTechPharmacyDB` وجميع الجداول والفهارس لـ SQL Server 2019 / 2022 / Express.
3. `sql-server.env.example` — قالب متغيرات الاتصال بقاعدة بيانات SQL Server (انسخه باسم `.env` وعدّل البيانات بدون رفع كلمات المرور للمستودع).

---

## خطوات التجهيز والنشر لكل عميل

### 1. إنشاء قاعدة البيانات في SQL Server
1. افتح **SQL Server Management Studio (SSMS)**.
2. افتح الملف `deploy/sql-server-schema.sql` ونفّذه (`Execute`).
3. لتشغيل النظام لأكثر من عميل بنفس السيرفر لديك طريقتان:
   - **الأفضل والأكثر عزلاً:** قاعدة بيانات مستقلة لكل عميل (مثل `ARTechPharmacy_ClientA`، `ARTechPharmacy_ClientB`).
   - **أو قاعدة مشتركة:** استخدام قيمة `WORKSPACE_KEY` مختلفة لكل عميل في ملف `.env` (مثلاً `client_a`، `client_b`).

### 2. بناء ملفات الواجهة (Angular)
```bash
npm install
npm run build
```
سيتم إنتاج الملفات داخل مجلد `dist/`.

### 3. إعداد IIS
1. ثبّت الإضافتين الرسميتين في IIS:
   - **URL Rewrite Module 2.1**
   - **Application Request Routing (ARR 3.0)** وفعّل خيار **Enable proxy** من إعدادات ARR.
2. أنشئ موقعاً جديداً (Site) في IIS واجعل المسار الفعلي يشير إلى مجلد `dist/`.
3. انسخ الملف `deploy/web.config` داخل مجلد `dist/`.

### 4. تشغيل خدمة الخلفية (Node.js) بشكل دائم
ثبّت **NSSM** أو **PM2** لتشغيل السيرفر تلقائياً مع Windows على المنفذ `3000`:
```bash
pm2 start "npx tsx server.ts" --name artech-pharmacy
pm2 save
```
وتأكد من مطابقة المنفذ `3000` داخل `web.config` (`http://127.0.0.1:3000/api/{R:1}`).
إذا كنت تشغّل أكثر من عميل على نفس السيرفر، امنح كل عميل منفذاً مختلفاً (مثلاً `3001`, `3002`, ...) وعدّل رقم المنفذ في `web.config` الخاص به.

### 5. الأمان والإنتاج
- فعّل شهادة **SSL/HTTPS** في IIS Bindings (مثلاً عبر win-acme / Let's Encrypt).
- لا تشارك ملف `.env` أو كلمات مرور SQL Server داخل الكود أو المستودع.
- احجز نسخاً احتياطية دورية (`SQL Server Agent Backup`) يومياً لقاعدة البيانات.
