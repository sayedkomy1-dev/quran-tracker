'use strict';
/* ختمة جماعية على هذا الجهاز وحده: أسماء من في البيت أو الحلقة، والمصحف يُقسَم بينهم
   ثلاثين جزءًا، وكل واحد يعلّم ما أتمّه. لا حساب ولا شبكة ولا بيانات طلاب. */
(function maqraaGroupKhatma(g){
  const doc=g.document,$=id=>doc.getElementById(id);
  const KEY='wlq:guest:khatma:v1';
  const DIGITS='٠١٢٣٤٥٦٧٨٩';
  const ar=n=>String(n).replace(/\d/g,d=>DIGITS[Number(d)]);
  const PARTS=30;
  let state={v:1,name:'ختمة العائلة',members:[]};

  /* معرّف فريد بجد: الوقت وحده كان بيولّد نفس الـid لعضوين في نفس المللي ثانية. */
  function newId(){
    return 'm'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  }
  function clean(raw){
    const out={v:1,name:String(raw?.name||'ختمة العائلة').slice(0,40),members:[]};
    const seen=new Set();
    (Array.isArray(raw?.members)?raw.members:[]).forEach((m,i)=>{
      const name=String(m?.name||'').trim().slice(0,30);
      if(!name)return;
      const done=[...new Set((Array.isArray(m?.done)?m.done:[]).map(Number).filter(n=>Number.isInteger(n)&&n>=1&&n<=PARTS))].sort((a,b)=>a-b);
      /* عضو بـid مكرر: نعطيه id جديد ونحفظ تقدّمه كما هو (مفيش حذف ولا تصفير). */
      let id=String(m?.id||'').trim()||newId();
      if(seen.has(id))id=newId();
      seen.add(id);
      out.members.push({id,name,done});
    });
    return out;
  }
  function read(){try{const d=JSON.parse(g.localStorage.getItem(KEY)||'null');return d?clean(d):{v:1,name:'ختمة العائلة',members:[]};}catch(_){return {v:1,name:'ختمة العائلة',members:[]};}}
  function write(){try{g.localStorage.setItem(KEY,JSON.stringify(state));}catch(_){}}
  /* التقسيم: الأجزاء تُوزّع بالتساوي، والباقي على الأوائل. */
  function shareOf(i,total){
    const base=Math.floor(PARTS/total),extra=PARTS%total;
    let start=1+base*i+Math.min(i,extra);
    const count=base+(i<extra?1:0);
    return {from:start,to:start+count-1,parts:Array.from({length:count},(_,k)=>start+k)};
  }
  /* الجزء يُحسب مرة واحدة مهما علّمه أكثر من عضو. */
  function totalDone(){
    const set=new Set();
    state.members.forEach(m=>(m.done||[]).forEach(p=>set.add(Number(p))));
    return set.size;
  }
  function render(){
    const body=$('gcKhatmaBody');if(!body)return;
    const total=state.members.length;
    const done=totalDone();
    const pct=Math.round(done/PARTS*100);
    const head=`<div class="gc-mem-counter">
      <div class="gc-mem-top"><b>${state.name}</b><span>${ar(done)} من ${ar(PARTS)} جزءًا</span></div>
      <div class="gc-mem-bar"><i style="width:${pct}%"></i></div>
      <div class="gc-mem-sub">${total?`${ar(pct)}٪ من الختمة · ${ar(total)} ${total===1?'مشارك':'مشاركين'}`:'أضف اسمًا ليبدأ التقسيم'}</div>
    </div>`;
    if(!total){
      body.innerHTML=head+`<p class="gc-mem-empty">اكتب اسم من يشارك في الختمة، وسيُقسَّم المصحف بينكم ثلاثين جزءًا بالتساوي. كل واحد يعلّم الأجزاء التي أتمّها.</p>`;
      return;
    }
    const rows=state.members.map((m,i)=>{
      const s=shareOf(i,total);
      const chips=s.parts.map(p=>{
        const on=m.done.includes(p);
        return `<button type="button" class="gc-khatma-chip${on?' on':''}" data-m="${i}" data-p="${p}" aria-pressed="${on}">${ar(p)}</button>`;
      }).join('');
      return `<div class="gc-mem-group"><div class="gc-mem-head"><b>${m.name}</b><span>${s.to>s.from?`الأجزاء ${ar(s.from)} إلى ${ar(s.to)}`:`الجزء ${ar(s.from)}`}</span></div><div class="gc-khatma-chips">${chips}</div></div>`;
    }).join('');
    body.innerHTML=head+rows;
  }
  function addMember(){
    const input=$('gcKhatmaName');
    const name=String(input?.value||'').trim();
    if(!name){g.toast?.('اكتب اسمًا أولًا','error');return;}
    if(state.members.length>=PARTS){g.toast?.('لا يمكن تقسيم المصحف على أكثر من ثلاثين','error');return;}
    if(state.members.some(m=>m.name===name)){g.toast?.('هذا الاسم موجود','error');return;}
    state.members.push({id:newId(),name,done:[]});
    if(input)input.value='';
    write();render();
  }
  function removeMember(i){
    if(!state.members[i])return;
    state.members.splice(i,1);write();render();
  }
  function togglePart(i,p){
    const m=state.members[i];if(!m)return;
    const k=m.done.indexOf(p);
    if(k>=0)m.done.splice(k,1);else m.done.push(p);
    m.done.sort((a,b)=>a-b);write();render();
  }
  function open(){
    const s=$('gcSheetKhatma');if(!s)return;
    state=read();render();
    s.classList.add('open');s.setAttribute('aria-hidden','false');
  }
  function close(){const s=$('gcSheetKhatma');if(!s)return;s.classList.remove('open');s.setAttribute('aria-hidden','true');}
  function bind(){
    if(doc.documentElement.dataset.maqraa!=='1')return;
    state=read();
    $('gcKhatmaOpen')?.addEventListener('click',open);
    $('gcKhatmaAdd')?.addEventListener('click',addMember);
    doc.querySelectorAll('[data-gc-khatma-close]').forEach(b=>b.addEventListener('click',close));
    $('gcKhatmaBody')?.addEventListener('click',e=>{
      const chip=e.target.closest('.gc-khatma-chip');
      if(chip){togglePart(Number(chip.dataset.m),Number(chip.dataset.p));return;}
      const rm=e.target.closest('[data-gc-khatma-remove]');
      if(rm)removeMember(Number(rm.dataset.gcKhatmaRemove));
    });
  }
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
  g.ImamGroupKhatma={open,close,render,add:addMember,toggle:togglePart,shareOf,state:()=>state};
})(globalThis);
