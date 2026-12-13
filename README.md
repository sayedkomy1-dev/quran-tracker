# We Live Quran — Quran Academy PWA

## الإصدار الحالي: 11.12.1-beta.29 — RC29 Integrated Offline Recitation & Correction

- إصلاح التصحيح التفاعلي بالضغط على الكلمة/الحرف ورقم الآية، مع تفسير الآية ومعنى الكلمة.
- إضافة الاستعاذة والبسملة إلى دليل افتتاح المقدار، وإدراج البسملة في ملف صوت التكليف عند الحاجة.
- تسجيل التسميع المنزلي للطالب/ولي الأمر مع طابور IndexedDB يرفع التسجيلات عند عودة الاتصال.
- مشاركة صوت التكليف عبر رابط خاص يفتح محادثة واتساب لرقم ولي الأمر، مع بقاء الإرسال النهائي بيد المحفظ.
- بوابة المقرأة الحرة العامة المستقلة والقابلة للتثبيت: https://welivequran.online/maqraa.html
- فهرس مشترك يضم 46 قارئًا/مجموعة صوتية متاحة في EveryAyah، مع تنزيل النص والصوت للعمل دون اتصال.
- زر سريع في الشاشة الأولى لمراجعة التسميعات المنزلية، وزر مباشر للسبورة والمقرأة الحرة.
- قاعدة البيانات تبقى Schema 12. شغّل ملف SQL الموحد `sql/RC29_Complete_Offline_Recitation_And_Assignment_Audio.sql` مرة واحدة فقط.

**التركيب:** راجع `RC29_INSTALL_AR.txt` و`RC29_RELEASE_NOTES_AR.md`. لا تشغّل ملفات RC16/RC17 القديمة بشكل منفصل بعد ملف SQL الموحد.

**Commit:** `feat: ship Quran Academy RC29 integrated offline recitation and correction`

---

## Beta28 RC13 candidate

- Public independent practice portal: `maqraa.html` — «مقرأة الإمام» (the previous `guest-practice.html` route remains for compatibility).
- RC13 release notes: `RELEASE-BETA28-RC13.md`.
- Android acceptance checklist: `BETA28-RC13-ACCEPTANCE.md`.
- RC13 automated checks: `npm run test:beta28-rc13`.
- This is a combined RC16 candidate build based on application version `11.12.1-beta.28`; Local Schema remains `12`. Complete the Android acceptance checklist before production rollout.

## v11.5 Stage 2 — Finance Quick Access & Guardian Statements (11.5.1)

A prominently visible finance button in the student's identity card jumps straight to monthly accounts. From there, the teacher can print/save PDF via device print, send a text statement directly to the guardian's WhatsApp, or explicitly publish a read-only statement to the phone/PIN guardian portal. This last option needs `sql/guardian-finance-statements.sql` executed in Supabase **after Git Commit review and before Push**. No financial data is exposed through public portal links. The local Schema remains 12. See `QA-REPORT-11.5.1-STAGE2.md`.

## v11.4 Stage 2 — Milestones & Guardian Goal Progress (11.4.2)

- Milestones 25% / 50% / 75% / 100% are awarded strictly on verified, successful ayah recitations (not rounded-up display percentages or assignments).
- In the teacher profile, milestone achievements, an optional congratulation dialog, and a gentle behind-schedule notice appear within the existing goal card; no certificate or automatic changes to assignments.
- The teacher overview highlights the number of plans needing attention.
- The guardian read-only portal shows milestone badges, expected completion date, supportive delay notices and an optional achievement congratulation. Data comes from the existing protected guardian snapshot; no additional SQL or sensitive credentials.
- Local Schema stays **12**, and all existing WhatsApp, audio, revision, PWA offline, guardian login, and student/session data routes remain untouched.

## v11.2.0 — Guardian Engagement Tracking (Stage 4.1)

بوابة ولي الأمر تسجل الآن مؤشرات استخدام تعليمية آمنة لحسابات الهاتف + PIN: فتح البوابة، بدء التحفيظ، تشغيل الآيات، التكرارات المكتملة، نطق الأخطاء ومشاركة صوت التكليف. المحفظ يرى ملخص 7/30 يومًا لكل الطلاب ويعرف من دخل ومن لم يبدأ التحفيظ وآخر نشاط. المرحلة تتطلب `sql/guardian-portal-engagement.sql` مرة واحدة، وLocal Schema يبقى 12. راجع `RELEASE-11.2.0-STAGE4.1.md`.

