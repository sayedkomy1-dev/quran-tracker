'use strict';
/* تطبيق التحديث عند التشغيل التالي: إن كان هناك عامل خدمة جديد ينتظر، يُفعَّل
   عند فتح الصفحة ثم تُعاد مرة واحدة، فلا تبقى نسخة قديمة على هاتف مفتوح دائمًا. */
(function swUpdateBoot(g){
  if(!('serviceWorker' in g.navigator))return;
  const KEY='wlq:sw:reloaded';
  let reloading=false;
  function activateWaiting(reg){
    if(!reg||!reg.waiting)return;
    try{reg.waiting.postMessage('SKIP_WAITING');}catch(_){}
  }
  g.navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(reloading)return;
    try{if(g.sessionStorage.getItem(KEY)==='1')return;}catch(_){}
    reloading=true;
    try{g.sessionStorage.setItem(KEY,'1');}catch(_){}
    g.setTimeout(()=>g.location.reload(),60);
  });
  function boot(){
    g.navigator.serviceWorker.register('sw.js',{scope:'./'}).then(reg=>{
      activateWaiting(reg);
      reg.addEventListener('updatefound',()=>{
        const w=reg.installing;
        if(!w)return;
        w.addEventListener('statechange',()=>{if(w.state==='installed'&&reg.waiting)activateWaiting(reg);});
      });
      try{reg.update();}catch(_){}
    }).catch(()=>{});
    try{g.sessionStorage.removeItem(KEY);}catch(_){}
  }
  if(g.document.readyState==='loading')g.document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})(globalThis);
