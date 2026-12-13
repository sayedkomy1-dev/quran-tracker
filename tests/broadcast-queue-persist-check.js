'use strict';
/* قائمة البث تبقى بعد إعادة تحميل الصفحة: واتساب يعيد تحميلها عند الرجوع،
   فكانت القائمة والموضع والتحديد يضيعون ويبدأ الإرسال من أول ولي أمر. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'..','js/features/broadcast-queue-persist.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const sw=fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};

const store={};
function boot(){
  const els={broadcastText:{value:'نص الرسالة'},broadcastPreset:{value:'schedule'},broadcastProgress:{style:{},innerHTML:''}};
  const sandbox={console,Date,JSON,Set,Map,Array,Number,String,Math,Object,
    sessionStorage:{getItem:k=>(k in store?store[k]:null),setItem:(k,v)=>{store[k]=v;},removeItem:k=>{delete store[k];}},
    document:{readyState:'complete',getElementById:id=>els[id]||null,addEventListener(){}}};
  sandbox.globalThis=sandbox;
  vm.createContext(sandbox);
  vm.runInContext(`
    var broadcastSelected=new Set(['a','b','c']);
    var broadcastQueue=[];var broadcastQueueIndex=0;
    var students=[{id:'a',name:'أ'},{id:'b',name:'ب'},{id:'c',name:'ج'}];
    var __rendered=0;
    function renderBroadcastRecipients(){__rendered++;}
    function updateBroadcastPreview(){}
    function toggleBroadcastRecipient(id,checked){if(checked)broadcastSelected.add(id);else broadcastSelected.delete(id);}
    function setBroadcastRecipients(m){}
    function sendNextBroadcast(){if(broadcastQueueIndex>=broadcastQueue.length)return;broadcastQueueIndex++;}
    function startBroadcastQueue(){broadcastQueue=students.filter(st=>broadcastSelected.has(st.id));broadcastQueueIndex=0;sendNextBroadcast();}
    function openBroadcastComposer(){broadcastSelected=new Set(students.map(st=>st.id));broadcastQueue=[];broadcastQueueIndex=0;}
    function closeBroadcastComposer(){broadcastQueue=[];broadcastQueueIndex=0;}
  `,sandbox);
  vm.runInContext(src,sandbox);
  return sandbox;
}
// ── 1) الإعداد الأول: الحالة تُحفظ عند بدء القائمة ──
let s=boot();
ok(typeof s.WLQBroadcastPersist==='object','الملف يُحمّل ويُنصّب نفسه');
ok(s.openBroadcastComposer.__wlqPersist===true&&s.closeBroadcastComposer.__wlqPersist===true,'الدوال ملفوفة ولا تُلفّ مرتين');
s.openBroadcastComposer();
s.startBroadcastQueue();
let saved=JSON.parse(store['wlq:broadcast:v1']||'{}');
ok(saved.queue&&saved.queue.join(',')==='a,b,c','القائمة محفوظة بمعرّفات الطلاب');
ok(saved.index===1,'الموضع محفوظ بعد أول رسالة');
ok(saved.text==='نص الرسالة'&&saved.preset==='schedule','نص الرسالة وقالبها محفوظان حتى لا تُفتح رسالة فارغة');
ok(saved.selected&&saved.selected.length===3,'التحديد محفوظ');

// ── 2) إعادة تحميل الصفحة: نفس التخزين، صفحة جديدة ──
s=boot();
s.openBroadcastComposer();
ok(s.broadcastQueue.length===3,'القائمة عادت كاملة بعد إعادة التحميل');
ok(s.broadcastQueueIndex===1,'عاد إلى الموضع الذي توقف عنده لا إلى الأول');
ok(s.broadcastSelected.size===3,'التحديد عاد');
ok(String(s.document.getElementById('broadcastProgress').innerHTML).indexOf('استكمال القائمة')!==-1,'يقول له إنه يكمل');
s.sendNextBroadcast();
ok(JSON.parse(store['wlq:broadcast:v1']).index===2,'«التالي» بعد الاستعادة يحفظ الموضع الجديد');

// ── 3) الإغلاق المتعمد يمسح الحالة ──
s.closeBroadcastComposer();
ok(!('wlq:broadcast:v1' in store),'الإغلاق المتعمد يمسح الحالة');

// ── 4) الصفحة تحمّل الملف، والعامل يخزّنه ──
ok(/<script src="js\/features\/broadcast-queue-persist\.js\?v=bcast2" defer><\/script>/.test(html),'الصفحة تحمّل الملف بعد app.js');
ok(html.indexOf('guardian-communication.js')<html.indexOf('broadcast-queue-persist.js'),'يُحمّل بعد نسخة التواصل الحيّة فلا يلغيها');
ok(sw.includes("'./js/features/broadcast-queue-persist.js?v=bcast2'"),'داخل قشرة العامل');
ok(sw.includes("-hifz1' + '-hifz2' + '-bcast1' + '-bcast2'"),'جيل الكاش تغيّر');

// ── 5) القوالب الخمسة المعتمدة ما زالت في القائمة ──
['slow-retention','high-energy','reading-foundation','letter-swap','hesitant-child'].forEach(id=>
  ok(html.includes('value="preset:'+id+'"'),'القالب '+id+' في القائمة'));

if(fails){console.error('broadcast-persist: '+fails+' فشل');process.exit(1);}
console.log('PASS broadcast-persist: القائمة تُستأنف بعد العودة من واتساب');
