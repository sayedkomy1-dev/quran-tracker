'use strict';
/* Imam Smart Board — self-contained education-only canvas; never rewrites Quran or academic records. */
(function(g){
const root=g.ImamApp||(g.ImamApp={});
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const state=()=>root.State||{};
const students=()=>Array.isArray(state().students)?state().students:[];
const currentUser=()=>String(g.WeLiveQuranAuth?.getAccess?.()?.user_id||g.WeLiveQuranAuth?.getProfile?.()?.user_id||'');
const canTeach=()=>{const a=g.WeLiveQuranAuth?.getAccess?.()||g.WeLiveQuranAuth?.getProfile?.();return a?.status==='active'&&['owner','teacher','supervisor'].includes(a.role);};
const notify=(s,t='info')=>g.toast?.(s,t);
const surprise=['أحسنت!','أحسنت يا بطل!','بارك الله فيك!','بارك الله في علمك!','رائع!','رائع جدًا!','ممتاز!','ممتاز يا بطل القرآن!','ما شاء الله!','ما شاء الله، تبارك الله!','فتح الله عليك!','زادك الله علمًا!','أبدعت!','أداء متميز!','تلاوة جميلة!','استمر يا بطل!','واصل التقدم!','أنت تستطيع!','محاولة جميلة!','جرب مرة أخرى!','لا بأس، أعد المحاولة!','اقتربت من الإجابة!','أحسنت، انتقل للآية التالية!','ننتظر منك أداء أجمل!','اللهم بارك!','جزاك الله خيرًا!','حفظك الله!','وفقك الله!','زادك الله حرصًا!','أنت نجم اليوم!'];
const kinds=['التسميع','الحفظ الجديد','المراجعة القريبة','المراجعة البعيدة','مراجعة السور','مراجعة الأجزاء','مراجعة الأحزاب','مراجعة الأرباع','تحديد المستوى','التجويد'];
const emotions=['🎈','💚','⭐','👏','🏆','🌟'];
let active=false,sessionUser='',channel=null,display=null,displaySecret='',timer=null,audio=null,tts=null,pointer=false,poly=null,paintTool='pen',version=0;
let displayHeartbeat=null, autosaveTimer=null, quranRequest=0, prepEditing=null, timelineTimer=null;
let timerElapsed=0,timerPreset=0,timerStartedAt=0;
let nativeEditor=null, nativePlaceholder=null, nativeEditorStudent='', accountWatch=null;
const SAFE_STAGE_TYPES=['ترحيب','مراجعة','حفظ جديد','شرح','تجويد','سؤال','نشاط','تسميع','ختام'];
const cleanText=(s,n=500)=>String(s??'').slice(0,n);
const cleanNumber=(n,min,max,fallback)=>Number.isFinite(Number(n))?Math.max(min,Math.min(max,Math.trunc(Number(n)))):fallback;
function stageTemplate(type='شرح'){return{id:newId(),type:SAFE_STAGE_TYPES.includes(type)?type:'شرح',title:type,chapter:b.chapter,from:b.from,to:b.to,minutes:3,prompt:'',publicExplanation:'',hide:false};}
function validRange(c,f,t){const list=typeof S!=='undefined'?S:[];return Number.isInteger(c)&&Number.isInteger(f)&&Number.isInteger(t)&&c>0&&!!list[c-1]&&f>=1&&t>=f&&t<=Number(list[c-1].a)&&t-f<=100;}

let b={studentId:'',groupFilter:'',chapter:1,from:1,to:5,activity:kinds[0],verse:1,verses:[],hides:[],curtain:[],reveal:0,drawings:[],redo:[],notes:[],privateNote:'',teacherWord:'',publicExplanation:'',effect:'',muted:false,volume:85,pausedDisplay:false,focus:false,lens:false,game:'',prepare:false,preparations:[],lesson:[],stepIndex:0,activePrepId:'',timerSeconds:0,timerStarted:0,displayMode:'normal',fontSize:29,studentFirstName:true,scienceBook:'التفسير الميسر',sessionId:'',dirty:false,savedAt:0,pages:[],pageIndex:0};
function ownerKey(){return currentUser()?`imam:board:v1:${currentUser()}`:null;}
function assertUser(){if(!currentUser()||!canTeach())throw Error('هذه السبورة للمحفظ المصرح له فقط');}
function readStore(){
 assertUser();
 // Two device-local stores can be written at different points in the boot cycle.
 // Never prefer an older copy simply because the settings object is available first.
 const packed=state().settings?.imamSmartBoardData;
 const scoped=packed?.owner===currentUser()&&packed.data&&typeof packed.data==='object'?packed.data:null;
 let local=null;
 try{const d=JSON.parse(localStorage.getItem(ownerKey())||'null');if(d&&typeof d==='object'&&!Array.isArray(d))local=d;}catch(_){}
 if(!scoped)return local||{};
 if(!local)return scoped;
 return Number(local.updatedAt||0)>Number(scoped.updatedAt||0)?local:scoped;
}
function writeStore(data){assertUser();const copy={...data,updatedAt:Date.now()};const text=JSON.stringify(copy);if(text.length>800000)throw Error('مساحة السبورة ممتلئة، صدّر أو أرشف الجلسات القديمة');localStorage.setItem(ownerKey(),text);const cfg=state().settings;if(cfg&&typeof cfg==='object'){cfg.imamSmartBoardData={owner:currentUser(),data:copy};const ok=g.__IMAM_BASE__?.save?.();if(ok===false)throw Error('تعذر حفظ نسخة الأكاديمية');}return copy;}
function newId(){return g.crypto?.randomUUID?.()||`board-${Date.now()}-${Math.random().toString(36).slice(2)}`;}
function newSession(studentId){return{id:newId(),studentId,chapter:1,from:1,to:5,activity:kinds[0],drawings:[],notes:[],privateNote:'',publicExplanation:'',lesson:[],status:'draft',createdAt:Date.now(),updatedAt:Date.now()};}
function flush(){if(!b.sessionId)return false;try{const base=readStore(),items=Array.isArray(base.sessions)?base.sessions:[];const existing=items.findIndex(x=>x.id===b.sessionId);pageSave();const record={id:b.sessionId,studentId:b.studentId,chapter:b.chapter,from:b.from,to:b.to,activity:b.activity,drawings:b.drawings,notes:b.notes,pages:b.pages,pageIndex:b.pageIndex,privateNote:b.privateNote,publicExplanation:b.publicExplanation,scienceBook:b.scienceBook,lesson:b.lesson,stepIndex:b.stepIndex,activePrepId:b.activePrepId,status:'draft',createdAt:existing>=0?items[existing].createdAt:Date.now(),updatedAt:Date.now()};if(existing>=0)items[existing]=record;else items.push(record);writeStore({...base,sessions:items.slice(-120)});b.dirty=false;b.savedAt=Date.now();status('المسودة محفوظة على هذا الجهاز');return true;}catch(e){status('تعذر الحفظ، لم تُحفظ المسودة');notify('تعذر حفظ السبورة. تحقق من المساحة المتاحة.','error');return false;}}
function dirty(){b.dirty=true;status('تغييرات لم تحفظ');clearTimeout(autosaveTimer);if(active&&b.studentId){autosaveTimer=setTimeout(()=>{if(active&&b.dirty&&sessionUser===currentUser())flush();},1400);}}
function status(v){const el=$('ib-status');if(el)el.textContent=v;}
function closeStudentDisplay(){clearInterval(displayHeartbeat);displayHeartbeat=null;channel?.close();channel=null;try{if(display&&!display.closed)display.close();}catch(_){}display=null;displaySecret='';}
function exit(){if(b.dirty&&!flush())return;closeNativeEditor();active=false;clearInterval(accountWatch);accountWatch=null;resetView();clearTimeout(autosaveTimer);clearInterval(timelineTimer);quranRequest++;stopTimer();shutdownAudio();closeStudentDisplay();$('imam-board-root')?.remove();}
// Exit without recreating an editor already open in the lesson. Never reset unsaved input.
let ia20ReturnState=null;
function returnToSession(){
 if(!active||!accountStillValid())return;
 const alreadyInSession=document.getElementById('pg-session')?.classList.contains('on');
 if(b.dirty&&!flush())return;
 exit();
 if(!active&&!alreadyInSession&&typeof g.goPage==='function')g.goPage?.('session');
 const restore=ia20ReturnState;ia20ReturnState=null;
 if(restore){
   if(restore.studentId&&$('sesSt')?.value!==restore.studentId){/* Never switch an editor silently. */}
   g.requestAnimationFrame?.(()=>g.scrollTo?.({top:restore.scrollY,behavior:'instant'}));
 }
}
function dropPrivateBoardOnAccountChange(){
 // Do NOT flush another account's drafts or display its private state.
 if(!active||accountStillValid())return;
 closeNativeEditor();active=false;clearInterval(accountWatch);accountWatch=null;
 clearTimeout(autosaveTimer);clearInterval(timelineTimer);quranRequest++;stopTimer();shutdownAudio();closeStudentDisplay();
 $('imam-board-root')?.remove();
 b.studentId='';b.verses=[];b.privateNote='';b.lesson=[];b.drawings=[];b.sessionId='';b.dirty=false;
}
function accountStillValid(){return active&&!!sessionUser&&currentUser()===sessionUser&&canTeach();}

function chooseStudent(id){if(id===b.studentId)return;if(b.dirty&&!flush())return; const st=students().find(s=>String(s.id)===String(id));if(!st&&id)return notify('هذا الطالب غير موجود في كشف الحساب','error');// A display opened for a previous student must never receive the new student's content.
closeStudentDisplay();shutdownAudio();quranRequest++;resetView();b.preview=false;b.studentId=id;b.sessionId=newId();b.drawings=[];b.notes=[];b.pages=[];b.pageIndex=0;b.lesson=[];b.activePrepId='';b.stepIndex=0;b.rangeParts=[];b.partIndex=0;b.publicExplanation='';b.privateNote='';b.verses=[];b.verse=b.from;b.teacherWord='';b.dirty=!!id;const priv=$('ib-private'),pub=$('ib-public');if(priv)priv.value='';if(pub)pub.value='';updateStudents();updateAssignments();renderScience();updateSummary();updateTimeline();if($('ib-verses'))$('ib-verses').textContent='اختر نطاق الآيات للطالب الحالي.';drawCanvas();if(id)loadStudentAssignmentOnBoard();}

function recentStudentSession(id){return [...(state().sessions||[])].filter(s=>String(s.studentId)===String(id)&&s.status==='حضر').sort((a,b)=>String(b.date||b.updatedAt||'').localeCompare(String(a.date||a.updatedAt||'')))[0]||null;}
function activeAssignment(type){const ses=recentStudentSession(b.studentId);if(!ses)return null;const key=type==='الحفظ الجديد'?'new':type==='المراجعة القريبة'?'rec':type==='المراجعة البعيدة'?'far':null;if(!key)return null;const row=ses[key];if(!row?.surah)return null;const list=typeof S!=='undefined'?S:[];const ix=list.findIndex(s=>s.n===String(row.surah).replace(/^سورة /,''));if(ix<0)return null;let from=row.full?1:Number(row.from),to=row.full?list[ix].a:Number(row.to);if(!(from>=1&&to>=from&&to<=list[ix].a))return null;return{chapter:ix+1,from,to};}
// A teacher opening the board for a student sees that student's LAST SAVED
// assignment immediately. No write to the official session or guardian portal.
function loadStudentAssignmentOnBoard(){
 if(!b.studentId||!accountStillValid())return false;
 const list=typeof S!=='undefined'?S:[];
 const choices=['الحفظ الجديد','المراجعة القريبة','المراجعة البعيدة'];
 for(const label of choices){
  const range=activeAssignment(label);
  if(!range||!list[range.chapter-1])continue;
  const limitedTo=Math.min(range.to,range.from+100); // Board reader's safe window.
  if(!validRange(range.chapter,range.from,limitedTo))continue;
  b.activity=label;b.chapter=range.chapter;b.from=range.from;b.to=limitedTo;b.verse=range.from;
  const chapter=$('ib-chapter'),from=$('ib-from'),to=$('ib-to');
  if(chapter)chapter.value=String(range.chapter);if(from)from.value=String(range.from);if(to)to.value=String(limitedTo);
  updateActivity();loadVerses();
  if(limitedTo<range.to)notify('التكليف أطول من ١٠١ آية؛ تعرض السبورة المقطع الأول ويمكن متابعة بقية الآيات لاحقًا','info');
  return true;
 }
 const reviews=['مراجعة السور','مراجعة الأجزاء'];
 for(const label of reviews){const r=reviewRanges(label)?.[0];if(!r||!validRange(r.chapter,r.from,r.to))continue;
  b.activity=label;b.chapter=r.chapter;b.from=r.from;b.to=r.to;
  if($('ib-chapter'))$('ib-chapter').value=String(r.chapter);
  if($('ib-from'))$('ib-from').value=String(r.from);
  if($('ib-to'))$('ib-to').value=String(r.to);
  updateActivity();loadVerses();return true;
 }
 return false;
}
function reviewRanges(type){
 const ses=recentStudentSession(b.studentId), list=typeof S!=='undefined'?S:[];
 if(!ses)return [];
 if(type==='مراجعة السور'){
  const name=String(ses.surahReview?.chips?.[0]||ses.reviewAssignments?.find(x=>x.type==='surah_group')?.items?.[0]?.surahName||'').replace(/^سورة\s*/, '').trim();
  const index=list.findIndex(x=>x.n===name);return index>=0?[{chapter:index+1,from:1,to:list[index].a}]:[];
 }
 if(!['مراجعة الأجزاء','مراجعة الأحزاب','مراجعة الأرباع'].includes(type))return [];
 const items=Array.isArray(ses.juz?.chips)?ses.juz.chips:[], structure=root.QuranStructure, carry=root.RecitationCarry;
 if(!items.length||!structure?.refFor||!carry?.parseJuzChip)return [];
 const known=typeof JZ!=='undefined'?JZ:[];
 const parsed=carry.parseJuzChip(items[0],known);
 if(!parsed)return [];
 const juz=known.indexOf(parsed.juzName)+1;
 if(juz<1)return [];
 const startQuarter=parsed.quarter||1,endQuarter=parsed.quarter||8;
 const begin=structure.refFor(juz,startQuarter);
 const end=endQuarter<8?structure.refFor(juz,endQuarter+1):juz<30?structure.refFor(juz+1,1):{surah:115,ayah:1};
 if(!begin||!end)return [];
 const ranges=[];
 for(let ch=begin.surah;ch<=Math.min(end.surah,114);ch++){
  const from=ch===begin.surah?begin.ayah:1;
  const to=ch===end.surah?end.ayah-1:list[ch-1]?.a;
  if(validRange(ch,from,to))ranges.push({chapter:ch,from,to});
  // A long surah range needs splitting to respect the Quran reader's 101-ayah cap.
  else if(Number.isInteger(to)&&to>=from&&list[ch-1])for(let f=from;f<=to;f+=101)ranges.push({chapter:ch,from:f,to:Math.min(to,f+100)});
 }
 return ranges;
}
function loadReviewPart(index){if(!b.rangeParts?.[index])return;const r=b.rangeParts[index];b.partIndex=index;b.chapter=r.chapter;b.from=r.from;b.to=r.to;$('ib-chapter').value=r.chapter;$('ib-from').value=r.from;$('ib-to').value=r.to;loadVerses();status(`مقطع ${index+1} من ${b.rangeParts.length}`);}
function updateAssignments(){const el=$('ib-assignments');if(!el)return;const ses=recentStudentSession(b.studentId);if(!ses){el.textContent='لا يوجد تكليف سابق متاح لهذا الطالب. يمكنك اختيار آيات للشرح دون إنشاء حصة.';return;}const rows=[['حفظ جديد',ses.new],['مراجعة قريبة',ses.rec],['مراجعة بعيدة',ses.far]];el.textContent=rows.map(([name,x])=>x?.surah?`${name}: ${x.surah} ${x.full?'كاملة':`${x.from||'?'}–${x.to||'?'}`}`:'').filter(Boolean).join(' | ')||'لا توجد مواضع مسجلة في آخر حصة';}
function chooseActivity(type){b.activity=type;b.rangeParts=[];b.partIndex=0;const review=reviewRanges(type);const r=activeAssignment(type)||review[0];if(review.length)b.rangeParts=review;if(r){b.chapter=r.chapter;b.from=r.from;b.to=r.to;const ch=$('ib-chapter'),start=$('ib-from'),end=$('ib-to');if(ch)ch.value=r.chapter;if(start)start.value=r.from;if(end)end.value=r.to;loadVerses();}dirty();updateActivity();updateSummary();}
function canShow(){return !!b.studentId&&!!students().some(s=>String(s.id)===String(b.studentId));}
function studentGroup(st){return String(st?.group||st?.groupName||'').trim();}
function visibleStudents(){return students().filter(s=>s&&s.id&&!s.archived&&s.status!=='مؤرشف'&&(!b.groupFilter||studentGroup(s)===b.groupFilter));}
function dayKey(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function attendanceToday(id){return [...(state().sessions||[])].reverse().find(x=>String(x.studentId)===String(id)&&String(x.sessionDate||x.date||'').slice(0,10)===dayKey())||null;}
function completedToday(id){const s=attendanceToday(id);return !!(s?.status==='حضر'&&s.completed===true);}
function absentToday(id){return ['غاب','إجازة','غائب'].includes(attendanceToday(id)?.status);}
function optionList(){return visibleStudents().map(s=>`<option value="${esc(s.id)}" ${String(s.id)===String(b.studentId)?'selected':''}>${esc(s.name||s.fullName||'طالب')}${completedToday(s.id)?' ✓':''}${absentToday(s.id)?' — غائب':''}</option>`).join('');}
function updateGroups(){const el=$('ib-group');if(!el)return;const groups=[...new Set(students().filter(s=>s&&!s.archived&&s.status!=='مؤرشف').map(studentGroup).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
 if(b.groupFilter&&!groups.includes(b.groupFilter))b.groupFilter='';
 el.innerHTML=`<option value="">جميع طلابي</option>${groups.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('')}`;el.value=b.groupFilter;
}
function updateQueue(){const el=$('ib-queue');if(!el)return;const rows=visibleStudents();const done=rows.filter(s=>completedToday(s.id)).length,absent=rows.filter(s=>absentToday(s.id)).length;
 el.textContent=`طلاب الكشف ${rows.length} · تم تسميعهم اليوم ${done} · غائب/إجازة ${absent} · ينتظرون ${Math.max(0,rows.length-done-absent)}`;
}
function ia20CompactBoardTools(){
  const groups=[
    ['ib-toolbox','✏️ أدوات الرسم المتقدمة',el=>el.dataset.tool&&['choose','pen','highlight','erase'].includes(el.dataset.tool)||['undo','redo'].includes(el.dataset.cmd)],
    ['ib-tools-bottom','⏱️ ألعاب ومؤقتات وأدوات أخرى',el=>['audio','stopAudio'].includes(el.dataset.cmd)||el.id==='ib-reciter']
  ];
  for(const [id,label,isPrimary] of groups){
    const host=document.querySelector('.'+id);if(!host||host.querySelector('.ia20-board-more'))continue;
    const more=document.createElement('details');more.className='ia20-board-more';
    const summary=document.createElement('summary');summary.textContent=label;more.append(summary);
    const items=document.createElement('div');items.className='ia20-board-more-items';
    [...host.children].filter(el=>!isPrimary(el)).forEach(el=>items.append(el));
    more.append(items);host.append(more);
    host.setAttribute('aria-label',id==='ib-toolbox'?'أدوات الرسم الأساسية والمتقدمة':'أدوات الصوت والتفاعل');
  }
}
function renderShell(){const root=document.createElement('div');root.id='imam-board-root';root.className='imam-board-root';root.dir='rtl';root.innerHTML=`<section class="ib-shell" role="dialog" aria-label="سبورة الإمام الذكية" aria-modal="true">
<header class="ib-header"><div class="ib-title"><b><svg class="ib-title-ico" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 6.4C10.4 5.2 8.3 4.7 5 4.9v12.2c3.3-.2 5.4.3 7 1.5 1.6-1.2 3.7-1.7 7-1.5V4.9c-3.3-.2-5.4.3-7 1.5z"/><path d="M12 6.4v12.2"/></svg><span>سبورة الإمام الذكية</span></b><small>استوديو الحصة القرآنية التفاعلية</small></div><div class="ib-buttons"><button data-cmd="returnSession" class="ib-return-session">↩ العودة إلى الحصة</button><button data-cmd="display">شاشة الطالب</button><button data-cmd="save">حفظ المسودة</button><details class="ib-header-tools"><summary>⋯ أدوات أخرى</summary><div class="ib-header-tools-list"><button data-cmd="reading" class="ib-rescue">↩ العودة إلى وضع القراءة</button><button data-cmd="pauseDisplay">إخفاء السبورة مؤقتًا</button><button data-cmd="expand">تكبير السبورة</button><button data-cmd="share">تجهيز للمشاركة</button><button data-cmd="export">تصدير ملخص PDF/HTML</button><button data-cmd="close">إغلاق السبورة</button></div></details></div></header>
<div class="ib-workspace"><aside class="ib-students"><h3>الطالب والحلقة</h3><label>الحلقة<select id="ib-group"><option value="">جميع طلابي</option></select></label><div class="ib-info" id="ib-queue" role="status"></div><label>اختر الطالب<select id="ib-student"><option value="">— اختر طالبًا —</option>${optionList()}</select></label><button type="button" data-cmd="studentProfile" class="ib-student-profile">🧭 الملف التربوي للطالب</button><div id="ib-student-info" class="ib-info"></div><div id="ib-assignments" class="ib-info" aria-live="polite"></div><div id="ib-timeline" class="ib-timeline" aria-label="خطوات الحصة المحضرة"></div><button data-cmd="previous">السابق</button><button data-cmd="nextStudent">التالي</button><h3>التحضير والجلسة</h3><button data-cmd="prepare">التحضير قبل الحصة</button><button data-cmd="timelinePrev">الخطوة السابقة</button><button data-cmd="timelineNext">الخطوة التالية</button><button data-cmd="loadDraft">استكمال جلسة محفوظة</button><button data-cmd="loadPrep">استخدام تحضير سابق</button><button data-cmd="wheel">اختيار طالب عشوائي</button><button data-cmd="new">جلسة جديدة</button><div id="ib-status" role="status" aria-live="polite">لم تبدأ الجلسة</div><label>ملاحظات خاصة بالمحفظ<textarea id="ib-private" placeholder="لا تُعرض للطالب"></textarea></label></aside>
<main class="ib-main"><div class="ib-activities" id="ib-activities">${kinds.map(t=>`<button data-activity="${esc(t)}">${esc(t)}</button>`).join('')}</div>
<div class="ib-range"><label>السورة <select id="ib-chapter"></select></label><label>من آية <input id="ib-from" type="number" min="1" value="1"></label><label>إلى آية <input id="ib-to" type="number" min="1" value="5"></label><button data-cmd="loadVerses">فتح الآيات</button><button data-cmd="previousPart">مقطع سابق</button><button data-cmd="nextPart">مقطع تالٍ</button><button data-cmd="prevAyah">◀ السابقة</button><button data-cmd="nextAyah">التالية ▶</button><button data-cmd="bigger">حجم +</button><button data-cmd="smaller">حجم −</button></div>
<div class="ib-toolbox" aria-label="أدوات السبورة">${[['choose','اختيار'],['pen','✏️ قلم'],['highlight','تمييز'],['erase','ممحاة'],['line','خط'],['arrow','سهم'],['rectangle','مستطيل'],['circle','دائرة'],['curtain','ستارة الآية'],['hide','إخفاء كلمة'],['focus','كشاف'],['lens','عدسة']].map(([id,t])=>`<button data-tool="${id}">${t}</button>`).join('')}<input type="color" id="ib-color" title="لون القلم" value="#b8852c"><select id="ib-width" aria-label="سمك القلم"><option value="2">رفيع</option><option value="5">متوسط</option><option value="9">عريض</option></select><button data-cmd="undo">تراجع</button><button data-cmd="redo">إعادة</button><button data-cmd="clear">مسح الرسم</button><button data-cmd="copyPrep">حفظ التحضير كقالب</button><button data-cmd="showAll">كشف الكل</button></div><div class="ib-pager" id="ib-pager" aria-label="صفحات السبورة"><button type="button" data-cmd="pagePrev" id="ib-page-prev" aria-label="الصفحة السابقة">‹</button><span id="ib-page-counter" role="status" aria-live="polite">صفحة ١ من ١</span><button type="button" data-cmd="pageNext" id="ib-page-next" aria-label="الصفحة التالية">›</button><button type="button" data-cmd="pageAdd" id="ib-page-add">+ صفحة</button><label class="ib-page-name">اسم الصفحة<input id="ib-page-title" type="text" maxlength="60" placeholder="آية / شرح / تدريب"></label></div>
<div class="ib-board-area" id="ib-area"><div id="ib-verses" class="ib-verses" aria-label="الآيات القرآنية"><p>اختر طالبًا أو افتح آيات للشرح من المصحف المعتمد.</p></div><svg id="ib-draw" aria-label="طبقة رسم منفصلة عن القرآن" xmlns="http://www.w3.org/2000/svg"></svg><div class="ib-effects" id="ib-effects" aria-hidden="true"></div></div>
<div class="ib-tools-bottom"><button data-cmd="audio">▶ التلاوة</button><button data-cmd="stopAudio">■ إيقاف الصوت</button><select id="ib-reciter"><option value="Husary_128kbps">الحصري</option><option value="Alafasy_128kbps">العفاسي</option><option value="MaherAlMuaiqly128kbps">المعيقلي</option></select><select id="ib-timer-preset" aria-label="نوع المؤقت"><option value="0">تصاعدي</option><option value="120">دقيقتان</option><option value="180">٣ دقائق</option><option value="300">٥ دقائق</option><option value="600">١٠ دقائق</option></select><button data-cmd="timer">⏱️ تشغيل/إيقاف</button><button data-cmd="timerReset">تصفير</button><span id="ib-clock" role="timer">00:00</span><button data-cmd="question">سؤال سريع</button><button data-cmd="completeGame">أكمل الآية</button><button data-cmd="tajweed">سؤال تجويد</button><button data-cmd="preview">معاينة العرض</button><button data-cmd="lesson">أنشطة التحضير</button></div>
<div class="ib-encourage"><label>التشجيع <select id="ib-cheer">${surprise.map(s=>`<option>${esc(s)}</option>`).join('')}</select></label><button data-cmd="cheer">تشجيع صوتي</button><button data-cmd="mute">كتم</button><label>مستوى الصوت <input id="ib-volume" type="range" min="0" max="100" value="85" aria-label="مستوى صوت التلاوة والتشجيع"></label>${emotions.map(x=>`<button data-emotion="${x}">${x}</button>`).join('')}</div>
</main><aside class="ib-science"><h3>التفسير ومعاني الكلمات</h3><label class="ib-book-picker">التفسير المختار<select id="ib-book-select">${(root.BoardCorpus?.BOOKS||['التفسير الميسر']).map(x=>`<option>${esc(x)}</option>`).join('')}</select></label><div id="ib-science-content">لم تحدد كلمة أو آية بعد.</div><div class="ib-science-controls"><button data-cmd="scienceImport">📥 استيراد بيانات المجمع</button><button data-cmd="scienceMultiImport">📚 فحص واستيراد تفاسير متعددة</button><button data-cmd="scienceEdit">إضافة/تعديل بطاقة مع المصدر</button><button data-cmd="scienceShare">إظهار البطاقة للطالب</button><button data-cmd="scienceQuiz">سؤال من البطاقة</button></div><button data-cmd="explain">إظهار شرح المحفظ للطالب</button><label>شرح عام معتمد للمشاركة<textarea id="ib-public" placeholder="شرح يكتبه المحفظ ويختار مشاركته"></textarea></label><button data-cmd="quranCorrection">تصحيح على النص القرآني</button><button data-cmd="session">التسميع والتقييم داخل السبورة</button><button data-cmd="finish">مراجعة اكتمال الحصة</button><p class="ib-small">عند فتح التسميع يظهر محرر الأكاديمية الأصلي داخل السبورة؛ نفس الأخطاء ونفس الحفظ والتقرير، دون سجل مكرر.</p><p class="ib-small">الرسم والتشجيع لا يسجلان تقييمات أو أخطاء رسمية تلقائيًا.</p></aside></div><div id="ib-native-overlay" class="ib-native-overlay" hidden aria-label="محرر الحصة الرسمي"><div class="ib-native-panel"><header><div><strong>📝 التسميع والتصحيح والتقييم الرسمي</strong><p>محرر الحصة الأصلي داخل السبورة — لا تُعتمد السبورة تلقائيًا؛ لا يتم اعتماد الحصة قبل الضغط على حفظ الحصة</p></div><button type="button" data-cmd="native-close">العودة إلى السبورة</button></header><div class="ib-native-actions"><button type="button" data-cmd="reading">↩ العودة إلى وضع القراءة</button><button type="button" data-cmd="pauseDisplay">إخفاء شاشة الطالب</button><button type="button" data-cmd="native-quran">📖 تسجيل أخطاء النص القرآني</button><button type="button" data-cmd="native-save">💾 حفظ الحصة بالنظام المعتمد</button><span id="ib-native-status" role="status">لا توجد حصة معتمدة بمجرد فتح المحرر</span></div><div id="ib-native-mount" class="ib-native-mount"></div></div></div>
</section>`;document.body.append(root);ia20CompactBoardTools();root.addEventListener('click',click);root.addEventListener('change',change);root.addEventListener('input',input);root.addEventListener('pointerdown',pointerDown);root.addEventListener('pointermove',pointerMove);root.addEventListener('pointerup',pointerUp);root.addEventListener('pointercancel',pointerUp);root.addEventListener('keydown',keyboard);if($('ib-book-select'))$('ib-book-select').value=b.scienceBook;$('ib-private').value=b.privateNote;$('ib-public').value=b.publicExplanation;const select=$('ib-chapter');const list=typeof S!=='undefined'?S:[];select.innerHTML=list.map((s,i)=>`<option value="${i+1}">${esc(s.n)}</option>`).join('');select.value=String(b.chapter);$('ib-from').value=b.from;$('ib-to').value=b.to;updateSummary();updateActivity();updateGroups();updateStudents();updateAssignments();updateTimeline();renderScience();drawCanvas();renderPager();}
function updateStudents(){const select=$('ib-student');if(!select)return;select.innerHTML=`<option value="">— اختر طالبًا —</option>${optionList()}`;select.value=visibleStudents().some(x=>String(x.id)===String(b.studentId))?b.studentId:'';const st=visibleStudents().find(x=>String(x.id)===String(b.studentId));$('ib-student-info').textContent=st?`الطالب: ${st.name||st.fullName} · المستوى: ${st.level||'غير محدد'} · الحلقة: ${studentGroup(st)||'غير محددة'}${completedToday(st.id)?' · تسميع اليوم محفوظ':''}`:'لم يتم اختيار طالب';updateQueue();}
function updateActivity(){$('ib-activities')?.querySelectorAll('[data-activity]').forEach(el=>el.classList.toggle('on',el.dataset.activity===b.activity));}
function updateSummary(){status(b.dirty?'تغييرات لم تحفظ':b.savedAt?'المسودة محفوظة محليًا':'جلسة تعليمية — غير معتمدة');}
async function loadVerses(){const list=typeof S!=='undefined'?S:[];const chapter=Number($('ib-chapter').value),from=Number($('ib-from').value),to=Number($('ib-to').value);if(!list[chapter-1]||!Number.isInteger(from)||!Number.isInteger(to)||from<1||to<from||to>list[chapter-1].a||to-from>100)return notify('اختر نطاق آيات صحيحًا لا يزيد عن 101 آية','error');b.chapter=chapter;b.from=from;b.to=to;b.verse=from;b.teacherWord='';b.verses=[];resetView();renderScience();const requestId=++quranRequest;$('ib-verses').textContent='جارٍ تحميل النص المعتمد…';try{if(typeof g.fetchQpcHafsChapter!=='function')throw Error('مصدر المصحف غير متاح');const arr=await g.fetchQpcHafsChapter(chapter);if(!accountStillValid()||requestId!==quranRequest||b.chapter!==chapter||b.from!==from||b.to!==to)return;b.verses=arr.filter(x=>x.ayah>=from&&x.ayah<=to);if(!b.verses.length)throw Error('نطاق غير محمل');showVerses();dirty();}catch(_){if(accountStillValid()&&requestId===quranRequest&&$('ib-verses'))$('ib-verses').textContent='تعذر تحميل الآيات. حمّل نص المصحف أو اتصل بالإنترنت ثم أعد المحاولة.';}}
function showVerses(){const host=$('ib-verses');if(!host)return;host.style.fontSize=b.fontSize+'px';host.replaceChildren();for(const v of b.verses){const line=document.createElement('div');line.className='ib-ayah';line.dataset.ayah=v.ayah;line.classList.toggle('ib-curtained',b.curtain.includes(v.ayah));const number=document.createElement('button');number.type='button';number.className='ib-ayah-number';number.textContent=`۞ ${v.ayah}`;number.dataset.selectAyah=v.ayah;line.append(number);const words=String(v.text).split(/\s+/).filter(Boolean);for(let i=0;i<words.length;i++){const span=document.createElement('button');span.type='button';span.className='ib-word';span.dataset.ayah=v.ayah;span.dataset.word=i;span.dataset.value=words[i];span.textContent=b.hides.includes(`${v.ayah}:${i}`)?'◻◻◻':words[i];line.append(span);}host.append(line);}drawCanvas();broadcast();}
// Scientific cards are teacher-entered, with a source and an explicit usage-rights check.
// Their content is never represented as officially vetted tafsir.
const scienceTypes=['معنى كلمة','تفسير آية','حكم تجويدي'];
function scienceSelection(){return{chapter:b.chapter,ayah:b.verse||b.from,word:String(b.teacherWord||'').trim()};}
function scientificCards(){try{return (readStore().scienceCards||[]).filter(x=>x&&Number.isInteger(x.chapter)&&Number.isInteger(x.ayah));}catch(_){return [];}}
function selectedScienceCard(){const {chapter,ayah,word}=scienceSelection();const cards=scientificCards();return cards.find(x=>x.chapter===chapter&&x.ayah===ayah&&x.word===word)||cards.find(x=>x.chapter===chapter&&x.ayah===ayah&&!x.word)||null;}
let scienceRequest=0;
function renderScience(){const el=$('ib-science-content');if(!el)return;const {chapter,ayah,word}=scienceSelection(),card=selectedScienceCard(),request=++scienceRequest;el.replaceChildren();const caption=document.createElement('p');caption.className='ib-science-caption';caption.textContent=`سورة ${(typeof S!=='undefined'?S:[])[chapter-1]?.n||chapter} — الآية ${ayah}${word?' · «'+word+'»':''}`;el.append(caption);
 if(root.BoardCorpus){const coverage=document.createElement('p');coverage.className='ib-science-caption';coverage.textContent='جارٍ قراءة تغطية التفسير المختار…';el.append(coverage);
 root.BoardCorpus.status(b.scienceBook).then(x=>{if(request!==scienceRequest||!accountStillValid())return;coverage.textContent=x?`تغطية ${x.book}: ${x.covered} نصًا من ${x.verseCount} آية في ${x.chapters.length} سورة · مواضع بلا شرح منفرد: ${x.empty} · مطابقة نصية: ${x.referenceCompared} آية · المصدر وحقوقه غير متحقق منهما آليًا`:'لم تستورد مجموعة التفاسير المختارة بعد.';}).catch(()=>{if(request===scienceRequest)coverage.textContent='لا يمكن قراءة بيانات تغطية التفاسير على هذا الجهاز.';});}
 if(card){const title=document.createElement('strong');title.textContent=card.type+' — '+(card.word||`الآية ${card.ayah}`);const detail=document.createElement('p');detail.textContent=card.content;const source=document.createElement('small');source.textContent=`المصدر المدخل: ${card.sourceTitle} · بطاقة أدخلها المحفظ ولم تتحقق الأكاديمية من صحتها تلقائيًا`;el.append(title,detail,source);if(card.sourceUrl){const a=document.createElement('a');a.href=card.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';a.textContent='رابط المصدر';el.append(a);}}
 const corpus=document.createElement('section');corpus.className='ib-official-science';corpus.textContent='جارٍ فحص مكتبة التفسير المحلية…';el.append(corpus);
 const adapter=root.BoardTafsir;if(!adapter){corpus.textContent='لا توجد طبقة بيانات تفسير محلية.';return;}
 Promise.all([adapter.getVerse(chapter,ayah),word?adapter.getWord(chapter,ayah,word):Promise.resolve(null),(root.BoardCorpus?root.BoardCorpus.get(chapter,ayah,b.scienceBook).catch(()=>null):Promise.resolve(null))]).then(([verse,meaning,multiple])=>{
   if(request!==scienceRequest||!accountStillValid()||b.chapter!==chapter||b.verse!==ayah||b.teacherWord!==word)return;
   corpus.replaceChildren();if(!verse&&!meaning&&!multiple){corpus.textContent='لا توجد مادة محلية لهذا الموضع. يمكنك استيراد بيانات محققة الحقوق أو إضافة بطاقة موثقة.';return;}
   for(const item of [meaning,verse].filter(Boolean)){const wrapper=document.createElement('div');const title=document.createElement('strong');title.textContent=item.kind==='word'?'📖 معنى الكلمة — '+item.word:'📚 التفسير الميسر — الآية '+ayah;const content=document.createElement('p');content.textContent=item.content;const source=document.createElement('small');source.textContent=(adapter.SOURCES[item.kind]?.title||'مصدر معلن')+' · مادة مستوردة، لم تتحقق الأكاديمية آليًا من هوية الملف';wrapper.append(title,content,source);corpus.append(wrapper);}
   if(multiple){const wrapper=document.createElement('div'),title=document.createElement('strong'),body=document.createElement('p'),source=document.createElement('small');title.textContent='📚 '+multiple.book+' — الآية '+ayah;body.textContent=multiple.content;source.textContent='المصدر: مستودع تجميع التفاسير · الحقوق والتوثيق العلمي لم يُتحقق منهما آليًا';wrapper.append(title,body,source);corpus.append(wrapper);}
   if(verse||meaning){const button=document.createElement('button');button.type='button';button.dataset.cmd='scienceShareImported';button.textContent='عرض مادة المجمع المحلية للطالب بعد مراجعتها';corpus.append(button);}if(multiple){const button=document.createElement('button');button.type='button';button.dataset.cmd='scienceShareMulti';button.textContent='عرض التفسير المحدد للطالب بعد التحقق من الحقوق والمحتوى';corpus.append(button);}
 }).catch(()=>{if(request===scienceRequest)corpus.textContent='مكتبة التفسير غير متاحة على هذا الجهاز. يمكنك استيرادها من ملفات المجمع.';});
}
function multiScienceImporter(){
 if(!accountStillValid())return;
 const adapter=root.BoardCorpus;if(!adapter)return notify('وحدة التفاسير المتعددة لم تحمل','error');
 const host=$('ib-science-content');if(!host)return;
 host.querySelector('#ib-multi-import')?.remove();
 const form=document.createElement('form');form.id='ib-multi-import';form.className='ib-science-editor';
 form.innerHTML=`<h4>استيراد تفاسير متعددة — بحث محلي</h4><p>هذه المجموعة تجميع آلي مستقل، وليس نصًا معتمدًا من المجمع. لا يحتوي التطبيق على البيانات نفسها. تحقق من تصريح إعادة الاستخدام ومطابقة النص قبل الاستيراد والمشاركة.</p><label>التفسير<select name="book">${adapter.BOOKS.map(t=>`<option>${esc(t)}</option>`).join('')}</select></label><label>ملفات السور (حتى 114 ملفًا، JSON أو JSON.GZ)<input type="file" name="files" accept=".json,.gz" multiple required></label><label class="ib-science-consent"><input type="checkbox" name="compare" checked> مطابقة النص مع محرك المصحف المحلي/المتاح — قد تحتاج تحميل السور أولًا</label><label class="ib-science-consent"><input type="checkbox" name="rights" required> قرأت شروط المصدر وأتحمل مسؤولية التحقق من حق استخدام هذه النصوص؛ وجود المستودع عامًا لا يعني وجود ترخيص.</label><button type="submit">فحص وتخزين محلي (دون نشر)</button><small id="ib-multi-progress" role="status">ستظهر التغطية الفعلية والفجوات بعد الفحص؛ يمكن استيراد سور محددة فقط.</small>`;
 form.addEventListener('submit',async e=>{e.preventDefault();if(!accountStillValid())return;const button=form.querySelector('[type=submit]');button.disabled=true;const progress=form.querySelector('#ib-multi-progress');progress.textContent='جارٍ تحليل السور ومقارنتها قبل التخزين…';try{const book=form.elements.namedItem('book').value;const result=await adapter.importFiles(form.elements.namedItem('files').files,{book,permissionConfirmed:form.elements.namedItem('rights').checked,checkQuran:form.elements.namedItem('compare').checked});if(!accountStillValid())return;b.scienceBook=book;if($('ib-book-select'))$('ib-book-select').value=book;dirty();const msg=`تم حفظ ${result.covered} شرحًا من ${result.verses} آية في ${result.chapters} سورة، مع ${result.empty} موضع بلا شرح منفرد؛ مقارنة نصية ${result.referenceCompared} آية. البيانات غير موثقة الحقوق تلقائيًا.`;notify(msg,'info');form.remove();renderScience();}catch(err){progress.textContent='رفض الاستيراد دون تغيير البيانات السابقة: '+(err?.message||'خطأ غير معروف');notify(progress.textContent,'error');}finally{button.disabled=false;}});
 host.append(form);
}
function scientificImporter(){if(!accountStillValid())return;const existing=$('ib-science-import');if(existing){existing.remove();return;}const el=$('ib-science-content');if(!el)return;const form=document.createElement('form');form.id='ib-science-import';form.className='ib-science-editor';form.innerHTML='<h4>استيراد كتب المجمع إلى هذا الجهاز</h4><p>حمّل ملفات المطورين من مجمع الملك فهد رسميًا، واستخرج ملف JSON أو CSV. اختر نوعه وراجع محتواه. هذا الاستيراد لا يغيّر القرآن أو سجلات الطلاب.</p><label>نوع الملف<select name="kind"><option value="verse">التفسير الميسر — تفسير الآيات</option><option value="word">الميسر في غريب القرآن — معاني الكلمات</option></select></label><label>ملفات المطورين الرسمية (JSON أو CSV)<input name="file" type="file" accept=".json,.csv" multiple required></label><label class="ib-science-consent"><input name="official" type="checkbox" required> أؤكد أن الملف اختير من حزمة مجمع الملك فهد الرسمية بعد التحقق من المصدر وحق الاستخدام.</label><div class="ib-science-actions"><button type="submit">استيراد وحفظ للمراجعة دون إنترنت</button><button type="button" data-cmd="scienceImport">إلغاء</button></div><small>المصدر: qurancomplex.gov.sa/techquran/dev/ — يُعرض المصدر مع كل بطاقة. لا يعد البرنامج صحة أي ملف غير متحقق منها آليًا.</small>';
 form.addEventListener('submit',async event=>{event.preventDefault();if(!accountStillValid())return;const button=form.querySelector('[type="submit"]');button.disabled=true;try{const kind=form.elements.namedItem('kind').value;const files=form.elements.namedItem('file').files;const ok=form.elements.namedItem('official').checked;const result=await root.BoardTafsir.importFiles(files,kind,ok);notify(`حُفظ ${result.count} مدخلًا علميًا محليًا، برجاء مراجعة نسبة التغطية وصحة الملف`,'success');form.remove();renderScience();}catch(e){notify('تعذر استيراد المصدر: '+(e?.message||'ملف غير صالح'),'error');}finally{button.disabled=false;}});el.append(form);}
async function shareImportedScience(){if(!accountStillValid()||!canShow())return;const adapter=root.BoardTafsir;if(!adapter)return notify('مكتبة التفسير غير متاحة','error');const {chapter,ayah,word}=scienceSelection();let x=null;try{x=(word&&await adapter.getWord(chapter,ayah,word))||await adapter.getVerse(chapter,ayah);}catch(_){return notify('تعذر قراءة مادة التفسير','error');}if(!accountStillValid()||b.chapter!==chapter||b.verse!==ayah||b.teacherWord!==word)return;if(!x)return notify('لا يوجد تفسير متاح لهذا الموضع','info');if(!confirm('هل راجعت هذه المادة العلمية وحقوق استخدامها وتريد عرضها للطالب؟'))return;b.publicExplanation=`${x.kind==='word'?'معنى الكلمة':x.book||'التفسير الميسر'}: ${x.content}\nالمصدر: ${x.book?'مستودع تجميع التفاسير (بيانات غير محققة تلقائيًا)':adapter.SOURCES[x.kind]?.title}`;const box=$('ib-public');if(box)box.value=b.publicExplanation;dirty();broadcast();notify('ظهرت المادة المختارة في شاشة الطالب','success');}

async function shareMultiScience(){
 if(!accountStillValid()||!canShow())return;
 const sel=scienceSelection(),book=b.scienceBook;
 let entry;try{entry=await root.BoardCorpus?.get(sel.chapter,sel.ayah,book);}catch(_){return notify('تعذر قراءة التفسير المحلي','error');}
 if(!accountStillValid()||sel.chapter!==b.chapter||sel.ayah!==b.verse||sel.word!==b.teacherWord||book!==b.scienceBook)return;
 if(!entry)return notify('لا يوجد نص لهذا التفسير والآية','info');
 if(!confirm(`هل تحققت من حق عرض «${book}» ومن صحة النص؟ هذا المستودع تجميع آلي غير معتمد علميًا ولا يثبت ترخيص إعادة النشر.`))return;
 b.publicExplanation=`${book}: ${entry.content}\nالمصدر: تجميع mosahaf-tafseer (تحتاج النصوص تدقيقًا علميًا)`;
 const field=$('ib-public');if(field)field.value=b.publicExplanation;dirty();broadcast();notify('تم إرسال التفسير الذي اخترته فقط إلى نافذة الطالب','info');
}
function scienceEditor(){if(!accountStillValid())return;const old=$('ib-science-editor');if(old){old.remove();return;}const host=$('ib-science-content');if(!host)return;const card=selectedScienceCard(),sel=scienceSelection(),editor=document.createElement('form');editor.id='ib-science-editor';editor.className='ib-science-editor';editor.innerHTML=`<h4>إضافة بطاقة علمية محلية</h4><p>يُرجى نسخ نص تملك حق استعماله، أو صياغة ملخص المحفظ مع توثيق المصدر. لا تعتمد الأكاديمية تفسيرًا آليًا.</p><label>نوع البطاقة<select name="kind">${scienceTypes.map(t=>`<option value="${esc(t)}" ${t===card?.type?'selected':''}>${esc(t)}</option>`).join('')}</select></label><label>الكلمة (اتركها فارغة لبطاقة الآية)<input name="word" maxlength="100" value="${esc(card?.word??sel.word)}"></label><label>المحتوى العلمي<textarea name="content" maxlength="1800" required>${esc(card?.content||'')}</textarea></label><label>اسم المصدر/الطبعة<input name="sourceTitle" maxlength="180" value="${esc(card?.sourceTitle||'')}" required></label><label>رابط المصدر (اختياري)<input name="sourceUrl" type="url" maxlength="350" value="${esc(card?.sourceUrl||'')}"></label><label class="ib-science-consent"><input name="rights" type="checkbox" required> أؤكد أن لدي حق إدخال هذه المادة واستخدامها في العرض التعليمي.</label><div class="ib-science-actions"><button type="submit">حفظ البطاقة</button><button type="button" data-cmd="scienceCancel">إلغاء</button></div><small>المراجعة العلمية وترخيص المادة مسؤولية الجهة التي تنشرها.</small>`;
editor.addEventListener('submit',e=>{e.preventDefault();saveScienceCard(editor);});host.append(editor);}
function saveScienceCard(form){if(!accountStillValid())return;const v=new FormData(form),type=String(v.get('kind')||''),word=cleanText(v.get('word'),100).trim(),content=cleanText(v.get('content'),1800).trim(),sourceTitle=cleanText(v.get('sourceTitle'),180).trim(),rawUrl=cleanText(v.get('sourceUrl'),350).trim();if(!scienceTypes.includes(type)||content.length<5||sourceTitle.length<3||v.get('rights')!=='on')return notify('اكتب محتوى ومصدرًا واضحين وأقرّ بحق الاستخدام','error');let sourceUrl='';if(rawUrl){try{const u=new URL(rawUrl);if(!['https:','http:'].includes(u.protocol))throw Error('invalid');sourceUrl=u.href;}catch(_){return notify('رابط المصدر غير صالح','error');}}
const {chapter,ayah}=scienceSelection();if(!validRange(chapter,ayah,ayah))return notify('اختر آية صحيحة','error');try{const store=readStore(),items=Array.isArray(store.scienceCards)?store.scienceCards.filter(x=>x&&(x.chapter!==chapter||x.ayah!==ayah||x.word!==word)):[];items.push({id:newId(),chapter,ayah,word,type,content,sourceTitle,sourceUrl,enteredBy:currentUser(),rightsAsserted:true,reviewStatus:'teacher-entry',updatedAt:Date.now()});writeStore({...store,scienceCards:items.slice(-180)});renderScience();notify('حُفظت البطاقة في حساب المحفظ مع بيانات مصدرها؛ لم تُعتمد علميًا تلقائيًا','success');}catch(e){notify('تعذر حفظ البطاقة العلمية: '+e.message,'error');}}
function shareScienceCard(){const x=selectedScienceCard();if(!x)return notify('لا توجد بطاقة لهذا الموضع','info');if(!x.rightsAsserted)return notify('لا يُسمح بعرض بطاقة لم يُقر بحق استخدامها','error');if(!confirm('إظهار هذه المادة للطالب؟ تحقق من صحتها وحقوقها؛ لم تعتمدها الأكاديمية آليًا.'))return;b.publicExplanation=`${x.type}: ${x.content}\nالمصدر: ${x.sourceTitle}`;const pub=$('ib-public');if(pub)pub.value=b.publicExplanation;dirty();broadcast();notify('ظهر الشرح الذي اخترته فقط في شاشة الطالب','success');}
function scienceQuiz(){const card=selectedScienceCard();if(!card)return notify('أضف أولًا بطاقة علمية لهذا الموضع','info');const label=card.word||`الآية ${card.ayah}`;b.game=card.type==='حكم تجويدي'?`ما الحكم التجويدي في «${label}»؟`:card.type==='معنى كلمة'?`ما معنى «${label}»؟`:`ما المعنى العام للآية ${card.ayah}؟`;dirty();broadcast();notify('عُرض السؤال فقط. تظهر الإجابة إذا اخترت مشاركة البطاقة','info');}
function resetView(){b.hides=[];b.curtain=[];b.focus=false;b.lens=false;b.reveal=0;b.game='';b.effect='';document.querySelectorAll('#ib-effects>*').forEach(x=>x.remove());$('ib-area')?.classList.remove('ib-focus','ib-lens');}

function reading(){if(nativeEditor)closeNativeEditor();resetView();shutdownAudio();if($('ib-verses'))showVerses();broadcast();}
function pauseDisplay(){b.pausedDisplay=!b.pausedDisplay;broadcast();notify(b.pausedDisplay?'تم إخفاء محتوى شاشة الطالب مؤقتًا':'تم استئناف شاشة الطالب','info');}
function studentName(){const s=students().find(x=>String(x.id)===String(b.studentId));return String(s?.name||s?.fullName||'');}
function outgoing(){const safeName=b.studentFirstName?studentName().split(/\s+/)[0]:studentName();return{type:'update',student:safeName,chapter:b.chapter,from:b.from,to:b.to,verse:b.verse,verses:b.verses.map(v=>({ayah:v.ayah,text:String(v.text)})),hides:b.hides.slice(),curtain:b.curtain.slice(),publicExplanation:b.publicExplanation,drawings:b.drawings.slice(),fontSize:b.fontSize,effect:b.effect,publicPrompt:cleanText(b.game,650),activity:b.activity,paused:b.pausedDisplay,ts:Date.now()};}
function broadcast(){if(!accountStillValid()){closeStudentDisplay();return;}if(!channel||!display||display.closed)return;if(b.pausedDisplay){channel.postMessage({type:'update',paused:true,verses:[],ts:Date.now()});return;}if(!canShow()){channel.postMessage({type:'update',paused:true,verses:[],ts:Date.now()});return;}channel.postMessage(outgoing());}

function openDisplay(){if(!accountStillValid())return false;if(!canShow()){notify('اختر طالبًا قبل فتح نافذة المشاركة','error');return false;}closeStudentDisplay();const session=b.sessionId||newId();b.sessionId=session;const url=new URL('imam-board-display.html',location.href);url.searchParams.set('sid',session);const w=g.open(url.toString(),'imam-board-display','width=1280,height=720');if(!w){notify('السماح بالنوافذ المنبثقة مطلوب لفتح شاشة الطالب','error');return false;}display=w;displaySecret=g.crypto?.randomUUID?.()||null;if(!displaySecret){notify('المتصفح لا يدعم إنشاء قناة مشاركة آمنة','error');closeStudentDisplay();return false;}channel?.close();channel=new BroadcastChannel(`imam-board:${currentUser()}:${session}:${displaySecret}`);channel.onmessage=e=>{if(e.data?.type==='ready')broadcast();};displayHeartbeat=setInterval(()=>{if(!accountStillValid()||!display||display.closed){closeStudentDisplay();return;}broadcast();},5000);let attempts=0;const handshake=setInterval(()=>{if(!display||display.closed||attempts++>15){clearInterval(handshake);return;}display.postMessage({type:'imam-board-init',session,channel:`imam-board:${currentUser()}:${session}:${displaySecret}`},location.origin);if(attempts>10)clearInterval(handshake);},300);return true;}
function showEffect(emoji){b.effect=emoji;const host=$('ib-effects');if(!host)return;const count=emoji==='🎈'?10:emoji==='👏'?4:8;for(let i=0;i<count;i++){const node=document.createElement('span');node.textContent=emoji;node.style.left=(7+i*(85/count))+'%';node.style.animationDelay=(i*.12)+'s';host.append(node);setTimeout(()=>node.remove(),2500);}broadcast();setTimeout(()=>{if(b.effect===emoji){b.effect='';broadcast();}},2400);}
function shutdownAudio(){if(audio){try{audio.pause();audio.src='';}catch(_){}audio=null;}try{speechSynthesis.cancel();}catch(_){}}
function speak(){if(b.muted)return;shutdownAudio();const text=$('ib-cheer')?.value||surprise[0];if(typeof SpeechSynthesisUtterance==='undefined'){notify('لا توجد أصوات عربية على هذا الجهاز. يمكن توصيل تسجيلات مرخصة لاحقًا.','info');return;}try{tts=new SpeechSynthesisUtterance(text);tts.lang='ar-EG';tts.rate=.92;tts.volume=b.volume/100;speechSynthesis.speak(tts);}catch(_){notify('تعذر تشغيل التشجيع الصوتي','error');}}
function playAyah(){if(!b.verses.length)return;shutdownAudio();const id=$('ib-reciter').value;const url=typeof g.everyAyahURL==='function'?g.everyAyahURL(id,b.chapter,b.verse):`https://everyayah.com/data/${encodeURIComponent(id)}/${String(b.chapter).padStart(3,'0')}${String(b.verse).padStart(3,'0')}.mp3`;audio=new Audio(url);audio.volume=b.volume/100;audio.play().catch(()=>notify('تعذر تشغيل التلاوة. تحقق من الإنترنت أو ملف الصوت المحمّل.','error'));}
function stopTimer(){if(timer){timerElapsed+=Math.floor((Date.now()-timerStartedAt)/1000);clearInterval(timer);timer=null;}renderClock();}
function renderClock(){const seconds=timerPreset>0?Math.max(0,timerPreset-timerElapsed):timerElapsed;const el=$('ib-clock');if(el)el.textContent=`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;}
function resetTimer(){clearInterval(timer);timer=null;timerElapsed=0;timerStartedAt=0;renderClock();}
function startTimer(){if(timer){stopTimer();return;}if(timerPreset>0&&timerElapsed>=timerPreset)timerElapsed=0;timerStartedAt=Date.now();timer=setInterval(()=>{const elapsed=timerElapsed+Math.floor((Date.now()-timerStartedAt)/1000),seconds=timerPreset>0?Math.max(0,timerPreset-elapsed):elapsed;const el=$('ib-clock');if(el)el.textContent=`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;if(timerPreset>0&&elapsed>=timerPreset){stopTimer();notify('انتهى وقت النشاط. الحصة لا تُعتمد تلقائيًا.','info');}},400);}

function shape(type,points){const data={id:newId(),kind:type,points,color:$('ib-color').value,width:Number($('ib-width').value),chapter:b.chapter,from:b.from,to:b.to};b.drawings.push(data);b.redo=[];dirty();drawCanvas();broadcast();}
function coord(e){const rect=$('ib-area').getBoundingClientRect();return{x:Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width)),y:Math.max(0,Math.min(1,(e.clientY-rect.top)/rect.height))};}
function pointerDown(e){if(!e.target.closest('#ib-draw'))return;if(!['pen','highlight','line','arrow','rectangle','circle','erase'].includes(paintTool))return;pointer=true;poly=[coord(e)];e.target.setPointerCapture?.(e.pointerId);}
function pointerMove(e){if(!pointer||!poly||!e.target.closest('#ib-draw'))return;poly.push(coord(e));drawCanvas(poly);}
function pointerUp(e){if(!pointer||!poly)return;pointer=false;const points=poly;poly=null;if(paintTool==='erase'){const p=points.at(-1);if(!p)return;let nearest=-1,best=.06;for(let i=0;i<b.drawings.length;i++){for(const at of b.drawings[i].points){const d=Math.hypot(at.x-p.x,at.y-p.y);if(d<best){best=d;nearest=i;}}}if(nearest>=0){b.drawings.splice(nearest,1);dirty();drawCanvas();broadcast();}return;}if(points.length)shape(paintTool,points);}
function drawCanvas(temp){const svg=$('ib-draw');if(!svg)return;svg.replaceChildren();svg.setAttribute('viewBox','0 0 1000 1000');svg.setAttribute('preserveAspectRatio','none');for(const row of [...b.drawings,...(temp?[{kind:paintTool,points:temp,color:$('ib-color').value,width:Number($('ib-width').value)}]:[])]){if(row.chapter&&(row.chapter!==b.chapter||Number(row.from)!==Number(b.from)||Number(row.to)!==Number(b.to)))continue;const points=row.points||[];if(!points.length)continue;const a=points[0],z=points[points.length-1];let node;if(['pen','highlight','line','arrow'].includes(row.kind)){node=document.createElementNS('http://www.w3.org/2000/svg','polyline');node.setAttribute('points',(row.kind==='line'||row.kind==='arrow'?[a,z]:points).map(p=>`${p.x*1000},${p.y*1000}`).join(' '));node.setAttribute('fill','none');node.setAttribute('stroke',row.color);node.setAttribute('stroke-width',Number(row.width)*2);node.setAttribute('opacity',row.kind==='highlight'?'0.3':'0.9');node.setAttribute('stroke-linecap','round');}else if(row.kind==='rectangle'){node=document.createElementNS('http://www.w3.org/2000/svg','rect');node.setAttribute('x',Math.min(a.x,z.x)*1000);node.setAttribute('y',Math.min(a.y,z.y)*1000);node.setAttribute('width',Math.abs(a.x-z.x)*1000);node.setAttribute('height',Math.abs(a.y-z.y)*1000);node.setAttribute('fill','none');node.setAttribute('stroke',row.color);node.setAttribute('stroke-width',row.width*2);}else{node=document.createElementNS('http://www.w3.org/2000/svg','ellipse');node.setAttribute('cx',(a.x+z.x)*500);node.setAttribute('cy',(a.y+z.y)*500);node.setAttribute('rx',Math.abs(a.x-z.x)*500);node.setAttribute('ry',Math.abs(a.y-z.y)*500);node.setAttribute('fill','none');node.setAttribute('stroke',row.color);node.setAttribute('stroke-width',row.width*2);}svg.append(node);}}
function normalizeStage(s){const c=cleanNumber(s.chapter,1,114,b.chapter),f=cleanNumber(s.from,1,286,1),t=cleanNumber(s.to,f,286,f);return{id:cleanText(s.id||newId(),100),type:SAFE_STAGE_TYPES.includes(s.type)?s.type:'شرح',title:cleanText(s.title,120),chapter:c,from:f,to:t,minutes:cleanNumber(s.minutes,0,120,3),prompt:cleanText(s.prompt,650),publicExplanation:cleanText(s.publicExplanation,1200),scienceBook:root.BoardCorpus?.BOOKS?.includes(s.scienceBook)?s.scienceBook:'التفسير الميسر',hide:!!s.hide};}
function prepareDraft(source){const stages=Array.isArray(source?.lesson)?source.lesson.map(x=>typeof x==='string'?normalizeStage({type:'شرح',title:x,chapter:source.chapter,from:source.from,to:source.to}):normalizeStage(x)).slice(0,40):[];return {id:source?.id||newId(),title:cleanText(source?.title||'تحضير الحصة القرآنية',120),studentId:source?.studentId??b.studentId,group:cleanText(source?.group||'',100),date:cleanText(source?.date||new Date().toISOString().slice(0,10),10),objective:cleanText(source?.objective||'',700),chapter:source?.chapter||b.chapter,from:source?.from||b.from,to:source?.to||b.to,lesson:stages.length?stages:[stageTemplate('ترحيب'),stageTemplate('مراجعة'),stageTemplate('حفظ جديد'),stageTemplate('تسميع'),stageTemplate('ختام')],publicExplanation:cleanText(source?.publicExplanation||'',1200),createdAt:source?.createdAt||Date.now(),updatedAt:Date.now(),status:source?.status||'draft'};}
function modalClose(){const el=$('ib-prep-modal');if(el)el.remove();prepEditing=null;}
function openPreparation(source){if(!accountStillValid())return;modalClose();prepEditing=prepareDraft(source);const overlay=document.createElement('div');overlay.id='ib-prep-modal';overlay.className='ib-prep-overlay';overlay.dir='rtl';overlay.innerHTML=`<section class="ib-prep-dialog" role="dialog" aria-modal="true" aria-label="التحضير قبل الحصة"><header><h2>🗂️ التحضير قبل الحصة</h2><p>التحضير تعليمي؛ لا يغيّر تكليفًا معتمدًا أو ينشئ حصة رسمية.</p><button type="button" data-prep="close">إغلاق</button></header><div class="ib-prep-fields"><label>عنوان التحضير<input data-prep-field="title" maxlength="120"></label><label>تاريخ الحصة<input type="date" data-prep-field="date"></label><label>الطالب<select data-prep-field="studentId"><option value="">تحضير عام</option>${optionList()}</select></label><label>هدف الحصة<textarea data-prep-field="objective" maxlength="700"></textarea></label><label>مجموعة التحضير<input data-prep-field="group" maxlength="100"></label></div><div class="ib-prep-heading"><h3>تسلسل الأنشطة</h3><button type="button" data-prep="add">إضافة نشاط</button></div><div id="ib-prep-stages"></div><footer><button data-prep="save">حفظ التحضير</button><button data-prep="ready">حفظه كجاهز</button><button data-prep="use">بدء السبورة من التحضير</button><button data-prep="preview">معاينة تعليمية</button></footer><div class="ib-small" role="status" id="ib-prep-result"></div></section>`;
 document.querySelector('#imam-board-root').append(overlay);
 for(const key of ['title','date','objective','group','studentId'])overlay.querySelector(`[data-prep-field="${key}"]`).value=prepEditing[key]||'';
 overlay.addEventListener('input',e=>{const key=e.target.dataset.prepField;if(key&&prepEditing)prepEditing[key]=cleanText(e.target.value,key==='objective'?700:120);if(key==='studentId'&&prepEditing)prepEditing.studentId=e.target.value;const n=Number(e.target.dataset.step);const field=e.target.dataset.field;if(prepEditing&&field&&Number.isInteger(n)&&prepEditing.lesson[n]){const stage=prepEditing.lesson[n];stage[field]=field==='minutes'||field==='chapter'||field==='from'||field==='to'?Number(e.target.value):cleanText(e.target.value,field==='publicExplanation'?1200:650);}});
 overlay.addEventListener('change',e=>{if(e.target.dataset.field==='hide'&&prepEditing){const st=prepEditing.lesson[Number(e.target.dataset.step)];if(st)st.hide=e.target.checked;}});
 overlay.addEventListener('click',e=>{const el=e.target.closest('button[data-prep]');if(!el)return;e.stopPropagation();const cmd=el.dataset.prep,n=Number(el.dataset.step);if(cmd==='close'){modalClose();return;}if(!prepEditing)return;if(cmd==='add'){if(prepEditing.lesson.length>=40)return notify('الحد الأقصى 40 خطوة','error');prepEditing.lesson.push(stageTemplate());renderPrepStages();return;}if(['up','down','delete'].includes(cmd)&&prepEditing.lesson[n]){if(cmd==='delete')prepEditing.lesson.splice(n,1);else{const i=cmd==='up'?n-1:n+1;if(i>=0&&i<prepEditing.lesson.length)[prepEditing.lesson[n],prepEditing.lesson[i]]=[prepEditing.lesson[i],prepEditing.lesson[n]];}renderPrepStages();return;}if(['save','ready','use','preview'].includes(cmd)){if(!persistPreparation(cmd==='ready'||cmd==='use'?'ready':'draft'))return;if(cmd==='use'||cmd==='preview'){usePreparation(prepEditing,{preview:cmd==='preview'});modalClose();}else $('ib-prep-result').textContent='تم الحفظ مع عدم تغيير التكليف الرسمي.';}});
 renderPrepStages();}
function renderPrepStages(){const target=$('ib-prep-stages');if(!target||!prepEditing)return;target.innerHTML=prepEditing.lesson.map((x,i)=>`<article class="ib-prep-stage"><div class="ib-prep-stage-title"><strong>الخطوة ${i+1}</strong><button data-prep="up" data-step="${i}" aria-label="تحريك للأعلى">↑</button><button data-prep="down" data-step="${i}" aria-label="تحريك للأسفل">↓</button><button data-prep="delete" data-step="${i}" aria-label="حذف النشاط">حذف</button></div><div class="ib-prep-stage-fields"><label>النشاط<select data-step="${i}" data-field="type">${SAFE_STAGE_TYPES.map(type=>`<option ${x.type===type?'selected':''}>${esc(type)}</option>`).join('')}</select></label><label>الاسم<input data-step="${i}" data-field="title" value="${esc(x.title)}" maxlength="120"></label><label>سورة<input data-step="${i}" data-field="chapter" type="number" min="1" max="114" value="${x.chapter}"></label><label>من آية<input data-step="${i}" data-field="from" type="number" min="1" value="${x.from}"></label><label>إلى آية<input data-step="${i}" data-field="to" type="number" min="1" value="${x.to}"></label><label>المدة بالدقائق<input data-step="${i}" data-field="minutes" type="number" min="0" max="120" value="${x.minutes}"></label><label>مصدر التفسير المطلوب للتحضير<select data-step="${i}" data-field="scienceBook">${(root.BoardCorpus?.BOOKS||['التفسير الميسر']).map(book=>`<option ${x.scienceBook===book?'selected':''}>${esc(book)}</option>`).join('')}</select></label><label class="ib-prep-wide">السؤال أو التعليمة<input data-step="${i}" data-field="prompt" value="${esc(x.prompt)}" maxlength="650"></label><label class="ib-prep-wide">شرح يظهر للطالب عند اختيار المحفظ<input data-step="${i}" data-field="publicExplanation" value="${esc(x.publicExplanation)}" maxlength="1200"></label><label>إخفاء الكلمات عند بدء النشاط <input type="checkbox" data-step="${i}" data-field="hide" ${x.hide?'checked':''}></label></div></article>`).join('');}
function persistPreparation(statusValue='draft'){if(!prepEditing)return false;const prep={...prepEditing,lesson:prepEditing.lesson.map(normalizeStage),status:statusValue,updatedAt:Date.now()};if(!prep.title.trim())return notify('اكتب عنوانًا للتحضير','error'),false;for(const st of prep.lesson){if(!validRange(st.chapter,st.from,st.to)){notify('تحقق من أرقام السور والآيات في خطوات التحضير','error');return false;}}try{const base=readStore(),preps=Array.isArray(base.preps)?base.preps:[];const ix=preps.findIndex(x=>x.id===prep.id);if(ix<0)preps.push(prep);else preps[ix]=prep;writeStore({...base,preps:preps.slice(-100)});prepEditing=prep;return true;}catch(e){notify('تعذر حفظ التحضير: '+e.message,'error');return false;}}
function usePreparation(source,{preview=false}={}){if(b.dirty&&!flush())return false;if(source.studentId&&String(source.studentId)!==String(b.studentId)){if(!students().some(s=>String(s.id)===String(source.studentId)))return notify('الطالب المحدد لم يعد متاحًا في هذا الحساب','error'),false;chooseStudent(String(source.studentId));}const prep=prepareDraft(source);b.lesson=prep.lesson.map(normalizeStage);b.stepIndex=0;b.activePrepId=preview?'':prep.id;b.publicExplanation='';b.preview=!!preview;const pub=$('ib-public');if(pub)pub.value='';if(b.lesson.length)loadTimelineStep(0);dirty();updateTimeline();return true;}
function loadPreparation(){const all=(readStore().preps||[]).filter(p=>p&&p.id);if(!all.length)return notify('لا توجد تحضيرات محفوظة','info');const n=Number(prompt('اختر التحضير:\n'+all.slice(-20).map((p,i)=>`${i+1}. ${p.title} (${p.status==='ready'?'جاهز':'مسودة'})`).join('\n')));const src=all.slice(-20)[n-1];if(src)openPreparation(src);}
function copyPreparationToStudent(){const all=(readStore().preps||[]).filter(p=>p&&p.id);if(!all.length)return notify('لا توجد قوالب','info');const n=Number(prompt(all.slice(-20).map((p,i)=>`${i+1}. ${p.title}`).join('\n')));const src=all.slice(-20)[n-1];if(!src)return;const copy=prepareDraft({...src,id:newId(),studentId:b.studentId,group:'',date:new Date().toISOString().slice(0,10),status:'draft',createdAt:Date.now()});copy.lesson=copy.lesson.map(x=>({...x,id:newId()}));openPreparation(copy);notify('نسخة تعليمية جديدة لا تنقل درجات أو أخطاء الطالب السابق','info');}
function updateTimeline(){const holder=$('ib-timeline');if(!holder)return;if(!b.lesson.length){holder.textContent='لا توجد خطوات تحضير نشطة';return;}holder.replaceChildren();const header=document.createElement('div');header.textContent=`تسلسل الدرس — ${b.stepIndex+1} من ${b.lesson.length}`;holder.append(header);b.lesson.forEach((x,i)=>{const btn=document.createElement('button');btn.type='button';btn.dataset.timeline=i;btn.textContent=`${i+1} · ${x.title||x.type}`;btn.classList.toggle('on',i===b.stepIndex);holder.append(btn);});}
function loadTimelineStep(index){if(index<0||index>=b.lesson.length)return;const x=normalizeStage(b.lesson[index]);if(!validRange(x.chapter,x.from,x.to))return notify('نطاق هذا النشاط غير صحيح','error');b.stepIndex=index;b.scienceBook=x.scienceBook;if($('ib-book-select'))$('ib-book-select').value=b.scienceBook;b.chapter=x.chapter;b.from=x.from;b.to=x.to;const ch=$('ib-chapter'),from=$('ib-from'),to=$('ib-to');if(ch)ch.value=b.chapter;if(from)from.value=b.from;if(to)to.value=b.to;b.publicExplanation=x.publicExplanation||'';if($('ib-public'))$('ib-public').value=b.publicExplanation;b.game=x.prompt||'';if(x.hide)b.curtain=Array.from({length:x.to-x.from+1},(_,i)=>x.from+i);loadVerses().then(()=>{renderScience();if(x.hide){b.curtain=Array.from({length:x.to-x.from+1},(_,i)=>x.from+i);showVerses();}});dirty();updateTimeline();}

/* صفحات السبورة — كل صفحة تحتفظ برسمها وملاحظاتها ونطاق آياتها؛ الصفحة النشطة هي b.drawings/b.notes. */
function pagesEnsure(){
 if(!Array.isArray(b.pages))b.pages=[];
 if(!b.pages.length){b.pages.push({id:newId(),title:'',chapter:b.chapter,from:b.from,to:b.to,drawings:[],notes:[],publicExplanation:b.publicExplanation||'',createdAt:Date.now()});b.pageIndex=0;}
 if(!Number.isInteger(b.pageIndex)||b.pageIndex<0||b.pageIndex>=b.pages.length)b.pageIndex=0;
 return b.pages;
}
function pageSave(){
 const pages=pagesEnsure(),page=pages[b.pageIndex];if(!page)return;
 page.chapter=b.chapter;page.from=b.from;page.to=b.to;
 page.drawings=Array.isArray(b.drawings)?b.drawings.slice():[];
 page.notes=Array.isArray(b.notes)?b.notes.slice():[];
 page.publicExplanation=b.publicExplanation||'';
 page.updatedAt=Date.now();
}
const arDigits=n=>String(n).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
function pageLabel(i,n){return `صفحة ${arDigits(i+1)} من ${arDigits(n)}`;}
function renderPager(){
 const pages=pagesEnsure(),box=$('ib-pager');if(!box)return;
 const counter=$('ib-page-counter');if(counter)counter.textContent=pageLabel(b.pageIndex,pages.length);
 const prev=$('ib-page-prev'),next=$('ib-page-next');
 if(prev)prev.disabled=b.pageIndex<=0;
 if(next)next.disabled=b.pageIndex>=pages.length-1;
 const title=$('ib-page-title');if(title&&document.activeElement!==title)title.value=pages[b.pageIndex]?.title||'';
}
function pageGoto(index){
 const pages=pagesEnsure();
 const target=Math.max(0,Math.min(pages.length-1,Number(index)||0));
 if(target===b.pageIndex)return;
 pageSave();
 b.pageIndex=target;const page=pages[target];
 b.drawings=Array.isArray(page.drawings)?page.drawings.slice():[];
 b.notes=Array.isArray(page.notes)?page.notes.slice():[];
 b.publicExplanation=page.publicExplanation||'';
 b.chapter=page.chapter||b.chapter;b.from=page.from||b.from;b.to=page.to||b.to;
 const ch=$('ib-chapter'),from=$('ib-from'),to=$('ib-to'),pub=$('ib-public');
 if(ch)ch.value=b.chapter;if(from)from.value=b.from;if(to)to.value=b.to;if(pub)pub.value=b.publicExplanation;
 b.verse=b.from;resetView();drawCanvas();renderPager();dirty();loadVerses();
 status(pageLabel(target,pages.length));
}
function pageAdd(){
 const pages=pagesEnsure();
 if(pages.length>=12)return notify('الحد الأقصى 12 صفحة في الدرس','error');
 pageSave();
 pages.push({id:newId(),title:'',chapter:b.chapter,from:b.from,to:b.to,drawings:[],notes:[],publicExplanation:'',createdAt:Date.now()});
 b.pageIndex=pages.length-1;b.drawings=[];b.notes=[];b.publicExplanation='';
 const pub=$('ib-public');if(pub)pub.value='';
 resetView();drawCanvas();renderPager();dirty();
 notify('صفحة جديدة — رسمها منفصل عن الصفحة السابقة','success');
}
function drawingSvg(rows){
 const parts=[];
 for(const row of Array.isArray(rows)?rows:[]){
  const points=row.points||[];if(!points.length)continue;
  const a=points[0],z=points[points.length-1];
  if(['pen','highlight','line','arrow'].includes(row.kind)){
   const list=(row.kind==='line'||row.kind==='arrow')?[a,z]:points;
   parts.push(`<polyline points="${list.map(p=>`${Math.round(p.x*1000)},${Math.round(p.y*1000)}`).join(' ')}" fill="none" stroke="${esc(row.color||'#b8852c')}" stroke-width="${Number(row.width||2)*2}" opacity="${row.kind==='highlight'?0.3:0.9}" stroke-linecap="round"/>`);
  }else if(row.kind==='rectangle'){
   parts.push(`<rect x="${Math.round(Math.min(a.x,z.x)*1000)}" y="${Math.round(Math.min(a.y,z.y)*1000)}" width="${Math.round(Math.abs(a.x-z.x)*1000)}" height="${Math.round(Math.abs(a.y-z.y)*1000)}" fill="none" stroke="${esc(row.color||'#b8852c')}" stroke-width="${Number(row.width||2)*2}"/>`);
  }else{
   parts.push(`<ellipse cx="${Math.round((a.x+z.x)*500)}" cy="${Math.round((a.y+z.y)*500)}" rx="${Math.round(Math.abs(a.x-z.x)*500)}" ry="${Math.round(Math.abs(a.y-z.y)*500)}" fill="none" stroke="${esc(row.color||'#b8852c')}" stroke-width="${Number(row.width||2)*2}"/>`);
  }
 }
 return parts.length?`<svg class="page-draw" viewBox="0 0 1000 1000" preserveAspectRatio="none">${parts.join('')}</svg>`:'';
}
function exportBoard(){
 pageSave();
 const pages=pagesEnsure();
 if(!pages.length)return notify('افتح آيات السبورة أولًا','info');
 const surahs=typeof S!=='undefined'?S:[];
 const title='أكاديمية الإمام — ملخص السبورة التعليمية';
 const currentVerses=b.verses.map(v=>`<p><b>﴿${esc(v.ayah)}﴾</b> ${esc(v.text)}</p>`).join('');
 const pageHtml=pages.map((page,index)=>{
  const surahName=esc(surahs[(page.chapter||1)-1]?.n||'');
  const range=page.from&&page.to?`الآيات ${page.from} إلى ${page.to}`:'';
  const notes=Array.isArray(page.notes)&&page.notes.length?`<ul>${page.notes.map(n=>`<li>${esc(typeof n==='string'?n:(n.text||n.note||''))}</li>`).join('')}</ul>`:'';
  const isCurrent=index===b.pageIndex;
  return `<section class="page"><h3>صفحة ${index+1}${page.title?` — ${esc(page.title)}`:''}</h3><p class="range">${surahName} ${range}</p>${isCurrent?`<article>${currentVerses}</article>`:''}${drawingSvg(page.drawings)}${page.publicExplanation?`<aside>${esc(page.publicExplanation)}</aside>`:''}${notes}</section>`;
 }).join('');
 const html=`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>${title}</title><style>body{font:19px/2 system-ui;background:#fffdf3;color:#143b29;margin:35px}h1{text-align:center;color:#176045;border-bottom:3px solid #c49e58;padding:18px}h2{text-align:center;font-size:18px;color:#5c6b62}article{font:26px/2.4 'Traditional Arabic',serif}p{margin:8px 0}aside{background:#e9f5ee;padding:15px;border-radius:12px}section.page{border:1px solid #d8e2da;border-radius:14px;padding:14px 16px;margin:16px 0;break-inside:avoid}h3{margin:0 0 6px;color:#176045}.range{font-size:14px;color:#5c6b62;margin:0 0 8px}.page-draw{display:block;width:100%;height:220px;background:#fff;border:1px dashed #cfdcd3;border-radius:10px;margin:8px 0}@page{size:A4;margin:15mm}</style><h1>${title}</h1><h2>${pages.length>1?`${pages.length} صفحات`:'صفحة واحدة'}</h2>${pageHtml}<p>وثيقة شرح تعليمية؛ لا تثبت اعتماد التسميع أو منح شهادة.</p></html>`;
 const blob=new Blob([html],{type:'text/html;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`imam-board-${b.chapter}-${b.from}-${b.to}${pages.length>1?'-pages':''}.html`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function pickRandomStudent(){const list=visibleStudents().filter(s=>!absentToday(s.id)&&!completedToday(s.id));if(!list.length)return notify('لا يوجد طلاب مؤهلون للاختيار','info');const choice=list[Math.floor(Math.random()*list.length)];chooseStudent(String(choice.id));notify('الطالب المختار: '+(choice.name||choice.fullName||'طالب'),'success');}
function showTajweedCard(){if(!b.verses.length)return notify('اختر موضعًا قرآنيًا','info');const rule=prompt('ما الحكم التجويدي الذي تريد شرحه؟ (يحدده المحفظ يدويًا)');if(!rule)return;const explanation=prompt('شرح الحكم وموضعه؛ لا تعتمد على تفسير آلي',b.teacherWord||'')||'';b.publicExplanation=`الحكم: ${rule.slice(0,100)}. ${explanation.slice(0,500)}`;const box=$('ib-public');if(box)box.value=b.publicExplanation;dirty();broadcast();}
function toggleExpanded(){document.querySelector('.ib-shell')?.classList.toggle('ib-expanded');}
function loadDraft(){try{
 const all=(readStore().sessions||[]).filter(s=>!b.studentId||s.studentId===b.studentId);
 if(!all.length)return notify('لا توجد مسودات محفوظة لهذا الحساب','info');
 const list=all.slice(-12).reverse();
 const host=document.querySelector('[data-cmd="loadDraft"]');
 if(!host)return;
 document.getElementById('ib-draft-menu')?.remove();
 const menu=document.createElement('div');
 menu.id='ib-draft-menu';menu.className='ib-draft-menu';menu.setAttribute('role','menu');
 menu.innerHTML=list.map((p,i)=>`<button type="button" role="menuitem" data-draft="${i}"><b>${esc(new Date(p.updatedAt||Date.now()).toLocaleString('ar-EG'))}</b><small>${esc(p.activity||'')} · ${arDigits(Array.isArray(p.pages)?p.pages.length:0)} صفحة</small></button>`).join('')+'<button type="button" class="ib-draft-cancel" data-draft="cancel">إلغاء</button>';
 (host.parentElement||document.body).appendChild(menu);
 const pick=(ev)=>{const t=ev.target.closest('[data-draft]');if(!t)return;const v=t.getAttribute('data-draft');menu.remove();if(v==='cancel')return;const p=list[Number(v)];if(!p)return;if(p.studentId&&!students().some(s=>String(s.id)===String(p.studentId)))return notify('هذا الطالب لم يعد متاحًا لهذا الحساب','error');if(b.dirty&&!flush())return;closeStudentDisplay();quranRequest++;Object.assign(b,{studentId:p.studentId,sessionId:p.id,chapter:p.chapter,from:p.from,to:p.to,activity:p.activity,drawings:p.drawings||[],notes:p.notes||[],pages:Array.isArray(p.pages)?p.pages:[],pageIndex:Number.isInteger(p.pageIndex)?p.pageIndex:0,lesson:p.lesson||[],stepIndex:p.stepIndex||0,activePrepId:p.activePrepId||'',privateNote:p.privateNote||'',publicExplanation:p.publicExplanation||'',scienceBook:root.BoardCorpus?.BOOKS?.includes(p.scienceBook)?p.scienceBook:'التفسير الميسر',teacherWord:'',dirty:false,savedAt:p.updatedAt});$('ib-chapter').value=b.chapter;$('ib-from').value=b.from;$('ib-to').value=b.to;$('ib-private').value=b.privateNote;$('ib-public').value=b.publicExplanation;updateStudents();updateActivity();updateAssignments();if($('ib-book-select'))$('ib-book-select').value=b.scienceBook;renderScience();renderPager();loadVerses().then(()=>{b.dirty=false;updateSummary();updateTimeline();});}
 menu.addEventListener('click',pick);
}catch(e){notify('تعذر تحميل المسودة، حاول مرة أخرى','error');}}
function closeNativeEditor(){
 if(!nativeEditor)return;
 const page=nativeEditor;
 const placeholder=nativePlaceholder;
 // Restore the very same DOM nodes. Do not recreate the editor or change unsaved grades/errors.
 if(placeholder?.parentNode)placeholder.replaceWith(page);
 nativeEditor=null;nativePlaceholder=null;nativeEditorStudent='';
 $('ib-native-overlay')?.setAttribute('hidden','');
 document.body.classList.remove('ib-native-open');
}
function openNativeEditor(){
 if(b.preview)return notify('أنهِ المعاينة قبل تسجيل تقييم رسمي','error');
 if(!canShow()||!accountStillValid())return notify('اختر طالبًا مصرحًا به أولًا','error');
 if(nativeEditor)return;
 if(b.dirty&&!flush())return;
 const page=$('pg-session'),mount=$('ib-native-mount');
 if(!page||!mount||typeof g.onSesSt!=='function')return notify('محرر الحصة الأصلي غير متاح؛ لن ننشئ بديلًا غير موثق','error');
 // Do not navigate the app: goPage('session') calls initSession() and may reset an
 // existing unfinished edit. Initialize the existing editor only if never initialized.
 if(($('sesSt')?.options?.length||0)<2&&typeof g.initSession==='function')g.initSession();
 const previousStudent=String($('sesSt')?.value||'');
 if(previousStudent&&previousStudent!==String(b.studentId) &&
    !confirm('سيتم الانتقال إلى حصة طالب آخر. احفظ أي تعديل غير محفوظ في محرر الحصة السابق قبل الاستمرار. متابعة؟'))return;
 // Only the legacy editor handles the real records. Board carries no independent grading state.
 try{
   const select=$('sesSt');
   if(!select||!Array.from(select.options).some(x=>String(x.value)===String(b.studentId)))throw Error('الطالب غير موجود داخل محرر الحصة المصرح به');
   if(String(select.value)!==String(b.studentId)){select.value=String(b.studentId);g.onSesSt();}
   nativePlaceholder=document.createComment('imam-board-original-session-position');
   page.parentNode.insertBefore(nativePlaceholder,page);
   mount.appendChild(page);nativeEditor=page;nativeEditorStudent=String(b.studentId);
   $('ib-native-overlay').removeAttribute('hidden');document.body.classList.add('ib-native-open');
   $('ib-native-status').textContent='التصحيح والتقديرات هنا مرتبطة بسجل الطالب الحالي؛ احفظ الحصة عندما تكتمل';
 }catch(error){
   // Fail closed: do not leave the legacy editor orphaned or create any session.
   if(nativeEditor)closeNativeEditor();
   else{if(nativePlaceholder?.parentNode)nativePlaceholder.replaceWith(page);nativePlaceholder=null;document.body.classList.remove('ib-native-open');}
   notify(error?.message||'تعذر فتح محرر الحصة','error');
 }
}
function openNativeQuran(){
 if(!nativeEditor||nativeEditorStudent!==String(b.studentId)||!accountStillValid())return;
 const surah=(typeof S!=='undefined'?S:[])[b.chapter-1]?.n;
 if(!surah||!validRange(b.chapter,b.from,b.to)||typeof g.openQuranRangeText!=='function')return notify('نطاق التصحيح القرآني غير متاح','error');
 // The Quran modal and its word/character annotations are the existing, official implementation.
 g.openQuranRangeText({surah,from:b.from,to:b.to});
}
function saveNativeSession(){
 if(!nativeEditor||nativeEditorStudent!==String(b.studentId)||!accountStillValid())return notify('محرر الحصة غير مرتبط بالطالب الحالي','error');
 if(String($('sesSt')?.value||'')!==nativeEditorStudent)return notify('الطالب داخل محرر الحصة مختلف؛ لم يتم الحفظ','error');
 if(typeof g.saveSession!=='function')return notify('حفظ الحصة المعتمد غير متاح','error');
 // The original save function validates, persists and triggers downstream revision/report hooks.
 try{const row=g.saveSession();if(row&&String(row.studentId)===nativeEditorStudent){$('ib-native-status').textContent='تم حفظ الحصة رسميًا بواسطة محرك الأكاديمية';notify('تم حفظ الحصة بنظام الأكاديمية المعتمد','success');updateStudents();}else{$('ib-native-status').textContent='لم يثبت حفظ الحصة؛ راجع حقول التسميع';}}
 catch(_){$('ib-native-status').textContent='تعذر الحفظ؛ راجع السجل قبل مغادرة المحرر';notify('تعذر حفظ الحصة، لم يتم اعتماد نتيجة من السبورة','error');}
}
function openLegacy(){openNativeEditor();}
function correction(){openNativeEditor();}
function finish(){if(b.preview)return notify('المعاينة لا تنشئ نتائج رسمية','info');if(!canShow())return notify('اختر الطالب أولًا','error');if(b.dirty&&!flush())return;openNativeEditor();notify('راجع الأنشطة الناقصة والتقديرات ثم احفظ من محرر الحصة الرسمي','info');}

function click(e){const t=e.target.closest?.('button');if(!t)return;if(t.dataset.timeline!==undefined){loadTimelineStep(Number(t.dataset.timeline));return;}if(t.dataset.activity)return chooseActivity(t.dataset.activity);if(t.dataset.tool){paintTool=t.dataset.tool;$('ib-area')?.classList.toggle('ib-paint',!['choose','curtain','hide','focus','lens'].includes(paintTool));document.querySelectorAll('[data-tool]').forEach(x=>x.classList.toggle('on',x.dataset.tool===paintTool));if(paintTool==='focus'||paintTool==='lens'){$('ib-area').classList.toggle('ib-focus',paintTool==='focus');$('ib-area').classList.toggle('ib-lens',paintTool==='lens');}return;}if(t.dataset.emotion)return showEffect(t.dataset.emotion);if(t.dataset.selectAyah){b.verse=Number(t.dataset.selectAyah);b.teacherWord='';renderScience();broadcast();return;}if(t.classList.contains('ib-word')){b.verse=Number(t.dataset.ayah);const k=`${t.dataset.ayah}:${t.dataset.word}`;if(paintTool==='hide'){b.hides=b.hides.includes(k)?b.hides.filter(x=>x!==k):[...b.hides,k];showVerses();}else if(paintTool==='curtain'){const n=Number(t.dataset.ayah);b.curtain=b.curtain.includes(n)?b.curtain.filter(x=>x!==n):[...b.curtain,n];showVerses();}else{b.teacherWord=t.dataset.value;renderScience();}broadcast();return;}const cmd=t.dataset.cmd;if(!cmd)return;switch(cmd){case 'returnSession':returnToSession();break;case 'studentProfile':if(b.studentId)root.LearningHub?.open?.(b.studentId);else notify('اختر الطالب أولًا لفتح ملفه التربوي','info');break;case 'close':exit();break;case 'native-close':closeNativeEditor();break;case 'native-quran':openNativeQuran();break;case 'native-save':saveNativeSession();break;case 'save':flush();break;case 'reading':reading();break;case 'showAll':b.hides=[];b.curtain=[];showVerses();break;case 'completeGame':{if(!b.verses.length)break;const v=b.verses.find(x=>x.ayah===b.verse)||b.verses[0];const words=String(v.text).trim().split(/\s+/).filter(Boolean);if(words.length){b.hides.push(`${v.ayah}:${words.length-1}`);b.game='أكمل الكلمة المخفية من الآية الكريمة';showVerses();}break;}case 'pauseDisplay':pauseDisplay();break;case 'display':openDisplay();break;case 'share':openDisplay();notify('شارك نافذة الطالب فقط من زوم أو تيمز أو ميت. فعّل مشاركة صوت الجهاز يدويًا.','info');break;case 'loadVerses':loadVerses();break;case 'previous':case 'nextStudent':{const arr=visibleStudents();const index=arr.findIndex(x=>String(x.id)===b.studentId);chooseStudent(String(arr[Math.min(arr.length-1,Math.max(0,index+(cmd==='previous'?-1:1)))]?.id||''));break;}case 'new':if(b.dirty&&!flush())return;closeStudentDisplay();b.sessionId=newId();b.drawings=[];b.notes=[];b.pages=[];b.pageIndex=0;b.lesson=[];b.stepIndex=0;b.activePrepId='';b.preview=false;drawCanvas();renderPager();updateTimeline();dirty();break;case 'loadDraft':loadDraft();break;case 'loadPrep':loadPreparation();break;case 'copyPrep':copyPreparationToStudent();break;case 'wheel':pickRandomStudent();break;case 'pageAdd':pageAdd();break;case 'pagePrev':pageGoto(b.pageIndex-1);break;case 'pageNext':pageGoto(b.pageIndex+1);break;case 'export':exportBoard();break;case 'expand':toggleExpanded();break;case 'scienceImport':scientificImporter();break;case 'scienceMultiImport':multiScienceImporter();break;case 'scienceShareImported':shareImportedScience();break;case 'scienceShareMulti':shareMultiScience();break;case 'scienceEdit':scienceEditor();break;case 'scienceCancel':$('ib-science-editor')?.remove();break;case 'scienceShare':shareScienceCard();break;case 'scienceQuiz':scienceQuiz();break;case 'tajweed':showTajweedCard();break;case 'prepare':openPreparation();break;case 'nextPart':loadReviewPart(Math.min(b.rangeParts.length-1,(b.partIndex||0)+1));break;case 'previousPart':loadReviewPart(Math.max(0,(b.partIndex||0)-1));break;case 'timelinePrev':loadTimelineStep(Math.max(0,b.stepIndex-1));break;case 'timelineNext':loadTimelineStep(Math.min(b.lesson.length-1,b.stepIndex+1));break;case 'lesson':if(b.lesson.length)notify('اختر خطوة من تسلسل الدرس بجوار الطالب','info');else openPreparation();break;case 'bigger':b.fontSize=Math.min(64,b.fontSize+3);showVerses();break;case 'smaller':b.fontSize=Math.max(18,b.fontSize-3);showVerses();break;case 'prevAyah':b.verse=Math.max(b.from,b.verse-1);b.teacherWord='';renderScience();broadcast();break;case 'nextAyah':b.verse=Math.min(b.to,b.verse+1);b.teacherWord='';renderScience();broadcast();break;case 'undo':{const row=b.drawings.pop();if(row){b.redo.push(row);dirty();drawCanvas();broadcast();}break;}case 'redo':{const row=b.redo.pop();if(row){b.drawings.push(row);dirty();drawCanvas();broadcast();}break;}case 'clear':if(confirm('مسح الرسومات فقط؟ لن تُمس الآيات أو أخطاء التسميع.')){b.drawings=[];dirty();drawCanvas();broadcast();}break;case 'audio':playAyah();break;case 'stopAudio':shutdownAudio();break;case 'timer':startTimer();break;case 'timerReset':resetTimer();break;case 'question':b.game=prompt('اكتب سؤالًا تعليميًا مناسبًا للمشاركة')||'';dirty();broadcast();break;case 'preview':if(b.preview){b.preview=false;closeStudentDisplay();status('انتهت المعاينة؛ يمكن متابعة الحصة');}else{b.preview=openDisplay()===true;}break;case 'cheer':speak();break;case 'mute':b.muted=!b.muted;shutdownAudio();status(b.muted?'الأصوات مكتومة':'تم تفعيل الصوت');break;case 'explain':b.publicExplanation=$('ib-public').value;dirty();broadcast();break;case 'quranCorrection':correction();break;case 'session':openLegacy();break;case 'finish':finish();break;}}
function change(e){if(e.target.id==='ib-book-select'){if(root.BoardCorpus?.BOOKS?.includes(e.target.value)&&e.target.value!==b.scienceBook){b.scienceBook=e.target.value;dirty();}renderScience();return;}if(e.target.id==='ib-timer-preset'){resetTimer();timerPreset=cleanNumber(e.target.value,0,600,0);renderClock();return;}if(e.target.id==='ib-volume'){b.volume=cleanNumber(e.target.value,0,100,85);if(audio)audio.volume=b.volume/100;return;}if(e.target.id==='ib-group'){const next=e.target.value;if(next!==b.groupFilter){if(b.dirty&&!flush()){e.target.value=b.groupFilter;return;}b.groupFilter=next;if(b.studentId&&!visibleStudents().some(s=>String(s.id)===String(b.studentId)))chooseStudent('');updateStudents();}}if(e.target.id==='ib-student')chooseStudent(e.target.value);if(e.target.id==='ib-chapter'){b.chapter=Number(e.target.value)||1;dirty();}if(['ib-from','ib-to'].includes(e.target.id)){b[e.target.id==='ib-from'?'from':'to']=Number(e.target.value);dirty();}}
function input(e){if(e.target.id==='ib-page-title'){const pages=pagesEnsure();if(pages[b.pageIndex]){pages[b.pageIndex].title=cleanText(e.target.value,60);dirty();}return;}if(e.target.id==='ib-private'){b.privateNote=e.target.value;dirty();}if(e.target.id==='ib-public'){b.publicExplanation=e.target.value;dirty();}}
function keyboard(e){if(e.target.matches('input,textarea,select,[contenteditable]'))return;if(e.key==='Escape'){reading();return;}if(e.key==='ArrowLeft'){b.verse=Math.max(b.from,b.verse-1);b.teacherWord='';renderScience();broadcast();}if(e.key==='ArrowRight'){b.verse=Math.min(b.to,b.verse+1);b.teacherWord='';renderScience();broadcast();}}
g.addEventListener?.('pagehide',()=>{if(active&&b.dirty&&sessionUser===currentUser())flush();closeStudentDisplay();shutdownAudio();});
document.addEventListener?.('visibilitychange',()=>{if(active&&document.visibilityState==='hidden'&&b.dirty&&sessionUser===currentUser())flush();});
function open(){try{assertUser();}catch(err){return notify(err.message,'error');}if(active){$('imam-board-root')?.scrollIntoView();return;}active=true;sessionUser=currentUser();b.sessionId=newId();b.groupFilter='';renderShell();const current=$('pg-session')?.classList.contains('on')?String($('sesSt')?.value||''):'';if(current&&visibleStudents().some(st=>String(st.id)===current))chooseStudent(current);clearInterval(accountWatch);accountWatch=setInterval(dropPrivateBoardOnAccountChange,1000);}
function openForCurrentSession(){
 ia20ReturnState={scrollY:Math.max(0,g.scrollY||0),studentId:String($('sesSt')?.value||'')};
 const id=String($('sesSt')?.value||'');
 if(!id){notify('اختر الطالب داخل الحصة أولًا','info');return false;}
 if(!students().some(st=>String(st.id)===id)){notify('الطالب غير متاح لحسابك','error');return false;}
 if(active&&b.studentId&&b.studentId!==id&&b.dirty&&!flush())return false;
 open();
 if(!active||!accountStillValid())return false;
 chooseStudent(id); // The board's own access control and draft safety remain authoritative.
 if(b.studentId!==id)return false;
 // Read the current, possibly unsaved task from the official lesson editor.
 // This only fills the educational display; it never writes/approves the lesson.
 const mappings=[['new','الحفظ الجديد'],['rec','المراجعة القريبة'],['far','المراجعة البعيدة']];
 const step=g.V9?.step;
 if(step==='review')mappings.push(mappings.shift());
 const surahs=typeof S!=='undefined'?S:[];
 for(const [key,activity] of mappings){
  const title=String($(key+'-s')?.value||'').trim();const index=surahs.findIndex(row=>row.n===title);
  if(index<0)continue;
  const full=!!$(key+'-full')?.checked;
  const from=full?1:Number($(key+'-f')?.value),to=full?Number(surahs[index].a):Number($(key+'-t')?.value);
  // An incomplete lesson range is common before the teacher enters ayah numbers.
  // Show an explicitly temporary preview of the chosen surah, never a fake saved range.
  let showFrom=from,showTo=to,preview=false;
  if(!validRange(index+1,from,to)){
    showFrom=1;showTo=Math.min(5,Number(surahs[index].a)||5);preview=true;
  }
  if(!validRange(index+1,showFrom,showTo))continue;
  b.activity=activity;b.chapter=index+1;b.from=showFrom;b.to=showTo;b.verse=showFrom;
  const chapter=$('ib-chapter'),start=$('ib-from'),end=$('ib-to');
  if(chapter)chapter.value=b.chapter;if(start)start.value=showFrom;if(end)end.value=showTo;
  updateActivity();updateSummary();loadVerses();
  if(preview)status('معاينة أول خمس آيات — حدّد نطاق الحصة قبل الحفظ الرسمي');
  break;
 }
 return true;
}
root.SmartBoard=Object.freeze({open,openForCurrentSession,close:exit,save:flush,returnToReading:reading,getSnapshot:()=>({studentId:b.studentId,chapter:b.chapter,from:b.from,to:b.to,activity:b.activity,dirty:b.dirty}),getVersion:()=> '11.12.1-beta.6'});
})(globalThis);
