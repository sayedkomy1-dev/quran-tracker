'use strict';
/* البحث في المصحف كله بكلمة — في المقرأة الحرّة.
   يبحث بكلمة واحدة أو أكثر في ٦٢٣٦ آية، ويعرض لكل نتيجة السورة ورقم الآية ونصّها،
   والضغط على النتيجة يفتح تلك الآية في القارئ.
   النصّ يأتي من مصدر خارجي؛ إذا تعذّر الوصول لا نعرض شيئًا ونقول السبب بجملة يفهمها إنسان. */
(function maqraaSearch(g){
  const doc=g.document,$=id=>doc.getElementById(id);
  const DIGITS='٠١٢٣٤٥٦٧٨٩';
  const ar=n=>String(n).replace(/\d/g,d=>DIGITS[Number(d)]);
  const API='https://api.quran.com/api/v4/search';
  const surahName=n=>{try{return g.ImamGuestChooser?.surahName?.(Number(n))||'';}catch(_){return'';}};
  const clean=s=>String(s||'').replace(/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/\s+/g,' ').trim();
  let lastQuery='',lastResults=[],request=0;

  function setStatus(text,kind){
    const el=$('gcSearchStatus');if(!el)return;
    el.textContent=text||'';
    el.dataset.kind=kind||'';
    el.hidden=!text;
  }
  function closeSheet(){
    const s=$('gcSheetSearch');if(!s)return;
    s.classList.remove('open');s.setAttribute('aria-hidden','true');
  }
  function openSheet(){
    const s=$('gcSheetSearch');if(!s)return;
    s.classList.add('open');s.setAttribute('aria-hidden','false');
    g.setTimeout(()=>{try{$('gcSearchInput')?.focus();}catch(_){}} ,60);
  }
  function ayahLabel(key){
    const [ch,ay]=String(key||'').split(':').map(Number);
    const name=surahName(ch)||('سورة '+ar(ch));
    return {ch,ay,name,label:`سورة ${name} — الآية ${ar(ay)}`};
  }
  function render(results,query){
    const list=$('gcSearchList');if(!list)return;
    if(!results.length){list.innerHTML='';setStatus(`لا نتائج لكلمة «${query}» في المصحف`,'empty');return;}
    list.innerHTML=results.map((r,i)=>{
      const l=ayahLabel(r.key);
      const text=String(r.text||'').replace(/\s*[\u06DD\u0660-\u0669]+\s*$/,'').trim();
      return `<button type="button" class="gc-search-item" data-i="${i}">
        <span class="gc-search-ref">${l.label}</span>
        <span class="gc-search-text">${text}</span>
      </button>`;
    }).join('');
    setStatus(`${ar(results.length)} نتيجة${results.length>=20?' (أول ٢٠)':''}`,'ok');
  }

  async function searchRemote(q){
    const enc=encodeURIComponent(q);
    try{
      const res=await fetch(`${API}?q=${enc}&size=20&page=1`,{headers:{Accept:'application/json'},cache:'no-store'});
      if(!res.ok)throw Error('HTTP '+res.status);
      const data=await res.json();
      const rows=(data?.search?.results||[]).map(r=>({key:r.verse_key,text:r.text}));
      if(rows.length)return rows;
    }catch(_){}
    const res2=await fetch(`https://api.alquran.cloud/v1/search/${enc}/all/quran-uthmani`);
    if(!res2.ok)throw Error('HTTP '+res2.status);
    const d2=await res2.json();
    return (d2?.data?.matches||[]).slice(0,20).map(m=>({key:`${m.surah?.number}:${m.numberInSurah}`,text:m.text}));
  }
  async function run(){
    const input=$('gcSearchInput'),q=String(input?.value||'').trim();
    if(clean(q).length<2){setStatus('اكتب كلمتين على الأقل للبحث في المصحف كله','warn');$('gcSearchList').innerHTML='';return;}
    const my=++request;lastQuery=q;
    setStatus('جارٍ البحث…','busy');$('gcSearchList').innerHTML='';
    try{
      const rows=await searchRemote(q);
      if(my!==request)return;
      lastResults=rows;
      render(rows,q);
    }catch(_){
      if(my!==request)return;
      $('gcSearchList').innerHTML='';
      setStatus('تعذّر البحث الآن — تحقّق من الاتصال ثم اضغط «ابحث» مرة أخرى.','fail');
    }
  }
  function openResult(i){
    const r=lastResults[i];if(!r)return;
    const l=ayahLabel(r.key);
    closeSheet();
    try{
      g.ImamGuardianTahfeez?.openCorrectionRange?.({surah:l.name,from:l.ay,to:l.ay,startAyah:l.ay,practiceMode:'listen'});
    }catch(_){}
  }
  function bind(){
    if(doc.documentElement.dataset.maqraa!=='1')return;
    $('gcSearchOpen')?.addEventListener('click',openSheet);
    $('gcSearchGo')?.addEventListener('click',run);
    $('gcSearchInput')?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();run();}});
    doc.querySelectorAll('[data-gc-search-close]').forEach(b=>b.addEventListener('click',closeSheet));
    $('gcSearchList')?.addEventListener('click',e=>{
      const b=e.target.closest('.gc-search-item');if(!b)return;
      openResult(Number(b.dataset.i));
    });
  }
  function boot(){bind();}
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
  g.ImamMaqraaSearch={open:openSheet,close:closeSheet,run};
})(globalThis);
