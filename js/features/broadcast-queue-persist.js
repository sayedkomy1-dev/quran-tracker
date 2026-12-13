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
        at:Date.now()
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
  function wrap(name,after){
    const fn=g[name];
    if(typeof fn!=='function')return false;
    if(fn.__wlqPersist)return false;           // ملفوفة بالفعل، لا نلفّها مرتين
    const wrapped=function(){const out=fn.apply(this,arguments);try{if(after)after();}catch(_){}save();return out;};
    wrapped.__wlqPersist=true;
    g[name]=wrapped;
    return true;
  }
  function install(){
    wrap('toggleBroadcastRecipient');
    wrap('setBroadcastRecipients');
    wrap('startBroadcastQueue');
    wrap('sendNextBroadcast');
    wrap('openBroadcastComposer',restore);
    const close=g.closeBroadcastComposer;
    if(typeof close==='function'&&!close.__wlqPersist){
      const wrappedClose=function(){const out=close.apply(this,arguments);clear();return out;};
      wrappedClose.__wlqPersist=true;
      g.closeBroadcastComposer=wrappedClose;
    }
  }
  // نسخة التواصل الحيّة تُسند دوالها عند جهوز الصفحة، فقد تُسند بعدنا.
  // لذلك نلفّها عند DOMContentLoaded وعند load وبعد لحظة، وكل لفّة تتخطى الملفوفة.
  function installAll(){install();}
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',installAll,{once:true});else installAll();
  try{g.addEventListener('load',installAll,{once:true});}catch(_){}
  try{g.setTimeout(installAll,1500);}catch(_){}
  g.WLQBroadcastPersist={read,save,clear,restore,pending,install,key:KEY};
})(globalThis);
