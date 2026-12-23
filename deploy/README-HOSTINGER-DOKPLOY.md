# دليل رفع نظام ARTech لإدارة الصيدليات على Hostinger VPS + Dokploy

تم تجهيز جميع ملفات التشغيل والحاويات بحيث يعمل الموقع مع **الخادم (Express)** و**قاعدة بيانات PostgreSQL الدائمة** معاً، فتُحفظ كل التعديلات وتُزامَن بين جميع المستخدمين ولا تختفي عند إعادة تحميل الصفحة أو إعادة تشغيل الخادم.

## الملفات المضافة للنشر

- `Dockerfile` — بناء الإنتاج متعدد المراحل (Angular `dist/` + خادم Node/Express).
- `.dockerignore` — استبعاد الملفات المؤقتة والسرية لتسريع البناء.
- `docker-compose.yml` — تشغيل التطبيق مع قاعدة بيانات `PostgreSQL 16` وحفظ دائم (`postgres_data`).
- `deploy/postgres-init.sql` — إنشاء الجداول تلقائياً عند أول تشغيل (`users`، `pharmacy_workspaces`، `workspace_audit`).
- `deploy/dokploy.env.example` — قالب متغيرات البيئة الجاهز للنسخ داخل Dokploy.

---

## الطريقة الأولى (الموصى بها): النشر عبر Dokploy Compose

تشغّل هذه الطريقة الموقع وقاعدة البيانات معاً بضغطة واحدة.

### 1) ربط النطاق (DNS) في Hostinger
في لوحة DNS للنطاق على Hostinger أضف سجل `A`:
- **Type:** `A`
- **Name:** `pharmacy` (أو `@` للنطاق الرئيسي)
- **Points to:** عنوان الـ IP الخاص بسيرفر Hostinger VPS

### 2) إنشاء المشروع في Dokploy
1. افتح لوحة **Dokploy** → **Projects** → أنشئ مشروعاً جديداً (مثلاً `ARTech Pharmacy`).
2. اضغط **Create Service** → اختر **Compose**.
3. اربط مستودع GitHub الذي يحتوي على المشروع وحدد الفرع (مثلاً `main`).
4. تأكد أن **Compose Path** هو:
   ```text
   ./docker-compose.yml
   ```

### 3) إضافة متغيرات البيئة (Environment)
افتح تبويب **Environment** داخل الخدمة والصق القيم التالية مع استبدال القيم التجريبية بقيم قوية:

```env
APP_URL=https://pharmacy.yourdomain.com
POSTGRES_DB=artech_pharmacy
POSTGRES_USER=artech
POSTGRES_PASSWORD=ضَع_كلمة_مرور_قوية_جداً_لقاعدة_البيانات
SESSION_SECRET=ناتج_أمر_openssl_rand_-hex_32
ADMIN_BOOTSTRAP_EMAIL=admin@artech-pharma.com
ADMIN_BOOTSTRAP_PASSWORD=ضَع_كلمة_مرور_قوية_للمدير
```

لتوليد قيمة `SESSION_SECRET` قوية من الطرفية (SSH):
```bash
openssl rand -hex 32
```

### 4) ربط الدومين وشهادة SSL
1. افتح تبويب **Domains** → اضغط **Add Domain**.
2. اختر الخدمة (**Service Name**): `app`.
3. أدخل الدومين: `pharmacy.yourdomain.com`.
4. **Container Port:** `3000`.
5. فعّل **HTTPS** واختر **Let's Encrypt** ثم احفظ.

### 5) النشر (Deploy)
اضغط **Deploy** وانتظر حتى يكتمل بناء `Dockerfile` وتشغيل `db` و`app`.
للتحقق من عمل الخادم افتح:
```text
https://pharmacy.yourdomain.com/api/health
```
يجب أن يعيد: `{"ok":true,"service":"artech-pharmacy-api",...}`.

---

## الطريقة الثانية: Dokploy Application + قاعدة بيانات PostgreSQL منفصلة

إذا كنت تفضّل إنشاء قاعدة بيانات مستقلة داخل Dokploy لإدارتها أو أخذ نسخ احتياطية منها من الواجهة:

1. أنشئ خدمة **Database → PostgreSQL** داخل المشروع وانسخ **Internal Connection URL**.
2. أنشئ خدمة **Application** واربطها بمستودع GitHub مع اختيار **Build Type: Dockerfile**.
3. في تبويب **Environment** أضف:
   ```env
   NODE_ENV=production
   PORT=3000
   AUTO_MIGRATE=true
   DATABASE_URL=postgresql://USER:PASS@HOST:5432/DB_NAME
   SQL_SSL=false
   SESSION_SECRET=ناتج_أمر_openssl_rand_-hex_32
   ADMIN_BOOTSTRAP_EMAIL=admin@artech-pharma.com
   ADMIN_BOOTSTRAP_PASSWORD=ضَع_كلمة_مرور_قوية_للمدير
   APP_URL=https://pharmacy.yourdomain.com
   ```
   > إذا كانت قاعدة البيانات خارجية وتشترط تشفير SSL، غيّر `SQL_SSL=true`.
4. في تبويب **Domains** اربط الدومين على المنفذ الداخلي `3000` وفعّل HTTPS ثم اضغط **Deploy**.

> ملاحظة: عند تفعيل `AUTO_MIGRATE=true` يقوم الخادم تلقائياً بإنشاء الجداول الناقصة عند التشغيل دون الحاجة لأي أوامر يدوية.

---

## النسخ الاحتياطي والتحديثات

- **النسخ الاحتياطي:** البيانات تُخزَّن في المجلد الدائم `postgres_data` ولا تتأثر عند إعادة بناء التطبيق أو تحديث الكود. لأخذ نسخة يدوية عبر SSH:
  ```bash
  docker exec -t <db_container_name> pg_dump -U artech artech_pharmacy > backup_$(date +%F).sql
  ```
- **التحديث التلقائي:** فعّل **Auto Deploy** من Dokploy ليتم إعادة البناء والنشر تلقائياً عند كل `git push` إلى الفرع الرئيسي.

## ملاحظة عن الاستضافات الأخرى
ملفات التشغيل على `IIS + SQL Server` داخل مجلد `deploy/` ما زالت محفوظة دون تغيير لمن يرغب في تشغيل النظام محلياً داخل صيدلية على Windows.

## حل المشاكل الشائعة

- **خطأ 502 Bad Gateway:** تأكد أن المنفذ داخل Dokploy Domains هو `3000`، وأن حالة خدمة `app` تظهر `healthy` في تبويب **Logs**.
- **رسالة `Set POSTGRES_PASSWORD in Dokploy Environment`:** أضف المتغيرات الثلاثة الإلزامية (`POSTGRES_PASSWORD` و`SESSION_SECRET` و`ADMIN_BOOTSTRAP_PASSWORD`) في تبويب **Environment** ثم أعد النشر.
- **تسجيل الدخول لا يعمل بعد أول نشر:** استخدم `ADMIN_BOOTSTRAP_EMAIL` و`ADMIN_BOOTSTRAP_PASSWORD` للدخول الأول (بعد حفظ أول مساحة عمل في PostgreSQL تصبح إدارة المستخدمين وكلمات المرور من داخل شاشة الإعدادات في النظام).
