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
mv android /tmp/custom-android   # الشجرة المتتبَّعة تحمل الملفات المخصّصة فقط
npx cap add android              # ينشئ شجرة android/ من قوالب Capacitor
# ثم أعِد ملفات المشروع المخصّصة من /tmp/custom-android فوق الشجرة المولّدة:
#   android/app/src/main/AndroidManifest.xml
#   android/app/build.gradle            (versionCode وversionName والتوقيع)
#   android/variables.gradle            (targetSdk 34 كما تُوزَّع)
#   android/app/src/main/java/online/welivequran/maqraa/MainActivity.java
#   android/app/src/main/java/online/welivequran/maqraa/MaqraaNativePlugin.java
#   android/app/src/main/java/online/welivequran/maqraa/MaqraaAudioService.java
#   android/app/src/main/java/online/welivequran/maqraa/MediaCommandReceiver.java
#   android/app/src/main/java/online/welivequran/maqraa/WirdAlarm.java
#   android/app/src/main/java/online/welivequran/maqraa/ShareStore.java
#   android/app/src/main/res/values/{strings,styles,colors}.xml
#   android/app/src/main/res/mipmap-anydpi-v26/{ic_launcher,ic_launcher_round}.xml
python3 scripts/make-icons.py
```

`scripts/make-icons.py` يولّد كل أيقونات التطبيق وصور شاشة البداية من `../icon-512.png`،
ويكتب `android/app/src/main/res/xml/file_paths.xml` الذي تحتاجه ورقة المشاركة،
ويحذف `res/values/ic_launcher_background.xml` المولَّد لأن `colors.xml` يعرّف اللون نفسه
فيَفشل دمج الموارد بتكراره.

بعد البناء تحقّق من المفتاح:

```bash
$ANDROID_HOME/build-tools/36.1.0/apksigner verify --print-certs \
  android/app/build/outputs/apk/release/app-release.apk
# يجب أن تكون بصمة SHA-256 للموقِّع 8a254543464acd8a2f8e38d20a3a5639974e9a9b1770252958effe880e4c22bf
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

1. ارفع `versionCode` (عدد صحيح يزيد واحدًا على الأقل) و`versionName` في `android/app/build.gradle`.
   نسخة أعلى لا تُثبَّت فوق نسخة لها `versionCode` مساوٍ أو أعلى، وإن حُذف التطبيق ضاع محفوظ المستخدم.
2. ابنِ ووقّع بالمفتاح نفسه.
3. أنشئ إصدارًا في GitHub Releases باسم `maqraa-android-<versionName>` وارفع الـAPK إليه؛
   هذا هو مكان التنزيل الفعلي الذي يشير إليه `download/index.html`.
4. حدّث `download/index.html`: الإصدار، الحجم بالبايت، بصمة SHA-256، والرابط،
   وأبقِ السطر الذي يطمئن المستخدم أن التحديث يُثبَّت فوق نسخته دون حذف.
5. تحقّق من الخارج: نزّل الملف المنشور، احسب بصمته، وقارنها بالملف الذي بنيته.

## ما صار في 1.1.0

- الصوت يستمر والشاشة مقفلة، وأزرار السابق والتشغيل والتالي على شاشة القفل،
  عبر خدمة أمامية (foreground service) مع MediaSession. الأزرار تعود إلى مشغّل
  الصفحة نفسه لا إلى مشغّل ثانٍ.
- تنزيل التلاوات يكمل والشاشة مقفلة أو التطبيق في الخلفية، لأن الخدمة تُبقي الصفحة حيّة.
  مسح التطبيق من قائمة التشغيل يُوقفه، والمكتبة تحفظ الآيات في IndexedDB داخل الصفحة
  لا كملفات، فلا محل لـDownloadManager هنا.
- تذكير الورد اليومي: منبّه محلي (AlarmManager) بالوقت الذي يختاره في الصفحة،
  يعيد تسليح نفسه بعد كل تشغيل وبعد إعادة تشغيل الجهاز، ويفتح `maqraa.html#wird`.
- ورقة مشاركة أندرويد للصورة والنص، فتصل الصورة إلى واتساب بضغطة.
- طلب إذن الإشعارات على أندرويد 13 وما بعده.

## ما لم يُبنَ بعد

- إشعارات الدفع (push) من خادم: درس جديد أو رسالة من شيخ. تحتاج مزوّد إشعارات
  وحسابًا مجانيًا، ولم يُطلب بعد.
- التحقق السلوكي على جهاز حقيقي: الصوت مع قفل الشاشة، وتنزيل في الخلفية،
  ووصول التذكير. لا يوجد جهاز ولا محاكي في بيئة البناء، فالحكم للمستخدم على جهازه.
