'use strict';
/* وقت التذكير: يُسأل مرة، بوقت مقترح جاهز، ويبقى قابلًا للتغيير، والصفحة تقول إن التنبيه من التطبيق. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};
const html=read('maqraa.html'),src=read('js/features/maqraa-reminder-time.js'),sw=read('sw.js'),aq=read('js/features/maqraa-audio-quality.js');

ok(/maqraa-reminder-time\.js\?v=rem1/.test(html),'الوحدة مربوطة بالصفحة');
ok(/id="gcSheetReminder"/.test(html)&&/type="time"/.test(html)&&/value="20:00"/.test(html),'وقت مقترح جاهز في الحقل');
ok(/id="gcReminderOpen"/.test(html),'قابل للتغيير من الخيارات');
ok(/askOnce/.test(src)&&/sessionStorage/.test(src),'يُسأل مرة واحدة لا كل فتحة');
ok(/لا تنبّه وهي مغلقة/.test(src)||/الصفحة لا تنبّه/.test(html),'يقول إن التنبيه من التطبيق');
ok(/#wird/.test(src),'رابط #wird يفتح ورد اليوم');
ok(/Capacitor\.isNativePlatform/.test(aq),'التطبيق يبدأ بالجودة الأخف افتراضيًا');
ok(/return inShell\(\)\?'light':'full'/.test(aq),'الموقع يبقى على الكاملة افتراضيًا');
ok(sw.includes("'./js/features/maqraa-reminder-time.js?v=rem1'"),'داخل قشرة العامل');
ok(sw.includes("'-khatma2' + '-rem1';"),'جيل الكاش تغيّر');

const els={};
const el=id=>els[id]||(els[id]={id,value:'',textContent:'',hidden:true,dataset:{},setAttribute(){},addEventListener(ev,fn){(this._l=this._l||{})[ev]=fn;},classList:{add(){},remove(){},contains(){return false;}},querySelectorAll:()=>[]});
const store={},sess={};
const sandbox={console,JSON,Object,String,Array,Number,Math,Date,
  localStorage:{getItem:k=>(k in store?store[k]:null),setItem:(k,v)=>{store[k]=v;},removeItem:k=>{delete store[k];}},
  sessionStorage:{getItem:k=>(k in sess?sess[k]:null),setItem:(k,v)=>{sess[k]=v;},removeItem:k=>{delete sess[k];}},
  document:{readyState:'complete',getElementById:el,addEventListener(){},documentElement:{dataset:{maqraa:'1'}},querySelectorAll:()=>[]},
  location:{hash:''},addEventListener(){},setTimeout(fn){return 0;},toast(){}};
sandbox.globalThis=sandbox;vm.createContext(sandbox);vm.runInContext(src,sandbox);
const R=sandbox.ImamReminderTime;
ok(R.get().set===false&&R.get().time==='20:00','البداية: غير مضبوط ووقت مقترح ٢٠:٠٠');
el('gcReminderTime').value='06:30';
el('gcReminderSave')._l.click();
ok(R.get().set===true&&R.get().time==='06:30','الحفظ يعمل');
ok(/٦:٣٠ ص/.test(R.pretty('06:30')),'الوقت يُعرض بالعربية ١٢ ساعة');
ok(/٨:٠٠ م/.test(R.pretty('20:00')),'٢٠:٠٠ تُعرض ٨:٠٠ م');
console.log(fails?`maqraa-reminder: ${fails} فشل`:'PASS maqraa-reminder: وقت تذكير يُسأل مرة ويُحفظ');
process.exit(fails?1:0);
