'use strict';
/* عقد حماية عرض أحكام التجويد داخل قارئ المقرأة. */
const fs=require('fs'),path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};
const js=read('maqraa-quran-reader.js');
const css=read('maqraa-quran-reader.css');
ok(js.includes('uthmani_tajweed?chapter_number='),'القارئ يطلب نص التجويد الملوّن');
ok(/tajweed:\s*raw/.test(js)&&/a\.tajweed \? a\.tajweed/.test(js),'بيانات التجويد محفوظة وتُعرض قبل النص العادي');
ok(css.includes('.mqr-box tajweed{'),'وسم التجويد له نمط أساسي');
['ham_wasl','madda_normal','madda_permissible','madda_obligatory','madda_necessary','ghunnah','idgham_ghunnah','idgham_wo_ghunnah','idgham_shafawi','idgham_mutajanisayn','idgham_mutaqaribayn','qalaqah','ikhafa','ikhafa_shafawi','iqlab'].forEach(rule=>ok(css.includes('tajweed.'+rule),'لون الحكم '+rule));
ok(/qpc_hafs\?chapter_number=/.test(js)&&/api\.alquran\.cloud/.test(js),'مسارات الرجوع ما زالت موجودة');
console.log(fails ? 'maqraa-tajweed: '+fails+' فشل' : 'PASS maqraa-tajweed');
process.exit(fails?1:0);