## v11.2.0 — Interactive Recitation & Error Marking (Stage 2)

التصحيح على النص يدعم الآن تحديد **الكلمة أو الحرف نفسه**، مع حفظ موضع الحرف داخل سجل الحصة، تمييزه على النص، وإظهاره في تقرير WhatsApp وبوابة ولي الأمر. صورة الأخطاء أصبحت ترسم علامات الحروف أيضًا وتستخدم مسار Canvas أكثر ثباتًا على Android. زر «حفظ وإرسال لولي الأمر» ما زال يفتح WhatsApp مباشرة كما في Stage 1.3. لا يوجد SQL جديد وLocal Schema ما زال 12. راجع `RELEASE-11.2.0-STAGE2.md`.

## v11.1.0 — Quran Learning & Home Tahfeez Center (Stage 1)

بوابة ولي الأمر/الطالب تحتوي الآن على **مركز التحفيظ**: اختيار السورة ونطاق الآيات والقارئ، تكرار النص كاملًا أو آية أو مجموعة آيات، وضع تلقين بمهلة للترديد، مشغل كامل، وتحميل اختياري للصوت للعمل دون إنترنت. التكليف الحالي للحفظ الجديد يمكن تحميله مباشرة من بيانات المحفظ المنشورة. لا يوجد SQL جديد وLocal Schema ما زال 12. راجع `RELEASE-11.1.0-STAGE1.md`.

## v10.10.0 — Guardian & Student Portal (Stage 3.3)

البوابة تدعم الدخول الأساسي لولي الأمر برقم الهاتف المسجل للطالب + PIN من 6 أرقام، مع صفحة Read-only تعرض تقدم الطالب والتكليف والحضور والإتقان وآخر الحصص. المحفظ ينشئ PIN ويظهر له مرة واحدة مع النسخ/WhatsApp، وميزة «نسيت رمز الدخول؟» أصبحت طلبًا فعليًا يظهر للمحفظ داخل بوابة أولياء الأمور ليولّد PIN جديدًا. إذا كان نفس حساب ولي الأمر مرتبطًا بأكثر من طالب يمكنه الاختيار بينهم بعد تسجيل الدخول. Stage 1 Snapshot وStage 2 Live Link ما زالا متاحين كخيارات إضافية. **Local Schema ما زال 12**؛ Stage 3 يستخدم `sql/guardian-portal-login.sql` وStage 3.3 يضيف `sql/guardian-portal-reset-requests.sql`. راجع `RELEASE-10.10.0.md` و `QA-REPORT-10.10.0.md`.

## v10.9.0 — Circle Analytics & Reports Center

لوحة تحليلات للحلقة كاملة بفترات 7/30/90 يومًا أو كل الفترة، وتعرض متوسط الإتقان، الحضور، الإعادات، اتجاهات الطلاب، أكثر مواضع التثبيت شيوعًا، ترتيب الطلاب، مع CSV ونسخ ملخص وطباعة/PDF. تعتمد فقط على بيانات المحفظ الحالية بدون SQL جديد وSchema 12 كما هو. راجع `RELEASE-10.9.0.md` و `QA-REPORT-10.9.0.md`.

## v10.8.0 — Teacher Follow-up Center

مركز موحّد يقرأ آخر 30 يومًا لجميع الطلاب النشطين ويحوّل البيانات الموجودة إلى أولويات واضحة للمحفظ: إتقان منخفض، إعادات، حضور منخفض، مواضع تحتاج تثبيت، اتجاه متراجع، أو تأخر عن المتابعة. كل بطاقة تشرح سبب الأولوية وتوفر فتح ملف الطالب، بدء الحصة، أو تجهيز رسالة واتساب يدوية. لا يوجد SQL جديد وSchema 12 كما هو. راجع `RELEASE-10.8.0.md` و `QA-REPORT-10.8.0.md`.

## v10.7.0 — Student Progress Dashboard

لوحة تقدم داخل ملف الطالب تعرض متوسط الإتقان من النسب التي كتبها المحفظ، الحضور، الإعادات، آيات الحفظ الجديد، اتجاه الأداء، ونقاط التثبيت الحديثة، مع ملخص واتساب يدوي. لا يتم اختراع نسب للحصص القديمة. راجع `RELEASE-10.7.0.md` و `QA-REPORT-10.7.0.md`.

