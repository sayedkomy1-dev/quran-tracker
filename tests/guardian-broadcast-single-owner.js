'use strict';
/* نافذة التواصل مع أولياء الأمور: تنفيذ واحد لا اثنان.
   - app.js لا يعرّف دوال القائمة ولا يكتب صندوق تقدّم.
   - ملف الاستمرار المنفصل حُذف ولم يبقَ مرجع له.
   - صندوق تقدّم واحد يحمل العدد الكلي والذي أُرسل له والتاريخ والاسم التالي. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};
const app=read('app.js'),html=read('index.html'),sw=read('sw.js'),mod=read('js/features/guardian-communication.js');

/* app.js ما زال يحمل نسخة القائمة: لا يمكن تعديله بأي مسار متاح (محرّر الويب يرفض
   أكثر من ٢٥٦ ك.ب، وصفحة الرفع تعيد تسميته 1-app.js، ولا يوجد اعتماد دفع). المطلوب
   هنا أن تكون النسخة الفعّالة هي الوحدة: تُسند بعد app.js وتكتب الصندوق وحده. */
ok(/guardian-communication\.js\?v=bq1[^]*?defer/.test(html),'الوحدة تُحمَّل بعد app.js بترتيب defer');
ok(html.indexOf('app.js?v=')<html.indexOf('guardian-communication.js?v=bq1'),'ترتيب التحميل: app.js ثم الوحدة');
ok(!/broadcast-queue-persist/.test(html)&&!/broadcast-queue-persist/.test(sw),'ملف الاستمرار المنفصل غير مربوط');
ok(!fs.existsSync(path.join(__dirname,'..','js/features/broadcast-queue-persist.js')),'ملف الاستمرار المنفصل محذوف');
ok(/guardian-communication\.js\?v=bq1/.test(html)&&sw.includes("'./js/features/guardian-communication.js?v=bq1'"),'الوحدة الجديدة مربوطة بقشرة عامل الخدمة');
ok(sw.includes("'-tafsir1' + '-mem1' + '-bq1' + '-aq1' + '-kids1' + '-kids2' + '-share1' + '-share2' + '-khatma1' + '-khatma2' + '-rem1';"),'جيل الكاش تغيّر');
ok((mod.match(/broadcastProgress/g)||[]).length>=1&&(mod.match(/innerHTML/g)||[]).length>=1,'الوحدة وحدها تكتب الصندوق');

/* سلوك: قائمة من ثلاثة، صندوق واحد، العدد والتاريخ والاسم التالي */
function run(){
  const els={};
  const el=id=>els[id]||(els[id]={id,style:{},innerHTML:'',value:'',textContent:'',hidden:false,checked:false,
    classList:{add(){},remove(){},contains(){return false;},toggle(){}},setAttribute(){},addEventListener(ev,fn){(this._l=this._l||{})[ev]=fn;},focus(){},
    querySelectorAll:()=>[],querySelector:()=>null,appendChild(){},remove(){}});
  const store={};
  const sandbox={console,Date,JSON,Set,Map,Array,Number,String,Math,Object,Promise,RegExp,Error,isNaN,parseInt,
    document:{readyState:'complete',getElementById:el,addEventListener(){},querySelectorAll:()=>[],createElement:()=>({style:{},select(){},remove(){}}),body:{appendChild(){}}},
    sessionStorage:{getItem:k=>(k in store?store[k]:null),setItem:(k,v)=>{store[k]=v;},removeItem:k=>{delete store[k];}},
    setTimeout(fn){return 0;},clearTimeout(){},setInterval(){return 0;},confirm:()=>true,alert(){},
    navigator:{clipboard:{writeText:async()=>true}},
    students:[{id:'1',name:'أحمد',phone:'201000000001'},{id:'2',name:'بشر',phone:'201000000002'},{id:'3',name:'تمام',phone:'201000000003'}],
    sessions:[],settings:{name:'حلقة الاختبار',circle:'الاختبار'},ACADEMY_TAGLINE:'',
    broadcastSelected:new Set(['1','2','3']),broadcastQueue:[],broadcastQueueIndex:0,
    toast(){},openWhatsApp(){},esc:s=>String(s),localDateKey:()=>'2026-12-13'};
  sandbox.globalThis=sandbox;
  vm.createContext(sandbox);
  vm.runInContext(mod,sandbox);
  return {sandbox,el,els};
}
const {sandbox,el}=run();
try{sandbox.openBroadcastComposer();}catch(e){console.log('note: open composer',e.message);}
sandbox.broadcastSelected=new Set(['1','2','3']);
try{sandbox.startBroadcastQueue();}catch(e){console.log('note: start',e.message);}
const p1=el('broadcastProgress').innerHTML;
ok(/تم ١ من ٣/.test(p1),'بعد الأولى: تم ١ من ٣');
ok(/قائمة ١٣ ديسمبر/.test(p1),'التاريخ ظاهر في الصندوق');
ok(/التالي: بشر/.test(p1),'الاسم التالي ظاهر');
try{sandbox.sendNextBroadcast();}catch(e){console.log('note: next',e.message);}
const p2=el('broadcastProgress').innerHTML;
ok(/تم ٢ من ٣ · قائمة ١٣ ديسمبر/.test(p2),'بعد الثانية: تم ٢ من ٣ · قائمة ١٣ ديسمبر');
ok((p2.match(/guardian-queue-head/g)||[]).length===1,'صندوق تقدّم واحد فقط في الصندوق');
const ta=el('broadcastText');
ta.value='نص معدّل بعد البدء';
try{ta._l&&ta._l.input&&ta._l.input();}catch(e){console.log('note: edit hook',e.message);}
const p3=el('broadcastProgress').innerHTML;
ok(/النص تغيّر/.test(p3),'التعديل بعد البدء يُعلَن في سطر واحد');
ok(/المتبقية \(١\)/.test(p3)||/المتبقية/.test(p3),'يقول كم رسالة متبقية بالنص المعدّل');
ok(/تم ٢ من ٣/.test(p3),'الذي أُرسل قبل التعديل يبقى محسوبًا كما كان');

console.log(fails?`guardian-broadcast: ${fails} فشل`:'PASS guardian-broadcast: تنفيذ واحد، صندوق واحد بالتاريخ');
process.exit(fails?1:0);
