'use strict';
/* لا يصل إلى ولي أمر رسالة فيها {{ }}: القوالب الخمسة تُملأ من البيانات،
   وإن غاب مصدر الرمز تُحذف جملته ويُرسل الباقي، وإن لم يبقَ شيء تُرسل رسالة سليمة. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'..','js/features/preset-token-guard.js'),'utf8');
const presets=fs.readFileSync(path.join(__dirname,'..','js/features/guardian-message-presets.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const sw=fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};

function boot(){
  const els={broadcastText:{value:''},guardianPreviewStudent:{value:''}};
  const sandbox={console,Date,JSON,Set,Array,Number,String,Math,Object,Promise,
    document:{readyState:'complete',getElementById:id=>els[id]||null,addEventListener(){}},
    addEventListener(){},setTimeout(){return 0;},
    students:[{id:'s1',name:'محمد'}],
    GC:{previewId:'s1'},
    copyTextSafe:async()=>true,toast(){}};
  sandbox.globalThis=sandbox;
  sandbox.personalizeBroadcast=function(text,st){
    // محاكاة personalizeBroadcast في التطبيق: يملأ الرمزين من بيانات آخر حصة
    let t=String(text||'');
    const newSec=st&&st.id==='s1'?'سورة لقمان (١٢–١٩)':'';
    const err=st&&st.id==='s1'?'تفخيم الراء':'';
    [['{{الحفظ_الجديد_نص}}',newSec],['{{موضع_الخطأ}}',err]].forEach(([tok,val])=>{if(!val)t=t.split('\n').filter(l=>l.indexOf(tok)===-1).join('\n');});
    return t.replace(/{{اسم_الطالب}}/g,(st&&st.name)||'').replace(/{{الحفظ_الجديد_نص}}/g,newSec).replace(/{{موضع_الخطأ}}/g,err);
  };
  sandbox.copyBroadcastMessage=async function(){return true;};
  vm.createContext(sandbox);
  vm.runInContext(src,sandbox);
  return sandbox;
}
const s=boot();
const G=s.WLQPresetGuard;
ok(!!G,'الحارس يُحمّل');

// 1) سطر فيه رمز لم يُملأ يُحذف، والباقي يبقى
const t1=G.strip('سطر سليم\nابنكم حفظ اليوم في {{الحفظ_الجديد_نص}}، ويحتاج تثبيتًا.\nسطر آخر {{رمز_مستقبلي}}\nتم');
ok(t1==='سطر سليم\nتم','السطر ذو الرمز يُحذف والباقي يُرسل');

// 2) لا رمز يبقى في أي نص يخرج
const t2=G.guard('{{a}}\n{{b}}\n{{c}}',{name:'محمد'});
ok(t2.indexOf('{{')===-1,'لا {{ }} في النص الخارج');
ok(t2.indexOf('محمد')!==-1,'الرسالة البديلة تحمل اسم الطالب');

// 3) الحارس على personalizeBroadcast نفسه (قناة كل رسالة)
ok(!!s.personalizeBroadcast.__wlqTokenGuard,'personalizeBroadcast ملفوفة');
const filled=s.personalizeBroadcast('ابنكم حفظ اليوم في {{الحفظ_الجديد_نص}}.\nخطأ: {{موضع_الخطأ}}\nشكرًا',{id:'s1',name:'محمد'});
ok(filled.indexOf('{{')===-1&&filled.indexOf('سورة لقمان')!==-1,'الرموز تُملأ من بيانات الطالب');
const missing=s.personalizeBroadcast('ابنكم حفظ اليوم في {{الحفظ_الجديد_نص}}.\nخطأ: {{موضع_الخطأ}}\nشكرًا',{id:'s2',name:'سارة'});
ok(missing.indexOf('{{')===-1&&missing.indexOf('سورة لقمان')===-1&&missing.indexOf('شكرًا')!==-1,'طالب بلا بيانات: تُحذف الجملة ويُرسل الباقي');

// 3ب) الصندوق يعرض بلا أقواس ويعود الرمز قبل الإرسال
const disp=G.toDisplay('ولي أمر الطالب {{اسم_الطالب}}،');
ok(disp.indexOf('{{')===-1&&disp.indexOf('اسم الطالب')!==-1,'الصندوق يعرض «اسم الطالب» بلا أقواس');
ok(G.toTokens(disp)==='ولي أمر الطالب {{اسم_الطالب}}،','الرمز يعود قبل الإرسال');
ok(html.indexOf('الاسم بيتحط لوحده لكل ولي أمر قبل الإرسال')!==-1,'سطر الطمأنة تحت الصندوق');

// 4) النسخ اليدوي لا يحمل رموزًا
ok(!!s.copyBroadcastMessage.__wlqTokenGuard,'النسخ ملفوف أيضًا');

// 5) القوالب الخمسة موجودة، والحارس مربوط بالصفحة والعامل
['slow-retention','high-energy','reading-foundation','letter-swap','hesitant-child'].forEach(id=>
  ok(presets.includes("id: '"+id+"'"),'القالب '+id+' معرّف'));
ok(/<script src="js\/features\/preset-token-guard\.js\?v=presets2" defer><\/script>/.test(html),'الصفحة تحمّل الحارس');
ok(html.indexOf('guardian-communication.js')<html.indexOf('preset-token-guard.js'),'يُحمّل بعد نسخة التواصل الحيّة');
ok(sw.includes("'./js/features/preset-token-guard.js?v=presets2'"),'داخل قشرة العامل');

if(fails){console.error('preset-guard: '+fails+' فشل');process.exit(1);}
console.log('PASS preset-guard: لا {{ }} إلى ولي أمر');
