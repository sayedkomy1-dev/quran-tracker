'use strict';
/* Imam Academy v11.2.0 — Interactive Quran Error Marking, Stage 3.
   Adds precise character-level annotations, richer guardian/report detail, and
   more robust annotated PNG generation while preserving direct WhatsApp Save & Send. */
(function teacherErrorMarking(g){
  const ERROR_TYPES=[
    ['تشكيل / حركة','pronunciation'],['نطق حرف','pronunciation'],['مخرج حرف','pronunciation'],['إبدال حرف','pronunciation'],['حذف حرف','pronunciation'],['زيادة حرف','pronunciation'],
    ['كلمة خاطئة','pronunciation'],['حذف كلمة','pronunciation'],['زيادة كلمة','pronunciation'],['تقديم / تأخير كلمة','pronunciation'],
    ['نسيان','memory'],['تردد','memory'],['تلقين','memory'],
    ['إظهار','tajweed'],['إدغام بغنة','tajweed'],['إدغام بغير غنة','tajweed'],['إخفاء','tajweed'],['إقلاب','tajweed'],['غنة','tajweed'],['قلقلة','tajweed'],
    ['مد طبيعي','tajweed'],['مد متصل','tajweed'],['مد منفصل','tajweed'],['مد لازم','tajweed'],['تفخيم','tajweed'],['ترقيق','tajweed'],['وقف/ابتداء','tajweed'],['حكم تجويدي آخر','tajweed'],
    ['تشابه آيات','custom'],['خطأ في الرسم','custom']
  ];
  const CONTEXTS={new_read:'الحفظ الجديد — قراءة الطالب',talaqqin:'التلقين — ترديد خلف الشيخ',recitation:'التسميع',review:'المراجعة'};
  const PREF_KEY='imam:qmark:prefs:v2';
  const state={enabled:true,context:'recitation',target:null,observer:null,rootObserver:null,boundContent:null,installed:false,customTypes:[],previewFile:null,previewFiles:[],previewIndex:0,previewUrl:''};
  let sendBusy=false,sendReleaseTimer=0;
  const $=id=>document.getElementById(id);
  const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const appState=()=>g.ImamApp?.State||{};
  function stateStudents(){const v=appState().students;return Array.isArray(v)?v:[];}
  function stateSettings(){const v=appState().settings;return v&&typeof v==='object'?v:{};}
  function findStudent(id){return stateStudents().find(x=>x?.id===id)||null;}
  function now(){return new Date().toISOString();}
  function errorId(){try{return makeId('qe');}catch(_){return `qe-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;}}
  function currentErrors(){try{return Array.isArray(V8.sessionErrors)?V8.sessionErrors:[];}catch(_){return[];}}
  function quranErrors(list=currentErrors()){return (list||[]).filter(x=>x?.source==='quran-word');}
  function phase(mode){return mode==='new_read'||mode==='talaqqin'?'new':mode==='review'?'review':'recitation';}
  function phaseLabel(v){return {new:'أخطاء الحفظ الجديد',recitation:'أخطاء التسميع',review:'أخطاء المراجعة'}[v]||'أخطاء التسميع';}
  function phaseStats(list=quranErrors()){return {new:list.filter(x=>phase(x.mode)==='new').length,recitation:list.filter(x=>phase(x.mode)==='recitation').length,review:list.filter(x=>phase(x.mode)==='review').length};}

  function currentRange(){try{return V8.quranRange||g.quranRangeFromNew?.()||null;}catch(_){return g.quranRangeFromNew?.()||null;}}
  function ctxLabel(v){return CONTEXTS[v]||CONTEXTS.recitation;}
  function cleanType(v){return String(v||'').replace(/[\u0000-\u001f]/g,'').trim().replace(/\s+/g,' ').slice(0,60);}
  function presetGroup(type){return ERROR_TYPES.find(x=>x[0]===type)?.[1]||'';}
  function colorClass(type,row){return ['pronunciation','memory','tajweed','custom'].includes(row?.group)?row.group:(presetGroup(type)||'custom');}
  function graphemes(text){
    const raw=String(text||'');
    try{if(Intl?.Segmenter)return [...new Intl.Segmenter('ar',{granularity:'grapheme'}).segment(raw)].map(x=>x.segment);}
    catch(_){}
    try{return raw.match(/\P{M}\p{M}*|\p{M}+/gu)||Array.from(raw);}catch(_){return Array.from(raw);}
  }
  function rowIsChar(e){return e?.targetLevel==='char'&&Number.isInteger(Number(e.charIndex))&&Number(e.charIndex)>=0;}
  function targetIsChar(t=state.target){return t?.charIndex!==null&&t?.charIndex!==undefined&&Number.isInteger(Number(t.charIndex))&&Number(t.charIndex)>=0;}
  function targetDescriptor(t=state.target){if(t?.targetLevel==='ayah')return 'الآية كاملة';return targetIsChar(t)?`الحرف «${t.charText||''}» داخل الكلمة`:'الكلمة كاملة';}
  function readPrefs(){try{const p=JSON.parse(localStorage.getItem(PREF_KEY)||'{}');state.enabled=p.enabled!==false;state.context=CONTEXTS[p.context]?p.context:'recitation';state.customTypes=Array.isArray(p.customTypes)?p.customTypes.map(cleanType).filter(Boolean).slice(0,12):[];}catch(_){state.enabled=true;}}
  function savePrefs(){try{localStorage.setItem(PREF_KEY,JSON.stringify({enabled:!!state.enabled,context:state.context,customTypes:state.customTypes.slice(0,12)}));}catch(_){}}
  function sameWord(e,target){const r=currentRange();if(e?.source!=='quran-word'||Number(e.surahId||0)!==Number(r?.chapter||0)||Number(e.ayah)!==Number(target.ayah))return false;if(target?.targetLevel==='ayah')return e.targetLevel==='ayah';if(e.targetLevel==='ayah')return false;return Number(e.wordIndex)===Number(target.wordIndex);}
  function sameTarget(e,target){
    if(!sameWord(e,target))return false;
    if(targetIsChar(target))return rowIsChar(e)&&Number(e.charIndex)===Number(target.charIndex);
    return !rowIsChar(e);
  }
  function setContext(v){state.context=CONTEXTS[v]?v:'recitation';const sel=$('qmarkContext');if(sel&&sel.value!==state.context)sel.value=state.context;savePrefs();refreshHint();}
  function refreshHint(){const h=$('qmarkHint');if(h)h.textContent=state.enabled?`وضع التصحيح نشط · ${ctxLabel(state.context)} · اضغط على كلمة أو حرف لتسجيل الخطأ، أو على رقم الآية لفتح التفسير أو تسجيل خطأ على الآية كاملة.`:'وضع التصحيح متوقف. فعّله أولًا، ثم اضغط على كلمة أو حرف. الضغط على رقم الآية يفتح التفسير أو إضافة خطأ على الآية.';}
  function refreshPanel(){
    const btn=$('qmarkToggle'),count=$('qmarkCount');if(btn){btn.classList.toggle('active',state.enabled);btn.textContent=state.enabled?'✓ وضع التصحيح نشط — إيقاف':'✎ تفعيل وضع التصحيح';btn.setAttribute('aria-pressed',state.enabled?'true':'false');}
    if(count){const n=quranErrors().length;count.textContent=n===1?'علامة واحدة':`${n} علامات`;}
    const summary=$('qmarkPhaseSummary'),stats=phaseStats();
    if(summary)summary.innerHTML=`<span>الحفظ الجديد <b>${stats.new}</b></span><span>التسميع <b>${stats.recitation}</b></span><span>المراجعة <b>${stats.review}</b></span>`;
    const sel=$('qmarkContext');if(sel)sel.value=state.context;
    $('quranVerseContent')?.classList.toggle('qmark-enabled',state.enabled);refreshHint();renderCustomTypes();paintAllWords();
  }
  function toggle(){state.enabled=!state.enabled;savePrefs();refreshPanel();}
  function applyMarkerClass(el,rows,prefix='qmark'){
    if(!el||!rows.length)return;
    const unresolved=rows.filter(x=>!x.resolved),source=unresolved.length?unresolved:rows,groups=new Set(source.map(x=>colorClass(x.type,x)));
    if(groups.has('pronunciation'))el.classList.add(`${prefix}-pronunciation`);
    else if(groups.has('tajweed'))el.classList.add(`${prefix}-tajweed`);
    else if(groups.has('custom'))el.classList.add(`${prefix}-custom`);
    else el.classList.add(`${prefix}-memory`);
    if(!unresolved.length)el.classList.add(`${prefix}-resolved`);
  }
  function paintWord(el){
    if(!el)return;
    const target={ayah:Number(el.dataset.ayah),wordIndex:Number(el.dataset.wordIndex)};
    const rows=quranErrors().filter(e=>sameWord(e,target));
    el.classList.remove('qmark-memory','qmark-pronunciation','qmark-tajweed','qmark-custom','qmark-resolved','qmark-all-resolved');
    el.removeAttribute('data-qmark-count');el.removeAttribute('title');
    el.querySelectorAll('.qmark-char').forEach(ch=>{ch.classList.remove('qchar-memory','qchar-pronunciation','qchar-tajweed','qchar-custom','qchar-resolved');ch.removeAttribute('title');ch.removeAttribute('data-qchar-count');});
    if(!rows.length)return;
    const wordRows=rows.filter(e=>!rowIsChar(e));
    if(wordRows.length)applyMarkerClass(el,wordRows,'qmark');
    const chars=new Map();
    rows.filter(rowIsChar).forEach(e=>{const i=Number(e.charIndex);if(!chars.has(i))chars.set(i,[]);chars.get(i).push(e);});
    for(const [i,list] of chars){const ch=el.querySelector(`.qmark-char[data-char-index="${i}"]`);if(!ch)continue;applyMarkerClass(ch,list,'qchar');ch.dataset.qcharCount=String(list.length);ch.title=list.map(x=>`${x.type}${x.resolved?' ✓':''}`).join('، ');}
    el.dataset.qmarkCount=String(rows.length);
    el.title=rows.map(x=>`${rowIsChar(x)?`الحرف ${x.charText||''}: `:''}${x.type}${x.resolved?' ✓':''}`).join('، ');
    if(!rows.some(x=>!x.resolved))el.classList.add('qmark-all-resolved');
  }
  function paintAllWords(){document.querySelectorAll('#quranVerseContent .qmark-word').forEach(paintWord);}
  function decorateAyah(ayahEl){
    if(!ayahEl||ayahEl.dataset.qmarkReady==='1')return;const ayah=Number(ayahEl.dataset.ayah);if(!ayah)return;
    const num=ayahEl.querySelector('.quran-ayah-num')?.cloneNode(true);const textNode=[...ayahEl.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join(' ').trim();
    const raw=textNode||(()=>{const c=ayahEl.cloneNode(true);c.querySelector('.quran-ayah-num')?.remove();return c.textContent.trim();})();const words=raw.split(/\s+/).filter(Boolean);if(!words.length)return;
    const r=currentRange();quranErrors().forEach(e=>{if(!e.ayahText&&Number(e.surahId||0)===Number(r?.chapter||0)&&Number(e.ayah)===ayah)e.ayahText=String(raw).slice(0,1200);});
    ayahEl.textContent='';
    words.forEach((word,i)=>{
      const w=document.createElement('button');w.type='button';w.className='qmark-word';w.dataset.ayah=String(ayah);w.dataset.wordIndex=String(i);w.dataset.word=word;
      graphemes(word).forEach((ch,ci)=>{const span=document.createElement('span');span.className='qmark-char';span.dataset.charIndex=String(ci);span.dataset.charText=ch;span.textContent=ch;w.appendChild(span);});
      ayahEl.appendChild(w);ayahEl.appendChild(document.createTextNode(' '));
    });
    if(num)ayahEl.appendChild(num);ayahEl.dataset.qmarkReady='1';ayahEl.dataset.qmarkRaw=raw;paintAllWords();
  }
  function refreshOpeningGuide(){
    const host=$('quranOpeningGuide');if(!host)return;
    const r=currentRange();if(!r){host.hidden=true;host.textContent='';return;}
    const chapter=Number(r.chapter),from=Number(r.from);
    const showBasmala=chapter!==9&&!(chapter===1&&from===1);
    host.hidden=false;
    host.innerHTML=`<span class="quran-opening-istiadhah">أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ</span>${showBasmala?'<span class="quran-opening-basmala">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</span>':''}<small>${chapter===9?'سورة التوبة: يبدأ النص بالاستعاذة دون بسملة.':chapter===1&&from===1?'البسملة موجودة في الآية الأولى من الفاتحة ولا تُكرر.':'تُقرأ الاستعاذة ثم البسملة قبل هذا المقدار.'}</small>`;
  }
  function decorate(){
    bindContent();refreshOpeningGuide();
    if(document.getElementById('quranTextModal')?.classList.contains('ia27-selecting-range'))return;
    const content=$('quranVerseContent');if(!content)return;
    content.querySelectorAll('.quran-ayah').forEach(decorateAyah);refreshPanel();
  }
  function onWordClick(el,preferredCharIndex=null){
    if(!state.enabled){try{toast('فعّل وضع التصحيح أولًا','info');}catch(_){}return;}if(typeof curStId!=='undefined'&&!curStId){try{toast('اختر الطالب أولًا قبل تسجيل موضع الخطأ','error');}catch(_){}return;}
    const ayahEl=el.closest('.quran-ayah'),word=el.dataset.word||el.textContent.trim(),chars=graphemes(word),ci=Number(preferredCharIndex);const hasChar=preferredCharIndex!==null&&preferredCharIndex!==undefined&&Number.isInteger(ci)&&ci>=0&&ci<chars.length;
    state.target={ayah:Number(el.dataset.ayah),wordIndex:Number(el.dataset.wordIndex),word,ayahText:ayahEl?.dataset?.qmarkRaw||'',charIndex:hasChar?ci:null,charText:hasChar?chars[ci]:'',targetLevel:hasChar?'char':'word',el};openSheet();
  }
  function ensureSheet(){
    if($('quranErrorSheet'))return;const sheet=document.createElement('div');sheet.id='quranErrorSheet';sheet.className='qmark-sheet';sheet.hidden=true;sheet.innerHTML=`<div class="qmark-sheet-backdrop" data-close="1"></div><section class="qmark-sheet-card" role="region" aria-label="أدوات تسجيل خطأ التلاوة"><div class="qmark-sheet-head"><div><small id="qmarkTargetMeta">موضع الخطأ</small><b id="qmarkTargetWord">—</b></div><div class="qmark-sheet-actions"><button type="button" id="qmarkWordMeaning" class="qmark-word-meaning" hidden>🔎 معنى الكلمة</button><button type="button" id="qmarkMinimize" aria-label="تصغير لوحة التصحيح" aria-expanded="true">▾ تصغير</button><button type="button" id="qmarkClose" aria-label="إغلاق">✕</button></div></div><div class="qmark-sheet-context"><span>السياق</span><strong id="qmarkTargetContext">التسميع</strong></div><div class="qmark-char-section"><div class="qmark-char-head"><b>حدد موضع الخطأ</b><small id="qmarkScopeLabel">الكلمة كاملة</small></div><div class="qmark-char-picker"><button type="button" class="qmark-char-choice whole active" data-char-index="-1">الكلمة كاملة</button><div id="qmarkCharChoices"></div></div><p>اختيار حرف اختياري؛ استخدمه عندما يكون الخطأ في نطق أو تشكيل أو زيادة/حذف حرف بعينه.</p></div><div class="qmark-types" id="qmarkTypes"></div><div class="qmark-custom-entry"><input id="qmarkCustomInput" maxlength="60" placeholder="اكتب خطأ مخصصًا… مثال: تفخيم الراء" autocomplete="off"><button type="button" id="qmarkCustomAdd">+ تسجيل</button></div><div id="qmarkCustomTypes" class="qmark-custom-types"></div><div class="qmark-current"><div class="qmark-current-head"><b>العلامات على هذه الكلمة</b><span id="qmarkWordCount">0</span></div><div id="qmarkCurrentList"></div></div></section>`;document.body.appendChild(sheet);
    $('qmarkTypes').innerHTML=ERROR_TYPES.map(([type,group])=>`<button type="button" class="qmark-type ${group}" data-type="${esc(type)}" data-group="${group}">${esc(type)}</button>`).join('');
    $('qmarkTypes').addEventListener('click',e=>{const b=e.target.closest('[data-type]');if(b)addError(b.dataset.type,b.dataset.group);});
    $('qmarkWordMeaning').addEventListener('click',openWordMeaning);
    $('qmarkClose').addEventListener('click',closeSheet);$('qmarkMinimize').addEventListener('click',()=>{const panel=$('quranErrorSheet');const minimized=panel.classList.toggle('minimized');document.getElementById('quranTextModal')?.classList.toggle('qmark-minimized',minimized);$('qmarkMinimize').textContent=minimized?'▴ إظهار الأدوات':'▾ تصغير';$('qmarkMinimize').setAttribute('aria-expanded',String(!minimized));});sheet.addEventListener('click',e=>{if(e.target?.dataset?.close)closeSheet();});
    sheet.querySelector('.qmark-char-choice.whole').addEventListener('click',()=>setTargetChar(-1));
    $('qmarkCharChoices').addEventListener('click',e=>{const b=e.target.closest('[data-char-index]');if(b)setTargetChar(Number(b.dataset.charIndex));});
    $('qmarkCustomAdd').addEventListener('click',addCustomError);$('qmarkCustomInput').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addCustomError();}});renderCustomTypes();
  }
  function setTargetChar(index){
    if(!state.target)return;const chars=graphemes(state.target.word);
    if(Number.isInteger(index)&&index>=0&&index<chars.length){state.target.charIndex=index;state.target.charText=chars[index];}
    else{state.target.charIndex=null;state.target.charText='';}
    renderCharPicker();renderCurrent();
  }
  function renderCharPicker(){
    if(!state.target)return;const section=document.querySelector('#quranErrorSheet .qmark-char-section');if(section)section.hidden=state.target.targetLevel==='ayah';const chars=graphemes(state.target.word),host=$('qmarkCharChoices'),whole=document.querySelector('#quranErrorSheet .qmark-char-choice.whole');
    if(host)host.innerHTML=chars.map((ch,i)=>`<button type="button" class="qmark-char-choice ${targetIsChar()&&Number(state.target.charIndex)===i?'active':''}" data-char-index="${i}" title="الحرف ${i+1}">${esc(ch)}</button>`).join('');
    if(whole)whole.classList.toggle('active',!targetIsChar());
    if($('qmarkScopeLabel'))$('qmarkScopeLabel').textContent=targetDescriptor();
  }
  function addCustomError(){const input=$('qmarkCustomInput'),type=cleanType(input?.value);if(!type)return;addError(type,'custom');if(!state.customTypes.includes(type)){state.customTypes.unshift(type);state.customTypes=state.customTypes.slice(0,12);savePrefs();renderCustomTypes();}if(input)input.value='';}
  function renderCustomTypes(){const el=$('qmarkCustomTypes');if(!el)return;el.innerHTML=state.customTypes.length?`<span>أخطاء مخصصة محفوظة:</span>${state.customTypes.map(t=>`<button type="button" data-custom="${esc(t)}">${esc(t)}</button>`).join('')}`:'';el.querySelectorAll('[data-custom]').forEach(b=>b.addEventListener('click',()=>addError(b.dataset.custom,'custom')));}
  function openSheet(){ensureSheet();const t=state.target,r=currentRange();if(!t||!r)return;$('qmarkTargetWord').textContent=t.targetLevel==='ayah'?'الآية كاملة':t.word;$('qmarkTargetMeta').textContent=`سورة ${r.surah||''} · الآية ${t.ayah} · ${targetDescriptor(t)}`;$('qmarkTargetContext').textContent=ctxLabel(state.context);const meaningButton=$('qmarkWordMeaning');if(meaningButton)meaningButton.hidden=t.targetLevel==='ayah';const currentHead=document.querySelector('#qmarkCurrent .qmark-current-head b');if(currentHead)currentHead.textContent=t.targetLevel==='ayah'?'العلامات على هذه الآية':'العلامات على هذه الكلمة';renderCharPicker();renderCurrent();const s=$('quranErrorSheet');s.hidden=false;s.classList.remove('minimized');const minimized=$('qmarkMinimize');if(minimized){minimized.textContent='▾ تصغير';minimized.setAttribute('aria-expanded','true');}document.getElementById('quranTextModal')?.classList.add('qmark-inspecting');document.getElementById('quranTextModal')?.classList.remove('qmark-minimized');requestAnimationFrame(()=>s.classList.add('open'));}
  function closeSheet(){const s=$('quranErrorSheet');if(!s)return;s.classList.remove('open');document.getElementById('quranTextModal')?.classList.remove('qmark-inspecting','qmark-minimized');setTimeout(()=>{if(!s.classList.contains('open'))s.hidden=true;},160);}
  function persistSessionErrorsNow(){try{renderSessionErrors();scheduleDraftSave();if(typeof saveDraftNow==='function')saveDraftNow();}catch(_){} }
  function addError(type,group){
    type=cleanType(type);if(!state.target||!type)return;const r=currentRange();if(!r)return;group=['pronunciation','memory','tajweed','custom'].includes(group)?group:(presetGroup(type)||'custom');
    const duplicate=quranErrors().find(e=>sameTarget(e,state.target)&&e.type===type&&e.mode===state.context&&!e.resolved);if(duplicate){try{toast(targetIsChar()?'هذا النوع مسجل بالفعل على نفس الحرف':state.target.targetLevel==='ayah'?'هذا النوع مسجل بالفعل على الآية':'هذا النوع مسجل بالفعل على نفس الكلمة','info');}catch(_){}return;}
    const level=state.target.targetLevel==='ayah'?'ayah':targetIsChar()?'char':'word';
    const row={id:errorId(),type,group,at:now(),source:'quran-word',mode:state.context,surah:r.surah||'',surahId:Number(r.chapter)||0,ayah:Number(state.target.ayah),wordIndex:level==='ayah'?-1:Number(state.target.wordIndex),word:level==='ayah'?'الآية كاملة':String(state.target.word||'').slice(0,120),ayahText:String(state.target.ayahText||'').slice(0,1200),targetLevel:level,charIndex:targetIsChar()?Number(state.target.charIndex):-1,charText:targetIsChar()?String(state.target.charText||'').slice(0,20):'',resolved:false,resolvedAt:''};
    currentErrors().push(row);persistSessionErrorsNow();renderCurrent();paintAllWords();refreshPanel();
  }
  function findById(id){return currentErrors().find(x=>x?.id===id);}
  function toggleResolved(id){const e=findById(id);if(!e)return;e.resolved=!e.resolved;e.resolvedAt=e.resolved?now():'';persistSessionErrorsNow();renderCurrent();paintAllWords();}
  function removeError(id){const list=currentErrors(),i=list.findIndex(x=>x?.id===id);if(i<0)return;list.splice(i,1);persistSessionErrorsNow();renderCurrent();paintAllWords();refreshPanel();}
  function renderCurrent(){
    if(!state.target)return;
    const rows=quranErrors().filter(e=>sameWord(e,state.target));
    $('qmarkWordCount').textContent=String(rows.length);
    const el=$('qmarkCurrentList');if(!el)return;
    el.innerHTML=rows.length?rows.map(e=>{
      const targetMeta=rowIsChar(e)?` · الحرف «${esc(e.charText||'')}»`:e.targetLevel==='ayah'?' · الآية كاملة':'';
      return `<div class="qmark-current-item ${e.resolved?'resolved':''}"><div><b>${esc(e.type)}</b><small>${esc(ctxLabel(e.mode))}${targetMeta}${e.resolved?' · تم التصحيح':''}</small></div><div><button type="button" data-resolve="${esc(e.id||'')}">${e.resolved?'إعادة فتح':'✓ تم التصحيح'}</button><button type="button" class="danger" data-remove="${esc(e.id||'')}">حذف</button></div></div>`;
    }).join(''):'<p class="qmark-empty">لم تُسجل علامة على هذا الموضع بعد.</p>';
    el.querySelectorAll('[data-resolve]').forEach(b=>b.addEventListener('click',()=>toggleResolved(b.dataset.resolve)));
    el.querySelectorAll('[data-remove]').forEach(b=>b.addEventListener('click',()=>removeError(b.dataset.remove)));
  }
  function openWordMeaning(){
    const t=state.target,r=currentRange();if(!t||t.targetLevel==='ayah'||!r)return;
    const api=g.BoardTafsir||g.ImamApp?.BoardTafsir;
    if(api?.openWord){closeSheet();api.openWord({chapter:Number(r.chapter),surah:String(r.surah||''),ayah:Number(t.ayah),word:String(t.word||''),verseText:String(t.ayahText||'')});}
    else toast('خدمة معاني الكلمات غير محمّلة. حدّث التطبيق ثم أعد المحاولة.','error');
  }
  function closeAyahActions(){const el=$('qmarkAyahActions');if(el)el.hidden=true;}
  function openAyahActions(ayahEl){
    const r=currentRange(),ayah=Number(ayahEl?.dataset?.ayah);if(!r||!Number.isInteger(ayah)||ayah<1)return;
    const raw=String(ayahEl.dataset.qmarkRaw||ayahEl.textContent||'').replace(/\s+\d+\s*$/,'').trim();
    let box=$('qmarkAyahActions');
    if(!box){box=document.createElement('div');box.id='qmarkAyahActions';box.className='qmark-ayah-actions';box.hidden=true;box.innerHTML=`<div class="qmark-ayah-backdrop" data-ayah-close="1"></div><section class="qmark-ayah-card" role="dialog" aria-modal="true" aria-label="خيارات الآية"><header><div><small id="qmarkAyahMeta"></small><b>ماذا تريد أن تفعل بهذه الآية؟</b></div><button type="button" data-ayah-close="1" aria-label="إغلاق">✕</button></header><p id="qmarkAyahText"></p><div class="qmark-ayah-actions-grid"><button type="button" id="qmarkAyahTafsir"><span>📖</span><b>تفسير الآية</b><small>معنى الآية من مصادر موثوقة</small></button><button type="button" id="qmarkAyahError"><span>✎</span><b>إضافة موضع خطأ</b><small>تسجيل خطأ على الآية كاملة</small></button></div></section>`;document.body.appendChild(box);
      box.addEventListener('click',e=>{if(e.target?.dataset?.ayahClose)closeAyahActions();});
      $('qmarkAyahTafsir').addEventListener('click',()=>{const d=box._detail;closeAyahActions();const api=g.BoardTafsir||g.ImamApp?.BoardTafsir;if(api?.openAyah)api.openAyah(d);else toast('واجهة التفسير غير محمّلة في هذه الصفحة','error');});
      $('qmarkAyahError').addEventListener('click',()=>{const d=box._detail;closeAyahActions();state.target={ayah:d.ayah,wordIndex:-1,word:'الآية كاملة',ayahText:d.verseText,targetLevel:'ayah',charIndex:null,charText:'',el:d.ayahEl};openSheet();});
    }
    const detail={chapter:Number(r.chapter),surah:String(r.surah||''),ayah,verseText:raw,ayahEl};box._detail=detail;
    $('qmarkAyahMeta').textContent=`سورة ${detail.surah} · الآية ${ayah}`;$('qmarkAyahText').textContent=raw;box.hidden=false;
  }
  function installAyahActions(){const c=$('quranVerseContent');if(!c||c.dataset.qmarkAyahActions==='1')return;c.dataset.qmarkAyahActions='1';c.addEventListener('click',ev=>{const num=ev.target?.closest?.('.quran-ayah-num');if(!num)return;const modal=$('quranTextModal');if(modal?.classList.contains('ia27-selecting-range'))return;const ayahEl=num.closest('.quran-ayah');if(!ayahEl)return;ev.preventDefault();ev.stopPropagation();ev.stopImmediatePropagation?.();openAyahActions(ayahEl);},true);}
  function installPanel(){
    const note=$('quranSourceNote');if(!note||$('quranCorrectionPanel'))return;const panel=document.createElement('div');panel.id='quranCorrectionPanel';panel.className='qmark-panel';panel.innerHTML=`<div class="qmark-panel-top"><button type="button" id="qmarkToggle" class="qmark-toggle">✎ تفعيل وضع التصحيح</button><label><span>مرحلة القراءة</span><select id="qmarkContext"><option value="new_read">الحفظ الجديد — قراءة الطالب</option><option value="talaqqin">التلقين — ترديد خلف الشيخ</option><option value="recitation">التسميع</option><option value="review">المراجعة</option></select></label><span id="qmarkCount" class="qmark-count">0 علامات</span><button type="button" id="qmarkPreviewImage" class="qmark-preview">▣ معاينة بطاقة التصحيح</button><button type="button" id="qmarkShareImage" class="qmark-share">↗ مشاركة الصورة</button></div><div id="qmarkPhaseSummary" class="qmark-phase-summary" aria-label="أخطاء كل مرحلة"></div><div id="qmarkHint" class="qmark-hint"></div><div class="qmark-legend"><span class="pronunciation">نطق/حروف</span><span class="memory">حفظ/تردد</span><span class="tajweed">تجويد</span><span class="custom">مخصص</span><span class="char">تحديد حرف</span><span class="resolved">تم التصحيح</span></div>`;note.insertAdjacentElement('afterend',panel);$('qmarkToggle').addEventListener('click',toggle);$('qmarkContext').addEventListener('change',e=>setContext(e.target.value));$('qmarkPreviewImage').addEventListener('click',previewCurrentDraftImage);$('qmarkShareImage').addEventListener('click',shareCurrentDraftImage);refreshPanel();
  }
  function updateContextForOpen(kind){if(kind==='new')setContext('new_read');else if(kind==='talaqqin')setContext('talaqqin');else if(kind==='review')setContext('review');else setContext('recitation');}
  function installWordActions(c){
    if(!c||c.dataset.qmarkWordActions==='1')return;
    c.dataset.qmarkWordActions='1';
    c.addEventListener('click',ev=>{
      const word=ev.target?.closest?.('.qmark-word');if(!word||!c.contains(word))return;
      if(document.getElementById('quranTextModal')?.classList.contains('ia27-selecting-range'))return;
      const ch=ev.target?.closest?.('.qmark-char');
      ev.preventDefault();ev.stopPropagation();ev.stopImmediatePropagation?.();
      onWordClick(word,ch?Number(ch.dataset.charIndex):null);
    },true);
  }
  function bindContent(){
    const c=$('quranVerseContent');if(!c)return null;
    if(state.boundContent!==c){
      state.observer?.disconnect();state.boundContent=c;state.observer=null;
      state.observer=new MutationObserver(()=>decorate());
      state.observer.observe(c,{childList:true,subtree:true});
    }
    installAyahActions();installWordActions(c);return c;
  }
  function observe(){
    installPanel();ensureSheet();bindContent();
    if(!state.rootObserver&&document.body){
      state.rootObserver=new MutationObserver(()=>{
        installPanel();
        if($('quranVerseContent')!==state.boundContent){bindContent();decorate();}
      });
      state.rootObserver.observe(document.body,{childList:true,subtree:true});
    }
    decorate();
  }
  function hookOpeners(){
    const originalNew=g.openQuranTextModal;if(typeof originalNew==='function')g.openQuranTextModal=async function(...args){updateContextForOpen('new');const out=await originalNew.apply(this,args);setTimeout(()=>{bindContent();decorate();},0);return out;};
    const originalPrev=g.openPrevQuranText;if(typeof originalPrev==='function')g.openPrevQuranText=function(key,...args){updateContextForOpen(key==='new'?'recitation':'review');const out=originalPrev.call(this,key,...args);setTimeout(()=>{bindContent();decorate();},0);return out;};
    const originalRange=g.openQuranRangeText;if(typeof originalRange==='function')g.openQuranRangeText=function(...args){const out=originalRange.apply(this,args);setTimeout(()=>{bindContent();decorate();},0);return out;};
  }
  function installPersistenceBridges(){
    const legacy=g.ImamApp?.Legacy;if(!legacy)return;
    const baseCapture=g.captureDraft,baseApply=g.applyDraft,baseBuild=g.buildSesData;
    if(typeof baseCapture==='function')legacy.override('captureDraft',function(...args){const d=baseCapture.apply(this,args)||{};d.recitationErrors=currentErrors().map(x=>({...x}));return d;},'v11.2.0-error1.2');
    if(typeof baseApply==='function')legacy.override('applyDraft',function(d,...args){const out=baseApply.call(this,d,...args);try{V8.sessionErrors=Array.isArray(d?.recitationErrors)?d.recitationErrors.map(x=>({...x})):[];renderSessionErrors();setTimeout(paintAllWords,0);}catch(_){}return out;},'v11.2.0-error1.2');
    if(typeof baseBuild==='function')legacy.override('buildSesData',function(...args){const d=baseBuild.apply(this,args)||{};d.recitationErrors=currentErrors().map(x=>({...x}));return d;},'v11.2.0-error1.2');
  }
  function rowsForImage(ses){return quranErrors(ses?.recitationErrors||[]).filter(x=>x.surah&&x.ayah);}
  // Small, sharp PNG sheets prevent Android/WhatsApp from shrinking one extremely tall image.
  // Never omit an error even when the same verse has many individual marks.
  function snapshotPages(ses){
    const all=rowsForImage(ses),pages=[];
    for(const ph of ['new','recitation','review']){
      const rows=all.filter(x=>phase(x.mode)===ph);let current=[],verses=new Set();
      for(const row of rows){const verse=`${row.surahId}:${row.ayah}`;
        if(current.length>=12||(verses.size>=2&&!verses.has(verse))){pages.push({phase:ph,rows:current});current=[];verses=new Set();}
        current.push(row);verses.add(verse);
      }
      if(current.length)pages.push({phase:ph,rows:current});
    }
    return pages;
  }
  function pageSession(ses,page){return {...ses,recitationErrors:page.rows};}

  function groupRows(rows){const m=new Map();for(const e of rows){const k=`${e.surahId||0}:${e.ayah}`;if(!m.has(k))m.set(k,{surah:e.surah,surahId:e.surahId,ayah:e.ayah,text:e.ayahText||'',errors:[]});const g=m.get(k);if(!g.text&&e.ayahText)g.text=e.ayahText;g.errors.push(e);}return [...m.values()].sort((a,b)=>(a.surahId-b.surahId)||(a.ayah-b.ayah));}
  function rounded(ctx,x,y,w,h,r,fill){r=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
  function snapshotColor(e){if(e.resolved)return '#DDF4E5';const g=colorClass(e.type,e);if(g==='pronunciation')return '#FFE2D7';if(g==='tajweed')return '#DCEAFF';if(g==='custom')return '#EFE3FF';return '#FFF0BF';}
  function snapshotStroke(e){if(e.resolved)return '#4D9B62';const g=colorClass(e.type,e);if(g==='pronunciation')return '#DB6A4A';if(g==='tajweed')return '#5D83C4';if(g==='custom')return '#8A64BF';return '#C69B35';}
  function charUnderlineBox(ctx,word,charIndex,rightX,baselineY){
    const chars=graphemes(word);if(charIndex<0||charIndex>=chars.length)return null;
    const prefix=chars.slice(0,charIndex).join(''),through=chars.slice(0,charIndex+1).join('');
    const prefixW=ctx.measureText(prefix).width,throughW=ctx.measureText(through).width;
    const charW=Math.max(9,throughW-prefixW);return{x:rightX-throughW,w:charW,y:baselineY+10};
  }
  // Legacy heading: بطاقة مواضع التصحيح في التلاوة; now generated as phase-labeled PNG pages.
  function buildSnapshotCanvas(st,ses){
    const groups=groupRows(rowsForImage(ses)),rows=rowsForImage(ses),W=1080,maxGroups=3,temp=document.createElement('canvas');
    const scale=2,logicalHeight=Math.min(4600,1080+groups.length*330+rows.length*75);
    temp.width=W*scale;temp.height=logicalHeight*scale;
    const c=temp.getContext('2d');c.scale(scale,scale);c.fillStyle='#F7F3E8';c.fillRect(0,0,W,logicalHeight);c.direction='rtl';c.textAlign='right';
    // Premium document header.
    c.fillStyle='#0F5136';c.fillRect(0,0,W,156);c.fillStyle='#D6B75C';c.fillRect(0,150,W,6);c.fillStyle='#FFFFFF';c.font='700 38px Arial';c.fillText(stateSettings().circle||'أكاديمية الإمام لتحفيظ القرآن الكريم',W-52,58);c.font='700 27px Arial';c.fillText(`بطاقة ${phaseLabel(phase(rows[0]?.mode||'recitation'))}`,W-52,108);
    c.textAlign='left';c.font='700 20px Arial';c.fillStyle='#D9EADF';c.fillText('بالقرآن نحيا',52,82);c.textAlign='right';
    const unresolved=rows.filter(x=>!x.resolved),resolved=rows.filter(x=>x.resolved);let y=205;
    c.fillStyle='#1D3024';c.font='700 31px Arial';c.fillText(st?.name||'الطالب',W-52,y);c.fillStyle='#6E786F';c.font='20px Arial';c.fillText(`${new Date(ses?.date||Date.now()).toLocaleDateString('ar-EG',{year:'numeric',month:'long',day:'numeric'})} · ${ctxLabel(rows.find(x=>!x.resolved)?.mode||rows[0]?.mode||'recitation')}`,W-52,y+35);
    const stats=[{n:rows.length,l:'إجمالي العلامات',bg:'#EDF4EF',fg:'#145A3A'},{n:unresolved.length,l:'تحتاج مراجعة',bg:'#FFF0E6',fg:'#A94E32'},{n:resolved.length,l:'تم تصحيحها',bg:'#E8F5EC',fg:'#347A49'}];let sx=W-52;for(const x of stats){rounded(c,sx-250,y+65,230,88,16,x.bg);c.fillStyle=x.fg;c.font='700 31px Arial';c.fillText(String(x.n),sx-38,y+103);c.font='700 15px Arial';c.fillText(x.l,sx-38,y+130);sx-=246;}y+=190;
    const legend=[['#DB6A4A','نطق/حروف'],['#C69B35','حفظ/تردد'],['#5D83C4','تجويد'],['#8A64BF','مخصص'],['#4D9B62','تم التصحيح']];let lx=W-52;c.font='16px Arial';for(const [col,label] of legend){const tw=c.measureText(label).width;c.fillStyle=col;c.fillRect(lx-14,y,10,10);c.fillStyle='#5D6962';c.fillText(label,lx-20,y+10);lx-=tw+62;}y+=52;
    for(const grp of groups.slice(0,maxGroups)){
      rounded(c,38,y-24,W-76,62,15,'#E5EFE8');c.fillStyle='#174F36';c.font='700 23px Arial';c.fillText(`سورة ${grp.surah} — الآية ${grp.ayah}`,W-58,y+14);y+=78;
      const text=grp.text||grp.errors.filter(e=>e.targetLevel!=='ayah').sort((a,b)=>a.wordIndex-b.wordIndex).map(e=>e.word).join(' '),words=String(text).split(/\s+/).filter(Boolean),byIndex=new Map(),ayahErrors=grp.errors.filter(e=>e.targetLevel==='ayah');for(const e of grp.errors){if(e.targetLevel==='ayah')continue;if(!byIndex.has(Number(e.wordIndex)))byIndex.set(Number(e.wordIndex),[]);byIndex.get(Number(e.wordIndex)).push(e);}
      c.font='40px "Traditional Arabic","Amiri",serif';c.textAlign='right';c.direction='rtl';let x=W-58;const left=58,gap=16,lineH=76;
      for(let i=0;i<words.length;i++){
        const word=words[i],mw=c.measureText(word).width;if(x-mw<left){x=W-58;y+=lineH;}
        const errs=byIndex.get(i)||[],wordErrs=errs.filter(e=>!rowIsChar(e)),charErrs=errs.filter(rowIsChar);
        if(wordErrs.length)rounded(c,x-mw-7,y-46,mw+14,59,9,snapshotColor(wordErrs.find(e=>!e.resolved)||wordErrs[0]));
        c.fillStyle='#17251C';c.fillText(word,x,y);
        for(const e of charErrs){const box=charUnderlineBox(c,word,Number(e.charIndex),x,y);if(!box)continue;c.strokeStyle=snapshotStroke(e);c.lineWidth=7;c.lineCap='round';c.beginPath();c.moveTo(box.x+2,box.y);c.lineTo(box.x+box.w-2,box.y);c.stroke();}
        x-=mw+gap;
      }
      y+=55;c.font='700 18px Arial';
      if(ayahErrors.length){const primary=ayahErrors.find(e=>!e.resolved)||ayahErrors[0],types=[...new Set(ayahErrors.map(e=>`${e.type}${e.resolved?' ✓':''}`))].join('، ');rounded(c,58,y-18,W-116,43,10,snapshotColor(primary));c.fillStyle=ayahErrors.some(e=>!e.resolved)?'#70472F':'#3A7149';c.fillText(`الآية كاملة: ${types}`,W-74,y+10);y+=50;}
      for(const [idx,errs] of [...byIndex.entries()].sort((a,b)=>a[0]-b[0])){
        const word=words[idx]||errs[0]?.word||'الموضع',types=[...new Set(errs.map(e=>`${rowIsChar(e)?`الحرف «${e.charText||''}» — `:''}${e.type}${e.resolved?' ✓':''}`))].join('، ');c.fillStyle=errs.some(e=>!e.resolved)?'#70472F':'#3A7149';c.fillText(`• ${word}: ${types}`,W-62,y);y+=31;
      }
      y+=34;if(y>logicalHeight-350)break;
    }
    if(groups.length>maxGroups){c.fillStyle='#8A5B22';c.font='700 19px Arial';c.fillText(`+ ${groups.length-maxGroups} آيات أخرى محفوظة في سجل الحصة`,W-52,y);y+=42;}
    if(unresolved.length){rounded(c,38,y,W-76,88,16,'#FFF7E8');c.fillStyle='#8A5B22';c.font='700 20px Arial';c.fillText('للمراجعة المنزلية',W-58,y+31);c.font='17px Arial';const focus=[...new Set(unresolved.slice(0,8).map(e=>`سورة ${e.surah} ${e.ayah}: ${e.word}${rowIsChar(e)?` (${e.charText})`:''}`))].join(' · ');c.fillText(focus.slice(0,115),W-58,y+62);y+=110;}
    c.fillStyle='#78827A';c.font='17px Arial';c.fillText('اللون الأخضر = تم التصحيح داخل الحصة · بقية العلامات تحتاج مراجعة وتثبيت',W-52,y+22);c.fillText(stateSettings().name?`المحفظ: ${stateSettings().name}`:'',W-52,y+49);const H=Math.min(logicalHeight,Math.max(620,y+82)),out=document.createElement('canvas');out.width=W*scale;out.height=H*scale;out.getContext('2d').drawImage(temp,0,0,W*scale,H*scale,0,0,W*scale,H*scale);return out;
  }
  async function canvasFile(canvas,st,index=1,total=1){
    let blob=await new Promise(resolve=>{try{canvas.toBlob(resolve,'image/png',1);}catch(_){resolve(null);}});
    if(!blob){const data=canvas.toDataURL('image/png'),bin=atob(data.split(',')[1]),u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);blob=new Blob([u8],{type:'image/png'});}
    const name=`quran-errors-${String(st?.name||'student').replace(/[^\p{L}\p{N}-]+/gu,'-').slice(0,40)}${total>1?`-${String(index).padStart(2,'0')}-of-${total}`:''}.png`;return new File([blob],name,{type:'image/png'});
  }
  function downloadFile(file){const u=URL.createObjectURL(file),a=document.createElement('a');a.href=u;a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1500);}
  async function snapshotFiles(st,ses){
    const pages=snapshotPages(ses),out=[];
    for(let i=0;i<pages.length;i++)out.push(await canvasFile(buildSnapshotCanvas(st,pageSession(ses,pages[i])),st,i+1,pages.length));
    return out;
  }
  async function shareSnapshotFile(files,st,msg=''){
    const arr=Array.isArray(files)?files:[files];if(!arr.length)return false;
    try{const out=await g.ImamTemporaryMedia.share(arr,{title:`بطاقات التصحيح — ${st?.name||''}`,text:String(msg||'')});if(out.unsupported)toast('المشاركة غير مدعومة؛ استخدم المعاينة والتنزيل فقط إذا رغبت','info');return !!(out.shared||out.cancelled);}catch(e){console.warn('[qmark] share failed',e);return false;}
  }
  async function shareErrorSnapshot(st,ses,msg=''){
    if(!rowsForImage(ses).length)return false;let files;
    try{files=await snapshotFiles(st,ses);}catch(e){console.warn('[qmark] snapshots failed',e);return false;}
    if(await shareSnapshotFile(files,st,msg))return true;
    try{toast('لم تتم المشاركة؛ لم يتم تنزيل أي صورة تلقائيًا','info');}catch(_){}
    return false;
  }
  function ensurePreview(){
    if($('qmarkPreview'))return;const el=document.createElement('div');el.id='qmarkPreview';el.className='qmark-preview-modal';el.hidden=true;el.innerHTML=`<div class="qmark-preview-backdrop" data-preview-close="1"></div><section class="qmark-preview-card" role="dialog" aria-modal="true" aria-label="معاينة بطاقة التصحيح"><header><div><small>معاينة قبل المشاركة</small><b>بطاقة مواضع التصحيح</b></div><button type="button" data-preview-close="1">✕</button></header><div class="qmark-preview-pages"><button type="button" id="qmarkPrevPage">السابق</button><span id="qmarkPageLabel">1 / 1</span><button type="button" id="qmarkNextPage">التالي</button></div><div class="qmark-preview-scroll"><img id="qmarkPreviewImg" alt="بطاقة مواضع التصحيح"></div><footer><button type="button" id="qmarkPreviewDownload">↓ تنزيل البطاقات</button><button type="button" id="qmarkPreviewShareCurrent" type="button">↗ البطاقة الحالية</button><button type="button" id="qmarkPreviewShare" class="primary">↗ مشاركة الكل</button></footer></section>`;document.body.appendChild(el);el.addEventListener('click',e=>{if(e.target?.dataset?.previewClose)closePreview();});$('qmarkPreviewDownload').addEventListener('click',()=>{for(const file of state.previewFiles)downloadFile(file);});$('qmarkPrevPage').addEventListener('click',()=>showPreviewPage(state.previewIndex-1));$('qmarkNextPage').addEventListener('click',()=>showPreviewPage(state.previewIndex+1));$('qmarkPreviewShareCurrent').addEventListener('click',async()=>{if(!state.previewFile)return;const st=findStudent($('sesSt')?.value);if(!await shareSnapshotFile(state.previewFile,st,''))toast('لم تتم المشاركة؛ لم يُنزّل الملف','info');});$('qmarkPreviewShare').addEventListener('click',async()=>{if(!state.previewFiles.length)return;const sid=$('sesSt')?.value,st=findStudent(sid),data=typeof g.buildSesData==='function'?g.buildSesData():{},ses={studentId:sid,date:$('sesDate')?.value||new Date().toISOString().slice(0,10),...data},msg=typeof g.buildWAMsg==='function'?g.buildWAMsg(st,ses):'';if(!await shareSnapshotFile(state.previewFiles,st,msg)){try{toast('لم تتم المشاركة؛ لم تُنزّل البطاقات','info');}catch(_){}}});
  }
  function showPreviewPage(i){
    const files=state.previewFiles;if(!files.length)return;state.previewIndex=Math.max(0,Math.min(i,files.length-1));
    if(state.previewUrl)URL.revokeObjectURL(state.previewUrl);
    state.previewFile=files[state.previewIndex];state.previewUrl=URL.createObjectURL(state.previewFile);
    $('qmarkPreviewImg').src=state.previewUrl;
    $('qmarkPageLabel').textContent=`بطاقة ${state.previewIndex+1} من ${files.length}`;
    $('qmarkPrevPage').disabled=state.previewIndex===0;$('qmarkNextPage').disabled=state.previewIndex===files.length-1;
  }
  function closePreview(){const el=$('qmarkPreview');if(el)el.hidden=true;if(state.previewUrl){URL.revokeObjectURL(state.previewUrl);state.previewUrl='';}$('qmarkPreviewImg')?.removeAttribute('src');state.previewFile=null;state.previewFiles=[];state.previewIndex=0;}
  function currentSnapshotData(){const sid=$('sesSt')?.value,st=findStudent(sid);if(!sid||!st)return null;const data=typeof g.buildSesData==='function'?g.buildSesData():{},dateKey=$('sesDate')?.value||new Date().toISOString().slice(0,10),ses={studentId:sid,date:dateKey,status:typeof sesStatus!=='undefined'?sesStatus:'حضر',...data};return{st,ses};}
  async function previewCurrentDraftImage(){
    const pack=currentSnapshotData();if(!pack){try{toast('اختر الطالب أولًا','error');}catch(_){}return;}if(!rowsForImage(pack.ses).length){try{toast('لا توجد علامات أخطاء لإنشاء بطاقة','info');}catch(_){}return;}ensurePreview();try{state.previewFiles=await snapshotFiles(pack.st,pack.ses);state.previewIndex=0;showPreviewPage(0);$('qmarkPreview').hidden=false;}catch(e){console.warn('[qmark] preview failed',e);try{toast('تعذر إنشاء معاينة بطاقة التصحيح','error');}catch(_){}}
  }
  function safeOpenWhatsApp(st,msg){
    try{
      if(typeof g.openWhatsApp==='function')return g.openWhatsApp(st,msg,{quiet:true});
      if(typeof openWhatsApp==='function')return openWhatsApp(st,msg);
    }catch(e){console.warn('[qmark] WhatsApp handoff failed',e);}
    try{toast('تعذر فتح واتساب — جرّب مرة أخرى','error');}catch(_){}
    return false;
  }
  async function shareCurrentDraftImage(){
    const pack=currentSnapshotData();if(!pack){try{toast('اختر الطالب أولًا','error');}catch(_){}return;}const {st,ses}=pack;
    if(!rowsForImage(ses).length){try{toast('لا توجد علامات أخطاء على النص لإنشاء صورة','info');}catch(_){}return;}
    const msg=typeof g.buildWAMsg==='function'?g.buildWAMsg(st,ses):'';
    const shared=await shareErrorSnapshot(st,ses,msg);
    if(!shared)try{toast('لم تُشارك الصورة. يمكنك إرسال التقرير النصي بصورة مستقلة.','info');}catch(_){}
  }
  function correctionDetailsText(ses){
    const rows=Array.isArray(ses?.recitationErrors)?ses.recitationErrors:[];
    const all=quranErrors(rows),simple=rows.filter(e=>e&&e.source!=='quran-word');
    if(!all.length&&!simple.length)return '';
    const sections=[];
    for(const ph of ['new','recitation','review']){
      const category=all.filter(x=>phase(x.mode)===ph).sort((a,b)=>(Number(a.resolved)-Number(b.resolved))||(Number(a.surahId)-Number(b.surahId))||(Number(a.ayah)-Number(b.ayah))||(Number(a.wordIndex)-Number(b.wordIndex)));
      if(!category.length)continue;
      // Never truncate the parent's text report. All recorded corrections, even
      // multiple marks on one word/letter, belong in the WhatsApp message.
      const lines=category.map(e=>`${e.resolved?'✓':'•'} سورة ${e.surah||'—'} ${e.ayah||''} — «${e.word||'—'}»${rowIsChar(e)?` — الحرف «${e.charText||''}»`:''}: ${e.type}${e.resolved?' (تم التصحيح)':''}`);
      sections.push(`*${phaseLabel(ph)} (${category.length})*\n${lines.join('\n')}`);
    }
    const out=[];
    if(all.length)out.push(`🪶 *مواضع التصحيح على النص*\n${sections.join('\n\n')}`);
    if(simple.length)out.push(`🧭 *أخطاء سجلها المحفظ (${simple.length})*\n${simple.map((e,i)=>`${i+1}. ${e.type||'خطأ غير مصنف'}${e.section?' — '+e.section:(e.mode?' — '+ctxLabel(e.mode):'')}${e.note?' — '+e.note:''}`).join('\n')}`);
    return `\n\n${out.join('\n\n')}`;
  }
  function appendCorrectionDetails(msg,ses){
    const base=String(msg||''),details=correctionDetailsText(ses);if(!base||!details||(base.includes('🪶 *مواضع التصحيح على النص*')||base.includes('🧭 *أخطاء سجلها المحفظ')))return base;
    // V10 detailed reports use a separator before the assignment/closing lines.
    // Insert corrections before that separator, never after the academy footer.
    for(const marker of [
      '\n\n━━━━━━━━━━\n📖 *التكليف للحصة القادمة*',
      '\n\n━━━━━━━━━━\n📖 *القادم*',
      '\n\n━━━━━━━━━━\nبارك الله',
      '\n\n📖 *التكليف للحصة القادمة*',
      '\n\n📖 *القادم*',
      '\n\n📝 *ملاحظات المحفظ*',
      '\n\nبارك الله',
      '\n\nأكاديمية الإمام'
    ])if(base.includes(marker))return base.replace(marker,details+marker);
    return base+details;
  }
  function installReportBridge(){
    const legacy=g.ImamApp?.Legacy;if(!legacy)return;
    const baseMode=g.buildWAMsgMode,baseMsg=g.buildWAMsg;
    if(typeof baseMode==='function')legacy.override('buildWAMsgMode',function(st,ses,mode='detailed'){return appendCorrectionDetails(baseMode.call(this,st,ses,mode),ses);},'v11.2.0-error2');
    if(typeof baseMsg==='function')legacy.override('buildWAMsg',function(st,ses){return appendCorrectionDetails(baseMsg.call(this,st,ses),ses);},'v11.2.0-error2');
  }
  function setSendButtonsBusy(on){
    const buttons=[$('saveSessionBtn'),$('saveSendSessionBtn'),...Array.from(document.querySelectorAll('#sessionWaModes button'))].filter(Boolean);
    buttons.forEach(button=>{
      if(on){if(!button.dataset.sendOriginalText)button.dataset.sendOriginalText=button.textContent;button.disabled=true;button.setAttribute('aria-busy','true');if(button.id==='saveSendSessionBtn')button.textContent='جارٍ حفظ الحصة وتجهيز واتساب…';}
      else{button.disabled=false;button.removeAttribute('aria-busy');if(button.dataset.sendOriginalText){button.textContent=button.dataset.sendOriginalText;delete button.dataset.sendOriginalText;}}
    });
  }
  function beginSend(){if(sendBusy){toast('جارٍ تنفيذ عملية الإرسال الحالية؛ انتظر لحظة قبل الضغط مرة أخرى.','info');return false;}sendBusy=true;clearTimeout(sendReleaseTimer);setSendButtonsBusy(true);return true;}
  function endSendLater(success){clearTimeout(sendReleaseTimer);if(success){sendReleaseTimer=setTimeout(()=>{sendBusy=false;setSendButtonsBusy(false);},1200);}else{sendBusy=false;setSendButtonsBusy(false);}}
  function installWhatsAppBridge(){
    const legacy=g.ImamApp?.Legacy;if(!legacy)return;
    // Stage 1.3: restore the original message-first UX.
    // Save & Send must open the guardian chat directly (wa.me/openWhatsApp path)
    // exactly as before Error Marking was introduced. Image sharing stays available
    // only from the explicit “مشاركة صورة الأخطاء” button, so it never intercepts
    // the normal WhatsApp workflow with the Android share sheet.
    legacy.override('saveAndSendWA',function(){
      if(!beginSend())return false;let success=false;
      try{
        let ses=null;try{ses=typeof g.saveSession==='function'?g.saveSession({silent:true,noCelebrate:true}):null;}catch(e){console.error('[qmark] save before WhatsApp failed',e);}
        const app=g.ImamApp||(g.ImamApp={});
        // Only the layer that knows the reason speaks: name it once, and let the panel and the footer stay quiet.
        const namedSave=()=>{const health=app.SaveHealth;
          if(health&&health.ok===false)return {ok:false,reason:'storage',message:health.message||'مساحة التخزين ممتلئة، فلم تُحفظ الحصة ولم تُفتح واتساب. حرّر مساحة وأعد الحفظ، أو صدّر JSON قبل الإغلاق.'};
          const why=String(app.LastSaveRefusal||'').trim();
          return {ok:false,reason:'refused',message:'لم تُحفظ الحصة.'+(why?' '+why+'.':'')+' لم تُفتح واتساب؛ أكمل الحقل ثم اضغط حفظ وإرسال.'};};
        if(!ses){const outcome=namedSave();app.SendOutcome=outcome;toast(outcome.message,'error');return false;}
        const st=findStudent(ses.studentId);if(!st){const outcome={ok:false,reason:'student',message:'حُفظت الحصة على الجهاز، لكن ملف الطالب غير متاح الآن. افتح ملف الطالب ثم أعد المشاركة؛ الحصة محفوظة.'};app.SendOutcome=outcome;toast(outcome.message,'error');return false;}
        const msg=typeof g.buildWAMsg==='function'?g.buildWAMsg(st,ses):'';const opened=safeOpenWhatsApp(st,msg);
        if(!opened){const bad=['phone','missing'].includes(String(app.LastWhatsAppRefusal||''));const outcome={ok:false,reason:bad?'phone':'handoff',canReshare:true,message:bad?'حُفظت الحصة على الجهاز. لم تُفتح محادثة ولي الأمر لأن رقم الواتساب غير صالح. صحّح الرقم من ملف الطالب ثم أعد المشاركة؛ الحصة محفوظة.':'حُفظت الحصة على الجهاز، لكن تعذر فتح واتساب. يمكنك إعادة مشاركة التقرير دون حفظ الحصة من جديد.'};app.SendOutcome=outcome;toast(outcome.message,'error');return false;}
        success=true;app.SendOutcome={ok:true,reason:'sent',message:''};toast('تم حفظ الحصة وفتح محادثة ولي الأمر. راجع الرسالة واضغط إرسال داخل واتساب.','success');return true;
      }finally{endSendLater(success);}
    },'v11.2.0-error1.3');
    if(typeof g.saveAndSendWAMode==='function')legacy.override('saveAndSendWAMode',function(mode){
      if(!beginSend())return false;let success=false;
      try{
        let ses=null;try{ses=typeof g.saveSession==='function'?g.saveSession({silent:true,noCelebrate:true}):null;}catch(e){console.error('[qmark] save mode before WhatsApp failed',e);}
        const appM=g.ImamApp||(g.ImamApp={});
        if(!ses){const health=appM.SaveHealth;const outcome=(health&&health.ok===false)?{ok:false,reason:'storage',message:health.message||'مساحة التخزين ممتلئة، فلم تُحفظ الحصة ولم تُفتح واتساب. حرّر مساحة وأعد الحفظ، أو صدّر JSON قبل الإغلاق.'}:{ok:false,reason:'refused',message:'لم تُحفظ الحصة.'+(String(appM.LastSaveRefusal||'').trim()?' '+String(appM.LastSaveRefusal).trim()+'.':'')+' لم تُفتح واتساب؛ أكمل الحقل ثم اضغط حفظ وإرسال.'};appM.SendOutcome=outcome;toast(outcome.message,'error');return false;}
        const st=findStudent(ses.studentId);if(!st){const outcome={ok:false,reason:'student',message:'حُفظت الحصة على الجهاز، لكن ملف الطالب غير متاح الآن. افتح ملف الطالب ثم أعد المشاركة؛ الحصة محفوظة.'};appM.SendOutcome=outcome;toast(outcome.message,'error');return false;}
        const msg=typeof g.buildWAMsgMode==='function'?g.buildWAMsgMode(st,ses,mode):(typeof g.buildWAMsg==='function'?g.buildWAMsg(st,ses):'');
        if(!safeOpenWhatsApp(st,msg)){const bad=['phone','missing'].includes(String(appM.LastWhatsAppRefusal||''));const outcome={ok:false,reason:bad?'phone':'handoff',canReshare:true,message:bad?'حُفظت الحصة على الجهاز. لم تُفتح محادثة ولي الأمر لأن رقم الواتساب غير صالح. صحّح الرقم من ملف الطالب ثم أعد المشاركة؛ الحصة محفوظة.':'حُفظت الحصة على الجهاز، لكن تعذر فتح واتساب. يمكنك إعادة مشاركة التقرير دون حفظ الحصة من جديد.'};appM.SendOutcome=outcome;toast(outcome.message,'error');return false;}
        success=true;appM.SendOutcome={ok:true,reason:'sent',message:''};toast('تم فتح محادثة ولي الأمر. يلزم الضغط على إرسال داخل واتساب.','success');return true;
      }finally{endSendLater(success);}
    },'v11.2.0-error1.3');
  }
  function init(){if(state.installed)return;state.installed=true;readPrefs();installPersistenceBridges();installPanel();ensureSheet();observe();bindContent();hookOpeners();installReportBridge();installWhatsAppBridge();refreshPanel();document.addEventListener('visibilitychange',()=>{if(document.hidden){savePrefs();if(currentErrors().length)try{saveDraftNow();}catch(_){}}});g.addEventListener?.('pagehide',()=>{savePrefs();if(currentErrors().length)try{saveDraftNow();}catch(_){}},{capture:true});}
  g.ImamTeacherErrorMarking={init,toggle,setContext,decorate,paintAllWords,closeSheet,shareErrorSnapshot,shareCurrentDraftImage,previewCurrentDraftImage,graphemes,snapshotPages,phaseStats};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(globalThis);
