'use strict';
/* جسر التطبيق: ما لا تستطيعه الصفحة وحدها — الصوت مع الشاشة المقفلة، وأزرار شاشة القفل،
   وتذكير الورد اليومي، والمشاركة إلى واتساب. في المتصفح لا يفعل هذا الملف شيئًا. */
(function maqraaNative(g){
  const doc=g.document;
  const Cap=g.Capacitor;
  const plugin=(Cap&&Cap.Plugins&&Cap.Plugins.MaqraaNative)||null;
  const native=!!plugin&&typeof Cap.isNativePlatform==='function'&&Cap.isNativePlatform();
  if(!native)return;

  let current=null,started=false,lastWird='';

  function titleOf(el){
    const t=(el&&el.dataset&&(el.dataset.title||el.dataset.label||el.dataset.surah))||'';
    return t?String(t):'';
  }
  function isPlaying(){return !!(current&&!current.paused&&!current.ended);}
  function payload(){return {title:'المقرأة الحرّة',subtitle:titleOf(current),playing:isPlaying()};}
  function sync(){try{plugin.updateSession(payload());}catch(_){}}
  function start(){if(started)return;started=true;try{plugin.startSession(payload());}catch(_){}}
  function stop(){started=false;try{plugin.endSession();}catch(_){}}

  doc.addEventListener('play',e=>{if(e.target&&e.target.tagName==='AUDIO'){current=e.target;start();sync();}},true);
  doc.addEventListener('playing',e=>{if(e.target===current)sync();},true);
  doc.addEventListener('pause',e=>{if(e.target===current)sync();},true);
  doc.addEventListener('ended',e=>{if(e.target===current){current=null;stop();}},true);

  /* أوامر شاشة القفل تعود إلى مشغّل الصفحة نفسه، لا إلى مشغّل ثانٍ. */
  function onMediaCommand(cmd,value){
    const el=current||doc.querySelector('audio');
    if(!el)return;
    if(cmd==='play'){try{el.play().catch(()=>{});}catch(_){}}
    else if(cmd==='pause'){try{el.pause();}catch(_){}}
    else if(cmd==='next'||cmd==='prev'){
      const sel=cmd==='next'
        ?'[data-audio-next],[data-next-ayah],[data-tahfeez-next],#nextAyah'
        :'[data-audio-prev],[data-prev-ayah],[data-tahfeez-prev],#prevAyah';
      const b=doc.querySelector(sel);
      if(b)b.click();
    }
    else if(cmd==='seek'&&typeof value==='number'){try{el.currentTime=value/1000;}catch(_){}}
    g.setTimeout(sync,300);
  }

  /* وقت التذكير الذي يحفظه الموقع هو المصدر الوحيد؛ نعيد ضبط المنبّه كلما تغيّر. */
  function savedWird(){
    try{
      const s=g.ImamReminderTime&&g.ImamReminderTime.get?g.ImamReminderTime.get():null;
      return s&&s.set?String(s.time||''):'';
    }catch(_){return '';}
  }
  function scheduleWird(){
    const t=savedWird();
    if(!t||t===lastWird)return;
    const [h,m]=t.split(':').map(Number);
    if(!Number.isFinite(h)||!Number.isFinite(m))return;
    try{plugin.scheduleWird({hour:h,minute:m});lastWird=t;}catch(_){}
  }
  function askNotifications(){
    try{if(g.localStorage.getItem('wlq:notif-asked')==='1')return;}catch(_){}
    try{plugin.requestNotificationPermission().then(()=>{try{g.localStorage.setItem('wlq:notif-asked','1');}catch(_){}}).catch(()=>{});}catch(_){}
  }

  function base64Of(blob){
    return new Promise((resolve,reject)=>{
      const r=new FileReader();
      r.onload=()=>{const s=String(r.result||'');resolve(s.slice(s.indexOf(',')+1));};
      r.onerror=reject;r.readAsDataURL(blob);
    });
  }
  async function shareImage(blob,name,text){
    if(!blob)return false;
    try{
      const b64=await base64Of(blob);
      await plugin.share({base64:b64,filename:name||'maqraa.png',text:text||''});
      return true;
    }catch(_){return false;}
  }
  async function shareText(text){
    try{await plugin.share({text:String(text||'')});return true;}catch(_){return false;}
  }

  /* الوحدة الحالية للمشاركة تنادي navigator.share؛ نوجّهها إلى ورقة المشاركة في أندرويد
     حتى تصل الصورة إلى واتساب بضغطة واحدة بدل تنزيلها. */
  try{
    Object.defineProperty(g.navigator,'share',{configurable:true,value:async function(data){
      if(data&&data.files&&data.files.length){
        const f=data.files[0];
        const ok=await shareImage(f,f.name||'maqraa.png',data.title||'');
        if(!ok)throw new Error('SHARE_FAILED');
        return;
      }
      await shareText(data&&data.text?data.text:'');
    }});
    Object.defineProperty(g.navigator,'canShare',{configurable:true,value:function(){return true;}});
  }catch(_){}

  g.MaqraaNative={
    native:true,
    onMediaCommand,
    shareImage,
    shareText,
    scheduleWird,
    resync:sync
  };

  function boot(){
    askNotifications();
    g.setTimeout(scheduleWird,4000);
    g.setInterval(scheduleWird,60000);
    doc.addEventListener('visibilitychange',scheduleWird);
    if(doc.querySelector('audio'))sync();
  }
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})(globalThis);