## v10.5.11 — Prominent Recitation Assessment

خمسة أزرار تقييم كبيرة وواضحة للمحفظ أثناء التسميع: ممتاز، جيد جدًا، جيد، يحتاج متابعة، وإعادة. «إعادة» تعيد نفس التكليف تلقائيًا للحصة القادمة، بينما «يحتاج متابعة» يوقف التقديم ويترك قرار التكرار للمحفظ. راجع `RELEASE-10.5.11.md` و `QA-REPORT-10.5.11.md`.

## v10.5.10 — Exact Mushaf Position + Explicit Insight Buttons

إصلاح التنقل من «أين توقفنا؟» و«اقتراح المراجعة» إلى الصفحة القرآنية الدقيقة باستخدام خريطة KFGQPC محلية لكل 6236 آية، مع تحويل فتح/إغلاق القسمين إلى أزرار واضحة. راجع `RELEASE-10.5.10.md` و `QA-REPORT-10.5.10.md`.

## v10.5.8 — Mushaf Final Polish

تهذيب نهائي لقارئ مصحف المحفظ: إخفاء التنزيل بعد اكتمال الحزمة، إزالة تكرار أسماء السور والأجزاء، وتحسين سلوك لوحة المفاتيح في الفهارس. راجع `RELEASE-10.5.8.md` و `QA-REPORT-10.5.8.md`.

## v10.5.7 — KFGQPC Composite Mushaf

إصدار مصحف المحفظ الجديد: يستفيد من موارد تطبيق مصحف المدينة الذي قدمه المستخدم (صفحتا الافتتاح، الإطار، فهارس السور والأجزاء، وبيانات الأرباع) مع حزمة Offline جديدة مستقلة عن الحزمة القديمة. راجع `RELEASE-10.5.7.md` و `QA-REPORT-10.5.7.md`.

# We Live Quran — Quran Tracker

## v10.5.6 — Madani Page Skin & Opening Pages
- تهذيب بصري لمصحف المحفظ مع الحفاظ على محرك الصفحات الحالي وبيانات Offline كما هي.
- إطار مصحف جديد متعدد الطبقات بزخرفة خضراء/وردية وذهبية خفيفة، مع زخارف زوايا SVG محلية تعمل Offline.
- لوحة اسم سورة زخرفية تظهر عند بداية السور بدل أن تبدو الصفحة كنص داخل إطار فقط.
- معالجة خاصة لصفحة الفاتحة: مساحة أهدأ، إطار افتتاحي بيضاوي، ولوحة عنوان مستقلة.
- معالجة خاصة لبداية سورة البقرة: لوحة عنوان أكبر وهوامش افتتاحية مناسبة.
- تصغير الهيدر والفوتر وإعطاء الصفحة مساحة أكبر على الموبايل.
- تحسين الوضع الليلي مع الاحتفاظ بورق دافئ وتباين آمن للنص.
- لا تغيير في Schema 12 أو بيانات الطلاب أو Supabase أو نظام المزامنة.

## v10.5.5 — Teacher Mushaf Page-First Navigation
- إصلاح الوضع الليلي بحيث تبقى صفحة المصحف نفسها مقروءة بدل اختفاء النص؛ تم إلغاء الـinvert الذي كان يطمس الصفحة، واستخدام ورق ليلي دافئ مع تعتيم آمن.
- إعادة تصميم مصحف المحفظ ليكون «الصفحة أولاً»: شريط علوي أخضر مثل قارئات المصحف، مع السورة الحالية يسارًا والجزء الحالي يمينًا.
- إضافة فهرس أجزاء كامل (30 جزءًا) بأسماء الأجزاء وبداية كل جزء، يعمل Offline لأنه يعتمد حدود صفحات مصحف المدينة القياسية.
- فهرس السور أصبح من الجهة المقابلة، ويبرز السورة الحالية، مع الانتقال المباشر إلى بدايتها.
- إضافة انتقال سريع لرقم الصفحة من زر المنتصف، مع إخفاء عناصر التحكم غير الضرورية لتكبير مساحة المصحف.
- الإبقاء على السحب العربي: يمين = الصفحة التالية، يسار = السابقة، مع صوت تقليب الصفحة.
- إطار جديد أخضر/وردي مستوحى من زخرفة مصحف المدينة، مع الاستفادة من أكبر مساحة ممكنة للصفحة نفسها.
- زر تنزيل المصحف يظل مختفيًا تمامًا بعد اكتمال 604/604 صفحة ويظهر فقط عند وجود صفحات ناقصة.

