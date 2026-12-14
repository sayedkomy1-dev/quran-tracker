'use strict';
/* المخارج — الصوت والتدريب (mak1)
   يضيف إلى أطلس المخارج في academy-learning.html زر «اسمع» يشغّل آية مثال الحرف من everyayah
   بنفس سجل القراء الذي يستخدمه القارئ، ويعرض المثال والحرف مبرزًا، ثم «اسمع وأعد».
   لا يسجّل صوتًا، ولا يقيس تلاوة، ولا يكتب على أي طالب أو خطة حفظ. */
(function makharijAudio(g){
  const doc=g.document;
  const $=id=>doc.getElementById(id);
  const DATA_URL='data/academy-learning-materials.json';
  const NAMES=('الفاتحة|البقرة|آل عمران|النساء|المائدة|الأنعام|الأعراف|الأنفال|التوبة|يونس|هود|يوسف|الرعد|إبراهيم|الحجر|النحل|الإسراء|الكهف|مريم|طه|الأنبياء|الحج|المؤمنون|النور|الفرقان|الشعراء|النمل|القصص|العنكبوت|الروم|لقمان|السجدة|الأحزاب|سبأ|فاطر|يس|الصافات|ص|الزمر|غافر|فصلت|الشورى|الزخرف|الدخان|الجاثية|الأحقاف|محمد|الفتح|الحجرات|ق|الذاريات|الطور|النجم|القمر|الرحمن|الواقعة|الحديد|المجادلة|الحشر|الممتحنة|الصف|الجمعة|المنافقون|التغابن|الطلاق|التحريم|الملك|القلم|الحاقة|المعارج|نوح|الجن|المزمل|المدثر|القيامة|الإنسان|المرسلات|النبأ|النازعات|عبس|التكوير|الانفطار|المطففين|الانشقاق|البروج|الطارق|الأعلى|الغاشية|الفجر|البلد|الشمس|الليل|الضحى|الشرح|التين|العلق|القدر|البينة|الزلزلة|العاديات|القارعة|التكاثر|العصر|الهمزة|الفيل|قريش|الماعون|الكوثر|الكافرون|النصر|المسد|الإخلاص|الفلق|الناس').split('|');
  const AR_DIGITS='٠١٢٣٤٥٦٧٨٩';
  const ar=n=>String(n).replace(/[0-9]/g,d=>AR_DIGITS[Number(d)]);
  const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

  const state={letters:new Map(),ready:false,audio:null,key:null,replayed:new Set()};

  function reciter(){
    const R=g.ImamQuranReciters;
    if(R&&R.byId&&R.byId[R.defaultId])return R.byId[R.defaultId];
    return {folder:'Alafasy_128kbps',name:'الشيخ مشاري راشد العفاسي'};
  }
  function audioUrl(chapter,ayah,folder){
    const f=folder||reciter().folder;
    return 'https://everyayah.com/data/'+encodeURIComponent(f)+'/'+String(chapter).padStart(3,'0')+String(ayah).padStart(3,'0')+'.mp3';
  }
  function ayahLabel(chapter,ayah){
    const name=NAMES[chapter-1]||('سورة '+ar(chapter));
    return name+'، الآية '+ar(ayah);
  }
  function highlight(text,letter){
    const raw=String(text??''),ch=String(letter??'');
    if(!ch)return esc(raw);
    const safe=ch.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const re=new RegExp('('+safe+'[\\u064B-\\u0652\\u0670\\u06D6-\\u06ED]*)','g');
    return esc(raw).replace(re,'<mark class="mak-hl">$1</mark>');
  }

  function style(){
    if($('mak-style'))return;
    const s=doc.createElement('style');s.id='mak-style';
    s.textContent=`
.mak-prov{border:1px solid #e8b96a;background:#fff4dd;color:#6d4b12;border-radius:12px;padding:11px 14px;font-size:12.5px;font-weight:700;line-height:1.8;margin:0 0 16px}
.mak-audio{margin-top:10px;border-top:1px dashed #dbe6dd;padding-top:9px}
.mak-row{display:flex;gap:7px;flex-wrap:wrap;align-items:center}
.mak-btn{border:1px solid #cfd8d2;background:#fff;border-radius:11px;padding:7px 11px;font:inherit;font-size:12px;font-weight:800;color:#145a3a;cursor:pointer}
.mak-btn[data-playing="1"]{background:#145a3a;color:#fff;border-color:#145a3a}
.mak-btn[disabled]{opacity:.45;cursor:default}
.mak-src{font-size:11px;color:#617468}
.mak-word{display:block;margin-top:8px;font-size:17px;line-height:2.1;font-family:'Traditional Arabic',Tahoma,serif;color:#145a3a}
.mak-hl{background:#ffe9a8;color:#6d4b12;border-radius:4px;padding:0 1px}
.mak-note{font-size:11px;color:#617468;margin:7px 0 0}
`;
    (doc.head||doc.documentElement).appendChild(s);
  }

  async function loadData(){
    if(state.ready)return;
    const res=await fetch(DATA_URL,{cache:'force-cache'});
    if(!res.ok)throw new Error('HTTP '+res.status);
    const json=await res.json();
    (json.letters||[]).forEach(l=>{if(!l||!l.letter)return;const k=String(l.letter).replace(/\u0640/g,'');state.letters.set(k,l);const first=k.charAt(0);if(first&&!state.letters.has(first))state.letters.set(first,l);});
    state.ready=true;
  }

  function stop(){
    if(state.audio){try{state.audio.pause();}catch(_){}}
    state.key=null;
    document.querySelectorAll('.mak-btn[data-playing="1"]').forEach(b=>{b.dataset.playing='0';b.textContent='🔊 اسمع';});
  }
  function play(chapter,ayah,btn){
    const key=chapter+':'+ayah;
    if(state.audio&&state.key===key&&!state.audio.paused){stop();return;}
    stop();
    if(!state.audio)state.audio=new (g.Audio||Audio)();
    const a=state.audio;
    a.src=audioUrl(chapter,ayah);
    state.key=key;
    btn.dataset.playing='1';btn.textContent='⏸ أوقف';
    const done=()=>{btn.dataset.playing='0';btn.textContent='🔊 اسمع';};
    a.onended=done;
    a.onerror=()=>{done();const n=btn.parentElement&&btn.parentElement.querySelector('.mak-note');if(n)n.textContent='تعذر تشغيل التلاوة. تحقق من الاتصال ثم أعد المحاولة.';};
    const p=a.play();
    if(p&&p.catch)p.catch(()=>{done();});
  }
  function replay(chapter,ayah,btn,listenBtn){
    if(!state.audio||state.key!==chapter+':'+ayah){
      play(chapter,ayah,listenBtn);
    }else{
      const a=state.audio;
      if(a.currentTime>0.05){try{a.currentTime=0;}catch(_){}}
      const p=a.play();
      if(p&&p.catch)p.catch(()=>{});
      listenBtn.dataset.playing='1';listenBtn.textContent='⏸ أوقف';
    }
    btn.dataset.used='1';
  }

  function buildLetterBox(letter){
    const l=state.letters.get(letter);
    if(!l||!l.exampleSurahId||!l.exampleAyah)return null;
    const ch=Number(l.exampleSurahId),ay=Number(l.exampleAyah);
    const box=doc.createElement('div');box.className='mak-audio';
    box.innerHTML=`<div class="mak-row">
        <button type="button" class="mak-btn" data-mak-play>🔊 اسمع</button>
        <button type="button" class="mak-btn" data-mak-again disabled>🔁 اسمع وأعد</button>
        <span class="mak-src">${esc(ayahLabel(ch,ay))}</span>
      </div>
      <span class="mak-word">${highlight(l.exampleWord||'',letter)}</span>
      <p class="mak-note">اسمع الآية، ثم أعدها بصوتك، ثم أعد السماع لتقارن بأذنك. لا نسجّل صوتك ولا نقيسه. التلاوة: ${esc(reciter().name||'')} — everyayah.</p>`;
    const listen=box.querySelector('[data-mak-play]');
    const again=box.querySelector('[data-mak-again]');
    listen.addEventListener('click',()=>{
      play(ch,ay,listen);
      again.disabled=false;
    });
    again.addEventListener('click',()=>replay(ch,ay,again,listen));
    return box;
  }

  function decorate(root){
    if(!root||!root.querySelectorAll)return 0;
    let added=0;
    root.querySelectorAll('details.al-letter').forEach(d=>{
      if(d.dataset.makReady)return;
      const summary=d.querySelector('summary');
      const letter=String((summary&&summary.textContent)||'').trim().charAt(0);
      const box=buildLetterBox(letter);
      if(!box)return;
      d.appendChild(box);
      d.dataset.makReady='1';
      added++;
    });
    return added;
  }

  function boot(){
    const host=$('alLetterBody');
    if(!host)return;
    style();
    loadData().then(()=>{
      decorate(host);
      if(g.MutationObserver)new g.MutationObserver(()=>decorate(host)).observe(host,{childList:true,subtree:true});
    }).catch(err=>{try{console.warn('[makharij]',err);}catch(_){}});
  }

  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
  g.ImamMakharijAudio={audioUrl,NAMES,ayahLabel,highlight,decorate,play,stop,version:'mak2'};
})(globalThis);
