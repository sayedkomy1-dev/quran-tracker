'use strict';
/* أكاديمية الإمام — آية الساعة (gp-entry1)
   تدوير ساعة واحدة: تُختار الآية من فهرس الساعة الحالية، ويُعرض العدّاد حتى بداية الساعة التالية.
   النصوص من data/guardian-entry-verses.js (مصحف عثماني + أحاديث بمراجعها)؛ الصفحة تحمل أول آية مكتوبة
   داخل HTML، فإن تعطّل هذا الملف بقيت الصفحة صحيحة ولم تظهر فراغات. */
(function guardianEntryVerse(g){
  const HOUR=3600000, DIGITS='٠١٢٣٤٥٦٧٨٩';
  const ar=v=>String(v).replace(/[0-9]/g,d=>DIGITS[Number(d)]);
  const list=()=>Array.isArray(g.WLQ_ENTRY_VERSES)?g.WLQ_ENTRY_VERSES:[];
  const set=(id,text)=>{const el=document.getElementById(id);if(el&&el.textContent!==text)el.textContent=text;};

  function pick(n){
    const forced=Number(g.__gpVerseForceIndex);
    if(Number.isInteger(forced)&&forced>=0&&forced<n)return forced;
    return Math.floor(Date.now()/HOUR)%n;
  }
  function fit(){
    const card=document.querySelector('.gp-verse-card');
    if(!card)return;
    const steps=['s','m','l'];
    card.dataset.len='s';
    if(window.innerWidth>=900){card.dataset.len='';return;}
    const room=()=>{
      const cardH=card.getBoundingClientRect().height;
      const pageH=document.documentElement.scrollHeight;
      return {cardH,pageH};
    };
    for(let i=0;i<steps.length;i++){
      card.dataset.len=steps[i];
      if(room().pageH<=window.innerHeight+2)break;
    }
  }
  function paint(){
    const items=list();if(!items.length)return;
    const item=items[pick(items.length)];
    fit();
    set('gpVerseText','﴿'+item.text+'﴾');
    set('gpVerseRef','سورة '+item.surah+' · '+ar(item.ayah));
    set('gpVerseHadith','«'+item.hadith+'»');
    set('gpVerseSource',item.source+' · '+ar(item.number));
    const left=60-new Date().getMinutes();
    set('gpVerseTimer',left<=1?'تتجدد خلال دقيقة':'تتجدد بعد '+ar(left)+' دقيقة');
  }
  const settle=()=>{requestAnimationFrame(()=>{fit();requestAnimationFrame(fit);});};
  function start(){
    paint();
    settle();
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(settle).catch(()=>{});
    window.addEventListener('load',settle);
    window.addEventListener('resize',settle);
    setInterval(paint,20000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)paint();});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(globalThis);