## v10.5.4 — Premium Teacher Mushaf Reader
- فهرس سور مباشر داخل القارئ مع بحث بالاسم أو الرقم.
- سحب لليمين = الصفحة التالية، والسحب لليسار = السابقة.
- زر التنزيل يختفي تمامًا عند اكتمال 604 صفحة، ويعود فقط إذا كانت الحزمة ناقصة.
- وضع ليلي + ورق نهاري دافئ + إطار زخرفي أقرب لتجربة المصحف الحقيقي.
- لا يوجد مسار PDF في تجربة مصحف المحفظ؛ القارئ يعتمد صفحات المصحف التي تُعرض من الإنترنت وتُحفظ Offline عند التنزيل.

## v10.5.3 — Stage 1: Home Workspace + Teacher Mushaf

- جعل قسم «طلاب اليوم» قابلاً للفتح والإغلاق بزر واضح، ومغلقًا افتراضيًا لتوفير مساحة.
- إضافة بطاقة «مصحف المحفظ» في الرئيسية لفتح مصحف المدينة سريعًا أثناء المراجعة.
- إضافة زر مستقل لتنزيل المصحف الكامل، مع إبقاء إدارة/Offline في صفحة المصحف.
- لا تغيير في بيانات الطلاب أو Schema أو المزامنة.

## v10.5.1 — Smart Recitation & Carry Forward
- تقييم مستقل لكل سورة في مجموعات المراجعة.
- تقسيم تعليمي لأي جزء إلى 4 أرباع يمكن تكليف ربع/ربعين/ثلاثة أو الجزء كاملًا.
- غير المسموع أو «يحتاج متابعة/إعادة» ينتقل تلقائيًا للحصة القادمة مع أي تكليف جديد.
- حفظ سجل النتائج التفصيلية وإظهارها في تقرير WhatsApp.
- Schema 12 بدون SQL جديد أو تغيير بيانات الطلاب.

> Hotfix: يجبر Android على استخدام قارئ صفحات المصحف SVG الجديد بدل مسار PDF القديم، مع Cache-busting لأصول التطبيق.

# We Live Quran — v10.4.0

> Quran Teaching Engine: flexible repetition/tutoring timing, Minshawy & Muaiqly, ayah selection, and per-surah Offline audio. Existing student data remains on Schema 12.

> **الإصدار الحالي: v10.2.0** — Architecture Refactor (Stage 1): namespace/runtime واضح، بيانات v10 منفصلة، وOverrides صريحة بدل الاعتماد على ترتيب تعريف الدوال. Schema 12 دون تغيير بيانات المستخدم.

# أكاديمية الإمام لتحفيظ القرآن الكريم — بالقرآن نحيا


## v10.1.4 — Safe Multi-Device Sync

- حذف الطالب/المهمة يُسجّل Tombstone دائمًا حتى لا تعود البيانات المحذوفة من جهاز آخر.
- حذف الطالب يشمل Tombstones للحصص والمهام التابعة له.
- كل جهاز يحصل على `deviceId` محلي مستقل، والسجلات تحمل `updatedByDevice` مع `updatedAt`.
- المزامنة أصبحت Pull → Merge → Push، وليس Push مباشرًا.
- جدول `account_sync` يحمل `revision`، والرفع يستخدم Compare-And-Swap لمنع جهاز قديم من الكتابة فوق Snapshot أحدث.
- عند تعارض Revision يعيد العميل التنزيل والدمج ثم يحاول الرفع مرة أخرى تلقائيًا.
- ترقية أي إعداد مزامنة قديم إلى البروتوكول الآمن توقف Auto Sync مرة واحدة حتى يختبر المستخدم الإصدار الجديد.
- Schema ما زال 12؛ لا يوجد تغيير في بنية الطلاب أو الحصص.

## v10.1.3 — Account Ownership & Cloud Backup

