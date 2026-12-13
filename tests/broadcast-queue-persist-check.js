'use strict';
/* قائمة البث تبقى بعد إعادة تحميل الصفحة: واتساب يعيد تحميلها عند الرجوع،
   فكانت القائمة والموضع والتحديد يضيعون ويبدأ الإرسال من أول ولي أمر.
   الحفظ في sessionStorage فقط، والمراقبة على نافذة التواصل نفسها لا على دوال التطبيق. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'..','js/features/broadcast-queue-persist.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const sw=fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};

const store={};
function await_signout(s){let done=false;s.WeLiveQuranAuth.signOut().then(()=>{done=true;});if(!done){/* متزامن في الاختبار */}}
function boot(who){
  const els={broadcastText:{value:'نص الرسالة'},broadcastPreset:{value:'schedule'},broadcastProgress:{style:{},innerHTML:''},broadcastModal:{classList:{contains:()=>false}}};
  const sandbox={console,Date,JSON,Set,Map,Array,Number,String,Math,Object,
    sessionStorage:{getItem:k=>(k in store?store[k]:null),setItem:(k,v)=>{store[k]=v;},removeItem:k=>{delete store[k];}},
    document:{readyState:'complete',getElementById:id=>els[id]||null,addEventListener(){}},
    setInterval(){return 0;},setTimeout(){return 0;},
    WeLiveQuranAuth:{getAccess:()=>({user:{email:who||''}}),signOut:async function(){}}};
  sandbox.globalThis=sandbox;
  vm.createContext(sandbox);
  vm.runInContext(`
    var broadcastSelected=new Set(['a','b','c']);
    var broadcastQueue=[];var broadcastQueueIndex=0;
    var students=[{id:'a',name:'أ'},{id:'b',name:'ب'},{id:'c',name:'ج'}];
    var __rendered=0;
    function renderBroadcastRecipients(){__rendered++;}
    function updateBroadcastPreview(){}
  `,sandbox);
  vm.runInContext(src,sandbox);
  return sandbox;
}
// ── 1) الحفظ والقراءة ──
let s=boot();
ok(typeof s.WLQBroadcastPersist==='object','الملف يُحمّل ويُنصّب نفسه');
s.broadcastQueue=[{id:'a'},{id:'b'},{id:'c'}];s.broadcastQueueIndex=1;s.WLQBroadcastPersist.save();
let saved=JSON.parse(store['wlq:broadcast:v1']||'{}');
ok(saved.queue&&saved.queue.join(',')==='a,b,c','القائمة محفوظة بمعرّفات الطلاب');
ok(saved.index===1,'الموضع محفوظ');
ok(saved.text==='نص الرسالة'&&saved.preset==='schedule','نص الرسالة وقالبها محفوظان حتى لا تُفتح رسالة فارغة');
ok(saved.selected&&saved.selected.length===3,'التحديد محفوظ');

// ── 2) الاستعادة في صفحة جديدة بعد إعادة التحميل ──
s=boot();
s.broadcastQueue=[];s.broadcastQueueIndex=0;s.broadcastSelected=new Set();
const okRestore=s.WLQBroadcastPersist.restore();
ok(okRestore===true,'الاستعادة تعمل');
ok(s.broadcastQueue.length===3,'القائمة عادت كاملة');
ok(s.broadcastQueueIndex===1,'عاد إلى الموضع الذي توقف عنده لا إلى الأول');
ok(s.broadcastSelected.size===3,'التحديد عاد');
ok(String(s.document.getElementById('broadcastProgress').innerHTML).indexOf('استكمال القائمة')!==-1,'يقول له إنه يكمل');

// ── 3) لا استعادة لقائمة منتهية أو فارغة ──
s=boot();
s.WLQBroadcastPersist.save();               // قائمة فارغة
ok(s.WLQBroadcastPersist.restore()===false,'لا استعادة بلا قائمة');
s.broadcastQueue=[{id:'a'}];s.broadcastQueueIndex=1;s.WLQBroadcastPersist.save();
ok(s.WLQBroadcastPersist.restore()===false,'لا استعادة لقائمة اكتملت');

// ── 3ب) جهاز يتناقل بين المحفظين ──
s=boot('a@academy');
s.broadcastQueue=[{id:'a'},{id:'b'}];s.broadcastQueueIndex=1;s.WLQBroadcastPersist.save();
ok(JSON.parse(store['wlq:broadcast:v1']).owner==='a@academy','الحالة تُحفظ باسم صاحبها');
s=boot('b@academy');
ok(s.WLQBroadcastPersist.restore()===false,'لا تُستأنف قائمة محفظ آخر');
ok(!('wlq:broadcast:v1' in store),'حالة المحفظ السابق تُمحى عند الدخول بحساب آخر');
s=boot('a@academy');
s.broadcastQueue=[{id:'a'},{id:'b'}];s.broadcastQueueIndex=1;s.WLQBroadcastPersist.save();
await_signout(s);
ok(!('wlq:broadcast:v1' in store),'تسجيل الخروج يمسح القائمة');

// ── 4) المسح ──
s=boot();
s.WLQBroadcastPersist.clear();
ok(!('wlq:broadcast:v1' in store),'المسح يزيل الحالة');

// ── 5) المراقبة على النافذة لا على الدوال ──
ok(/MutationObserver/.test(src)&&/broadcastModal/.test(src),'يراقب نافذة التواصل');
ok(/setInterval\(\(\)=>\{if\(modalOpen\(\)&&!pendingRestore\)save\(\);\},1200\)/.test(src),'يحفظ كل ثانية أثناء فتحها');
ok(!/g\[name\]=wrapped/.test(src),'لم يعد يلفّ دوال التطبيق');

// ── 6) الصفحة والعامل ──
ok(/<script src="js\/features\/broadcast-queue-persist\.js\?v=bcast4" defer><\/script>/.test(html),'الصفحة تحمّله');
ok(html.indexOf('guardian-communication.js')<html.indexOf('broadcast-queue-persist.js'),'يُحمّل بعد نسخة التواصل الحيّة');
ok(sw.includes("'./js/features/broadcast-queue-persist.js?v=bcast4'"),'داخل قشرة العامل');
ok(sw.includes("-hifz1' + '-hifz2' + '-bcast1' + '-bcast2' + '-bcast3' + '-bcast4' + '-presets1'"),'جيل الكاش تغيّر');

// ── 7) القوالب الخمسة المعتمدة ما زالت في القائمة ──
['slow-retention','high-energy','reading-foundation','letter-swap','hesitant-child'].forEach(id=>
  ok(html.includes('value="preset:'+id+'"'),'القالب '+id+' في القائمة'));

if(fails){console.error('broadcast-persist: '+fails+' فشل');process.exit(1);}
console.log('PASS broadcast-persist: القائمة تُستأنف بعد العودة من واتساب');
