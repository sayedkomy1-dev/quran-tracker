'use strict';
/* زر تثبيت التطبيق على الهاتف — يعمل على أي صفحة فيها عنصر [data-install-slot]
   لا يظهر أبدًا لمن ثبّت التطبيق: standalone / minimal-ui / navigator.standalone / appinstalled.
   وإذا لم يمنح المتصفح حدث التثبيت (آيفون أو فايرفوكس أو رفض سابق) يُعرض الشرح اليدوي بدل زر لا يعمل. */
(function installApp(g){
  const SLOT='[data-install-slot]';
  const FLAG='wlq:install:done:v1';
  const SKIP='wlq:install:hidden';
  const D=g.document;
  let deferred=null,shown=false,mode='';

  const isStandalone=()=>{
    try{
      if(g.matchMedia&&g.matchMedia('(display-mode: standalone)').matches)return true;
      if(g.matchMedia&&g.matchMedia('(display-mode: minimal-ui)').matches)return true;
      if(g.matchMedia&&g.matchMedia('(display-mode: fullscreen)').matches)return true;
    }catch(_){}
    if(g.navigator&&g.navigator.standalone===true)return true;
    if(D.referrer&&D.referrer.indexOf('android-app://')===0)return true;
    try{if(g.localStorage.getItem(FLAG)==='1')return true;}catch(_){}
    return false;
  };
  const isIOS=()=>/iPad|iPhone|iPod/.test(g.navigator.userAgent||'')||(g.navigator.platform==='MacIntel'&&g.navigator.maxTouchPoints>1);
  const hiddenThisSession=()=>{try{return g.sessionStorage.getItem(SKIP)==='1';}catch(_){return false;}};

  function svgShare(){
    return '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4"/><path d="M8 8l4-4 4 4"/><path d="M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5"/></svg>';
  }
  function svgDownload(){
    return '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11"/><path d="M8 11l4 4 4-4"/><path d="M5 19h14"/></svg>';
  }
  function svgClose(){
    return '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  }

  function hide(){
    const slot=D.querySelector(SLOT);
    if(slot){slot.hidden=true;slot.classList.remove('on');slot.innerHTML='';}
    shown=false;
  }
  function rememberDone(){try{g.localStorage.setItem(FLAG,'1');}catch(_){}}
  function skipThisSession(){try{g.sessionStorage.setItem(SKIP,'1');}catch(_){}hide();}

  function mount(){
    if(shown)return;
    if(isStandalone()){rememberDone();hide();return;}
    if(hiddenThisSession())return;
    const slot=D.querySelector(SLOT);if(!slot)return;
    slot.innerHTML='';slot.hidden=false;slot.classList.add('on');
    if(deferred){
      slot.classList.add('can-prompt');
      const b=D.createElement('button');
      b.type='button';b.className='gc-install-go';
      b.innerHTML=svgDownload()+'<span>تثبيت التطبيق على هاتفك</span>';
      b.addEventListener('click',async()=>{
        try{
          deferred.prompt();
          const res=await deferred.userChoice;
          deferred=null;
          if(res&&res.outcome==='accepted'){rememberDone();hide();}
          else{skipThisSession();}
        }catch(_){deferred=null;mode='manual';mount();}
      });
      const x=D.createElement('button');
      x.type='button';x.className='gc-install-x';x.setAttribute('aria-label','إخفاء');
      x.innerHTML=svgClose();x.addEventListener('click',skipThisSession);
      slot.append(b,x);
    }else{
      slot.classList.add('manual');
      const p=D.createElement('div');
      p.className='gc-install-note';
      p.innerHTML=isIOS()
        ? svgShare()+'<span>لتثبيت التطبيق على الآيفون: اضغط زر المشاركة في سفاري، ثم <b>«إضافة إلى الشاشة الرئيسية»</b>.</span>'
        : '<span>لتثبيت التطبيق: افتح قائمة المتصفح <b>⋮</b> واختر <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b>.</span>';
      const x=D.createElement('button');
      x.type='button';x.className='gc-install-x';x.setAttribute('aria-label','إخفاء');
      x.innerHTML=svgClose();x.addEventListener('click',skipThisSession);
      slot.append(p,x);
    }
    shown=true;
  }

  g.addEventListener('beforeinstallprompt',e=>{
    e.preventDefault();deferred=e;mode='prompt';mount();
  });
  g.addEventListener('appinstalled',()=>{deferred=null;rememberDone();hide();});

  function boot(){
    if(isStandalone()){rememberDone();hide();return;}
    // لا ننتظر أكثر من ٢ ثانية: إن لم يأتِ حدث التثبيت فالشرح اليدوي أصدق من زر معطّل
    g.setTimeout(()=>{if(!shown&&!deferred&&!isStandalone())mount();},2000);
  }
  if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
  g.ImamInstall={refresh:mount,isStandalone};
})(globalThis);