- فصل بيانات IndexedDB ونسخة localStorage لكل حساب Google معتمد.
- ترحيل آمن للبيانات القديمة: يظهر للمستخدم عدد الطلاب والحصص ويطلب ربطها بالحساب صراحةً، مع إبقاء النسخة القديمة دون حذف.
- عزل مسودات الحصص والنسخ التلقائية لكل حساب.
- استبدال Sync ID/Access Secret بمساحة Cloud مشفرة مملوكة مباشرة إلى `auth.uid()`.
- استعادة جهاز جديد تحتاج تسجيل نفس الحساب + كلمة التشفير فقط.
- إضافة `sql/account-sync.sql` لتجهيز مزامنة الحساب.

## v10.1.2 — Google Login & Access Control

- تسجيل الدخول عبر Google باستخدام Supabase Auth.
- الحساب `info.welivequran@gmail.com` يصبح **Owner نشطًا** تلقائيًا بعد تنفيذ SQL وأول تسجيل دخول.
- أي حساب Google جديد يصبح **Pending** ولا يدخل التطبيق حتى يفعّله الـOwner.
- الـOwner يستطيع تفعيل/إيقاف المستخدمين من بطاقة «صلاحيات الدخول» داخل الإعدادات.
- الجهاز الذي تم التحقق منه مرة واحدة يمكنه فتح البيانات المحلية Offline؛ عند عودة الإنترنت تتم إعادة مراجعة حالة الحساب.
- Cloud Sync أصبح يتطلب جلسة مستخدم Authenticated إضافة إلى Sync ID/Authorization Secret والتشفير المحلي.
- إضافة `privacy.html` و`terms.html` لاستخدامهما مع Google OAuth Branding.
- لا يوجد Schema Migration لبيانات التطبيق؛ ما زال Schema 12.

> **إعداد Supabase لأول مرة:** نفّذ `sql/supabase-setup.sql` كاملًا من SQL Editor قبل اختبار تسجيل الدخول. لا تستخدم أو تشارك أي Secret/Service Role key في كود الواجهة.

## v10.1.1 — Security & Stabilization


- Portable Backup لا يصدّر PIN أو WebAuthn credential أو مفاتيح/كلمات/أسرار المزامنة.
- Auto Backup المحلي يبقى للاستعادة على نفس الجهاز.
- Cloud Sync يستخدم RPC محمية بـSync ID عشوائي وسر وصول مستقل؛ لا يوجد وصول مباشر لجدول `imam_sync` من `anon`.
- سر الوصول يخزن في Supabase كـbcrypt salted hash، بينما يبقى تشفير البيانات AES-GCM منفصلًا.
- Schema ما زال 12 ولا توجد Migration بيانات في هذا الإصدار.

## v9.2.2 — GitHub-ready stabilization

- الحفاظ على جميع أصول المشروع الأصلية: `branding/` و`screenshots/` و`sql/` والاختبارات والتوثيق.
- تعارض المواعيد يحسب الطلاب **النشطين فقط**؛ المؤرشف والمتوقف مؤقتًا لا يحجزان موعدًا.
- إعادة تنشيط الطلاب من الإجراءات الفردية والجماعية.
- PIN محلي باستخدام PBKDF2-SHA256 مع Salt و250,000 دورة، مع ترقية PIN القديم تلقائيًا بعد التحقق الصحيح.
- قفل مؤقت لمدة 30 ثانية بعد خمس محاولات PIN فاشلة.
- حذف الطالب ينظف الملاحظات الصوتية المحلية المرتبطة بحصصه.
- فحص سلامة البيانات يشمل ملفات الصوت المفقودة/اليتيمة واستخدام مساحة التخزين.
- صفحة المصحف لا تستخدم الصفحة 1 كبديل صامت عند تعذر معرفة رقم الصفحة.
- إزالة إعادة بناء Mini Player مع كل `timeupdate`.
- الصفحة الرئيسية توجّه للحصة التالية/المتأخرة مباشرة عندما يوجد جدول.
- تحسين `aria-current` لمسار خطوات الحصة ورفع تباين النص الثانوي.
- Service Worker أكثر تحملًا لفشل Asset واحد مع حد أقصى لكاش Runtime.

## v9.2.1 — إصلاح شاشة الحصة

- أزيل شريط الحفظ/الإرسال العائم نهائيًا من فوق محتوى الحصة.
- «حفظ الحصة» و«حفظ وإرسال لولي الأمر» يظهران مرة واحدة في نهاية الحصة.
- في الوضع المبسط لا تظهر إجراءات الإنهاء إلا في خطوة «الملاحظات» الأخيرة.
- Cache جديد `quran-pwa-v9.2.1` لضمان وصول الإصلاح إلى الأجهزة المثبتة.

