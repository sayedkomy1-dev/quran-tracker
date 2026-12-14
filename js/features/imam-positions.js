'use strict';
/* مواضع الإمامة — قسم المقرأة (ip2)
   موضع = مقطع يختاره الإمام ليقرأه وحدةً: سورة، من آية، إلى آية، وموضوعه.
   القسم لا يولّد مواضع: يقرأ ملف تصدير واحدًا (data/imam-positions.json) ويحفظ العنوان حرفيًا.
   الشاشة الأولى المواضيع الثمانية (وهي التجميع الوحيد في بياناته)، لا الأجزاء.
   التشغيل بآية آية من مشغّل المقرأة (everyayah) بلا قفز على أوقات.
   بلا تسجيل دخول: آخر موضع وإضافات الإمام على الجهاز وحده. */
(function imamPositions(g){
  const doc=g.document;
  const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const AR='٠١٢٣٤٥٦٧٨٩';
  const ar=n=>String(n).replace(/[0-9]/g,d=>AR[Number(d)]);
  const PLURAL={pos:['موضع','موضعان','مواضع','موضعًا'],ayah:['آية','آيتان','آيات','آية']};
  function count(n,kind){const f=PLURAL[kind];const x=Math.abs(Number(n))%100;
    if(Number(n)===1)return f[0];if(Number(n)===2)return f[1];
    if(x>=3&&x<=10)return f[2];return f[3];}
  function countText(n,kind){return ar(n)+' '+count(n,kind);}
  /* العنوان حرفيًا كما خزّنه، مع عزل المدى الرقمي حتى لا يقلبه اتجاه النص */
  function titleHtml(t){
    const s=esc(t);
    return s.replace(/(\([\d٠-٩]+\s*[-–—]\s*[\d٠-٩]+\))/g,'<span dir="ltr" style="unicode-bidi:isolate;white-space:nowrap">$1</span>');
  }
  const DEFAULT_URL='data/imam-positions.json';
  const LAST_KEY='wlq.imamPos.last';
  const MINE_KEY='wlq.imamPos.mine';
  /* بدايات الأجزاء من تقسيم المصحف (api.alquran.cloud/v1/meta) — تُستخدم للتصفية فقط، لا تجميعًا */
  /* أطوال السور بالآيات (حفص) — من نفس جدول الريبو المستخدم في مكتبة الصوت */
  const AYAH_COUNTS=[7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
  const JUZ_STARTS=[[1,1],[2,142],[2,253],[3,93],[4,24],[4,148],[5,82],[6,111],[7,88],[8,41],[9,93],[11,6],[12,53],[15,1],[17,1],[18,75],[21,1],[23,1],[25,21],[27,56],[29,46],[33,31],[36,28],[39,32],[41,47],[46,1],[51,31],[58,1],[67,1],[78,1]];
  const STORE={url:DEFAULT_URL,rows:[],themes:[],surahNames:{},meta:{},mine:[],last:null,view:'home',theme:null,pos:null,juzFilter:0,onPlay:null};

  function toRef(v){
    if(v==null)return null;
    if(typeof v==='object'){const s=Number(v.s??v.surah??v.surahId??v.chapter);const a=Number(v.a??v.ayah??v.ayahNumber);return (s>0&&a>0)?{s,a}:null;}
    const m=String(v).match(/(\d+)\s*[::.\-]\s*(\d+)/);return m?{s:Number(m[1]),a:Number(m[2])}:null;
  }
  function normalize(raw){
    const out={rows:[],themes:[],surahNames:{},meta:{}};
    if(!raw)return out;
    const list=Array.isArray(raw)?raw:(raw.positions||raw.items||raw.rows||[]);
    out.meta={count:raw.count||list.length,exportedAt:raw.exported_at||'',source:raw.source||'',totals:raw.totals||null};
    const counts={};
    list.forEach(r=>{
      const surah=Number(r.surah??r.surahId);
      const from=Number(r.from??r.fromAyah??(toRef(r.start)||{}).a);
      const to=Number(r.to??r.toAyah??(toRef(r.end)||{}).a);
      if(!(surah>0)||!(from>0)||!(to>=from))return;
      const theme=String(r.theme||'').trim()||'عام';
      const row={id:String(r.id||('p'+surah+'-'+from)),title:String(r.title||'').trim(),
                 surah,from,to,ayat:Number(r.ayat||(to-from+1)),theme,
                 surahName:String(r.surah_name||r.surahName||'').trim()};
      out.rows.push(row);
      counts[theme]=(counts[theme]||0)+1;
      if(row.surahName&&!out.surahNames[String(surah)])out.surahNames[String(surah)]=row.surahName;
    });
    out.themes=Object.keys(counts).map(name=>({name,count:counts[name]})).sort((a,b)=>b.count-a.count);
    return out;
  }
  function surahName(n){return STORE.surahNames[String(n)]||('سورة '+ar(n));}
  function juzOf(surah,ayah){
    let j=1;
    for(let i=0;i<JUZ_STARTS.length;i++){const st=JUZ_STARTS[i];
      if(surah>st[0]||(surah===st[0]&&ayah>=st[1]))j=i+1;}
    return j;
  }
  function rangeText(p){
    if(p.from===p.to)return 'الآية '+ar(p.from)+' · آية واحدة';
    return 'من الآية '+ar(p.from)+' إلى '+ar(p.to)+' · '+countText(p.ayat,'ayah');
  }

  /* سطر الصف: «السورة · من الآية إلى» لا ينكسر، والعدد يتبعه، وعلى العرض الضيّق ينزل وحده سطرًا مقصودًا */
  function rowSub(p){
    const parts=rangeText(p).split(' · ');
    return '<span class="ip-s1">'+esc(p.surahName||surahName(p.surah))+' · '+esc(parts[0])+'</span>'+
      (parts[1]?'<span class="ip-dot"> · </span><span class="ip-s2">'+esc(parts[1])+'</span>':'');
  }
  function readStore(k,def){try{const v=JSON.parse(localStorage.getItem(k));return v??def;}catch(_){return def;}}
  function writeStore(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(_){}}
  function loadMine(){STORE.mine=readStore(MINE_KEY,[])||[];}
  function saveMine(){writeStore(MINE_KEY,STORE.mine);}
  function saveLast(p){STORE.last={id:p.id,title:p.title,surah:p.surah,from:p.from,to:p.to,ayat:p.ayat,theme:p.theme,surahName:p.surahName};writeStore(LAST_KEY,STORE.last);}

  function folder(){const R=g.ImamQuranReciters;return (R&&R.byId&&R.byId[R.defaultId])?R.byId[R.defaultId].folder:'Alafasy_128kbps';}
  function audioUrl(s,a){return 'https://everyayah.com/data/'+encodeURIComponent(folder())+'/'+String(s).padStart(3,'0')+String(a).padStart(3,'0')+'.mp3';}

  const player={a:null,b:null,on:false,rate:1,repeat:'position'};
  let current=null;
  function ensureAudio(){if(!player.a){player.a=new (g.Audio||Audio)();player.b=new (g.Audio||Audio)();}}
  function stopAudio(){player.on=false;if(player.a)player.a.pause();if(player.b)player.b.pause();}

  const textCache={};
  async function surahText(s){
    if(textCache[s])return textCache[s];
    const res=await fetch('https://api.quran.com/api/v4/quran/verses/uthmani?chapter_number='+s,{headers:{Accept:'application/json'}});
    if(!res.ok)throw new Error('HTTP '+res.status);
    const json=await res.json();const map={};
    (json.verses||[]).forEach(v=>{const m=String(v.verse_key||'').split(':');map[Number(m[1])]=v.text_uthmani||'';});
    textCache[s]=map;return map;
  }

  function style(){
    if(doc.getElementById('ip-style'))return;
    const s=doc.createElement('style');s.id='ip-style';
    s.textContent=`
.ip-wrap{font-family:Tahoma,'Segoe UI',Arial,sans-serif;direction:rtl;color:#193b2b}
.ip-head{display:flex;align-items:center;gap:10px;margin:0 0 12px}
.ip-head h2{margin:0;font-size:1.05rem;color:#0b3128}
.ip-back{border:1px solid #dbe6dd;background:#fff;border-radius:11px;padding:7px 11px;font:inherit;font-size:12px;font-weight:800;color:#145a3a;cursor:pointer}
.ip-chip{display:flex;flex-direction:column;align-items:flex-start;gap:2px;background:#eafaf0;border:1px solid #bfe6cd;color:#0f3a29;border-radius:14px;padding:10px 13px;font-size:12.5px;font-weight:800;margin:0 0 12px;cursor:pointer;line-height:1.6}
.ip-chip span{font-weight:600;color:#3d5c4c;font-size:11.5px;display:block}
.ip-search{margin:0 0 12px}
.ip-search input{width:100%;border:1px solid #dbe6dd;border-radius:12px;padding:11px 12px;font:inherit;font-size:13px;background:#fff}
.ip-themes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
.ip-theme{border:1px solid #dbe6dd;background:linear-gradient(160deg,#fff,#f2f8f3);border-radius:16px;padding:13px 12px;text-align:start;cursor:pointer;display:flex;flex-direction:column;gap:3px}
.ip-theme b{font-size:15px;color:#0b3128}
.ip-theme small{font-size:11.5px;color:#617468}
.ip-theme i{font-style:normal;font-size:11px;color:#8a9b90}
.ip-rows{display:flex;flex-direction:column;gap:8px}
.ip-row{display:flex;align-items:center;gap:10px;border:1px solid #dbe6dd;background:#fff;border-radius:14px;padding:11px 12px;cursor:pointer}
.ip-r-main{flex:1;min-width:0}
.ip-row b{display:block;font-size:13.5px;color:#0b3128;line-height:1.5}
.ip-row small{color:#617468;font-size:11.5px}
.ip-row small{display:flex;flex-wrap:wrap;column-gap:8px;row-gap:0}
.ip-s2{white-space:nowrap;color:#4b6355;font-weight:700}
.ip-dot{display:none}
.ip-badge{background:#fff3d6;border:1px solid #f0d79a;color:#7a5a12;border-radius:8px;padding:2px 7px;font-size:10.5px;font-weight:800;flex:none}
.ip-play{width:34px;height:34px;border-radius:50%;border:0;background:#145a3a;color:#fff;font-size:13px;cursor:pointer;flex:none}
.ip-empty{border:1px dashed #dbe6dd;border-radius:14px;padding:18px;text-align:center;color:#617468;font-size:12.5px;background:#fbfdfb}
.ip-filter{display:flex;align-items:center;gap:8px;margin:14px 0 0;font-size:11.5px;color:#617468}
.ip-filter select{font:inherit;font-size:12px;border:1px solid #dbe6dd;border-radius:10px;padding:7px 9px;background:#fff;color:#145a3a;font-weight:700}
.ip-player{border:1px solid #dbe6dd;background:#fff;border-radius:18px;padding:14px}
.ip-ayah{font-family:'Traditional Arabic',Tahoma,serif;font-size:22px;line-height:2.1;color:#0b3128;min-height:76px;margin:10px 0;text-align:center}
.ip-meta{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:11.5px;color:#617468}
.ip-ctl{display:flex;gap:7px;flex-wrap:wrap;align-items:center;margin-top:12px}
.ip-btn{border:1px solid #cfd8d2;background:#fff;border-radius:11px;padding:8px 12px;font:inherit;font-size:12px;font-weight:800;color:#145a3a;cursor:pointer}
.ip-btn.primary{background:#145a3a;color:#fff;border-color:#145a3a}
.ip-range{font-size:11.5px;color:#617468;margin-top:10px;border-top:1px dashed #dbe6dd;padding-top:8px}
.ip-note{font-size:11px;color:#617468;margin:8px 0 0;line-height:1.8}
.ip-addbar{margin:14px 0 0}
.ip-form{display:flex;flex-direction:column;gap:9px;margin-top:12px;border:1px solid #dbe6dd;border-radius:14px;padding:12px;background:#fbfdfb}
.ip-form label{font-size:11.5px;color:#617468;display:flex;gap:7px;align-items:center;justify-content:space-between}
.ip-form input,.ip-form select{border:1px solid #cfd8d2;border-radius:10px;padding:8px 9px;font:inherit;font-size:12.5px;background:#fff;width:110px}
.ip-h3{font-size:13px;margin:16px 0 8px;color:#0b3128}
.ip-note.ip-err{color:#a33a2a;font-weight:800}
html[data-portal-theme="dark"][data-maqraa] .ip-note.ip-err{color:#ffb4a2}
.gc-ip{margin:8px 0 0;border-top:1px solid #dbe6dd;padding-top:14px}
/* المقرأة داكنة افتراضيًا: القسم يتبع لون الصفحة ولا يبقى بطاقة بيضاء */
html[data-portal-theme="dark"][data-maqraa] .ip-wrap{color:#e7f0e8}
html[data-portal-theme="dark"][data-maqraa] .gc-ip{border-top-color:#22452f}
html[data-portal-theme="dark"][data-maqraa] .ip-head h2,html[data-portal-theme="dark"][data-maqraa] .ip-h3{color:#cfe9d9}
html[data-portal-theme="dark"][data-maqraa] .ip-back{background:#12301f;border-color:#25452f;color:#cfe9d9}
html[data-portal-theme="dark"][data-maqraa] .ip-chip{background:linear-gradient(180deg,#2a2413,#221d10);border-color:#4a3f1f;color:#f4e6bd}
html[data-portal-theme="dark"][data-maqraa] .ip-chip span{color:#e0c886}
html[data-portal-theme="dark"][data-maqraa] .ip-search input{background:#0b2117;border-color:#284a34;color:#eaf3ec}
html[data-portal-theme="dark"][data-maqraa] .ip-theme{background:linear-gradient(160deg,#13291d,#0f2318);border-color:#25452f}
html[data-portal-theme="dark"][data-maqraa] .ip-theme b{color:#cfe9d9}
html[data-portal-theme="dark"][data-maqraa] .ip-theme small,html[data-portal-theme="dark"][data-maqraa] .ip-theme i{color:#9fb2a4}
html[data-portal-theme="dark"][data-maqraa] .ip-row{background:#102b1d;border-color:#22452f}
html[data-portal-theme="dark"][data-maqraa] .ip-row b{color:#cfe9d9}
html[data-portal-theme="dark"][data-maqraa] .ip-row small{color:#9fb2a4}
html[data-portal-theme="dark"][data-maqraa] .ip-s2{color:#b9d2c3}
html[data-portal-theme="dark"][data-maqraa] .ip-badge{background:#2a2413;border-color:#4a3f1f;color:#e0c886}
html[data-portal-theme="dark"][data-maqraa] .ip-play{background:#2c7f59}
html[data-portal-theme="dark"][data-maqraa] .ip-empty{background:#0d2117;border-color:#22452f;color:#9fb2a4}
html[data-portal-theme="dark"][data-maqraa] .ip-filter select{background:#0d2117;border-color:#22452f;color:#cfe9d9}
html[data-portal-theme="dark"][data-maqraa] .ip-btn{background:#12301f;border-color:#25452f;color:#cfe9d9}
html[data-portal-theme="dark"][data-maqraa] .ip-btn.primary{background:#2c7f59;border-color:#2c7f59;color:#fff}
html[data-portal-theme="dark"][data-maqraa] .ip-form{background:#0d2117;border-color:#22452f}
html[data-portal-theme="dark"][data-maqraa] .ip-form label{color:#9fb2a4}
html[data-portal-theme="dark"][data-maqraa] .ip-form input,html[data-portal-theme="dark"][data-maqraa] .ip-form select{background:#0b2117;border-color:#284a34;color:#eaf3ec}
html[data-portal-theme="dark"][data-maqraa] .ip-note,html[data-portal-theme="dark"][data-maqraa] .ip-range,html[data-portal-theme="dark"][data-maqraa] .ip-meta{color:#8ea697}
html[data-portal-theme="dark"][data-maqraa] .ip-range{border-top-color:#22452f}
html[data-portal-theme="dark"][data-maqraa] .ip-player{background:#102b1d;border-color:#22452f}
html[data-portal-theme="dark"][data-maqraa] .ip-ayah{color:#eef4ea}
@media(max-width:400px){.ip-ayah{font-size:20px}.ip-theme b{font-size:14px}}
`;
    (doc.head||doc.documentElement).appendChild(s);
  }

  function rootEl(){return doc.getElementById('ipRoot');}
  function headHtml(title,back){return `<div class="ip-head">${back?'<button type="button" class="ip-back" data-ip-back>→ رجوع</button>':''}<h2>${esc(title)}</h2></div>`;}
  function render(){
    const root=rootEl();if(!root)return;
    style();
    if(STORE.view==='player'&&STORE.pos)return renderPlayer(root);
    if(STORE.view==='theme'&&STORE.theme)return renderTheme(root);
    renderHome(root);
  }

  function renderHome(root){
    const last=STORE.last;
    const chip=last?`<div class="ip-chip" data-ip-continue>▶ تابع من حيث توقفت<span>${titleHtml(last.title)}</span></div>`:'';
    const themes=STORE.themes.map(t=>`<button type="button" class="ip-theme" data-ip-theme="${esc(t.name)}">
        <b>${esc(t.name)}</b><small>${countText(t.count,'pos')}</small><i>${esc(themeHint(t.name))}</i></button>`).join('');
    const mine=STORE.mine.length?`<h3 class="ip-h3">إضافاتي (${ar(STORE.mine.length)})</h3>
      <div class="ip-rows">${STORE.mine.map((p,i)=>rowHtml(p,'mine'+i,true)).join('')}</div>`:'';
    const total=STORE.rows.length;
    root.innerHTML=`<div class="ip-wrap">
      ${headHtml('مواضع الإمامة')}
      ${chip}
      <div class="ip-search"><input type="search" data-ip-search placeholder="ابحث باسم الموضع أو السورة أو الآية" autocomplete="off"></div>
      <div data-ip-results></div>
      <div class="ip-themes">${themes||'<div class="ip-empty">لم تُستورد القائمة بعد.</div>'}</div>
      <div class="ip-filter">تصفية بالجزء <select data-ip-juz><option value="0">كل الأجزاء</option>${JUZ_STARTS.map((_,i)=>`<option value="${i+1}">الجزء ${ar(i+1)}</option>`).join('')}</select><span>مشتقة من تقسيم المصحف، لا من بياناته</span></div>
      <div data-ip-juzres></div>
      <div class="ip-addbar"><button type="button" class="ip-btn" data-ip-add>＋ أضف موضعًا</button></div>
      <div data-ip-form></div>
      ${mine}
      <p class="ip-note">${total?esc(ar(total)+' '+count(total,'pos'))+' من قائمته، تُقرأ من ملف واحد. ':''}التشغيل آية آية من مشغّل المقرأة بلا قفز على أوقات، والصوت من everyayah. إضافاتك في هذا المتصفح وحده، وليست على حساب: مسح بيانات المتصفح أو فتح المقرأة على جهاز آخر يُفقدها.</p>
    </div>`;
    const c=root.querySelector('[data-ip-continue]');
    if(c)c.addEventListener('click',()=>openPos(last));
    root.querySelectorAll('[data-ip-theme]').forEach(b=>b.addEventListener('click',()=>{
      STORE.view='theme';STORE.theme=b.dataset.ipTheme;render();
    }));
    const inp=root.querySelector('[data-ip-search]');
    if(inp)inp.addEventListener('input',()=>search(inp.value,root.querySelector('[data-ip-results]')));
    const addBtn=root.querySelector('[data-ip-add]');
    if(addBtn)addBtn.addEventListener('click',()=>renderAddForm(root.querySelector('[data-ip-form]')));
    const sel=root.querySelector('[data-ip-juz]');
    if(sel)sel.addEventListener('change',()=>juzFilter(Number(sel.value),root.querySelector('[data-ip-juzres]')));
    root.querySelectorAll('[data-ip-open-mine]').forEach(el=>el.addEventListener('click',()=>{
      const p=STORE.mine[Number(el.dataset.ipOpenMine)];if(p)openPos(p);
    }));
    root.querySelectorAll('[data-ip-open]').forEach(el=>el.addEventListener('click',()=>{
      const p=STORE.rows.find(x=>x.id===el.dataset.ipOpen);if(p)openPos(p);
    }));
  }
  function themeHint(t){
    return {'عام':'مقاطع جامعة','سيرة':'من السيرة وقصص الأنبياء','أحكام':'آيات الأحكام','عقيدة':'أصول الدين والتوحيد','آخرة':'الجنة والنار والقيامة','أخلاق':'الآداب والأخلاق','دعوة':'الدعوة والتبليغ','موعظة':'مواعظ وزواجر'}[t]||'';
  }
  function rowHtml(p,key,isMine){
    return `<div class="ip-row" ${isMine?`data-ip-open-mine="${String(key).replace('mine','')}"`:`data-ip-open="${esc(p.id)}"`}>
      <button type="button" class="ip-play">▶</button>
      <div class="ip-r-main"><b>${titleHtml(p.title)}</b><small>${rowSub(p)}</small></div>
      ${isMine?'<span class="ip-badge">من إضافاتي</span>':''}
    </div>`;
  }
  function renderTheme(root){
    const rows=STORE.rows.filter(p=>p.theme===STORE.theme);
    root.innerHTML=`<div class="ip-wrap">
      ${headHtml(STORE.theme+' — '+countText(rows.length,'pos'),true)}
      <div class="ip-rows">${rows.map(p=>rowHtml(p)).join('')||'<div class="ip-empty">لا مواضع في هذا الموضوع.</div>'}</div>
    </div>`;
    root.querySelector('[data-ip-back]').addEventListener('click',()=>{STORE.view='home';STORE.theme=null;render();});
    root.querySelectorAll('[data-ip-open]').forEach(el=>el.addEventListener('click',()=>{
      const p=STORE.rows.find(x=>x.id===el.dataset.ipOpen);if(p)openPos(p);
    }));
  }
  function juzFilter(n,host){
    if(!host)return;
    if(!n){host.innerHTML='';return;}
    const rows=STORE.rows.filter(p=>juzOf(p.surah,p.from)===n);
    host.innerHTML=`<h3 class="ip-h3">الجزء ${ar(n)} (${ar(rows.length)})</h3>
      <div class="ip-rows">${rows.map(p=>rowHtml(p)).join('')||'<div class="ip-empty">لا مواضع تبدأ في هذا الجزء.</div>'}</div>`;
    host.querySelectorAll('[data-ip-open]').forEach(el=>el.addEventListener('click',()=>{
      const p=STORE.rows.find(x=>x.id===el.dataset.ipOpen);if(p)openPos(p);
    }));
  }
  function search(q,host){
    if(!host)return;
    const s=String(q||'').trim();
    if(!s){host.innerHTML='';return;}
    const ref=s.match(/(\d+)\s*[::.\-]\s*(\d+)/);
    const hits=STORE.rows.filter(p=>{
      if(ref){const S=Number(ref[1]),A=Number(ref[2]);return p.surah===S&&A>=p.from&&A<=p.to;}
      return p.title.indexOf(s)>=0||(p.surahName||'').indexOf(s)>=0||p.theme.indexOf(s)>=0;
    });
    host.innerHTML=`<h3 class="ip-h3">نتائج البحث (${ar(hits.length)})</h3>
      <div class="ip-rows">${hits.slice(0,40).map(p=>rowHtml(p)).join('')||'<div class="ip-empty">لا موضع يطابق هذا البحث.</div>'}</div>`;
    host.querySelectorAll('[data-ip-open]').forEach(el=>el.addEventListener('click',()=>{
      const p=STORE.rows.find(x=>x.id===el.dataset.ipOpen);if(p)openPos(p);
    }));
  }

  function openPos(p){
    if(!p)return;
    saveLast(p);
    /* على المقرأة يذهب الموضع إلى مشغّل المقرأة نفسه فلا يعمل مشغّلان في وقت واحد.
       الصفحة تكتب onPlay وتعيد false إن تعذر، وحينها يعمل المشغّل الداخلي كما في المعاينة. */
    if(typeof STORE.onPlay==='function'&&STORE.onPlay(p)!==false){render();return;}
    STORE.view='player';STORE.pos=p;current=p.from;render();
    if(player.on)playFromStart();
  }
  function renderPlayer(root){
    const p=STORE.pos;
    root.innerHTML=`<div class="ip-wrap">
      ${headHtml(p.theme||'موضع',true)}
      <div class="ip-player">
        <div class="ip-meta"><span>${titleHtml(p.title)}</span><span>${esc(p.surahName||surahName(p.surah))}</span></div>
        <div class="ip-ayah" data-ip-text>…</div>
        <div class="ip-meta"><span data-ip-now>${esc(surahName(p.surah))} ${ar(current||p.from)}</span><span data-ip-state></span></div>
        <div class="ip-ctl">
          <button type="button" class="ip-btn primary" data-ip-toggle>▶ اقرأ الموضع</button>
          <button type="button" class="ip-btn" data-ip-prev>السابقة</button>
          <button type="button" class="ip-btn" data-ip-next>التالية</button>
          <button type="button" class="ip-btn" data-ip-repeat>${repeatLabel()}</button>
          <button type="button" class="ip-btn" data-ip-rate>السرعة ${player.rate}×</button>
        </div>
        <div class="ip-range">${esc(rangeText(p))}</div>
      </div>
      <p class="ip-note">يقرأ آية آية من مشغّل المقرأة، ويحمّل الآية التالية قبل انتهاء الحالية. لا يفتح تسجيلًا ولا يرسل شيئًا.</p>
    </div>`;
    root.querySelector('[data-ip-back]').addEventListener('click',()=>{stopAudio();STORE.view=STORE.theme?'theme':'home';STORE.pos=null;render();});
    root.querySelector('[data-ip-toggle]').addEventListener('click',()=>{player.on?stopAudio():playFromStart();syncBtn();});
    root.querySelector('[data-ip-prev]').addEventListener('click',()=>step(-1));
    root.querySelector('[data-ip-next]').addEventListener('click',()=>step(1));
    root.querySelector('[data-ip-repeat]').addEventListener('click',e=>{
      player.repeat=player.repeat==='position'?'ayah':(player.repeat==='ayah'?'off':'position');
      e.currentTarget.textContent=repeatLabel();
    });
    root.querySelector('[data-ip-rate]').addEventListener('click',e=>{
      player.rate=player.rate===1?1.25:(player.rate===1.25?0.75:1);
      if(player.a)player.a.playbackRate=player.rate;
      if(player.b)player.b.playbackRate=player.rate;
      e.currentTarget.textContent='السرعة '+player.rate+'×';
    });
    showAyah(current||p.from);
  }
  function repeatLabel(){return player.repeat==='position'?'تكرار: الموضع':(player.repeat==='ayah'?'تكرار: الآية':'تكرار: مغلق');}
  function syncBtn(){
    const b=doc.querySelector('[data-ip-toggle]');if(b)b.textContent=player.on?'⏸ أوقف':'▶ اقرأ الموضع';
    const st=doc.querySelector('[data-ip-state]');if(st)st.textContent=player.on?'يقرأ الآن':'';
  }
  async function showAyah(a){
    const p=STORE.pos;if(!p)return;
    const t=doc.querySelector('[data-ip-text]');const n=doc.querySelector('[data-ip-now]');
    if(n)n.textContent=surahName(p.surah)+' '+ar(a);
    if(!t)return;
    t.textContent='…';
    try{const map=await surahText(p.surah);t.textContent=map[a]||'﴿'+surahName(p.surah)+' '+ar(a)+'﴾';}
    catch(_){t.textContent='﴿'+surahName(p.surah)+' '+ar(a)+'﴾';}
  }
  function playFromStart(){
    const p=STORE.pos;if(!p)return;
    ensureAudio();stopAudio();player.on=true;
    current=current||p.from;
    playRef(current);syncBtn();
  }
  function playRef(a){
    const p=STORE.pos;if(!p)return;
    ensureAudio();
    const el=player.a;
    el.src=audioUrl(p.surah,a);
    el.playbackRate=player.rate;
    el.onended=()=>{
      if(!player.on)return;
      if(a<p.to){current=a+1;playRef(a+1);showAyah(a+1);}
      else if(player.repeat==='position'){current=p.from;playRef(p.from);showAyah(p.from);}
      else if(player.repeat==='ayah'){playRef(a);}
      else {player.on=false;syncBtn();}
    };
    el.onerror=()=>{player.on=false;syncBtn();const st=doc.querySelector('[data-ip-state]');if(st)st.textContent='تعذر تشغيل التلاوة';};
    const pr=el.play();if(pr&&pr.catch)pr.catch(()=>{player.on=false;syncBtn();});
    showAyah(a);
    if(a<p.to&&player.b){player.b.src=audioUrl(p.surah,a+1);try{player.b.load();}catch(_){}}
  }
  function step(dir){
    const p=STORE.pos;if(!p)return;
    const a=(current||p.from)+dir;
    if(a<p.from||a>p.to)return;
    current=a;
    if(player.on)playRef(a);else showAyah(a);
  }

  function renderAddForm(host){
    if(!host)return;
    if(host.innerHTML){host.innerHTML='';return;}
    const opts=Object.keys(STORE.surahNames).map(Number).sort((a,b)=>a-b)
      .map(n=>`<option value="${n}">${ar(n)}. ${esc(STORE.surahNames[String(n)])}</option>`).join('');
    host.innerHTML=`<div class="ip-form">
      <label>السورة <select data-add-surah>${opts}</select></label>
      <label>من الآية <input type="number" min="1" inputmode="numeric" data-add-from></label>
      <label>إلى الآية <input type="number" min="1" inputmode="numeric" data-add-to></label>
      <div class="ip-ctl"><button type="button" class="ip-btn primary" data-add-save>أضف إلى مواضعي</button>
      <button type="button" class="ip-btn" data-add-cancel>إلغاء</button></div>
      <p class="ip-note" data-add-msg>يُحفظ على جهازك وحده، ويُوسم «من إضافاتي».</p>
    </div>`;
    const sel=host.querySelector('[data-add-surah]');
    const f=host.querySelector('[data-add-from]');
    const t=host.querySelector('[data-add-to]');
    const msg=host.querySelector('[data-add-msg]');
    host.querySelector('[data-add-cancel]').addEventListener('click',()=>{host.innerHTML='';});
    host.querySelector('[data-add-save]').addEventListener('click',()=>{
      const surah=Number(sel.value);
      const from=Number(f.value);
      const to=Number(t.value);
      const err=validateRange(surah,from,to);
      if(err){msg.textContent=err;msg.classList.add('ip-err');return;}
      msg.classList.remove('ip-err');
      const p={id:'mine-'+Date.now(),title:surahName(surah)+' ('+from+'-'+to+')',surah,from,to,
               ayat:to-from+1,theme:'',surahName:surahName(surah),mine:true};
      STORE.mine.unshift(p);saveMine();
      render();
    });
  }
  function validateRange(surah,from,to){
    if(!(surah>=1&&surah<=114))return 'اختر السورة أولًا.';
    if(!(from>=1))return 'اكتب رقم آية البداية.';
    if(!(to>=1))return 'اكتب رقم آية النهاية.';
    const max=AYAH_COUNTS[surah-1]||0;
    if(from>max||to>max)return 'سورة '+surahName(surah)+' فيها '+countText(max,'ayah')+' فقط، فلا يصح رقم أكبر من ذلك.';
    if(to<from)return 'آية النهاية قبل آية البداية. صحّح الرقمين.';
    return '';
  }

  async function load(url){
    const res=await fetch(url||STORE.url,{cache:'no-cache'});
    if(!res.ok)throw new Error('HTTP '+res.status);
    const n=normalize(await res.json());
    STORE.rows=n.rows;STORE.themes=n.themes;STORE.surahNames=n.surahNames;STORE.meta=n.meta;
    loadMine();STORE.last=readStore(LAST_KEY,null);
    return n;
  }
  function mount(opts){
    const o=opts||{};
    STORE.url=o.dataUrl||DEFAULT_URL;
    STORE.onPlay=typeof o.onPlay==='function'?o.onPlay:null;
    const boot=()=>load(STORE.url).then(render).catch(err=>{
      const root=rootEl();
      if(root){style();root.innerHTML=`<div class="ip-wrap">${headHtml('مواضع الإمامة')}
        <div class="ip-empty">تعذر تحميل قائمة المواضع.</div></div>`;}
      try{console.warn('[imam-positions]',err);}catch(_){}
    });
    if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
  }
  g.ImamPositions={mount,load,normalize,audioUrl,juzOf,rangeText,validateRange,version:'ip14'};
})(globalThis);
