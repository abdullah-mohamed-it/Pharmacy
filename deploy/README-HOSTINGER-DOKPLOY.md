# دليل رفع نظام ARTech لإدارة الصيدليات على Hostinger VPS + Dokploy (SQLite المدمجة)

يستخدم النظام الآن **Node.js 22 + SQLite المدمجة (`node:sqlite`)** بدون أي مكتبة أو خادم قاعدة بيانات خارجي. كل البيانات تُحفظ في ملف SQLite دائم داخل المجلد `/app/data` (مربوط بـ Docker Volume) وتُزامَن بين جميع المستخدمين ولا تختفي عند تحديث الصفحة أو إعادة تشغيل الخادم.

## الملفات الجاهزة للنشر

- `Dockerfile` — بناء الإنتاج متعدد المراحل باستخدام `node:22-alpine` ومجلد `/app/data` الدائم.
- `.dockerignore` — استبعاد ملفات القاعدة المحلية والأسرار من صورة Docker.
- `docker-compose.yml` — حاوية واحدة خفيفة للتطبيق مع تخزين دائم `sqlite_data:/app/data` (بدون الحاجة لحاوية PostgreSQL).
- `deploy/dokploy.env.example` — قالب متغيرات البيئة لـ Dokploy.

---

## خطوات النشر عبر Dokploy Compose (الموصى بها)

### 1) ربط النطاق (DNS) في Hostinger
أضف سجل `A` في لوحة DNS للنطاق:
- **Type:** `A`
- **Name:** `pharmacy` (أو `@`)
- **Points to:** عنوان IP الخاص بسيرفر Hostinger VPS

### 2) إنشاء الخدمة في Dokploy
1. افتح **Dokploy** → **Projects** → أنشئ مشروعاً جديداً.
2. اضغط **Create Service** → اختر **Compose**.
3. اربط مستودع GitHub وحدد الفرع (مثلاً `main`).
4. تأكد أن **Compose Path** هو `./docker-compose.yml`.

### 3) إضافة متغيرات البيئة (Environment)
الصق القيم التالية مع استبدال الكلمات التجريبية بقيم قوية:

```env
APP_URL=https://pharmacy.yourdomain.com
SESSION_SECRET=ناتج_أمر_openssl_rand_-hex_32
ADMIN_BOOTSTRAP_EMAIL=admin@artech-pharma.com
ADMIN_BOOTSTRAP_PASSWORD=ضَع_كلمة_مرور_قوية_للمدير
```

لتوليد `SESSION_SECRET` عبر SSH:
```bash
openssl rand -hex 32
```

### 4) ربط الدومين وتفعيل HTTPS
1. في تبويب **Domains** اضغط **Add Domain**.
2. اختر الخدمة `app` والمنفذ الداخلي `3000`.
3. فعّل **HTTPS** (Let's Encrypt) ثم احفظ واضغط **Deploy**.

### 5) التحقق
افتح الرابط:
```text
https://pharmacy.yourdomain.com/api/health
```
يجب أن يعيد:
```json
{"ok":true,"service":"artech-pharmacy-api","database":"sqlite","timestamp":"..."}
```

---

## بديل: Dokploy Application (Dockerfile)
إذا اخترت **Application** بدلاً من Compose:
- **Build Type:** `Dockerfile`
- **Volumes / Persistent Storage:** أضف Volume باسم `sqlite_data` مربوط بالمسار `/app/data`.
- **Environment:** نفس المتغيرات بالأعلى + `SQLITE_DB_PATH=/app/data/artech-pharmacy.sqlite`.
- **Domain Port:** `3000`.

---

## النسخ الاحتياطي (ملف واحد فقط!)
لنسخ قاعدة البيانات بالكامل عبر SSH:
```bash
docker cp <app_container_name>:/app/data/artech-pharmacy.sqlite ./backup_$(date +%F).sqlite
```
*(في حالة وجود ملفات `-wal`، يُفضَّل إيقاف الحاوية لحظة أو استخدام `sqlite3` / نسخ كامل مجلد `sqlite_data`.)*