## إصلاحات الاستقرار في v9.2.0

- إعادة زر **حفظ الحصة** وزر **حفظ وإرسال لولي الأمر** إلى شريط الإجراءات الثابت وعدم إخفائهما في الوضع المبسط أو السريع.
- إبقاء **رسالة مختصرة / رسالة تفصيلية** متاحتين من «خيارات رسالة ولي الأمر».
- ترقية مستخدمي v8 والنسخة الأولى من v9 تلقائيًا إلى **الوضع السريع** مرة واحدة حتى لا تبدو الأقسام القديمة وكأنها اختفت.
- إزالة Overrides خطرة كانت تعيد تعريف `save()` و`migrateV8Data()` داخل طبقة v9.
- إضافة Fail‑Soft: إذا تعطلت طبقة v9 لأي سبب، يبقى التنقل والوظائف الأساسية القديمة متاحة بدل شاشة ناقصة.
- Service Worker جديد باسم Cache مستقل `quran-pwa-v9.2.0` مع تفعيل سريع للتحديث حتى لا تظل النسخة المعطوبة عالقة في الكاش.
- إضافة Regression Tests للأزرار الحرجة، التنقل، الـhandlers، الملفات المحلية والتوافق بين v8/v9.

## وظائف v9 الأساسية

### واجهة احترافية موحدة

- Design System جديد بالأخضر والذهبي الخاصين بالأكاديمية، مع مسافات وأحجام لمس وتباين موحّدة.
- Bottom Navigation على Android وSidebar مخصص على Windows.
- تقليل الاعتماد على Emoji داخل الواجهة واستخدام SVG Icons موحّدة.
- دعم Focus واضح للكيبورد و`prefers-reduced-motion` وخيار تقليل الحركة من الإعدادات.
- حالات فارغة محسّنة، Toasts موحّدة، ومكوّنات Skeleton جاهزة للتحميل غير المتزامن.

### الرئيسية — Command Center

بدل كثرة البطاقات، تعرض الرئيسية ما يحتاجه المحفّظ فورًا:

- طلاب اليوم.
- تم / متبقٍ / غياب.
- زر كبير **ابدأ الحصة**.
- آخر الطلاب والمثبتون.
- ملخص آخر 7 أيام: آيات الحفظ، المراجعات، ومتوسط التسميع.
- Insight قصير مبني على سجل الأداء والأخطاء.
- اختصارات للحضور والطلاب والمصحف والحلقات.

### الطلاب والإدارة

- حالات الطالب: **نشط / متوقف مؤقتًا / مؤرشف**.
- تثبيت الطلاب المهمين أعلى القائمة.
- تحديد متعدد: نقل إلى مجموعة، إيقاف، أرشفة، ورسالة جماعية.
- قائمة سياقية بكليك يمين على Windows.
- Empty State واضح عند عدم وجود طلاب.
- Onboarding لأول تشغيل + Demo Mode اختياري.

### الحصة الموجّهة

شاشة الحصة أصبحت Workflow من أربع مراحل:

1. التسميع.
2. الحفظ الجديد.
3. المراجعة.
4. الملاحظات.

يوجد وضعان:

- **مبسّط**: يعرض خطوة واحدة في كل مرة.
- **سريع**: يعرض جميع الأقسام للمستخدم الخبير.

مع شريط إجراءات ثابت، أزرار زيادة/نقصان للآيات، وحفظ تلقائي لمسودة الحصة.

### ملف الطالب

تم تنظيم ملف الطالب إلى ثلاثة تبويبات رئيسية:

- **الخطة**: أين توقفنا وخريطة التقدم.
- **السجل**: Timeline الحصص.
- **التحليل**: الأخطاء والضعف والرسوم.

وتبقى كل وظائف v8 مثل الاتجاه المستقل، الاستكمال الذكي، سجل الأخطاء، التكرار، الخطط، والمراجعة المتباعدة متاحة.

## النص القرآني والصوت — Quran Focus

زر **النص** بجوار الحفظ الجديد أصبح وضع تركيز للحفظ:

