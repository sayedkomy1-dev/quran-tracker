# تطبيق المقرأة الحرة لأندرويد (maqraa-android)

غلاف أندرويد أصلي (Capacitor) يفتح البوابة الحرة `https://welivequran.online/maqraa.html`.
التطبيق لا ينسخ الموقع: يفتح الرابط الحيّ، فيتحدّث المحتوى مع كل تعديل على البوابة،
ويعمل دون إنترنت من كاش عامل الخدمة (service worker) الخاص بالبوابة نفسه.

- اسم الحزمة: `online.welivequran.maqraa`
- أقل إصدار أندرويد: 7.0 (API 24)، targetSdk 34، compileSdk 36
- Capacitor 8.7.1، إضافات: `@capacitor/app` (زر الرجوع)، `@capacitor/splash-screen`

## بناء نسخة جديدة

المتطلبات: Node 22، JDK 21، Android SDK (platform 36 + build-tools 36.1.0).

```bash
npm install
npx cap add android            # ينشئ شجرة android/ من قوالب Capacitor
# ثم أعِد ملفات المشروع المخصّصة من هذا المستودع فوق الشجرة المولّدة:
#   android/app/src/main/AndroidManifest.xml
#   android/app/src/main/java/online/welivequran/maqraa/MainActivity.java
#   android/app/src/main/res/values/{strings,styles,colors}.xml
#   android/app/src/main/res/mipmap-anydpi-v26/{ic_launcher,ic_launcher_round}.xml
#   android/app/build.gradle  و  android/variables.gradle
python3 scripts/make-icons.py  # يولّد كل أيقونات التطبيق وصور شاشة البداية من icon-512.png
```

## التوقيع

مفتاح التوقيع `maqraa-release.jks` (alias: `maqraa`) محفوظ في مجلد
**Maqraa Android signing** على Google Drive لحساب `info.welivequran@gmail.com`،
وكلمة مروره في خزنة Instinct باسم `Maqraa Android signing key (keystore)`.
بصمة الشهادة SHA-256:
`8A:25:45:43:46:4A:CD:8A:2F:8E:38:D2:0A:3A:56:39:97:4E:9A:9B:17:70:25:29:58:EF:FE:88:0E:4C:22:BF`

ضع الملف في `android/keystore/maqraa-release.jks` وأنشئ `android/keystore.properties`:

```
storeFile=../keystore/maqraa-release.jks
storePassword=...
keyAlias=maqraa
keyPassword=...
```

ثم:

```bash
cd android && ./gradlew assembleRelease
# الناتج: android/app/build/outputs/apk/release/app-release.apk
```

المفتاح و`keystore.properties` مستثنيان في `.gitignore` ولا يُرفعان أبدًا.

## قبل كل تحديث

ارفع `versionCode` و`versionName` في `android/app/build.gradle`، ثم ارفع الـAPK
الجديد إلى `download/` في المستودع باسم `maqraa-alhurra-<version>.apk` وحدّث
`download/index.html` (الإصدار، الحجم، البصمة).

## ما لا يفعله هذا الغلاف بعد (المرحلة الثانية)

الصوت في الخلفية مع أزرار شاشة القفل، تنزيل يكمل بعد إغلاق التطبيق،
إشعارات الدفع، والمشاركة إلى واتساب مباشرة. البوابة تعمل كما في المتصفح،
لكن هذه الخمسة تحتاج كودًا أصليًا إضافيًا.

## التذكير اليومي بالورد — غير مبنيّ بعد

الورد اليومي في البوابة يعدّ مع المستخدم ويحفظ السلسلة، ولا يستطيع أن يذكّره والتطبيق مغلق:
صفحة الويب لا تُنبّه أحدًا وهي مغلقة. لذلك نصف التذكير غير موجود، والورد اليومي **لا يُعدّ مكتملًا**
حتى يصل التذكير في نسخة التطبيق.

ما يجب أن يفعله التطبيق حين يُبنى:

- تنبيه محلي (local notification) من التطبيق نفسه، بلا سيرفر ولا إشعارات بعيدة ولا حساب.
- وقت يختاره المستخدم بنفسه (ساعة يومية)، لا وقت نفرضه عليه.
- الضغط على التنبيه يفتح **ورد اليوم مباشرة** في المقرأة، لا الشاشة الأولى ولا قائمة الخيارات.
  تنبيه يجعل المستخدم يبحث عن ورده بنفسه لا فائدة منه.
- إذا لم يكن هناك ورد محدَّد، يفتح التنبيه على الورد ليحدّده، ولا يظهر تنبيه فارغ.
- لا صوت آليّ ولا تلاوة مُصنَّعة في التنبيه أو في أي نص قرآني.
