'use strict';
/* البحث في المصحف كله بكلمة: بحث خارجي، نتيجة لكل آية بسورتها ورقمها،
   والضغط يفتح الآية. وإن تعذّر الوصول لا نعرض شيئًا ونقول السبب. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};
const html=read('maqraa.html'),src=read('js/features/maqraa-search.js'),css=read('css/platform/maqraa-search.css'),sw=read('sw.js');

ok(/maqraa-search\.js\?v=search-ux4/.test(html)&&/maqraa-search\.css\?v=search2/.test(html),'الملفان مربوطان بالصفحة');
ok(/id="gcSheetSearch"/.test(html)&&/id="gcSearchInput"/.test(html)&&/id="gcSearchList"/.test(html),'ورقة البحث موجودة');
ok(/id="gcSearchOpen"/.test(html),'مدخل البحث في الخيارات لا في الشاشة الأولى');
ok(/api\.quran\.com\/api\/v4\/search/.test(src),'البحث من مصدر المصحف الكامل');
ok(/تعذّر البحث الآن/.test(src)&&!/results\s*=\s*\[\s*\{/.test(src),'عند الفشل لا يعرض نتائج ملفّقة');
ok(/openCorrectionRange/.test(src),'النتيجة تفتح الآية في القارئ');
ok(/gc-sheet/.test(html)&&/data-gc-search-close/.test(html),'الورقة تُغلق من زرّها');
ok(/\.gc-search-item/.test(css),'للنتائج تنسيق');
ok(sw.includes("'./js/features/maqraa-search.js?v=search2'")&&sw.includes("'./css/platform/maqraa-search.css?v=search2'"),'داخل قشرة العامل');
ok(sw.includes("-read3' + '-search1'"),'جيل الكاش تغيّر');

// Synthetic DOM and response queues; never contact the search endpoints.
const assert=require('node:assert/strict');
const els={},requests=[],opened=[],timers=new Map();let nextTimer=0;
function node(){return {value:'',textContent:'',hidden:true,dataset:{},children:[],events:{},classList:{_c:new Set(),add(c){this._c.add(c);},remove(c){this._c.delete(c);},contains(c){return this._c.has(c);}},setAttribute(){},addEventListener(n,fn){this.events[n]=fn;},focus(){},replaceChildren(...c){this.children=c;},append(...c){this.children.push(...c);}};}
const el=id=>els[id]??=(node());
const sandbox={console,AbortController,navigator:{onLine:true},fetch:(url,opts)=>new Promise((resolve,reject)=>requests.push({url,opts,reply:(data)=>resolve({ok:true,json:async()=>data}),reject})),
 document:{readyState:'complete',getElementById:el,createElement:node,documentElement:{dataset:{maqraa:'1'}},querySelectorAll:()=>[]},
 setTimeout(fn){timers.set(++nextTimer,fn);return nextTimer;},clearTimeout(id){timers.delete(id);},
 ImamGuestChooser:{surahName:n=>n===1?'الفاتحة':'البقرة'},ImamGuardianTahfeez:{ayahCount:n=>n===1?7:286,openCorrectionRange(x){opened.push(x);}}};
sandbox.globalThis=sandbox;vm.createContext(sandbox);vm.runInContext(src,sandbox);
(async()=>{
  const api=sandbox.ImamMaqraaSearch, input=el('gcSearchInput'),status=el('gcSearchStatus'),list=el('gcSearchList');
  input.value='ا';await api.run();assert.equal(requests.length,0);assert.ok(status.textContent.includes('حرفين'));
  sandbox.navigator.onLine=false;input.value='الرحمن';await api.run();assert.equal(requests.length,0);assert.ok(status.textContent.includes('الإنترنت'));
  sandbox.navigator.onLine=true;
  const old=api.run();input.value='ا';await api.run();
  requests[0].reply({search:{results:[{verse_key:'1:1',text:'قديم'}]}});await old;
  assert.ok(requests[0].opts.signal.aborted);assert.equal(list.children.length,0);assert.ok(status.textContent.includes('حرفين'));
  input.value='الرحمن';const good=api.run();
  requests[1].reply({search:{results:[{verse_key:'1:1',text:'<em>بسم</em> <img src=x onerror=bad>'},{verse_key:'1:8',text:'غير صالح'},{verse_key:'1:1',text:'مكرر'}]}});await good;
  assert.equal(list.children.length,1);assert.equal(list.children[0].children[1].textContent,'بسم <img src=x onerror=bad>');
  list.events.click({target:{closest:()=>list.children[0]}});assert.equal(opened[0].surah,'الفاتحة');assert.equal(opened[0].startAyah,1);
  input.value='الرحمن';const closing=api.run();api.close();
  requests[2].reply({search:{results:[{verse_key:'1:2',text:'قديم'}]}});await closing;assert.equal(list.children.length,0);
  const failing=api.run();requests[3].reject(Error('offline'));await new Promise(r=>setImmediate(r));requests[4].reject(Error('offline'));await failing;
  assert.ok(status.textContent.includes('تعذّر البحث'));assert.equal(list.children.length,0);
  const timeout=api.run();[...timers.values()].forEach(fn=>fn());await timeout;assert.ok(requests[5].opts.signal.aborted);assert.ok(status.textContent.includes('تعذّر البحث'));
  console.log('PASS maqraa-search: short query, offline, stale response, safe text, verse navigation, close, failures, timeout');
  if(fails)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
