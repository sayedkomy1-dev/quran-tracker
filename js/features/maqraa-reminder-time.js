'use strict';
/* وقت التذكير بالورد: يُسأل مرة واحدة عند أول استخدام، بوقت مقترح جاهز فيكفيه ضغطة،
   ويبقى قابلًا للتغيير من الخيارات. الموقع يحفظه ويعرضه؛ والتنبيه نفسه يطلقه التطبيق
   لأن الصفحة لا تستطيع التنبيه وهي مغلقة. */
(function maqraaReminderTime(g){
  const doc=g.document,$=id=>doc.getElementById(id);
  const KEY='wlq:guest:reminder:v1';
  const DEFAULT='20:00';
  const DIGITS='٠١٢٣٤٥٦٧٨٩';
  const ar=n=>String(n).replace(/\d/g,d=>DIGITS[Number(d)]);
  let state={set:false,time:DEFAULT};

  function read(){
    try{const d=JSON.parse(g.localStorage.getItem(KEY)||'null');
      if(!d)return {set:false,time:DEFAULT};
      const t=/^\d{2}:\d{2}$/.test(String(d.time||''))?d.time:DEFAULT;
      return {set:!!d.set,time:t};
    }catch(_){return {set:false,time:DEFAULT};}
  }
  function write(next){
    state={set:!!next.set,time:/^\d{2}:\d{2}$/.test(String(next.time||''))?next.time:DEFAULT};
    try{g.localStorage.setItem(KEY,JSON.stringify(state));}catch(_){}
    paint();
  }
  function pretty(t){
    const [h,m]=String(t||DEFAULT).split(':').map(Number);
    const suffix=h<12?'ص':'م';
    const hh=h%12===0?12:h%12;
    return `${ar(hh)}:${ar(String(m).padStart(2,'0'))} ${suffix}`;
  }
  function paint(){
    const label=$('gcReminderLabel');
    if(label)label.textContent=state.set?pretty(state.time):'غير مضبوط';
    const input=$('gcReminderTime');
    if(input&&state.set)input.value=state.time;
    const note=$('gcWirdReminder');
    if(note){
      note.hidden=!state.set;
      if(state.set)note.textContent=`التذكير ${pretty(state.time)} — يصل مع نسخة التطبيق، والصفحة لا تنبّه وهي مغلقة.`;
    }
  }
  function open(){
    const s=$('gcSheetReminder');if(!s)return;
    const input=$('gcReminderTime');
    if(input)input.value=state.time;
    s.classList.add('open');s.setAttribute('aria-hidden','false');
  }
  function close(){const s=$('gcSheetReminder');if(!s)return;s.classList.remove('open');s.setAttribute('aria-hidden','true');}
  function save(){
    const v=$('gcReminderTime')?.value||DEFAULT;
    write({set:true,time:v});
    close();
    g.toast?.('حفظنا وقت التذكير','success');
  }
  function later(){
    write({set:false,time:state.time||DEFAULT});
    close();
  }
  function askOnce(){
    if(state.set)return;
    try{if(g.sessionStorage.getItem('wlq:reminder-asked')==='1')return;}catch(_){}
    try{g.sessionStorage.setItem('wlq:reminder-asked','1');}catch(_){}
    open();
  }
  function openTodayPortion(){
    try{g.ImamGuestChooser?.openWird?.();}catch(_){}
  }
  function bind(){
    if(doc.documentElement.dataset.maqraa!=='1')return;
    state=read();
    $('gcReminderOpen')?.addEventListener('click',open);
    $('gcReminderSave')?.addEventListener('click',save);
    $('gcReminderLater')?.addEventListener('click',later);
    doc.querySelectorAll('[data-gc-reminder-close]').forEach(b=>b.addEventListener('click',close));
    paint();
    if(g.location?.hash==='#wird')openTodayPortion();
    g.addEventListener('hashchange',()=>{if(g.location.hash==='#wird')openTodayPortion();});
    g.setTimeout(askOnce,1200);
  }
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
  g.ImamReminderTime={get:()=>state,pretty,open,askOnce};
})(globalThis);
