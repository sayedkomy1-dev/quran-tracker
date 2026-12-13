'use strict';
/* صفحة تنزيل التطبيق وملف APK من الشبكة دائمًا، والتحديث يُطبَّق عند التشغيل التالي. */
const fs=require('fs'),path=require('path');
const sw=fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};

ok(/if\(\/\^\\\\\/download/.test(sw)||sw.includes("if(/^\\/download"),'استثناء /download/ موجود في عامل الخدمة');
ok(/fetch\(req,\{cache:'no-store'\}\)/.test(sw),'الشبكة أولًا لهذا المسار');
ok(/return await fetch\(req,\{cache:'no-store'\}\);/.test(sw)&&/لا يوجد اتصال بالإنترنت الآن/.test(sw),'رسالة عربية إن انقطع الاتصال بدل صفحة فارغة');
const start=sw.indexOf('/^\\/download');
const dlBlock=sw.slice(start,sw.indexOf('return;',start));
ok(dlBlock.indexOf('caches')===-1&&dlBlock.indexOf('ACTIVE_CACHE_NAME')===-1,'لا يُخدَم من ذاكرة التطبيق');
const boot=fs.readFileSync(path.join(__dirname,'..','js/features/sw-update-boot.js'),'utf8');
ok(/SKIP_WAITING/.test(boot)&&/controllerchange/.test(boot)&&/location\.reload/.test(boot),'التحديث يُطبَّق عند التشغيل التالي من الصفحة');
ok(!/await self\.skipWaiting\(\)/.test(sw),'ولا تفعيل صامت داخل عامل الخدمة أثناء الجلسة');
ok(/sw-update-boot\.js\?v=apk1/.test(fs.readFileSync(path.join(__dirname,'..','maqraa.html'),'utf8')),'الملف مربوط بالصفحة');
ok(sw.includes("-apk1"),'جيل الكاش تغيّر');
if(fails){console.error('download-page-sw: '+fails+' فشل');process.exit(1);}
console.log('PASS download-page-sw: /download/ من الشبكة دائمًا، والتحديث يُطبَّق عند التشغيل التالي');
