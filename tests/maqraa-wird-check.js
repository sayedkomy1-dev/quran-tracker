'use strict';
/* الورد اليومي في المقرأة: يحدد مقداره، يعدّ معه، يحفظ السلسلة، ويحذّره إذا فاته يوم.
   على الجهاز فقط، بلا حساب ولا شبكة، ولا تذكير إلا بنسخة التطبيق القادمة. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};
const html=read('maqraa.html'),src=read('js/features/maqraa-wird.js'),css=read('css/platform/maqraa-wird.css'),sw=read('sw.js');

function boot(){
  const store={};
  const els={};
  const el=id=>(els[id]=els[id]||{id,value:'',textContent:'',innerHTML:'',hidden:true,disabled:false,style:{},dataset:{},classList:{_c:new Set(),add(c){this._c.add(c);},remove(c){this._c.delete(c);},toggle(c,v){v?this._c.add(c):this._c.delete(c);},contains(c){return this._c.has(c);}},setAttribute(){},addEventListener(){},querySelectorAll:()=>[]});
  const sandbox={console,Date,JSON,Set,Array,Number,String,Math,Object,Promise,
    localStorage:{getItem:k=>(k in store?store[k]:null),setItem:(k,v)=>{store[k]=v;},removeItem:k=>{delete store[k];}},
    document:{readyState:'complete',getElementById:el,addEventListener(){},documentElement:{dataset:{maqraa:'1'}},querySelectorAll:()=>[]},
    addEventListener(){},setTimeout(){return 0;},setInterval(){return 0;},
    dispatchEvent(){},CustomEvent:function(){},
    ImamGuardianTahfeez:{ayahCount:n=>n===2?286:7},
    ImamGuestChooser:{surahName:n=>n===2?'البقرة':'الفاتحة'}};
  sandbox.globalThis=sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src,sandbox);
  return {s:sandbox,store,els,el};
}
const {s,store}=boot();
const W=s.MaqraaWird;
ok(!!W,'وحدة الورد تُحمّل');
ok(W.key==='wlq:guest:wird:v1','مفتاح الحفظ على الجهاز');

// 1) تحديد ورد
W.set(2,1,3);
ok(!!W.read()&&W.read().chapter===2,'الورد يُحفظ');
const p=W.portion(W.read());
ok(p.from===1&&p.to===3&&p.count===3,'المقدار اليومي ٣ آيات من البقرة');

// 2) العدّ
W.tick(1);ok(W.today(W.read()).done===1,'آية واحدة تُحسب');
W.tick(1);W.tick(1);
ok(W.today(W.read()).complete===true,'اكتمال الورد يُسجّل');

// 3) الغد يبدأ من الآية التالية
W.completeToday();
ok(W.read().from===4,'بعد إتمام اليوم يبدأ غدًا من الآية ٤');

// 4) السلسلة
const today=new Date();
const k=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const y=new Date();y.setDate(y.getDate()-1);
store['wlq:guest:wird:v1']=JSON.stringify({v:1,start:{chapter:2,from:4},perDay:3,days:{[k(today)]:{done:3,complete:true},[k(y)]:{done:3,complete:true}},updatedAt:Date.now()});
ok(W.streak(W.read())===2,'يومان متتاليان = سلسلة ٢');

// 5) بلا شبكة ولا حساب
ok(!/fetch\(|XMLHttpRequest|supabase/.test(src),'لا شبكة في الورد');
ok(/sessionStorage|localStorage/.test(src)&&!/indexedDB/.test(src),'التخزين محلي فقط');

// 6) الصفحة: الشريط والنافذة والزر
['gcWird','gcWirdText','gcWirdSub','gcWirdTick','gcWirdOpen','gcWirdSetup','gcSheetWird','gcWirdSurah','gcWirdFrom','gcWirdPerDay','gcWirdSave','gcWirdClear'].forEach(id=>ok(html.includes('id="'+id+'"'),'عنصر '+id));
ok(/<section id="gcWird" class="gc-wird" hidden>/.test(html),'الشريط مخفي حتى يحدد وردًا');
ok(/maqraa-wird\.css\?v=wird2/.test(html)&&/maqraa-wird\.js\?v=wird5/.test(html),'الملفان مربوطان بالصفحة');
ok(/\.gc-wird\{[^}]*\}/.test(css),'للشريط تنسيق');

// 7) الشاشة الأولى لم تزد صعوبة
const bigs=(html.match(/class="gc-big[^"]*"/g)||[]);
ok(bigs.length===2,'ما زال زرّين كبيرين فقط');
ok(/id="gcPickSheikh"/.test(html)&&/id="gcPickSurah"/.test(html)&&/id="gcPickAyah"/.test(html),'البطاقات الثلاث في مكانها');

// 8) التذكير مؤجّل بصراحة، لا موعد وهمي
ok(html.indexOf('التذكير عندما يكون التطبيق مغلقًا يحتاج نسخة التطبيق القادمة')!==-1,'الصفحة تقول إن التذكير مؤجّل');

// 9) العامل
ok(sw.includes("'./js/features/maqraa-wird.js?v=wird5'")&&sw.includes("'./css/platform/maqraa-wird.css?v=wird2'"),'داخل قشرة العامل');
ok(sw.includes("-presets1' + '-presets2' + '-wird1' + '-wird2'"),'جيل الكاش تغيّر');

if(fails){console.error('maqraa-wird: '+fails+' فشل');process.exit(1);}
console.log('PASS maqraa-wird: ورد يومي بعدّاد وسلسلة، بلا حساب');
