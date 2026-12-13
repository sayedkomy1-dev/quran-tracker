'use strict';
/* ختمة جماعية على الجهاز: تقسيم ثلاثين جزءًا، تعليم ما أُتمّ، بلا حساب ولا بيانات طلاب. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};
const html=read('maqraa.html'),src=read('js/features/maqraa-group-khatma.js'),css=read('css/platform/maqraa-khatma.css'),sw=read('sw.js');

ok(/maqraa-group-khatma\.js\?v=khatma2/.test(html)&&/maqraa-khatma\.css\?v=khatma1/.test(html),'الملفان مربوطان بالصفحة');
ok(/id="gcKhatmaOpen"/.test(html)&&/id="gcSheetKhatma"/.test(html),'مدخل الختمة وورقتها');
ok(!/supabase|fetch\(|students\b/.test(src),'لا شبكة ولا بيانات طلاب');
ok(/PARTS=30/.test(src),'المصحف ثلاثون جزءًا');
ok(/localStorage/.test(src),'محفوظة على الجهاز');
ok(/\.gc-khatma-chip\.on/.test(css),'الجزء المتمّ يُعلَّم بصريًا');
ok(sw.includes("'./js/features/maqraa-group-khatma.js?v=khatma2'")&&sw.includes("'./css/platform/maqraa-khatma.css?v=khatma1'"),'داخل قشرة العامل');
ok(sw.includes("'-share2' + '-khatma1' + '-khatma2' + '-rem1';"),'جيل الكاش تغيّر');

const els={};
const el=id=>els[id]||(els[id]={id,value:'',innerHTML:'',hidden:false,dataset:{},style:{},setAttribute(){},addEventListener(ev,fn){(this._l=this._l||{})[ev]=fn;},classList:{add(){},remove(){},contains(){return false;}},querySelectorAll:()=>[]});
const store={};
const sandbox={console,JSON,Object,String,Array,Number,Math,Date,Set,Promise,
  localStorage:{getItem:k=>(k in store?store[k]:null),setItem:(k,v)=>{store[k]=v;},removeItem:k=>{delete store[k];}},
  document:{readyState:'complete',getElementById:el,addEventListener(){},documentElement:{dataset:{maqraa:'1'}},querySelectorAll:()=>[]},
  toast(){}};
sandbox.globalThis=sandbox;vm.createContext(sandbox);vm.runInContext(src,sandbox);
const K=sandbox.ImamGroupKhatma;
// share of 2: 15 each; of 3: 10 each; of 7: 5,5,5,5,5,3,2? (30/7 -> 4x5 + 3 = 30)
const a=K.shareOf(0,2), b=K.shareOf(1,2);
ok(a.from===1&&a.to===15&&b.from===16&&b.to===30,'التقسيم على اثنين: ١–١٥ و١٦–٣٠');
const seven=[0,1,2,3,4,5,6].map(i=>K.shareOf(i,7));
const covered=seven.flatMap(s=>s.parts);
ok(covered.length===30&&new Set(covered).size===30,'التقسيم على سبعة يغطي الثلاثين بلا تكرار');
el('gcKhatmaName').value='سارة';
K.add();
el('gcKhatmaName').value='يوسف';
K.add();
ok(K.state().members.length===2,'الاسمان أُضيفا');
K.toggle(0,1);K.toggle(0,2);
ok(K.state().members[0].done.length===2,'تعليم جزأين');
ok(/٢ من ٣٠/.test(el('gcKhatmaBody').innerHTML),'العدّاد يقول ٢ من ٣٠');
ok(/سارة/.test(el('gcKhatmaBody').innerHTML)&&/يوسف/.test(el('gcKhatmaBody').innerHTML),'الأسماء ظاهرة');
console.log(fails?`maqraa-khatma: ${fails} فشل`:'PASS maqraa-khatma: ختمة جماعية على الجهاز بثلاثين جزءًا');
process.exit(fails?1:0);
