'use strict';
/* جودة الصوت في المقرأة الحرّة: نسخة أخف للناس الذين لا تتّسع أجهزتهم للمصحف كاملًا.
   لا نخترع عناوين: الأخف موجود فقط لقارئين تحقّقنا منهما فعليًا على everyayah،
   وغير ذلك نقولها بصراحة ولا نعطّل شيئًا. الافتراضي هو الجودة الكاملة كما هي اليوم. */
(function maqraaAudioQuality(g){
  const doc=g.document,$=id=>doc.getElementById(id);
  const KEY='wlq:guest:audio-quality:v1';
  /* خفيف = نفس التلاوة بترميز أقل. القيم أدناه تحقّقت بطلب حقيقي لكل مجلد. */
  const LIGHT=Object.freeze({
    Alafasy_128kbps:'Alafasy_64kbps',
    Husary_128kbps:'Husary_64kbps'
  });
  let mode='full';

  /* داخل التطبيق الافتراضي أخف: المصحف كاملًا يجب أن يتّسع للهاتف، ومن ثبّت
     التطبيق هو من اشتكى من الحجم. تبقى الجودة الكاملة على بُعد ضغطة. */
  function inShell(){
    try{return !!(g.Capacitor&&typeof g.Capacitor.isNativePlatform==='function'&&g.Capacitor.isNativePlatform());}catch(_){return false;}
  }
  function read(){
    try{const d=JSON.parse(g.localStorage.getItem(KEY)||'null');
      if(d&&(d.mode==='light'||d.mode==='full'))return d.mode;
    }catch(_){}
    return inShell()?'light':'full';
  }
  function write(m){
    mode=m==='light'?'light':'full';
    try{g.localStorage.setItem(KEY,JSON.stringify({mode}));}catch(_){}
    paint();
    try{g.dispatchEvent(new g.CustomEvent('wlq:audio-quality-changed',{detail:{mode}}));}catch(_){}
  }
  function hasLight(folder){return Object.prototype.hasOwnProperty.call(LIGHT,String(folder||''));}
  /* المجلد الذي نقرأ منه فعلًا: الخفيف إن طُلب ووُجد، وإلا الأصلي كما هو. */
  function folderFor(folder){
    const f=String(folder||'');
    if(mode!=='light')return f;
    return LIGHT[f]||f;
  }
  function currentReciter(){
    const v=$('tahfeezReciter')?.value||'';
    if(v)return v;
    try{return g.ImamGuestChooser?.state?.().sheikh||'';}catch(_){return '';}
  }
  function paint(){
    const row=$('gcAudioQuality');
    if(!row)return;
    row.querySelectorAll('[data-aq]').forEach(b=>{
      const on=b.dataset.aq===mode;
      b.classList.toggle('on',on);
      b.setAttribute('aria-pressed',String(on));
    });
    const note=$('gcAudioQualityNote');
    if(!note)return;
    const rec=currentReciter();
    if(mode==='light'&&rec&&!hasLight(rec)){
      note.hidden=false;
      note.textContent='لا توجد نسخة أخف لهذا القارئ؛ سيُحمَّل بالجودة الكاملة. القارئ مشاري راشد العفاسي والحصري لهما نسخة أخف.';
    }else if(mode==='light'){
      note.hidden=false;
      note.textContent='النسخة الأخف تنزل بنحو ثلث الحجم. الملفات المحمّلة سابقًا بالجودة الكاملة تبقى كما هي حتى تحذفها.';
    }else{
      note.hidden=true;note.textContent='';
    }
  }
  function bind(){
    if(doc.documentElement.dataset.maqraa!=='1')return;
    mode=read();
    $('gcAudioQuality')?.addEventListener('click',e=>{
      const b=e.target.closest('[data-aq]');if(!b)return;
      write(b.dataset.aq);
    });
    $('tahfeezReciter')?.addEventListener('change',paint);
    paint();
  }
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
  g.ImamAudioQuality={mode:()=>mode,set:write,folderFor,hasLight,lightMap:LIGHT};
})(globalThis);
