'use strict';
/* لا يصل إلى ولي أمر رسالة فيها {{ }} أبدًا.
   قوالب «رسائل جاهزة» فيها رموز تُملأ من بيانات الطالب؛ إن غاب مصدر رمز
   (لا حفظ جديد، لا خطأ محدد، أو رمز جديد لم يُربط بعد) تُحذف جملته ويُرسل الباقي.
   الحارس على personalizeBroadcast لأنها القناة الوحيدة لكل رسالة تُبنى للولي. */
(function presetTokenGuard(g){
  const TOKEN=/\{\{[^}]*\}\}/;
  /* في صندوق الكتابة لا نُظهر أقواسًا: «اسم الطالب» بدل {{اسم_الطالب}}،
     ويُعاد إلى رمزه قبل الإرسال فلا يتغيّر شيء في الرسالة التي تصل لولي الأمر. */
  const NAME_TOKEN='{{اسم_الطالب}}',NAME_DISPLAY='اسم الطالب';
  const toDisplay=t=>String(t==null?'':t).split(NAME_TOKEN).join(NAME_DISPLAY);
  const toTokens=t=>String(t==null?'':t).split(NAME_DISPLAY).join(NAME_TOKEN);
  const TOKEN_ALL=/\{\{[^}]*\}\}/g;
  const doc=g.document;
  const $=id=>doc.getElementById(id);

  /* حذف كل سطر فيه رمز لم يُملأ، ثم تنظيف الفراغات المتروكة. */
  function strip(text){
    const lines=String(text==null?'':text).split('\n').filter(line=>!TOKEN.test(line));
    return lines.join('\n').replace(TOKEN_ALL,'').replace(/\n{3,}/g,'\n\n').replace(/[ \t]+\n/g,'\n').trim();
  }
  function fallbackFor(st){
    const name=st&&st.name?`ولي أمر الطالب ${st.name}،\n\n`:'';
    return `السلام عليكم ورحمة الله وبركاته 🌿\n\n${name}جزاكم الله خيرًا.`;
  }
  /* أي نص يخرج لولي أمر يمرّ من هنا: يُملأ ثم يُنظَّف، وإن لم يبقَ شيء يُستبدل برسالة سليمة. */
  function guard(text,st){
    const src=toTokens(text);
    const filled=typeof g.__wlqPersonalizeOriginal==='function'?g.__wlqPersonalizeOriginal(src,st):src;
    const clean=strip(filled);
    return clean||fallbackFor(st);
  }
  /* الصندوق يعرض بلا أقواس: عند اختيار قالب، وعند فتح النافذة، وعند استعادة قائمة. */
  function showDisplay(){
    const ta=$('broadcastText');
    if(!ta)return;
    const shown=toDisplay(ta.value);
    if(shown!==ta.value)ta.value=shown;
  }
  function install(){
    const original=g.personalizeBroadcast;
    if(typeof original==='function'&&!original.__wlqTokenGuard){
      g.__wlqPersonalizeOriginal=original;
      const wrapped=function(text,st){return guard(text,st);};
      wrapped.__wlqTokenGuard=true;
      g.personalizeBroadcast=wrapped;
    }
    const copy=g.copyBroadcastMessage;
    if(typeof copy==='function'&&!copy.__wlqTokenGuard){
      const wrappedCopy=async function(){
        const raw=($('broadcastText')||{}).value||'';
        const st=(typeof g.students!=='undefined'&&Array.isArray(g.students))
          ? (g.students.find(x=>x.id===($('guardianPreviewStudent')||{}).value)||g.students.find(x=>x.id===g.GC?.previewId)||g.students[0])
          : null;
        const text=st?guard(raw,st):strip(toTokens(raw));
        if(typeof g.copyTextSafe==='function'){
          const ok=await g.copyTextSafe(text);
          if(typeof g.toast==='function')g.toast(ok?'تم نسخ الرسالة':'تعذر النسخ',ok?'success':'error');
          return ok;
        }
        return false;
      };
      wrappedCopy.__wlqTokenGuard=true;
      g.copyBroadcastMessage=wrappedCopy;
    }
  }
  function bindDisplay(){
    doc.addEventListener('change',e=>{if(e.target&&e.target.id==='broadcastPreset')g.setTimeout(showDisplay,0);},true);
    const m=$('broadcastModal');
    if(m&&g.MutationObserver){
      new g.MutationObserver(()=>{if(m.classList.contains('open'))g.setTimeout(showDisplay,30);}).observe(m,{attributes:true,attributeFilter:['class']});
    }
  }
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',()=>{install();bindDisplay();},{once:true});
  else{install();bindDisplay();}
  try{g.addEventListener('load',install,{once:true});}catch(_){}
  try{g.setTimeout(install,1200);}catch(_){}
  g.WLQPresetGuard={strip,guard,fallbackFor,install,toDisplay,toTokens,showDisplay};
})(globalThis);
