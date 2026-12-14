'use strict';
/* البحث في المصحف كله بكلمة: بحث خارجي، نتيجة لكل آية بسورتها ورقمها،
   والضغط يفتح الآية. وإن تعذّر الوصول لا نعرض شيئًا ونقول السبب. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};
const html=read('maqraa.html'),src=read('js/features/maqraa-search.js'),css=read('css/platform/maqraa-search.css'),sw=read('sw.js');

ok(/maqraa-search\.js\?v=search2/.test(html)&&/maqraa-search\.css\?v=search2/.test(html),'الملفان مربوطان بالصفحة');
ok(/id="gcSheetSearch"/.test(html)&&/id="gcSearchInput"/.test(html)&&/id="gcSearchList"/.test(html),'ورقة البحث موجودة');
ok(/id="gcSearchOpen"/.test(html),'مدخل البحث في الخيارات لا في الشاشة الأولى');
ok(/api\.quran\.com\/api\/v4\/search/.test(src),'البحث من مصدر المصحف الكامل');
ok(/تعذّر البحث الآن/.test(src)&&!/results\s*=\s*\[\s*\{/.test(src),'عند الفشل لا يعرض نتائج ملفّقة');
ok(/openCorrectionRange/.test(src),'النتيجة تفتح الآية في القارئ');
ok(/gc-sheet/.test(html)&&/data-gc-search-close/.test(html),'الورقة تُغلق من زرّها');
ok(/\.gc-search-item/.test(css),'للنتائج تنسيق');
ok(sw.includes("'./js/features/maqraa-search.js?v=search2'")&&sw.includes("'./css/platform/maqraa-search.css?v=search2'"),'داخل قشرة العامل');
ok(sw.includes("-read3' + '-search1'"),'جيل الكاش تغيّر');

// سلوك: كلمة قصيرة لا تبحث، والفشل يقول السبب
const els={};
const el=id=>(els[id]=els[id]||{id,value:'',textContent:'',innerHTML:'',hidden:true,dataset:{},classList:{_c:new Set(),add(c){this._c.add(c);},remove(c){this._c.delete(c);},contains(c){return this._c.has(c);},toggle(){}},setAttribute(){},addEventListener(){},focus(){},querySelectorAll:()=>[]});
const sandbox={console,Date,JSON,Set,Array,Number,String,Math,Object,Promise,encodeURIComponent,
  fetch:async()=>{throw Error('offline');},
  document:{readyState:'complete',getElementById:el,addEventListener(){},documentElement:{dataset:{maqraa:'1'}},querySelectorAll:()=>[]},
  setTimeout(fn){return 0;},addEventListener(){},
  ImamGuestChooser:{surahName:n=>n===1?'الفاتحة':'البقرة'},
  ImamGuardianTahfeez:{openCorrectionRange(){sandbox.opened=true;}}};
sandbox.globalThis=sandbox;vm.createContext(sandbox);vm.runInContext(src,sandbox);
(async()=>{
  el('gcSearchInput').value='ا';
  await sandbox.ImamMaqraaSearch.run();
  ok(el('gcSearchStatus').textContent.includes('كلمتين'),'كلمة واحدة لا تُبحث');
  el('gcSearchInput').value='الرحمن';
  await sandbox.ImamMaqraaSearch.run();
  ok(el('gcSearchStatus').textContent.includes('تعذّر البحث'),'انقطاع الشبكة يُقال بجملة');
  ok(el('gcSearchList').innerHTML==='','لا نتائج عند الفشل');
  console.log(fails?`maqraa-search: ${fails} فشل`:'PASS maqraa-search: بحث في المصحف كله، ونتيجة تفتح الآية');
  process.exit(fails?1:0);
})();
