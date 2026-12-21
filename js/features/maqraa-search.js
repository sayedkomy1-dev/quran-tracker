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
  let lastResults=[],request=0,controller=null;
  function cancel(){request++;controller?.abort();controller=null;lastResults=[];}

  function setStatus(text,kind){
    const el=$('gcSearchStatus');if(!el)return;
    el.textContent=text||'';
    el.dataset.kind=kind||'';
    el.hidden=!text;
  }
  function closeSheet(restoreFocus=true){
    cancel();setStatus('','');$('gcSearchList').replaceChildren();
    const s=$('gcSheetSearch');if(!s)return;
    s.classList.remove('open');s.setAttribute('aria-hidden','true');
    if(restoreFocus!==false)$('gcSearchOpen')?.focus();
  }
  function openSheet(){
    const s=$('gcSheetSearch');if(!s)return;
    s.classList.add('open');s.setAttribute('aria-hidden','false');
    g.setTimeout(()=>{if(s.classList.contains('open'))$('gcSearchInput')?.focus();},60);
  }
  function ayahLabel(key){
    const [ch,ay]=String(key||'').split(':').map(Number);
    const name=surahName(ch)||('رقم '+ar(ch));
    return {ch,ay,name,label:`سورة ${name} — الآية ${ar(ay)}`};
  }
  function render(results,query){
    const list=$('gcSearchList');if(!list)return;
    if(!results.length){list.replaceChildren();setStatus(`لا نتائج لكلمة «${query}» في المصحف`,'empty');return;}
    list.replaceChildren(...results.map((r,i)=>{
      const l=ayahLabel(r.key);
      const button=doc.createElement('button');button.type='button';button.className='gc-search-item';button.dataset.i=String(i);
      const ref=doc.createElement('span');ref.className='gc-search-ref';ref.textContent=l.label;
      const text=doc.createElement('span');text.className='gc-search-text';text.textContent=String(r.text).replace(/<\/?em>/gi,'').replace(/\s*[\u06DD\u0660-\u0669]+\s*$/,'').trim();
      button.append(ref,text);return button;
    }));
    setStatus(`${ar(results.length)} نتيجة${results.length>=20?' (أول ٢٠)':''}`,'ok');
  }

  function validRows(rows){
    if(!Array.isArray(rows))throw Error('INVALID_RESULTS');
    const seen=new Set();
    return rows.filter(r=>{
      if(!/^([1-9]\d{0,2}):([1-9]\d{0,2})$/.test(String(r.key)))return false;
      const {ch,ay}=ayahLabel(r.key),max=g.ImamGuardianTahfeez?.ayahCount?.(ch);
      if(ch>114||!Number.isInteger(max)||ay>max||typeof r.text!=='string'||!r.text.trim()||seen.has(r.key))return false;
      seen.add(r.key);return true;
    }).slice(0,20);
  }
  async function searchRemote(q,signal){
    const enc=encodeURIComponent(q);let confirmedEmpty=false;
    try{
      const res=await fetch(`${API}?q=${enc}&size=20&page=1`,{headers:{Accept:'application/json'},cache:'no-store',signal});
      if(!res.ok)throw Error('HTTP '+res.status);
      const data=await res.json(),raw=data?.search?.results;
      if(!Array.isArray(raw))throw Error('INVALID_RESULTS');
      const rows=validRows(raw.map(r=>({key:r.verse_key,text:r.text})));
      if(rows.length)return rows;
      confirmedEmpty=raw.length===0;
    }catch(err){if(signal.aborted)throw err;}
    try{
      const res2=await fetch(`https://api.alquran.cloud/v1/search/${enc}/all/quran-uthmani`,{cache:'no-store',signal});
      if(!res2.ok)throw Error('HTTP '+res2.status);
      const d2=await res2.json(),raw=d2?.data?.matches;
      if(!Array.isArray(raw))throw Error('INVALID_RESULTS');
      const rows=validRows(raw.map(m=>({key:`${m.surah?.number}:${m.numberInSurah}`,text:m.text})));
      if(raw.length&&!rows.length)throw Error('INVALID_RESULTS');
      return rows;
    }catch(err){if(confirmedEmpty&&!signal.aborted)return [];throw err;}
  }
  async function run(){
    cancel();const input=$('gcSearchInput'),q=String(input?.value||'').trim();
    $('gcSearchList').replaceChildren();
    if(clean(q).length<2){setStatus('اكتب حرفين على الأقل للبحث في المصحف كله','warn');return;}
    if(g.navigator?.onLine===false){setStatus('لا يوجد اتصال بالإنترنت. أعد المحاولة عند عودة الاتصال.','fail');return;}
    const my=request,c=controller=new AbortController();let timer;
    setStatus('جارٍ البحث…','busy');
    try{
      const timeout=new Promise((_,reject)=>{timer=g.setTimeout(()=>{reject(Error('TIMEOUT'));c.abort();},12000);});
      const rows=await Promise.race([searchRemote(q,c.signal),timeout]);
      if(my!==request)return;
      lastResults=rows;render(rows,q);
    }catch(_){
      if(my!==request)return;
      $('gcSearchList').replaceChildren();
      setStatus('تعذّر البحث الآن — تحقّق من الاتصال ثم اضغط «ابحث» مرة أخرى.','fail');
    }finally{g.clearTimeout(timer);if(controller===c)controller=null;}
  }
  function openResult(i){
    const r=lastResults[i];if(!r)return;
    const l=ayahLabel(r.key),name=surahName(l.ch);
    if(!name||!g.ImamGuardianTahfeez?.openCorrectionRange){setStatus('تعذّر فتح الآية الآن. حاول مرة أخرى.','fail');return;}
    closeSheet(false);
    try{
      g.ImamGuardianTahfeez?.openCorrectionRange?.({surah:name,from:l.ay,to:l.ay,startAyah:l.ay,practiceMode:'listen'});
    }catch(_){}
  }
  function bind(){
    if(doc.documentElement.dataset.maqraa!=='1')return;
    $('gcSearchOpen')?.addEventListener('click',openSheet);
    $('gcSearchGo')?.addEventListener('click',run);
    $('gcSearchInput')?.addEventListener('input',()=>{cancel();$('gcSearchList').replaceChildren();setStatus('','');});
    $('gcSheetSearch')?.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeSheet();}});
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
