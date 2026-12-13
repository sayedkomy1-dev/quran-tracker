'use strict';
/* استمرار قائمة البث عبر إعادة تحميل الصفحة.
   واتساب يعيد تحميل الصفحة عند الرجوع إليها، فكانت القائمة والموضع والتحديد يضيعون
   ويبدأ الإرسال من أول ولي أمر. هذا الملف يحفظها في sessionStorage ويعيدها.
   لا يغيّر app.js ولا نص الرسالة ولا مسار الإرسال: يلفّ الدوال العامة ويسجّل الحالة. */
(function broadcastQueuePersist(g){
  const KEY='wlq:broadcast:v1';
  const doc=g.document;
  const $=id=>doc.getElementById(id);
  let applying=false;

  /* الهواتف تتناقل بين المحفظين: القائمة محفوظة باسم صاحبها، ولا تُستأنف لحساب آخر. */
  function identity(){
    try{const a=g.WeLiveQuranAuth&&g.WeLiveQuranAuth.getAccess?g.WeLiveQuranAuth.getAccess():null;const u=a&&a.user;if(u)return String(u.email||u.id||'');}catch(_){}
    try{if(typeof settings!=='undefined'&&settings&&settings.name)return 'teacher:'+String(settings.name)+'|'+String(settings.circle||'');}catch(_){}
    return '';
  }
  function read(){
    try{const raw=JSON.parse(g.sessionStorage.getItem(KEY)||'null');return raw&&typeof raw==='object'?raw:null;}catch(_){return null;}
  }
  function save(){
    if(applying)return;
    try{
      g.sessionStorage.setItem(KEY,JSON.stringify({
        selected:Array.from(g.broadcastSelected||[]),
        queue:Array.from(g.broadcastQueue||[]).map(st=>st&&st.id).filter(Boolean),
        index:Number(g.broadcastQueueIndex)||0,
        text:($('broadcastText')||{}).value||'',
        preset:($('broadcastPreset')||{}).value||'general',
        owner:identity(),at:Date.now()
      }));
    }catch(_){}
  }
  function clear(){try{g.sessionStorage.removeItem(KEY);}catch(_){}}
  function pending(s){
    if(!s||!Array.isArray(s.queue)||!s.queue.length)return false;
    const i=Number(s.index)||0;
    return i>0&&i<s.queue.length;
  }
  function studentList(){
    try{if(Array.isArray(g.students))return g.students;}catch(_){}
    try{return Array.isArray(students)?students:[];}catch(_){return [];}
  }
  function restore(){
    const s=read();
    if(!pending(s))return false;
    const me=identity();
    if(s.owner&&me&&s.owner!==me){clear();return false;}   // حساب آخر على نفس الجهاز
    const list=studentList();
    const ids=new Set((s.selected||[]).map(String));
    applying=true;
    try{
      g.broadcastSelected=new Set(list.filter(st=>ids.has(String(st.id))).map(st=>st.id));
      g.broadcastQueue=s.queue.map(id=>list.find(st=>String(st.id)===String(id))).filter(Boolean);
      if(!g.broadcastQueue.length){g.broadcastQueue=[];g.broadcastQueueIndex=0;return false;}
      g.broadcastQueueIndex=Math.min(Number(s.index)||0,g.broadcastQueue.length);
      const preset=$('broadcastPreset'),text=$('broadcastText');
      if(preset&&s.preset)preset.value=s.preset;
      if(text&&typeof s.text==='string')text.value=s.text;
      try{g.renderBroadcastRecipients?.();}catch(_){}
      try{g.updateBroadcastPreview?.();}catch(_){}
      const p=$('broadcastProgress');
      if(p){
        const left=g.broadcastQueue.length-g.broadcastQueueIndex;
        p.style.display='block';
        p.innerHTML='<strong>استكمال القائمة: تم فتح '+g.broadcastQueueIndex+' من '+g.broadcastQueue.length+'</strong><br><span class="txt-mut">وصلت من حيث توقفت.'+(left?' اضغط «فتح الرسالة التالية» بعد إرسال الرسالة السابقة في واتساب.':' انتهت القائمة.')+'</span>'+(left?'<button class="btn btn-wa btn-sm mt8" onclick="sendNextBroadcast()">فتح الرسالة التالية ←</button>':'');
      }
    }finally{applying=false;}
    return true;
  }
  function modalOpen(){const m=$('broadcastModal');return !!(m&&m.classList.contains('open'));}
  /* لا نلفّ دوال التطبيق: فيه نسختان من نافذة التواصل، ونسخته الحيّة تُسند دوالها
     عند جهوز الصفحة فقد تُسند بعدنا. نراقب النافذة نفسها: عند فتحها نستعيد،
     وأثناء فتحها نحفظ كل ثانية، وعند إغلاقها نمسح. هذا يعمل مع أي نسخة. */
  let installed=false,pendingRestore=false;
  function install(){
    if(installed)return;installed=true;
    hookSignOut();
    const m=$('broadcastModal');
    try{g.setInterval(()=>{if(modalOpen()&&!pendingRestore)save();},1200);}catch(_){}
    if(m&&g.MutationObserver){
      new g.MutationObserver(()=>{
        if(modalOpen()){pendingRestore=true;const ok=restore();pendingRestore=false;if(ok)save();}
        else{clear();}
      }).observe(m,{attributes:true,attributeFilter:['class']});
    }
  }
  function hookSignOut(){
    const A=g.WeLiveQuranAuth;
    if(!A||typeof A.signOut!=='function'||A.signOut.__wlqClear)return;
    const original=A.signOut;
    const wrapped=function(){clear();return original.apply(this,arguments);};
    wrapped.__wlqClear=true;
    try{A.signOut=wrapped;}catch(_){}
  }
  function installWhenReady(){
    if($('broadcastModal')){install();return true;}
    return false;
  }
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',()=>{if(!installWhenReady())g.setTimeout(installWhenReady,800);},{once:true});
  else if(!installWhenReady())g.setTimeout(installWhenReady,800);
  g.WLQBroadcastPersist={read,save,clear,restore,pending,install,key:KEY};
})(globalThis);