- النص العثماني QPC Hafs.
- تبويب **صفحة المصحف** لنفس موضع الحفظ عند تثبيت مصحف المدينة PDF.
- الشيخ محمود خليل الحصري والشيخ مشاري راشد العفاسي فقط.
- سرعات `0.75× / 1× / 1.25×`.
- تكرار الآية 1 / 3 / 5 مرات.
- وضع تلقين بفاصل 3 / 5 / 8 ثوانٍ.
- إعادة النطاق كاملًا.
- Mini Player يستمر بعد إغلاق نافذة النص.

## مصحف المدينة النبوية الأصلي

أضيفت صفحة مستقلة باسم **المصحف**.

المبدأ في v9: لا نعيد إنشاء صفحة المصحف بخط عثماني؛ بل نوجّه المستخدم إلى **المصدر الرسمي لمجمع الملك فهد** ثم نتيح تثبيت ملف PDF على الجهاز.

بعد تثبيت PDF داخل التطبيق:

- يعمل المصحف Offline.
- قارئ من الصفحة 1 إلى 604.
- حفظ آخر صفحة.
- علامات مرجعية محلية.
- صفحة واحدة أو صفحتان متقابلتان على الشاشات الكبيرة.
- Fullscreen.
- فتح الصفحة الموافقة تلقائيًا من نافذة «النص» بحسب السورة والآية.
- حذف المصحف لا يمس بيانات الطلاب.
- زر مستقل لتنزيل نص المصحف للعمل دون إنترنت.

يوجد أيضًا زر لأصل الطباعة المتجهي AI 1441 المستضاف على نطاق مجمع الملك فهد. تفاصيل المصادر في `MUSHAF-SOURCES.md`.

> ملاحظة تقنية: المتصفح لا يملك صلاحية تثبيت ملف تم تنزيله من تبويب خارجي تلقائيًا. لذلك مسار PDF الآمن هو: **تحميل من المصدر الرسمي → الرجوع للتطبيق → تثبيت ملف PDF**. بعد ذلك القراءة Offline بالكامل من IndexedDB.

## الإنتاجية

- `Ctrl/⌘ + K` أو `/`: البحث السريع.
- `N`: فتح حصة جديدة عندما لا يكون المؤشر داخل حقل إدخال.
- `Ctrl/⌘ + Z`: تراجع عن الأرشفة الحديثة المدعومة.
- كليك يمين على الطالب في Windows لفتح قائمة الإجراءات.
- زر **حضر الجميع** لتسجيل الحلقة بسرعة ثم تعديل الغائبين فقط.
- شاشة مجموعات سريعة مع رسالة جماعية للمجموعة.

## الخصوصية والتخزين

التطبيق Local‑First:

- IndexedDB هو المخزن الأساسي.
- Backup JSON متاح.
- آخر 5 نسخ تلقائية محلية من طبقة v8 ما زالت تعمل.
- PIN وWebAuthn / Windows Hello ما زالا متاحين.
- المزامنة المشفرة الاختيارية عبر Supabase ما زالت متاحة.
- ملف المصحف والملاحظات الصوتية يظلان على الجهاز.

## ملفات v9 المهمة

```text
index.html
styles.css
v9.css
app.js
v8.js
v9.js
sw.js
manifest.json
MUSHAF-SOURCES.md
V9-IMPLEMENTATION.md
```

## التشغيل المحلي

```bash
python3 -m http.server 8080
```

ثم افتح:

```text
http://localhost:8080
```

## الفحص

```bash
npm test
node --check app.js
node --check v8.js
node --check v9.js
```

## GitHub Pages

ارفع **محتويات المجلد** إلى جذر المستودع، وليس ملف ZIP. `CNAME` ما زال مخصصًا لـ `welivequran.online`.

راجع `DEPLOYMENT.md` قبل استبدال النسخة المنشورة.
## v10.6.0 — Guardian Communication Center
The guardian workflow now supports session reports, absence notices, assignment reminders, and custom messages with recipient scopes, phone validation, previews, and a manual WhatsApp queue. Final sending always remains inside WhatsApp.
## v10.6.1 — Sectioned Guardian Report + Teacher Scores
Teacher-entered 0–100 mastery percentages are now stored with each recitation section and each individual Surah/quarter review item. Guardian WhatsApp reports are split into clear sections and render a visual 10-block progress bar plus the exact score under every scored assessment.



## v10.6.2 — Compact Guardian Report Polish
- Smaller text-square progress bars in guardian WhatsApp reports.
- Tighter section spacing to reduce report length on mobile.
- Teacher-entered scores and persistence remain unchanged.


