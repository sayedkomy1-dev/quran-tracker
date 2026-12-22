'use strict';
/* وضع الحفظ في مقرأة الإمام: يخفي الآية، ويظهرها كلمة كلمة أو دفعة واحدة،
   ويسجّل «حفظتها» في سجل المحفوظ على هذا الجهاز.
   طبقة عرض فقط: لا تغيّر منطق التشغيل ولا الصوت ولا التخزين في محرّك التحفيظ. */
(function maqraaHifz(g){
  const doc=g.document;
  const $=id=>doc.getElementById(id);
  const MARK=/^[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF]+$/;
  /* نص المصحف يختم الآية برقمها؛ الرقم ليس كلمة تُكشف. */
  const NUM=/^[0-9\u0660-\u0669\u06F0-\u06F9]+$/;
  const DIGITS='٠١٢٣٤٥٦٧٨٩';
  const ar=n=>String(n).replace(/\d/g,d=>DIGITS[Number(d)]);
  let active=false,timer=null,observer=null;

  const shell=()=>$('guardianTahfeez');
  const textBox=()=>$('tahfeezText');
  const log=()=>g.MaqraaMemorised;
  function chapter(){return Math.max(1,Math.min(114,Number($('tahfeezSurah')?.value)||1));}
  function ayahOf(node){return node?Number(node.dataset.ayah)||0:0;}
  function selectedNode(){
    const box=textBox();if(!box)return null;
    return box.querySelector('.tahfeez-ayah.selected')||box.querySelector('.tahfeez-ayah');
  }
  function esc(v){return String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
  function toast(msg){
    let el=$('tahfeezToast');
    if(!el){el=doc.createElement('div');el.id='tahfeezToast';el.className='tahfeez-toast';doc.body.appendChild(el);}
    el.textContent=msg;el.classList.add('show');clearTimeout(el._timer);el._timer=setTimeout(()=>el.classList.remove('show'),1900);
  }
  /* تقسيم الآية إلى كلمات: علامات الوقف وحدها تُلحق بالكلمة التي قبلها لا تُعدّ كلمة. */
  function tokens(text){
    const out=[];
    String(text||'').split(/\s+/).filter(Boolean).forEach(t=>{
      if(NUM.test(t))return;
      if(out.length&&MARK.test(t)){out[out.length-1]+=' '+t;return;}
      out.push(t);
    });
    return out;
  }
  function wrap(node){
    if(!node||node.dataset.hifzWrapped==='1')return;
    const holder=node.querySelector('span');
    if(!holder)return;
    const words=tokens(holder.textContent);
    if(!words.length)return;
    holder.innerHTML=words.map(w=>`<b class="hifz-w">${esc(w)}</b>`).join(' ');
    node.dataset.hifzWrapped='1';
    if(node.dataset.reveal===undefined)node.dataset.reveal='0';
  }
  function wrapAll(){
    const box=textBox();if(!box)return;
    box.querySelectorAll('.tahfeez-ayah').forEach(wrap);
  }
  function paintNode(node){
    if(!node||node.dataset.hifzWrapped!=='1')return;
    const words=[...node.querySelectorAll('.hifz-w')];
    const n=Math.max(0,Math.min(words.length,Number(node.dataset.reveal)||0));
    words.forEach((w,i)=>w.classList.toggle('on',i<n));
    let done=false;try{done=!!log()?.has?.(chapter(),ayahOf(node));}catch(_){}
    node.classList.toggle('hifz-done',done);
  }
  function paintBar(){
    const bar=$('hifzBar');if(!bar||bar.hidden)return;
    const node=selectedNode();
    const words=node?[...node.querySelectorAll('.hifz-w')]:[];
    const n=node?Number(node.dataset.reveal)||0:0;
    const total=words.length;
    const count=$('hifzCount');
    if(count)count.textContent=total?`الآية ${ar(ayahOf(node))} · كلمة ${ar(Math.min(n,total))} من ${ar(total)}`:'اضغط على آية لتبدأ';
    const next=$('hifzNext');if(next)next.disabled=!total||n>=total;
    const all=$('hifzAll');if(all)all.disabled=!total||n>=total;
    const hide=$('hifzHide');if(hide)hide.disabled=!n;
    const mark=$('hifzMark');
    if(mark){
      let done=false;try{done=!!(node&&log()?.has?.(chapter(),ayahOf(node)));}catch(_){}
      mark.textContent=done?'محفوظة ✓ إلغاء':'حفظتها ✓';
      mark.classList.toggle('on',done);
      mark.disabled=!node;
    }
  }
  function revealTo(node,n){
    if(!node)return;
    wrap(node);
    const total=node.querySelectorAll('.hifz-w').length;
    node.dataset.reveal=String(Math.max(0,Math.min(total,n)));
    paintNode(node);paintBar();
  }
  function nextWord(){const node=selectedNode();if(!node)return;revealTo(node,(Number(node.dataset.reveal)||0)+1);}
  function revealAll(){const node=selectedNode();if(!node)return;revealTo(node,node.querySelectorAll('.hifz-w').length||0);}
  function hideAll(){const node=selectedNode();if(!node)return;revealTo(node,0);}
  function toggleMark(){
    const node=selectedNode();if(!node)return;
    const c=chapter(),a=ayahOf(node);if(!a)return;
    const L=log();if(!L)return;
    let now;
    if(L.has(c,a)){L.remove(c,a);now=false;}else{L.add(c,a);now=true;}
    paintNode(node);paintBar();
    if(L.isDirty?.()){
      toast(`لم تُحفظ الآية ${ar(a)} على الجهاز — المساحة ممتلئة`);return;
    }
    toast(now?`حُفظت الآية ${ar(a)} في سجل المحفوظ`:`أُزيلت الآية ${ar(a)} من سجل المحفوظ`);
  }
  function tick(){
    const s=shell();
    if(!s||s.hasAttribute('hidden')){exit();return;}
    if(!active)return;
    wrapAll();paintBar();
  }
  function start(){if(!timer)timer=g.setInterval(tick,600);}
  function stop(){if(timer){g.clearInterval(timer);timer=null;}}
  function enter(){
    const s=shell(),bar=$('hifzBar');if(!s||!bar)return;
    active=true;s.classList.add('hifz-mode');bar.hidden=false;
    try{g.ImamGuardianTahfeez?.setTextRevealed?.(true);}catch(_){}
    wrapAll();paintBar();start();
    if(observer)observer.disconnect();
    const box=textBox();
    if(box&&g.MutationObserver){observer=new g.MutationObserver(()=>{if(active){wrapAll();paintBar();}});observer.observe(box,{childList:true});}
  }
  function exit(){
    active=false;stop();
    if(observer){observer.disconnect();observer=null;}
    shell()?.classList.remove('hifz-mode');
    const bar=$('hifzBar');if(bar)bar.hidden=true;
  }
  function bind(){
    const bar=$('hifzBar');if(!bar||bar.dataset.bound==='1')return;
    bar.dataset.bound='1';
    $('hifzNext')?.addEventListener('click',nextWord);
    $('hifzAll')?.addEventListener('click',revealAll);
    $('hifzHide')?.addEventListener('click',hideAll);
    $('hifzMark')?.addEventListener('click',toggleMark);
    $('hifzExit')?.addEventListener('click',()=>{exit();toast('خرجت من وضع الحفظ؛ النص ظاهر كما كان');});
  }
  function boot(){bind();}
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
  g.MaqraaHifz={enter,exit,isActive:()=>active,nextWord,revealAll,hideAll,toggleMark,paintBar};
})(globalThis);
