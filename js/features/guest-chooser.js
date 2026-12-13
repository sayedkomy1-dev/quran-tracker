'use strict';
/* أكاديمية الإمام — المقرأة الحرة: اختيار بثلاث خطوات (gp-chooser1)
   لا حساب ولا تسجيل: كل شيء يُحفظ على هذا الجهاز فقط.
   البطاقات الثلاث تحدد الشيخ والسورة والآيات، ثم زرّان كبيران: استمع واحفظ.
   كل الإعدادات (السرعة، التكرار، الطريقة، حجم الخط، الوضع الليلي) داخل «خيارات». */
(function guestChooser(g){
  const $=id=>g.document.getElementById(id);
  const D='٠١٢٣٤٥٦٧٨٩';
  const ar=v=>String(v).replace(/[0-9]/g,x=>D[Number(x)]);
  const PREF='wlq:guest:chooser:v1';
  const FONT_KEY='wlq:guest:font:v1';
  const state={sheikh:'',surah:1,from:1,to:7,mode:'listen',font:'m',openSheet:null};
  let audio=null,previewTimer=null,previewBtn=null;

  function store(){try{g.localStorage.setItem(PREF,JSON.stringify({sheikh:state.sheikh,surah:state.surah,from:state.from,to:state.to,mode:state.mode}));}catch(_){}}
  function loadPrefs(){
    let p=null;try{p=JSON.parse(g.localStorage.getItem(PREF)||'null');}catch(_){}
    if(p&&typeof p==='object'){
      if(Number.isInteger(p.surah)&&p.surah>=1&&p.surah<=114)state.surah=p.surah;
      if(Number.isInteger(p.from)&&p.from>=1)state.from=p.from;
      if(Number.isInteger(p.to)&&p.to>=state.from)state.to=p.to;
      if(typeof p.sheikh==='string')state.sheikh=p.sheikh;
      if(['listen','tutor','stabilize','test'].includes(p.mode))state.mode=p.mode;
    }
  }
  const reciters=()=>Array.isArray(g.ImamQuranReciters?.list)?g.ImamQuranReciters.list:[];
  const sheikh=()=>reciters().find(x=>x.id===state.sheikh)||reciters()[0]||{id:'',folder:'Alafasy_128kbps',name:'الشيخ مشاري راشد العفاسي',style:'مرتّل',label:'الشيخ مشاري راشد العفاسي — مرتّل'};
  /* اسم واحد لكل قارئ: الأساليب (مرتّل/معلّم/مجود) تُعرض داخل سطره فقط عندما يكون له أكثر من أسلوب */
  const baseName=r=>String(r.name||r.label||'').split('—')[0].trim();
  function sheikhGroups(){
    const map=new Map();
    reciters().forEach(r=>{
      const k=baseName(r);
      if(!map.has(k))map.set(k,{name:k,items:[]});
      map.get(k).items.push(r);
    });
    return [...map.values()];
  }
  const groupOf=r=>sheikhGroups().find(x=>x.items.some(i=>i.id===r.id))||{name:baseName(r),items:[r]};
  function surahs(){
    const sel=$('tahfeezSurah');if(!sel)return [];
    return [...sel.options].map(o=>({n:Number(o.value),name:String(o.textContent||'').replace(/^\s*\d+\.\s*/,'').replace(/^سورة\s*/,'').trim()})).filter(x=>x.n>=1&&x.n<=114);
  }
  function surahName(n){const s=surahs().find(x=>x.n===n);return s?s.name:'';}
  function ayahCount(n){const f=g.ImamGuardianTahfeez?.ayahCount;const v=f?f(n):0;return Number.isInteger(v)&&v>0?v:7;}
  function clampRange(){
    const max=ayahCount(state.surah);
    state.from=Math.min(Math.max(1,state.from),max);
    state.to=Math.min(Math.max(state.from,state.to),max);
  }
  function norm(t){
    return String(t||'').replace(/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g,'')
      .replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim();
  }

  /* ── البطاقات الثلاث ── */
  function paintCards(){
    clampRange();
    const sh=sheikh();
    if($('gcSheikhName'))$('gcSheikhName').textContent=sh.name||'اختر الشيخ';
    if($('gcSheikhStyle'))$('gcSheikhStyle').textContent=groupOf(sh).items.length>1?(sh.style||''):'';
    if($('gcSurahName'))$('gcSurahName').textContent='سورة '+(surahName(state.surah)||'—');
    if($('gcSurahMeta'))$('gcSurahMeta').textContent=ar(ayahCount(state.surah))+' آية';
    if($('gcAyahRange'))$('gcAyahRange').textContent=state.from===1&&state.to===ayahCount(state.surah)
      ? 'السورة كاملة ('+ar(ayahCount(state.surah))+' آية)'
      : 'الآيات '+ar(state.from)+'–'+ar(state.to);
    const full=state.from===1&&state.to===ayahCount(state.surah);
    if($('gcAyahMeta'))$('gcAyahMeta').textContent=full?'':'من أصل '+ar(ayahCount(state.surah))+' آية';
  }

  /* ── الأوراق ── */
  function sheet(id){
    g.document.querySelectorAll('.gc-sheet').forEach(s=>s.classList.toggle('open',s.id===id));
    state.openSheet=id;
    if(id)setTimeout(()=>{const f=g.document.querySelector('#'+id+' input,#'+id+' button');f&&f.focus&&f.focus();},60);
  }
  function closeSheet(){sheet(null);stopPreview();}
  function bindSheetChrome(){
    g.document.querySelectorAll('.gc-sheet').forEach(s=>{
      s.querySelector('.gc-sheet-back')?.addEventListener('click',closeSheet);
      s.querySelectorAll('[data-gc-close]').forEach(b=>b.addEventListener('click',closeSheet));
    });
    g.document.addEventListener('keydown',e=>{if(e.key==='Escape'&&state.openSheet)closeSheet();});
  }

  /* ── الشيخ + معاينة ٣ ثوانٍ ── */
  function stopPreview(){
    clearTimeout(previewTimer);
    if(audio){try{audio.pause();}catch(_){}}
    if(previewBtn){previewBtn.classList.remove('playing');previewBtn.textContent='اسمع';previewBtn=null;}
  }
  function preview(rec,btn){
    stopPreview();
    if(!audio){audio=new Audio();audio.preload='none';}
    audio.src=`https://everyayah.com/data/${encodeURIComponent(rec.folder)}/001001.mp3`;
    previewBtn=btn;btn.classList.add('playing');btn.textContent='يقرأ…';
    const done=()=>{clearTimeout(previewTimer);if(previewBtn===btn){btn.classList.remove('playing');btn.textContent='اسمع';previewBtn=null;}try{audio.pause();}catch(_){}};
    audio.onended=done;audio.onerror=done;
    const p=audio.play();
    if(p&&p.catch)p.catch(done);
    previewTimer=setTimeout(done,3200);
  }
  function paintSheikhs(){
    const box=$('gcSheikhList');if(!box)return;
    box.innerHTML='';
    sheikhGroups().forEach(gr=>{
      const picked=gr.items.find(x=>x.id===state.sheikh)||null;
      const row=g.document.createElement('div');
      row.className='gc-sheikh'+(picked?' picked':'');
      row.innerHTML='<div class="gc-sheikh-main"><button type="button" class="gc-sheikh-name"><b></b></button>'+
        (gr.items.length>1?'<div class="gc-styles"></div>':'')+
        '</div><button type="button" class="gc-preview">اسمع</button>';
      row.querySelector('b').textContent=gr.name;
      if(gr.items.length>1){
        const st=row.querySelector('.gc-styles');
        const used=[];
        gr.items.forEach(it=>{
          const c=g.document.createElement('button');
          c.type='button';c.className='gc-style'+(it.id===state.sheikh?' on':'');
          let lab=it.style||'مرتّل';
          if(used.includes(lab))lab='نسخة أخرى';
          used.push(lab);
          c.textContent=lab;
          c.addEventListener('click',e=>{e.stopPropagation();state.sheikh=it.id;store();paintCards();paintSheikhs();});
          st.append(c);
        });
      }
      row.querySelector('.gc-sheikh-name').addEventListener('click',()=>{
        state.sheikh=(picked||gr.items[0]).id;store();paintCards();paintSheikhs();closeSheet();
      });
      row.querySelector('.gc-preview').addEventListener('click',e=>{e.stopPropagation();preview(picked||gr.items[0],e.currentTarget);});
      box.append(row);
    });
  }

  /* ── السور ── */
  function paintSurahs(filter){
    const box=$('gcSurahs');if(!box)return;
    const q=norm(filter||'');
    const list=surahs().filter(s=>!q||norm(s.name).includes(q)||String(s.n)===q||ar(s.n)===q);
    box.innerHTML='';
    if(!list.length){box.innerHTML='<p class="gc-note">لا توجد سورة بهذا الاسم. جرّب كتابة أول حروفها.</p>';return;}
    list.forEach(s=>{
      const b=g.document.createElement('button');
      b.type='button';b.className='gc-surah'+(s.n===state.surah?' picked':'');
      b.innerHTML='<i></i><span></span>';b.dataset.surah=String(s.n);
      b.querySelector('i').textContent=ar(s.n);
      b.querySelector('span').textContent='سورة '+s.name;
      b.addEventListener('click',()=>{state.surah=s.n;state.from=1;state.to=ayahCount(s.n);store();paintCards();paintSurahs($('gcSurahSearch')?.value||'');paintAyahs();closeSheet();});
      box.append(b);
    });
    try{g.ImamOfflineAudio&&g.ImamOfflineAudio.paintSurahRows&&g.ImamOfflineAudio.paintSurahRows();}catch(_){}
  }

  /* ── الآيات ── */
  function paintAyahs(){
    const box=$('gcAyahs');if(!box)return;
    const max=ayahCount(state.surah);
    const last=(()=>{try{return g.GuestTahfeez?.read?.().last||null;}catch(_){return null;}})();
    const stopped=last&&Number(last.chapter)===state.surah?Number(last.ayah):0;
    if($('gcAyahFrom'))$('gcAyahFrom').textContent=ar(state.from);
    if($('gcAyahTo'))$('gcAyahTo').textContent=ar(state.to);
    if($('gcAyahTotal'))$('gcAyahTotal').textContent=ar(max);
    box.innerHTML='';
    for(let a=1;a<=max;a++){
      const b=g.document.createElement('button');
      b.type='button';b.className='gc-ayah';
      if(a>=state.from&&a<=state.to)b.classList.add('inrange');
      if(a===state.from||a===state.to)b.classList.add('edge');
      if(a===stopped)b.classList.add('stopped');
      b.textContent=ar(a);
      if(a===stopped)b.setAttribute('aria-label','توقفت عند الآية '+ar(a));
      b.addEventListener('click',()=>{
        if(state.from===state.to&&state.from===a){state.to=a;}
        else if(a<state.from||state.from!==state.to){state.from=a;state.to=a;}
        else state.to=a;
        if(state.to<state.from){const t=state.from;state.from=state.to;state.to=t;}
        store();paintCards();paintAyahs();
      });
      box.append(b);
    }
  }

  /* ── فتح القارئ على الاختيار ── */
  function openRange(mode){
    clampRange();
    const name=surahName(state.surah);
    if(!name)return;
    state.mode=mode;store();
    if(mode!=='hifz'){try{g.MaqraaHifz?.exit();}catch(_){}}
    const tutor=$('tahfeezTutor');
    if(tutor){const want=mode==='tutor';if(tutor.checked!==want){tutor.checked=want;tutor.dispatchEvent(new Event('change',{bubbles:true}));}}
    const api=g.ImamGuardianTahfeez;
    if(api?.openCorrectionRange){
      api.openCorrectionRange({surah:name,from:state.from,to:state.to,startAyah:state.from,practiceMode:mode});
      // «استمع» يعني أن يسمع الآن: نبدأ التشغيل فورًا بدل أن يبحث عن زر التشغيل داخل القارئ.
      if(mode==='listen')g.setTimeout(()=>{
        const a=g.document.getElementById('tahfeezAudio');
        if(a&&a.paused){try{g.tahfeezPlayPause?.();}catch(_){}}
      },300);
      if(mode==='hifz')g.setTimeout(()=>{try{g.MaqraaHifz?.enter();}catch(_){}},420);
      return;
    }
    if(api?.open)api.open();
  }

  /* ── كمّل من حيث وقفت ── */
  function paintContinue(){
    const card=$('gcContinue');if(!card)return;
    let last=null;try{last=g.GuestTahfeez?.read?.().last||null;}catch(_){}
    if(!last||!Number(last.chapter)){card.hidden=true;return;}
    card.hidden=false;
    const name=surahName(Number(last.chapter))||('رقم '+ar(last.chapter));
    if($('gcContinueText'))$('gcContinueText').textContent='سورة '+name+' — الآية '+ar(Number(last.ayah)||1);
    if($('gcContinueSub'))$('gcContinueSub').textContent=last.practiceMode==='tutor'?'آخر جلسة كانت تلقينًا':'آخر جلسة كانت استماعًا';
  }
  function resume(){
    let last=null;try{last=g.GuestTahfeez?.read?.().last||null;}catch(_){}
    if(!last)return;
    g.ImamGuardianTahfeez?.restoreGuestLast?.(last);
    g.openGuardianTahfeez?.({deferText:true});
    g.setTimeout(()=>g.tahfeezResumeLast?.(),80);
  }

  /* ── حجم خط المصحف بضغطة واحدة (الوضع الليلي يديره guest-palette على زر #guestThemeToggle) ── */
  const FONTS=['s','m','l','xl'];
  function paintFont(){
    const b=$('gcFont');if(b)b.textContent=state.font==='s'?'أ+':state.font==='m'?'أ++':state.font==='l'?'أ+++':'أ++++';
    g.document.documentElement.dataset.gcFont=state.font;
  }
  function cycleFont(){
    const i=FONTS.indexOf(state.font);
    state.font=FONTS[(i+1)%FONTS.length];
    try{g.localStorage.setItem(FONT_KEY,state.font);}catch(_){}
    paintFont();
  }

  /* ── خيارات ── */
  function paintOptions(){
    g.document.querySelectorAll('[data-gc-mode]').forEach(b=>b.classList.toggle('on',b.dataset.gcMode===state.mode));
    const sp=$('tahfeezSpeed'),rp=$('tahfeezRepeat');
    if(sp&&$('gcSpeed'))$('gcSpeed').value=sp.value;
    if(rp&&$('gcRepeat'))$('gcRepeat').value=rp.value;
    g.document.querySelectorAll('[data-gc-font]').forEach(x=>x.classList.toggle('on',x.dataset.gcFont===state.font));
    const nt=$('gcOptNight');if(nt)nt.setAttribute('aria-checked',String(g.document.documentElement.getAttribute('data-portal-theme')==='dark'));
  }
  function bindOptions(){
    g.document.querySelectorAll('[data-gc-mode]').forEach(b=>b.addEventListener('click',()=>{state.mode=b.dataset.gcMode;store();paintOptions();}));
    $('gcSpeed')?.addEventListener('change',e=>{const sp=$('tahfeezSpeed');if(sp){sp.value=e.target.value;sp.dispatchEvent(new Event('change',{bubbles:true}));}});
    g.document.querySelectorAll('[data-gc-font]').forEach(b=>b.addEventListener('click',()=>{
      state.font=b.dataset.gcFont;try{g.localStorage.setItem(FONT_KEY,state.font);}catch(_){}
      g.document.querySelectorAll('[data-gc-font]').forEach(x=>x.classList.toggle('on',x===b));
      paintFont();
    }));
    $('gcOptNight')?.addEventListener('click',()=>{const t=$('guestThemeToggle');if(t)t.click();paintOptions();});
    $('gcRepeat')?.addEventListener('change',e=>{const rp=$('tahfeezRepeat');if(rp){rp.value=e.target.value;rp.dispatchEvent(new Event('change',{bubbles:true}));}});
  }

  /* ── سمّعها لحد ── */
  function share(){
    clampRange();
    const name=surahName(state.surah)||'';
    const range=state.from===1&&state.to===ayahCount(state.surah)?'السورة كاملة':`الآيات ${state.from}–${state.to}`;
    const link='https://welivequran.online/maqraa.html';
    const text=`السلام عليكم 🌿\nتسميع من مقرأة الإمام\nسورة ${name} — ${range}\nالشيخ ${sheikh().name||''}\n${link}\nبلا حساب ولا تسجيل: يفتح ويستمع ويحفظ.`;
    const url='https://wa.me/?text='+encodeURIComponent(text);
    try{g.open(url,'_blank','noopener');}catch(_){g.location.href=url;}
  }

  /* ── الاتصال ── */
  function paintNet(){
    const box=$('gcOffline');if(!box)return;
    const off=g.navigator.onLine===false;
    box.hidden=!off;
    if(off)box.textContent='لا يوجد اتصال بالإنترنت الآن. ما نزّلته على هذا الجهاز يعمل، وما لم يُنزَّل يحتاج اتصالًا. جرّب مرة أخرى بعد رجوع الشبكة.';
  }

  function init(){
    loadPrefs();
    try{const f=g.localStorage.getItem(FONT_KEY);if(FONTS.includes(f))state.font=f;}catch(_){}
    state.sheikh=state.sheikh||sheikh().id;
    bindSheetChrome();
    bindOptions();
    $('gcPickSheikh')?.addEventListener('click',()=>{paintSheikhs();sheet('gcSheetSheikh');});
    $('gcPickSurah')?.addEventListener('click',()=>{paintSurahs($('gcSurahSearch')?.value||'');sheet('gcSheetSurah');});
    $('gcPickAyah')?.addEventListener('click',()=>{paintAyahs();sheet('gcSheetAyah');});
    $('gcSurahSearch')?.addEventListener('input',e=>paintSurahs(e.target.value));
    $('gcWholeSurah')?.addEventListener('click',()=>{state.from=1;state.to=ayahCount(state.surah);store();paintCards();paintAyahs();});
    $('gcAyahDone')?.addEventListener('click',closeSheet);
    $('gcListen')?.addEventListener('click',()=>openRange('listen'));
    $('gcMemorize')?.addEventListener('click',()=>openRange('hifz'));
    $('gcOptions')?.addEventListener('click',()=>{paintOptions();sheet('gcSheetOptions');});
    $('gcShare')?.addEventListener('click',share);
    $('gcFont')?.addEventListener('click',cycleFont);
  /* تكرار الآية والوقفة بين التكرارات — يُضبطان داخل «خيارات» ويعملان داخل القارئ */
  function paintRepeat(){
    let rep='1',pause='4';
    try{rep=JSON.parse(g.localStorage.getItem('wlq:guest:repeat:v1')||'{}').rep||'1';pause=JSON.parse(g.localStorage.getItem('wlq:guest:repeat:v1')||'{}').pause||'4';}catch(_){}
    g.document.querySelectorAll('#gcAyahRepeat [data-rep]').forEach(b=>b.classList.toggle('on',b.dataset.rep===rep));
    g.document.querySelectorAll('#gcAyahPause [data-pause]').forEach(b=>b.classList.toggle('on',b.dataset.pause===pause));
    const r=$('tahfeezAyahRepeat'),p=$('tahfeezAyahPause');
    if(r)r.value=rep;if(p)p.value=pause;
    try{g.localStorage.setItem('wlq:guest:repeat:v1',JSON.stringify({rep,pause}));}catch(_){}
  }
  g.document.querySelectorAll('#gcAyahRepeat [data-rep]').forEach(b=>b.addEventListener('click',()=>{
    const cur=JSON.parse(g.localStorage.getItem('wlq:guest:repeat:v1')||'{}');
    g.localStorage.setItem('wlq:guest:repeat:v1',JSON.stringify({rep:b.dataset.rep,pause:cur.pause||'4'}));paintRepeat();
  }));
  g.document.querySelectorAll('#gcAyahPause [data-pause]').forEach(b=>b.addEventListener('click',()=>{
    const cur=JSON.parse(g.localStorage.getItem('wlq:guest:repeat:v1')||'{}');
    g.localStorage.setItem('wlq:guest:repeat:v1',JSON.stringify({rep:cur.rep||'1',pause:b.dataset.pause}));paintRepeat();
  }));
  paintRepeat();
    $('gcContinueBtn')?.addEventListener('click',resume);
    g.addEventListener('online',paintNet);g.addEventListener('offline',paintNet);
  /* شريط إيقاف واحد أثناء التشغيل داخل القارئ */
  const stopBar=$('gcStopBar');
  if(stopBar)stopBar.addEventListener('click',()=>{try{g.tahfeezStop?.();}catch(_){}stopBar.classList.remove('on');});
  g.setInterval(()=>{
    if(!stopBar)return;
    const reader=$('guardianTahfeez');
    const a=$('tahfeezAudio');
    const st=($('tahfeezPlaybackState')||{}).textContent||'';
    const idle=st==='جاهز'||st==='اكتمل التشغيل'||st==='';
    const on=reader&&!reader.hasAttribute('hidden')&&a&&a.src&&!idle;
    stopBar.classList.toggle('on',!!on);
  },700);
    g.addEventListener('wlq:guest-position',()=>{paintContinue();paintAyahs();});
    paintCards();paintFont();paintNet();paintContinue();
  }

  function boot(){
    // انتظر حتى يملأ محرّك التحفيظ قائمة السور ثم ارسم
    let tries=0;
    const ready=()=>{
      if(surahs().length>=114){init();return;}
      if(++tries>40){init();return;}
      g.setTimeout(ready,100);
    };
    ready();
  }
  if(g.document.readyState==='loading')g.document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
  g.ImamGuestChooser={get state(){return state;},sheet,closeSheet,paintSurahs,reciters,surahName,ayahCount};
})(globalThis);