## v10.7.0 — Student Progress Dashboard

ملف الطالب يحتوي الآن على تبويب **التقدم** الذي يفتح افتراضيًا ويعرض متوسط الإتقان من النسب التي يكتبها المحفظ، نسبة الحضور، الإعادات، الحفظ الجديد، مستوى كل نوع مراجعة، اتجاه الأداء، والمواضع التي تحتاج تثبيت. يمكن تغيير الفترة بين 30 يومًا و90 يومًا وكل الفترة، كما يمكن فتح WhatsApp بملخص تقدم جاهز للمراجعة قبل الإرسال. لا توجد أي ترقية Schema أو SQL في هذا الإصدار.
## Current release — v11.2.0 Stage 4

**Parent Audio & Portal Polish** adds a simpler daily-practice experience for families while preserving the direct teacher WhatsApp workflow.

- Assignment MP3 share at original speed with Mishary Alafasy, Mahmoud Khalil Al-Husary, or Maher Al-Muaiqly.
- Mishary-only correction-word pronunciation assistance, with exact word clipping when timing data is available and a clearly disclosed full-ayah fallback otherwise.
- Teacher-side audio share for the current new-memorization assignment.
- Guardian quick-action navigation, installable PWA manifest, and Light / Dark / Kids themes.
- Compact correction review with pronunciation buttons.
- PIN remains valid until the teacher resets/disables it; the authenticated session can still require periodic renewal.
- No SQL migration; local Schema remains 12.

## v11.3.0 Smart Revision Engine — Stage 1
The app now derives a persistent Quran error notebook from saved recitation annotations and builds a daily spaced-review queue for teachers and guardians. The first stage is computation-only over existing session data, so no SQL or Local Schema migration is required.


## v11.4 Stage 1
Goals & Memorization Planning adds per-student long-term Quran targets, automatic pace calculation, milestones, next-session suggestions and a guardian-friendly progress card. No SQL migration is required.

## Known debt — guardian broadcast (2026-12-13)

The guardian broadcast composer has exactly one implementation now: `js/features/guardian-communication.js`
(the queue, the single progress box with the batch date, the done-set, the cancel, the teacher-identity check,
the saved text and the edit-after-start notice). Everything below is leftover, not active code.

1. **app.js still carries dead copies of the queue.** `function openBroadcastComposer` (~line 3265),
   `closeBroadcastComposer` (3268), `applyBroadcastPreset` (3269), `renderBroadcastRecipients` (3270),
   `toggleBroadcastRecipient` (3274), `setBroadcastRecipients` (3275), `updateBroadcastCount` (3278),
   `insertBroadcastVar` (3280), `updateBroadcastPreview` (3281), `copyTextSafe` (3282),
   `copyBroadcastMessage` (3283), `startBroadcastQueue` (3284) and `sendNextBroadcast` (3287) — plus a
   `broadcastPresetText` at 3254 and a second one at 3710, and a `personalizeBroadcast` at 3279 and another
   at 3726. The later definition of each name wins at parse time, which is why edits to the earlier copy do
   nothing. Nothing in app.js calls these; the live buttons resolve to the feature file, which is loaded
   after app.js and assigns the same names on `globalThis`.
   They are harmless at runtime and they must not be edited by hand: app.js is 275 KB and the web editor
   refuses anything over 256 KB, the upload page renames a replacement to `1-app.js`, and there is no push
   credential. Removing them needs a real git push, or splitting app.js first. Note that app.js is three
   overlapping copies of large regions — 39 function names are defined two or three times — so a clean
   deduplication is a refactor of its own, not a hotfix.
2. **`js/features/broadcast-queue-persist.js` is unreferenced.** It was the separate persistence wrapper
   that wrote a second progress box and restored a second way. It is no longer loaded by `index.html` or by
   the service worker shell. It can be deleted with one click in the GitHub file menu; nothing depends on it.
3. **Cache generations.** Any change to a shell file must bump both the asset's `?v=` and the
   `ACTIVE_CACHE_NAME` suffix in `sw.js`, and the tests that pin the generation
   (`tests/beta27-student-modal-layout-hotfix-check.js`, `tests/owner-upgrade-consistency-check.js`).
   An installed app keeps running the previous shell until it is fully closed and reopened — a tab switch
   is not enough.
