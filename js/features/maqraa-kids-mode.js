'use strict';
/* وضع الأطفال في مقرأة الإمام: نفس الشاشة بلغة واحدة أبسط.
   يكبر النص، ويبقى الزرّان الكبيران، وتختفي من الخيارات الأشياء التي لا يحتاجها الطفل.
   يعتمد على ثيم kids الموجود في التطبيق بدل اختراع ثيم ثانٍ. */
(function maqraaKidsMode(g){
  const doc=g.document,$=id=>doc.getElementById(id);
  const KEY='wlq:guest:kids:v1';
  const state={on:false,prevTheme:'dark',prevFont:''};

  function read(){try{const d=JSON.parse(g.localStorage.getItem(KEY)||'null');return !!(d&&d.on);}catch(_){return false;}}
  function write(on){try{g.localStorage.setItem(KEY,JSON.stringify({on:!!on}));}catch(_){}}

  function setTheme(t){try{doc.documentElement.dataset.portalTheme=t;}catch(_){}}
  function setFont(size){
    try{doc.documentElement.dataset.gcFont=size;}catch(_){}
    doc.querySelectorAll('[data-gc-font]').forEach(b=>b.classList.toggle('on',b.dataset.gcFont===size));
    const f=$('gcFont');
    if(f)f.textContent=size==='s'?'أ+':size==='m'?'أ++':size==='l'?'أ+++':'أ++++';
  }
  function paintSwitch(){
    const b=$('gcKidsToggle');
    if(b)b.setAttribute('aria-checked',String(state.on));
    try{doc.documentElement.dataset.kids=state.on?'1':'0';}catch(_){}
  }
  function enable(){
    state.prevTheme=doc.documentElement.dataset.portalTheme||'dark';
    state.prevFont=doc.documentElement.dataset.gcFont||'m';
    state.on=true;write(true);
    setTheme('kids');setFont('xl');paintSwitch();
  }
  /* الخروج يرجّع كل حاجة: الثيم وحجم الخط، ويشيل أي كلاس on متعلّق بالوضع. */
  function disable(){
    state.on=false;write(false);
    setTheme(state.prevTheme==='kids'?'dark':state.prevTheme);
    setFont(state.prevFont||'m');
    try{doc.documentElement.classList.remove('on');}catch(_){}
    paintSwitch();
  }
  function toggle(){state.on?disable():enable();}
  function bind(){
    if(doc.documentElement.dataset.maqraa!=='1')return;
    state.on=read();
    if(state.on){state.prevTheme=doc.documentElement.dataset.portalTheme||'dark';setTheme('kids');setFont('xl');}
    paintSwitch();
    $('gcKidsToggle')?.addEventListener('click',toggle);
    // شريحتا الرأس: مخرج واضح من الوضع في الشاشة الرئيسية وفي مركز التحفيظ.
    ['gcKidsChip','gcKidsChipReader'].forEach(id=>{
      const chip=$(id);
      if(!chip)return;
      chip.hidden=false;
      chip.addEventListener('click',()=>{disable();g.toast?.('أُوقف وضع الأطفال','success');});
    });
  }
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
  g.ImamKidsMode={isOn:()=>state.on,set:on=>{on?enable():disable();},toggle};
})(globalThis);
