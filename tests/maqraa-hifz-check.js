'use strict';
/* وضع الحفظ في المقرأة الحرّة: إخفاء الآية، كشف كلمة كلمة أو دفعة واحدة، و«حفظتها» في سجل على الجهاز. */
const fs=require('fs'),path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};

const html=read('maqraa.html'),hifz=read('js/features/maqraa-hifz.js'),log=read('js/features/memorised-log.js'),chooser=read('js/features/guest-chooser.js'),css=read('css/platform/maqraa-hifz.css'),sw=read('sw.js'),reader=read('js/features/guardian-tahfeez.js');

// 1) الشريط داخل القارئ بأربعة أزرار واضحة
ok(/id="hifzBar"/.test(html)&&/id="hifzNext"/.test(html)&&/id="hifzAll"/.test(html)&&/id="hifzHide"/.test(html)&&/id="hifzMark"/.test(html),'شريط وضع الحفظ: كلمة، الآية، إخفاء، حفظتها');
ok(/id="hifzExit"/.test(html),'الخروج من وضع الحفظ بضغطة');
ok(/<link rel="stylesheet" href="css\/platform\/maqraa-hifz\.css\?v=hifz2">/.test(html),'ورقة الأنماط مربوطة بالصفحة');

// 2) الشاشة الأولى لم تتغير: ثلاث بطاقات وزرّان
const bigs=(html.match(/class="gc-big[^"]*"/g)||[]);
ok(bigs.length===2,'ما زال زرّين كبيرين فقط على الشاشة الأولى');
ok(/id="gcPickSheikh"/.test(html)&&/id="gcPickSurah"/.test(html)&&/id="gcPickAyah"/.test(html),'البطاقات الثلاث في مكانها');

// 3) «احفظ» يفتح وضع الحفظ، وغيره يخرجه
ok(/\$\('gcMemorize'\)\?\.addEventListener\('click',\(\)=>openRange\('hifz'\)\)/.test(chooser),'زر احفظ يفتح وضع الحفظ');
ok(/MaqraaHifz\?\.enter/.test(chooser)&&/MaqraaHifz\?\.exit/.test(chooser),'الدخول والخروج مربوطان بالقارئ');
ok(/data-gc-mode="hifz"/.test(html),'وضع الحفظ ظاهر داخل خيارات');

// 4) الإخفاء والكشف: الكلمات تُخفى مع إبقاء مكانها
ok(/\.tahfeez-shell\.hifz-mode \.hifz-w\{visibility:hidden\}/.test(css),'الكلمات مخفية داخل وضع الحفظ');
ok(/\.hifz-w\.on\{visibility:visible\}/.test(css),'الكلمة تُكشف عند الضغط');
ok(/\.tahfeez-shell\.hifz-mode \.tahfeez-focus-card\{display:none!important\}/.test(css),'بطاقة التركيز لا تسرّب النص');
ok(/hifz-w\{font-weight:inherit/.test(css),'الكلمات لا تظهر عريضة داخل المصحف');

// 5) التقسيم يتعامل مع علامات الوقف
ok(/MARK=/.test(hifz)&&/out\[out\.length-1\]\+=' '\+t/.test(hifz),'علامات الوقف تُلحق بالكلمة لا تُعدّ كلمة');
ok(/const NUM=/.test(hifz)&&/if\(NUM\.test\(t\)\)return;/.test(hifz),'رقم الآية داخل النص لا يُعدّ كلمة');

// 6) السجل على الجهاز فقط
ok(/wlq:guest:memorised:v1/.test(log),'مفتاح سجل المحفوظ على الجهاز');
ok(/function add\(/.test(log)&&/function remove\(/.test(log)&&/function has\(/.test(log)&&/ayahCount/.test(log)&&/surahCount/.test(log),'واجهة السجل: إضافة، إزالة، سؤال، عدّادان');
ok(!/fetch\(|XMLHttpRequest|supabase/.test(log),'لا شبكة في السجل');
ok(/MaqraaMemorised/.test(log)&&/MaqraaMemorised/.test(hifz),'السجل موصول بوضع الحفظ');

// 7) القارئ المشترك: إضافة واجهة فقط بلا تغيير سلوك
ok(/setTextRevealed:v=>\{state\.textRevealed=!!v;applyTextVisibility\(\);\}/.test(reader),'القارئ يعرض ضبط كشف النص بلا تغيير منطقه');
ok(/getState:\(\)=>state/.test(reader),'حالة القارئ متاحة للقراءة');

// 8) التخزين المؤقت
['maqraa-hifz.css?v=hifz2','memorised-log.js?v=hifz3','maqraa-hifz.js?v=hifz3'].forEach(f=>ok(sw.includes(f),'داخل sw.js: '+f));
ok(sw.includes("-install-app1' + '-apk4' + '-hifz1' + '-hifz2'"),'جيل الكاش تغيّر إلى hifz2');

if(fails){console.error('maqraa-hifz: '+fails+' فشل');process.exit(1);}
console.log('PASS maqraa-hifz: وضع الحفظ يعمل بلا حساب ولا شبكة');
