'use strict';
/* التفسير الميسر في المقرأة: مصدر واحد محدد، وعند التعذر لا نص مخمَّن، والملفان مربوطان. */
const fs=require('fs'),path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};
const html=read('maqraa.html'),src=read('js/features/maqraa-tafsir.js'),sw=read('sw.js');
read('css/platform/maqraa-tafsir.css');
ok(/maqraa-tafsir\.js\?v=tafsir1/.test(html)&&/maqraa-tafsir\.css\?v=tafsir1/.test(html),'الملفان مربوطان بالصفحة');
ok(sw.includes("'./js/features/maqraa-tafsir.js?v=tafsir1'")&&sw.includes("'./css/platform/maqraa-tafsir.css?v=tafsir1'"),'داخل قشرة العامل');
ok((src.match(/ar\.muyassar/g)||[]).length===1,'مصدر التفسير معرّف في مكان واحد');
ok(/localStorage/.test(src)&&/CACHE/.test(src),'التفسير يُحفظ للعمل دون اتصال');
ok(!/results\s*=\s*\[\s*\{/.test(src),'لا نتائج ملفّقة عند الفشل');
ok(/'-tafsir1'/.test(sw),'جيل الكاش يحمل tafsir1');
console.log(fails?`maqraa-tafsir: ${fails} فشل`:'PASS maqraa-tafsir');
process.exit(fails?1:0);
