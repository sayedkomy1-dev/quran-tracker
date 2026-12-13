'use strict';
/* تحميل تلاوة الشيخ المختار للاستماع دون إنترنت.
   - المقاسات حقيقية: تُجمع من Content-Length لكل ملف آية، ولا يُعرض رقم قبل قياسه.
   - التنزيل يعمل داخل عامل الخدمة، فيكمل بعد إغلاق التبويب ويُستأنف من آخر ملف.
   - الذاكرة wlq-audio-v1 منفصلة عن ذاكرة التطبيق، فلا يمسحها تنظيف التخزين. */
(function offlineAudio(g){
  const D=g.document;
  const $=id=>D.getElementById(id);
  const AR='٠١٢٣٤٥٦٧٨٩';
  const ar=v=>String(v).replace(/[0-9]/g,x=>AR[Number(x)]);
  const SIZE_KEY=f=>'wlq:audio:size:'+f;
  let job=null,busy=false,measuring=false;

  const reciters=()=>Array.isArray(g.ImamQuranReciters?.list)?g.ImamQuranReciters.list:[];
  const ayahCount=n=>{const f=g.ImamGuardianTahfeez?.ayahCount;const v=f?f(n):0;return Number.isInteger(v)&&v>0?v:7;};
  const surahName=n=>{
    const sel=$('tahfeezSurah');
    if(sel){const o=[...sel.options].find(x=>Number(x.value)===n);if(o)return String(o.textContent||'').replace(/^\s*\d+\.\s*/,'').replace(/^سورة\s*/,'').trim();}
    return 'سورة '+n;
  };
  const url=(folder,s,a)=>`https://everyayah.com/data/${encodeURIComponent(folder)}/${String(s).padStart(3,'0')}${String(a).padStart(3,'0')}.mp3`;
  const mb=b=>ar((b/1048576).toFixed(b<10485760?1:0)).replace('.','٫');

  function swReady(){
    if(!('serviceWorker' in navigator))return Promise.reject(new Error('no-sw'));
    return navigator.serviceWorker.ready;
  }
  function ask(type,payload){
    return swReady().then(reg=>new Promise((resolve,reject)=>{
      const ch=new MessageChannel();
      const t=setTimeout(()=>reject(new Error('timeout')),8000);
      ch.port1.onmessage=e=>{clearTimeout(t);resolve(e.data);};
      reg.active.postMessage(Object.assign({type},payload), [ch.port2]);
    }));
  }

  /* قياس الحجم الحقيقي: نجمع Content-Length لكل آية، ولا نخزّن رقمًا مخترعًا */
  async function measure(folder,surahs,onStep){
    let bytes=0,files=0;
    const queue=surahs.slice();
    const workers=Array.from({length:6},async()=>{
      while(queue.length){
        const s=queue.shift();
        const n=ayahCount(s);
        for(let a=1;a<=n;a++){
          try{
            const r=await fetch(url(folder,s,a),{method:'HEAD',mode:'cors'});
            const len=Number(r.headers.get('content-length'))||0;
            if(r.ok&&len>0){bytes+=len;files++;}
          }catch(_){}
        }
        onStep&&onStep({surah:s,files,done:surahs.length-queue.length,total:surahs.length});
      }
    });
    await Promise.all(workers);
    return {bytes,files};
  }
  function cachedSize(folder){
    try{const raw=g.localStorage.getItem(SIZE_KEY(folder));return raw?JSON.parse(raw):null;}catch(_){return null;}
  }
  function saveSize(folder,data){try{g.localStorage.setItem(SIZE_KEY(folder),JSON.stringify(data));}catch(_){}}

  function el(tag,cls,text){const e=D.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
  function paint(){
    const box=$('gcOfflineState');if(!box)return;
    box.innerHTML='';
    const sh=current();
    if(!sh){box.append(el('p','gc-note','اختر الشيخ أولًا من بطاقة الشيخ.'));return;}
    box.append(el('p','gc-offline-who','الشيخ: '+(sh.name||'')+(sh.style?' — '+sh.style:'')));
    if(!job||job.status==='idle'){
      const known=cachedSize(sh.folder);
      const line=el('p','gc-note',known?`حجم المصحف كامل بصوت هذا الشيخ: ${mb(known.bytes)} ميغابايت (${ar(known.files)} ملفًا).`:'الحجم يُقاس من ملفات الشيخ الفعلية قبل البدء.');
      box.append(line);
      const b=el('button','gc-offline-all','تحميل المصحف كامل');
      b.type='button';b.addEventListener('click',()=>startAll(b));
      box.append(b);
      box.append(el('p','gc-note','أو نزّل سورة سورة من القائمة أدناه.'));
      return;
    }
    const pct=job.total?Math.min(100,Math.round(job.done/job.total*100)):0;
    const wrap=el('div','gc-offline-prog');
    const bar=el('div','gc-offline-bar');const fill=el('i','');fill.style.width=pct+'%';bar.append(fill);
    wrap.append(bar);
    const label=job.status==='done'?'تم التحميل':'جارٍ التحميل';
    wrap.append(el('span','gc-offline-pct',`${ar(pct)}٪ — ${label}${job.currentSurah?' · '+surahName(job.currentSurah):''}`));
    box.append(wrap);
    box.append(el('p','gc-note',`${ar(job.done)} من ${ar(job.total)} ملفًا · ${mb(job.bytes)} ميغابايت محفوظة على الجهاز`));
    if(job.error)box.append(el('p','gc-offline-err','توقّف التحميل: '+job.error+'. اضغط «أكمل» للمتابعة من حيث توقف.'));
    if(job.status==='paused'||job.status==='running'){
      const b=el('button','gc-offline-all',job.status==='running'?'جارٍ…':'أكمل التحميل');
      b.type='button';b.disabled=job.status==='running';
      b.addEventListener('click',()=>startAll(b));
      box.append(b);
    }
  }
  function current(){
    const id=g.ImamGuestChooser?.state?.sheikh;
    const list=reciters();
    return list.find(x=>x.id===id)||list[0]||null;
  }
  async function startAll(btn){
    const sh=current();if(!sh||busy)return;
    busy=true;if(btn)btn.disabled=true;
    try{
      const surahs=Array.from({length:114},(_,i)=>i+1);
      let size=cachedSize(sh.folder);
      if(!size){
        const note=$('gcOfflineState');
        const info=el('p','gc-note','جاري حساب الحجم من ملفات الشيخ…');
        note&&note.prepend(info);
        size=await measure(sh.folder,surahs,st=>{info.textContent=`جاري حساب الحجم… ${ar(st.done)} من ${ar(st.total)} سورة`;});
        saveSize(sh.folder,size);
        info.remove();
      }
      const est=navigator.storage&&navigator.storage.estimate?await navigator.storage.estimate():null;
      const free=est&&est.quota?est.quota-est.usage:0;
      if(est&&free<size.bytes*1.15){
        const box=$('gcOfflineState');
        box&&box.prepend(el('p','gc-offline-err',`المساحة لا تكفي: يحتاج ${mb(size.bytes)} ميغابايت والمتاح ${mb(free)} ميغابايت. نزّل سورة سورة بدلًا من المصحف كامل.`));
        return;
      }
      const counts={};surahs.forEach(n=>counts[n]=ayahCount(n));
      job=await ask('AUDIO_START',{reciter:sh.id,folder:sh.folder,surahs,ayahCounts:counts});
      job=job&&job.job?job.job:job;
      paint();
    }catch(err){
      const box=$('gcOfflineState');
      box&&box.prepend(el('p','gc-offline-err','تعذّر بدء التحميل. تحقّق من الاتصال وحاول مرة أخرى.'));
    }finally{busy=false;if(btn)btn.disabled=false;}
  }
  async function toggleSurah(n){
    const sh=current();if(!sh)return;
    const counts={};counts[n]=ayahCount(n);
    if(job&&job.doneSurahs&&job.doneSurahs[n]){
      await ask('AUDIO_DELETE',{reciter:sh.id,surah:n});
    }else{
      await ask('AUDIO_START',{reciter:sh.id,folder:sh.folder,surahs:[n],ayahCounts:counts});
    }
    await refresh();
  }
  async function refresh(){
    const sh=current();
    paint();paintSheetList();
    if(!sh)return;
    try{job=await ask('AUDIO_STATUS',{reciter:sh.id});}catch(_){job=null;}
    paint();paintSurahRows();paintSheetList();
  }
  function paintSurahRows(){
    const box=$('gcSurahs');if(!box)return;
    box.querySelectorAll('.gc-surah').forEach(row=>{
      const n=Number(row.dataset.surah||0);
      const done=!!(job&&job.doneSurahs&&job.doneSurahs[n]);
      row.classList.toggle('saved',done);
      row.setAttribute('aria-label',(row.getAttribute('aria-label')||'')+(done?' — محفوظة على الجهاز':''));
    });
  }
  /* قائمة التنزيل سورة سورة داخل اللوحة، فلا يزدحم اسم السورة بزر في الشبكة */
  function paintSheetList(){
    const box=$('gcOfflineList');if(!box)return;
    box.innerHTML='';
    for(let n=1;n<=114;n++){
      const row=el('div','gc-dlrow');
      const done=!!(job&&job.doneSurahs&&job.doneSurahs[n]);
      const size=job&&job.surahBytes&&job.surahBytes[n];
      row.append(el('b','',surahName(n)));
      const b=el('button','gc-dl'+(done?' on':''),done?'محفوظة ✓'+(size?' · '+mb(size)+' م.ب':''):'تنزيل');
      b.type='button';
      b.setAttribute('aria-label',done?`حذف تنزيل ${surahName(n)}`:`تنزيل ${surahName(n)}`);
      b.addEventListener('click',()=>toggleSurah(n));
      row.append(b);
      box.append(row);
    }
  }
  function badge(){
    const reader=$('guardianTahfeez');if(!reader)return;
    const open=!reader.hasAttribute('hidden');
    const sel=$('tahfeezSurah');
    const n=sel?Number(sel.value):0;
    let b=$('gcReaderSaved');
    if(!open||!n||!job||!job.doneSurahs||!job.doneSurahs[n]){if(b)b.remove();return;}
    if(!b){
      b=el('span','gc-reader-saved','محفوظة على الجهاز');
      b.id='gcReaderSaved';
      const bar=reader.querySelector('.tahfeez-topbar');
      (bar||reader).append(b);
    }
  }

  navigator.serviceWorker&&navigator.serviceWorker.addEventListener('message',e=>{
    const d=e.data;if(!d||d.type!=='AUDIO_PROGRESS')return;
    if(job&&d.reciter&&job.reciter&&d.reciter!==job.reciter)return;
    job=Object.assign({},job||{},d);
    paint();paintSurahRows();paintSheetList();badge();
    if(d.status==='done'||d.surahDone||d.deletedSurah)refresh();
  });

  function boot(){
    const open=$('gcOffline');
    if(open)open.addEventListener('click',async()=>{const s=$('gcSheetOffline');if(s){if(g.ImamGuestChooser?.sheet)g.ImamGuestChooser.sheet('gcSheetOffline');else s.classList.add('open');await refresh();}});
    refresh();
    g.setInterval(()=>{if(D.visibilityState==='visible')badge();},1200);
  }
  if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
  g.ImamOfflineAudio={refresh,startAll,toggleSurah,measure,paintSurahRows,paintSheetList,get job(){return job;}};
})(globalThis);
