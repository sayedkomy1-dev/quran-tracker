'use strict';
/* سجل المحفوظ وعدّاد الختمة: شاشة واحدة تعرض ما ماركه «حفظتها» — كم آية،
   من أي سورة، ومتى — وكم قطع من المصحف. كل شيء من سجل الجهاز، بلا حساب ولا شبكة. */
(function maqraaMemorisedScreen(g){
  const doc=g.document,$=id=>doc.getElementById(id);
  const DIGITS='٠١٢٣٤٥٦٧٨٩';
  const ar=n=>String(n).replace(/\d/g,d=>DIGITS[Number(d)]);
  const TOTAL=6236;
  const surahName=n=>{try{return g.ImamGuestChooser?.surahName?.(Number(n))||('سورة '+ar(n));}catch(_){return 'سورة '+ar(n);}};
  const MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  function when(ts){
    if(!ts)return '';
    const d=new Date(Number(ts));
    if(Number.isNaN(d.getTime()))return '';
    return `${ar(d.getDate())} ${MONTHS[d.getMonth()]}`;
  }
  function rows(){
    const log=g.MaqraaMemorised;
    if(!log?.read)return {ayahs:[],surahs:0};
    const list=log.read().ayahs||[];
    const byCh=new Map();
    list.forEach(x=>{if(!byCh.has(x.chapter))byCh.set(x.chapter,[]);byCh.get(x.chapter).push(x);});
    return {ayahs:list,surahs:byCh.size,byCh};
  }
  function paintCounter(){
    const badge=$('gcMemBadge');
    if(!badge)return;
    const n=g.MaqraaMemorised?.ayahCount?.()||0;
    const dirty=!!g.MaqraaMemorised?.isDirty?.();
    badge.textContent=(dirty?'⚠ ':'')+(n?ar(n):'');
    badge.hidden=!n&&!dirty;
    badge.title=dirty?'سجل المحفوظ لم يُحفظ على هذا الجهاز':'' ;
    badge.setAttribute('aria-label',dirty?'عدّاد المحفوظ — غير محفوظ على الجهاز':`عدّاد المحفوظ: ${ar(n)}`);
  }
  function unsavedNote(){
    const log=g.MaqraaMemorised;
    if(!log?.isDirty?.())return '';
    return `<div class="gc-mem-warn" role="alert" style="margin:.5rem 0;padding:.5rem .75rem;border-radius:.6rem;background:#fff3f2;border:1px solid #f3c4bf;color:#8a2b22;font-size:.85rem">
      ⚠ آخر تغييرات لم تُحفظ على هذا الجهاز (المساحة ممتلئة). صدّر نسخة من سجل المحفوظ قبل ما تسيب الصفحة.</div>`;
  }
  function render(){
    const body=$('gcMemBody');if(!body)return;
    const warn=unsavedNote();
    const {ayahs,surahs,byCh}=rows();
    const n=ayahs.length;
    const pct=TOTAL?Math.min(100,(n/TOTAL)*100):0;
    const head=warn+`<div class="gc-mem-counter">
      <div class="gc-mem-top"><b>عدّاد الختمة</b><span>${ar(n)} آية من ${ar(TOTAL)}</span></div>
      <div class="gc-mem-bar"><i style="width:${pct.toFixed(2)}%"></i></div>
      <div class="gc-mem-sub">${n?`${ar(pct<0.1?0.1:pct).replace('.',',')}٪ من المصحف · ${ar(surahs)} ${surahs===1?'سورة':'سور'}`:'لم تحفظ آية بعد'}</div>
    </div>`;
    if(!n){
      body.innerHTML=head+`<p class="gc-mem-empty">لم تحفظ آية بعد. في الشاشة الأولى اضغط «احفظ»، ثم «حفظتها» بعد ما تُتقن الآية، فتظهر هنا.</p>`;
      return;
    }
    const groups=[...byCh.keys()].sort((a,b)=>a-b).map(ch=>{
      const list=byCh.get(ch).slice().sort((x,y)=>x.ayah-y.ayah);
      const items=list.map(x=>`<span class="gc-mem-ayah">${ar(x.ayah)}${x.at?`<i>${when(x.at)}</i>`:''}</span>`).join('');
      return `<div class="gc-mem-group"><div class="gc-mem-head"><b>${surahName(ch)}</b><span>${ar(list.length)} ${list.length===1?'آية':'آيات'}</span></div><div class="gc-mem-ayahs">${items}</div></div>`;
    }).join('');
    body.innerHTML=head+groups;
  }
  function open(){
    const s=$('gcSheetMem');if(!s)return;
    render();
    s.classList.add('open');s.setAttribute('aria-hidden','false');
  }
  function close(){
    const s=$('gcSheetMem');if(!s)return;
    s.classList.remove('open');s.setAttribute('aria-hidden','true');
  }
  function bind(){
    if(doc.documentElement.dataset.maqraa!=='1')return;
    $('gcMemOpen')?.addEventListener('click',open);
    doc.querySelectorAll('[data-gc-mem-close]').forEach(b=>b.addEventListener('click',close));
    g.addEventListener('wlq:memorised-changed',()=>{paintCounter();if($('gcSheetMem')?.classList.contains('open'))render();});
    g.addEventListener('wlq:memorised-failed',()=>{paintCounter();if($('gcSheetMem')?.classList.contains('open'))render();});
    paintCounter();
    g.setInterval(paintCounter,60000);
  }
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
  g.ImamMaqraaMemorised={open,close,render};
})(globalThis);
