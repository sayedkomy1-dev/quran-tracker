'use strict';
/* شاشة المحفوظ في المقرأة: الملفان مربوطان وداخل قشرة العامل. */
const fs=require('fs'),path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};
const html=read('maqraa.html'),src=read('js/features/maqraa-memorised-screen.js'),sw=read('sw.js');
read('css/platform/maqraa-memorised.css');
ok(/maqraa-memorised-screen\.js\?v=mem1/.test(html)&&/maqraa-memorised\.css\?v=mem1/.test(html),'الملفان مربوطان بالصفحة');
ok(sw.includes("'./js/features/maqraa-memorised-screen.js?v=mem1'")&&sw.includes("'./css/platform/maqraa-memorised.css?v=mem1'"),'داخل قشرة العامل');
ok(/memorised-log\.js/.test(html),'سجل المحفوظ محمّل قبل الشاشة');
ok(src.length>200&&/maqraa/i.test(src),'الوحدة غير فارغة');
ok(/'-mem1'/.test(sw),'جيل الكاش يحمل mem1');
console.log(fails?`maqraa-memorised: ${fails} فشل`:'PASS maqraa-memorised');
process.exit(fails?1:0);
