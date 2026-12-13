'use strict';
/* تنزيل التلاوات: مقاسات حقيقية، طابور في عامل الخدمة، استئناف، ورفض صادق عند نقص المساحة. */
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
const txt=f=>fs.readFileSync(path.join(root,f),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};
const sw=txt('sw.js'), page=txt('js/features/offline-recitation.js'), html=txt('maqraa.html'), css=txt('css/platform/guest-chooser.css');

ok(/const AUDIO_CACHE='wlq-audio-v1'/.test(sw),'ذاكرة صوتية بإصدار مستقل');
ok(!/quran-pwa-/.test(sw.slice(sw.indexOf("const AUDIO_CACHE"))),'الذاكرة الصوتية خارج ذاكرة التطبيق فلا يمسحها تنظيف التخزين');
ok(/AUDIO_DB/.test(sw)&&/indexedDB\.open/.test(sw),'الطابور محفوظ في IndexedDB فيكمل بعد إغلاق التبويب');
ok(/audioResumeAll/.test(sw)&&/job\.status==='running'/.test(sw),'يُستأنف بدل أن يبدأ من جديد');
ok(/addEventListener\('fetch'/.test(sw)&&/url\.hostname!==AUDIO_HOST/.test(sw),'عامل الخدمة يخدم الملفات المحفوظة');
ok(/status:206/.test(sw)&&/content-range/.test(sw),'يدعم Range حتى يعمل التشغيل من النسخة المحلية');
ok(/method:'HEAD'/.test(page)&&/content-length/.test(page),'المقاسات من Content-Length الحقيقي');
ok(/المساحة لا تكفي/.test(page)&&/storage\.estimate/.test(page),'يفحص المساحة ويرفض بالعربية');
ok(/startAll\(b\)/.test(page)&&/أكمل التحميل/.test(page),'زر إكمال بعد التوقف');
ok(/محفوظة/.test(page)&&/حذف تنزيل/.test(page),'علامة السورة المحفوظة وحذفها');
ok(/gcReaderSaved/.test(page)&&/محفوظة على الجهاز/.test(page),'علامة داخل القارئ');
ok(/id="gcOfflineState"/.test(html)&&/id="gcSheetOffline"/.test(html),'لوحة التحميل موجودة');
ok(/offline-recitation\.js\?v=offline-audio1/.test(html)&&sw.includes("'./js/features/offline-recitation.js?v=offline-audio1'"),'الملف مربوط بالصفحة وبالذاكرة');
ok(/\.gc-surah\.saved/.test(css)&&/\.gc-offline-bar/.test(css),'أنماط العلامة وشريط التقدم');
if(fails){console.error('offline-audio: '+fails+' فشل');process.exit(1);}
console.log('PASS offline-audio: مقاسات حقيقية، طابور في عامل الخدمة يستأنف، ورفض عربي عند نقص المساحة');
