'use strict';
/* gp-chooser1 — المقرأة الحرة: ثلاث خطوات للاختيار ثم زرّان، وكل الإعدادات داخل «خيارات».
   لا حساب ولا تسجيل ولا شبكة: الاختيار يُحفظ على الجهاز فقط. */
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
let fails=0;
const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};

const html=read('maqraa.html');
const js=read('js/features/guest-chooser.js');
const css=read('css/platform/guest-chooser.css');
const sw=read('sw.js');

// 1) الترتيب: الشيخ ثم السورة ثم الآية
const iS=html.indexOf('id="gcPickSheikh"'),iU=html.indexOf('id="gcPickSurah"'),iA=html.indexOf('id="gcPickAyah"');
ok(iS>0&&iU>iS&&iA>iU,'الاختيار بالترتيب: الشيخ ثم السورة ثم الآية');
ok(/gcSheikhName/.test(html)&&/gcSurahName/.test(html)&&/gcAyahRange/.test(html),'كل بطاقة تُظهر اختيارها الحالي على وجهها');

// 2) زرّان كبيران فقط
const bigs=(html.match(/class="gc-big[^"]*"/g)||[]);
ok(bigs.length===2&&/id="gcListen"/.test(html)&&/id="gcMemorize"/.test(html),'زرّان كبيران فقط: استمع واحفظ');

// 3) الإعدادات داخل «خيارات» واحدة
const optBlock=html.slice(html.indexOf('id="gcSheetOptions"'),html.indexOf('<section id="guardianTahfeez"'));
['data-gc-mode="listen"','data-gc-mode="tutor"','data-gc-mode="stabilize"','data-gc-mode="test"'].forEach(m=>
  ok(optBlock.includes(m),'الوضع '+m+' داخل خيارات'));
ok(/id="gcSpeed"/.test(optBlock)&&/id="gcRepeat"/.test(optBlock),'السرعة والتكرار داخل خيارات');
ok(/data-gc-font="sm"/.test(optBlock)&&/data-gc-font="lg"/.test(optBlock)&&/id="gcOptNight"/.test(optBlock),'حجم الخط والوضع الليلي داخل خيارات');
ok(!/id="gcSpeed"[^>]*type="range"/.test(html),'لا منزلق للسرعة على الشاشة الأولى');

// 4) اختيار السور: ١١٤ + بحث، والآيات شبكة أرقام لا منزلق
ok(/id="gcSurahSearch"/.test(html),'صندوق بحث للسور');
ok(!/type="range"/.test(html.slice(html.indexOf('id="gcSheetAyah"'),html.indexOf('id="gcSheetOptions"'))),'شبكة الآيات ليست منزلقًا');
ok(/gcWholeSurah/.test(html),'اختصار «السورة كلها»');
ok(/classList\.add\('stopped'\)/.test(js)&&/\.gc-ayah\.stopped/.test(css),'علامة الآية التي توقف عندها');

// 5) بلا حساب: لا حقول تسجيل ظاهرة ولا شبكة
ok(/<div hidden aria-hidden="true">/.test(html),'حقول الحساب القديمة مخفية لا ظاهرة');
ok(!/fetch\(|XMLHttpRequest|supabase|\.from\(/.test(js),'لا كتابة على أي خدمة من الاختيار');
ok(/localStorage/.test(js)&&/wlq:guest:chooser:v1/.test(js),'الاختيار محفوظ على الجهاز فقط');

// 6) التحميل والحفظ يفتحان القارئ على المدى المختار
ok(/openCorrectionRange\(\{surah:name,from:state\.from,to:state\.to,startAyah:state\.from,practiceMode:mode\}\)/.test(js),'استمع/احفظ يفتحان القارئ على المدى المختار');
ok(/wa\.me\/\?text=/.test(js),'«سمّعها لحد» عبر واتساب');
ok(/offline/.test(js)&&/gcOffline/.test(html),'رسالة عربية عند انقطاع الاتصال');

// 7) الأصول داخل ذاكرة التطبيق
ok(sw.includes("'./css/platform/guest-chooser.css?v=gp-chooser3'")&&sw.includes("'./js/features/guest-chooser.js?v=gp-chooser4-hifz1'"),'الملفان داخل قائمة sw.js');
ok(sw.includes('-guest-chooser1'),'جيل الكاش تغيّر');

// 8) الملف نفسه يحمل الوسم الذي يفحصه عامل الخدمة
ok(/data-maqraa="1"/.test(html)&&/offline-audio-library\.js\?v=beta29-rc17/.test(html)&&/maqraa\.webmanifest\?v=beta29-rc17/.test(html),'وسوم maqraa التي يطلبها sw.js باقية');

if(fails){console.error('gp-chooser1: '+fails+' فشل');process.exit(1);}
console.log('PASS gp-chooser1: ثلاث خطوات ثم زرّان، والإعدادات داخل خيارات، وبلا حساب');
