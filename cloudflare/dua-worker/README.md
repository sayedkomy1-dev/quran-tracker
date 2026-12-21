# طلبات الدعاء — Worker + D1 (مصحف الإمام)

ميزة «طلب الدعاء» في مصحف الإمام: القارئ يكتب طلبًا (الاسم الأول + النص)، ويظهر للقراء في يومه بعد موافقة صاحب الموقع، ومعه زر «دعوت له» يعدّ الدعوات.

## المكوّنات

- `src/worker.js` — الـ Worker: واجهة برمجية عامة + لوحة إدارة + تصدير.
- `src/panel.js` — صفحة لوحة الإدارة (تُخدَم من الـ Worker نفسه على مسار سري).
- `schema.sql` — جداول D1.
- `wrangler.toml` — إعداد النشر (اسم السكربت، ربط D1، المتغيرات).

## النشر

```bash
npx wrangler d1 execute dua-requests --remote --file=cloudflare/dua-worker/schema.sql
npx wrangler deploy --config cloudflare/dua-worker/wrangler.toml
npx wrangler secret put SESSION_SECRET --config cloudflare/dua-worker/wrangler.toml
npx wrangler secret put SETUP_TOKEN --config cloudflare/dua-worker/wrangler.toml
```

المتغيرات في `wrangler.toml`: `ALLOWED_ORIGINS` (أصول الموقع المسموح لها)، و`ADMIN_PATH` (مسار اللوحة السري).

## المسارات

عامة:

- `GET /api/today` — طلبات اليوم المنشورة (الاسم، النص، عدد الدعوات) وحالة الميزة.
- `POST /api/request` — إرسال طلب `{name, body, website}` (حقل `website` فخّ سبام مخفي).
- `POST /api/dua` — تسجيل «دعوت له» لطلب `{id}` (مرة واحدة لكل جهاز).

الإدارة (تحتاج `Authorization: Bearer <token>` من الدخول):

- `POST /api/admin/login` ثم `list` و`action` (approve/reject/hide/delete) و`edit` و`add` و`settings` (تشغيل/إيقاف) و`export` و`delete-all` و`password`.
- `POST /api/admin/setup` — ضبط كلمة السر أول مرة برمز الإعداد (`SETUP_TOKEN`)، مرة واحدة فقط.

## الخصوصية والحماية

- لا يُخزَّن الاسم الكامل ولا البريد ولا الهاتف ولا عنوان IP؛ فقط الاسم الأول ونص الطلب.
- بصمة الجهاز تُخزَّن مُجزّأة (SHA-256) لمنع تكرار الإرسال وللتصويت مرة واحدة، وتُحذف مع الطلب.
- حدود: ٣ طلبات لكل جهاز في اليوم، ١٠ في الساعة لكل شبكة (بصمة مجزّأة)، حد أقصى للاسم ٢٥ حرفًا وللنص ٣٠٠ حرف، فخّ سبام مخفي.
- الطلبات تُحذف تلقائيًا بعد ٣٠ يومًا.
- اللوحة على مسار غير معلن، `noindex`، ولا رابط لها من الموقع العام، ومحمية بكلمة سر (PBKDF2-SHA256) وجلسة ١٢ ساعة، ومحدودة المحاولات (٥ لكل ربع ساعة).
