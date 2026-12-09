'use strict';
/* Imam Academy 11.9.0 — additive teacher workspace. No schema migration.
 * All existing session/students arrays remain the sole source of truth. */
(function(g){
  const root=g.ImamApp||(g.ImamApp={});
  const app=()=>root.State||{};
  const by=id=>document.getElementById(id);
  const escape=v=>root.Utils?.escapeHtml?.(v)??String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const TYPES={auto:'تلقائي حسب أنشطة الحصة',new:'حفظ جديد فقط',review:'مراجعة فقط',mixed:'حفظ جديد ومراجعة',placement:'اختبار تحديد مستوى',exam:'اختبار قرآني',followup:'متابعة دون تسميع'};
  const ACT={new:'الحفظ الجديد',rec:'المراجعة القريبة',far:'المراجعة البعيدة'};
  const ACTION_TYPES={new:'حفظ جديد',rec:'مراجعة قريبة',far:'مراجعة بعيدة',placement:'اختبار تحديد مستوى',exam:'اختبار قرآني'};
  const DECISIONS={mastered:'أتقن',stabilize:'يحتاج تثبيت',repeat:'أخطأ مرة أخرى'};
  const state={extra:[],skip:{},decisions:{},skipReason:'',kind:'auto',bypass:false,lastSessionKey:'',warning:false};
  // Audible warning uses Web Audio from a user-initiated click, not autoplay.
  // No external sound assets or permissions. Can be disabled in the session UI.
  const AUDIO_PREF='imam:teacher:guardian-send-audio:v1';
  function audioEnabled(){try{return localStorage.getItem(AUDIO_PREF)==='on';}catch(_){return false;}}
  function playGuardianWarning(incomplete){
    if(!audioEnabled())return false;
    try{
      const Context=g.AudioContext||g.webkitAudioContext;
      if(!Context){g.navigator?.vibrate?.(incomplete?[100,70,150]:[90]);return false;}
      const ctx=new Context(),origin=ctx.currentTime;
      const tones=incomplete?[690,490,690]:[660,840];
      tones.forEach((freq,i)=>{
        const oscillator=ctx.createOscillator(),gain=ctx.createGain(),begin=origin+i*.19;
        oscillator.type='sine';oscillator.frequency.value=freq;
        gain.gain.setValueAtTime(.0001,begin);
        gain.gain.exponentialRampToValueAtTime(.17,begin+.022);
        gain.gain.exponentialRampToValueAtTime(.0001,begin+.145);
        oscillator.connect(gain).connect(ctx.destination);oscillator.start(begin);oscillator.stop(begin+.15);
      });
      setTimeout(()=>ctx.close().catch(()=>{}),tones.length*190+250);
      return true;
    }catch(_){try{g.navigator?.vibrate?.([90,40,110]);}catch(__){}return false;}
  }

  const options=(v,labels)=>Object.entries(labels).map(([key,title])=>`<option value="${escape(key)}" ${String(v)===key?'selected':''}>${escape(title)}</option>`).join('');
  const uniqueId=()=>root.Utils?.makeId?.('range119')||`range119-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const positive=n=>Number.isInteger(Number(n))&&Number(n)>0;
  function quran(){return Array.isArray(g.S)?g.S:(typeof S!=='undefined'?S:[]);}
  function rangeValid(item){const surah=quran().find(x=>x.n===item?.surah);return !!surah&&positive(item.from)&&positive(item.to)&&Number(item.from)<=Number(item.to)&&Number(item.to)<=surah.a;}
  function normalizedRange(item){return {id:String(item.id||uniqueId()),type:String(item.type||'rec'),surahId:quran().findIndex(x=>x.n===item.surah)+1,surah:item.surah,from:Number(item.from),to:Number(item.to),score:item.score!==null&&item.score!==undefined&&String(item.score).trim()!==''&&Number.isFinite(Number(item.score))?Math.max(0,Math.min(100,Number(item.score))):null,decision:String(item.decision||''),notes:String(item.notes||'').slice(0,500)};}
  function studentId(){return String(by('sesSt')?.value||'');}
  function sessionKey(){return `${studentId()}|${by('sesDate')?.value||''}`;}
  // Preference is device-local and separated by authenticated user and student.
  // Official session metadata and restored drafts always take precedence.
  function kindPrefKey(){
    const uid=String(g.WeLiveQuranAuth?.getAccess?.()?.user_id||g.WeLiveQuranAuth?.getProfile?.()?.user_id||'');
    const sid=studentId();return uid&&sid?`imam:session-kind:v1:${encodeURIComponent(uid)}:${encodeURIComponent(sid)}`:'';
  }
  function readKindPref(){try{const key=kindPrefKey();const value=key?localStorage.getItem(key):'';return TYPES[value]?value:'auto';}catch(_){return 'auto';}}
  function writeKindPref(kind){
    const key=kindPrefKey();if(!key||!TYPES[kind])return;
    try{localStorage.setItem(key,kind);}catch(_){g.toast?.('لم نستطع تذكر نوع الحصة على هذا الجهاز','info');}
  }

  function current(){
    const sid=studentId(),ses=(app().sessions||[]).find(x=>x.studentId===sid&&String(x.sessionDate||x.date||'').slice(0,10)===(by('sesDate')?.value||''));return ses||null;
  }
  function domSectionData(k){
    const toggle=by('tog-'+k);if(!toggle?.classList.contains('on'))return null;
    const surah=String(by(k+'-s')?.value||'').trim(),idx=typeof g.getSurahIndex==='function'?g.getSurahIndex(surah):quran().findIndex(x=>x.n===surah);
    if(idx<0)return null;const meta=quran()[idx],full=!!by(k+'-full')?.checked;
    const from=full?1:Number(by(k+'-f')?.value),to=full?Number(meta?.a):Number(by(k+'-t')?.value);
    if(!positive(from)||!positive(to)||from>to||to>Number(meta?.a))return null;
    return {surahId:idx+1,surah:meta.n,from,to,full:full||from===1&&to===Number(meta.a)};
  }
  function reconcileDomSections(data){
    const out={...(data||{})};
    for(const k of ['new','rec','far']){
      const toggle=by('tog-'+k);if(!toggle?.classList.contains('on'))continue;
      const dom=domSectionData(k);if(dom)out[k]={...(out[k]||{}),...dom};else if(out[k]){const keep={...out[k]};for(const key of ['surahId','surah','from','to','full'])delete keep[key];out[k]=keep;}
    }
    return out;
  }
  function editor(){
    let data={};try{data=typeof g.buildSesData==='function'?g.buildSesData():{};}catch(_){data={};}
    data=reconcileDomSections(data);
    const status=by('sb-a')?.classList.contains('sel-a')?'غاب':by('sb-v')?.classList.contains('sel-v')?'إجازة':'حضر';
    return {...data,studentId:studentId(),status,kind:state.kind,sessionType:state.kind,extraRecitations:state.extra.slice(),notPerformed:{...state.skip},reviewDecisions:{...state.decisions},skipReason:state.skipReason};
  }
  function requirement(id,label,done,severity='important',target=''){return{id,label,done:!!done,severity,target};}
  function evaluate(data){
    const d=data||{},kind=TYPES[d.kind||d.sessionType]?d.kind||d.sessionType:'auto';
    const checks=[requirement('student','تحديد الطالب',!!d.studentId,'critical','sesSt'),requirement('date','تاريخ الحصة',!!by('sesDate')?.value,'critical','sesDate')];
    if(d.status!=='حضر')return result(checks,kind);
    const skip=d.notPerformed||{},extras=Array.isArray(d.extraRecitations)?d.extraRecitations:[];
    const has=k=>rangeValid(d[k])||extras.some(x=>x.type===k&&rangeValid(x))||rangeValid(d.actualRecitation?.[k]);
    const hasReview=()=>has('rec')||has('far')||!!d.juz?.chips?.length||!!d.surahReview?.chips?.length;
    const hasNew=has('new');
    const previous=(app().sessions||[]).filter(x=>x.studentId===d.studentId&&x.status==='حضر'&&String(x.sessionDate||x.date||'').slice(0,10)<String(by('sesDate')?.value||'')).sort((a,b)=>String(a.sessionDate||a.date||'').localeCompare(String(b.sessionDate||b.date||''))).at(-1);
    const grade=v=>typeof v==='string'&&!!v.trim();
    const hasGrade=k=>grade(d[k]?.grade)||grade(d.prevGrades?.[k])||!!DECISIONS[d.reviewDecisions?.[k]]||extras.some(x=>x.type===k&&rangeValid(x)&&(!!DECISIONS[x.decision]||Number.isFinite(x.score)&&x.score>=0&&x.score<=100));
    const add=k=>{
      if(skip[k])return;
      checks.push(requirement('range-'+k,`اختر سورة ${ACT[k]} وحدد الآيات أو اختر السورة كاملة`,has(k),'important',k+'-s'));
      if(k!=='new')checks.push(requirement('grade-'+k,`اختر نتيجة تقييم ${ACT[k]}`,hasGrade(k),'important','pgr-'+k));
    };
    if(kind==='new'||kind==='mixed'){add('new');if(!skip.new)checks.push(requirement('grade-new','اختر نتيجة تسميع الحفظ الجديد (أتقن / يحتاج تثبيت / أخطأ مرة أخرى)',hasGrade('new'),'important','pgr-new'));}
    if(kind==='review'||kind==='mixed'){
      if(kind==='review'&&has('far')&&!has('rec'))add('far');else add('rec');
    }
    if(kind==='auto'){
      for(const k of ['new','rec','far']){if(previous?.[k]&&!skip[k])checks.push(requirement('prior-grade-'+k,`تسجيل نتيجة ${ACT[k]} من تكليف الحصة السابقة`,hasGrade(k),'important','pgr-'+k));}
      if(hasNew&&d.actualRecitation?.new&&!hasGrade('new')&&!skip.new)checks.push(requirement('grade-new','نتيجة موضع الحفظ الجديد الذي تم تسميعه',false,'important','pgr-new'));
      const hasActualEvidence=Object.values(d.prevGrades||{}).some(Boolean)||Object.values(d.actualRecitation||{}).some(Boolean)||!!d.recitationErrors?.length;
      if(!hasNew&&!hasReview()&&!extras.length&&!hasActualEvidence)checks.push(requirement('activities','تحديد نشاط الحصة أو تأكيد عدم تنفيذه',!!skip.new&&!!skip.rec,'important','im119Kind'));
      for(const k of ['rec','far'])if(has(k)&&!skip[k])checks.push(requirement('grade-'+k,`تقييم ${ACT[k]}`,hasGrade(k),'important','pgr-'+k));
    }
    if(kind==='placement'||kind==='exam'){
      const target=kind==='placement'?'placement':'exam';
      const relevant=extras.filter(x=>x.type===target);
      checks.push(requirement('tested-range','إضافة موضع الاختبار',relevant.length>0,'important','im119AddRange'));
      if(relevant.length)checks.push(requirement('tested-score','تقييم جميع مواضع الاختبار',relevant.every(x=>rangeValid(x)&&Number.isFinite(x.score)&&x.score>=0&&x.score<=100&&!!DECISIONS[x.decision]),'important','im119ExtraList'));
    }
    if(previous&&['new','rec','far'].some(k=>!!previous[k]&&!!skip[k]))checks.push(requirement('skip-reason','توضيح سبب عدم تنفيذ التكليف المقرر',!!String(d.skipReason||'').trim(),'important','im119NoRecitation'));
    if(kind==='followup')checks.push(requirement('followup-note','تحديد سبب عدم إجراء التسميع',!!skip.new&&!!skip.rec&&!!String(d.skipReason||'').trim(),'important','im119NoRecitation'));
    if(d.recitationErrors?.length&&!(hasNew||hasReview()||extras.length))checks.push(requirement('error-range','ربط أخطاء التسميع بموضع قرآني',false,'important','im119AddRange'));
    for(const x of extras){if(!rangeValid(x))checks.push(requirement('invalid-'+x.id,'تصحيح نطاق آيات مضاف',false,'critical','im119ExtraList'));}
    return result(checks,kind);
  }
  function result(checks,kind){
    const required=checks.filter(x=>x.severity!=='optional');
    const outstanding=required.filter(x=>!x.done);
    return {kind,checks,outstanding,critical:outstanding.filter(x=>x.severity==='critical'),important:outstanding.filter(x=>x.severity==='important'),percent:required.length?Math.round(required.filter(x=>x.done).length/required.length*100):null};
  }
  function currentEvaluation(){
    const d=editor(),base=evaluate(d),checks=base.checks.slice();
    if(d.status==='حضر')for(const k of ['new','rec','far']){
      if(!by('tog-'+k)?.classList.contains('on')||d.notPerformed?.[k])continue;
      const surah=by(k+'-s')?.value?.trim()||'',full=!!by(k+'-full')?.checked,f=by(k+'-f')?.value||'',t=by(k+'-t')?.value||'';
      // A wholly unused default block is not an obligation on notes-only sessions.
      if(!surah&&!f&&!t&&!full)continue;
      const idx=typeof g.getSurahIndex==='function'?g.getSurahIndex(surah):quran().findIndex(x=>x.n===surah);
      const label=ACT[k];
      if(idx<0){checks.push(requirement('raw-surah-'+k,`${label}: ${surah?'اسم السورة غير صحيح':'اختر السورة'}`,false,'critical',k+'-s'));continue;}
      if(!full){if(positive(f)&&positive(t)&&Number(f)>Number(t))checks.push(requirement('raw-order-'+k,`${label}: آية النهاية تسبق البداية`,false,'critical',k+'-t'));for(const [suffix,val,which] of [['f',f,'البداية'],['t',t,'النهاية']])if(!val||!positive(val)||Number(val)>quran()[idx]?.a)checks.push(requirement('raw-'+suffix+'-'+k,`${label}: ${!val?'حدد آية '+which:'آية '+which+' خارج نطاق السورة'}`,false,'critical',k+'-'+suffix));}
    }
    // Selected grade DOM is the teacher's current input. The legacy report model
    // can lag one click behind; do not warn that a visible selected grade is empty.
    const reconciled=checks.map(issue=>{
      const gradeIssue=issue.id.match(/^(?:prior-)?grade-(new|rec|far|juz|surahReview)$/);
      if(!gradeIssue||issue.done)return issue;
      // A previous-assignment grade is selected under pgr-*, whereas grading
      // the current new/review work uses gr-*. Do not report a visually selected
      // current grade as missing just because legacy buildSesData omits it.
      const prior=issue.id.startsWith('prior-grade-');
      const boxes=prior?[by('pgr-'+gradeIssue[1])]:[by('pgr-'+gradeIssue[1]),by('gr-'+gradeIssue[1])];
      return boxes.some(box=>!!box?.querySelector?.('.gb.sel[data-g]'))?{...issue,done:true}:issue;
    });
    return result(reconciled,base.kind);
  }
  function focusMissing(target){
    const id=String(target||'');
    const grade=id.match(/^(?:pgr|gr|prev-task)-(new|rec|far|juz|surahReview)$/);
    const section=id.match(/^(new|rec|far)-(?:s|f|t|full)$/);
    const advancedTarget=/^(im119|im119Extra)/.test(id);
    const step=grade?'assessment':section?(section[1]==='new'?'new':'review'):'assessment';
    try{g.setSessionStep?.(step,false);}catch(_){}
    if(advancedTarget){const more=by('ia29LessonExtras')||by('ia20SessionAdvanced')||by('ia21CompletionMore');if(more)more.open=true;}
    if(section&&by('tog-'+section[1])&&!by('tog-'+section[1]).classList.contains('on')){try{g.togSec?.(section[1]);}catch(_){}}
    if(section&&/-(f|t)$/.test(id)){const range=by(section[1]+'-range');if(range)range.style.display='';}
    const targetCandidates=[id];
    if(grade){targetCandidates.push('pgr-'+grade[1],'gr-'+grade[1],'prev-task-'+grade[1]);}
    if(section){targetCandidates.push(section[1]+'-s');}
    const t=targetCandidates.map(by).find(Boolean)||null;
    if(!t){
      const card=by('im119Completion');card?.scrollIntoView?.({block:'center',behavior:'smooth'});
      g.toast?.(`الحقل المطلوب: ${id||'غير محدد'}. افتح قسم التقييمات أو موضع التسميع لإكماله.`,'warning');return false;
    }
    let node=t;while(node){if(node.tagName==='DETAILS')node.open=true;node=node.parentElement;}
    const focusTarget=grade?(t.querySelector?.('.gb:not(.sel)')||t.querySelector?.('.gb')||t):t;
    if(!focusTarget.matches?.('input,select,textarea,button,a,[tabindex]'))focusTarget.setAttribute?.('tabindex','-1');
    const visible=()=>{
      try{focusTarget.scrollIntoView?.({block:'center',behavior:'smooth'});}catch(_){}
      try{focusTarget.focus?.({preventScroll:true});}catch(_){focusTarget.focus?.();}
      t.classList?.add?.('ia28-missing-focus');setTimeout(()=>t.classList?.remove?.('ia28-missing-focus'),3500);
    };
    setTimeout(visible,90);return true;
  }

  function touchDraft(){try{g.scheduleDraftSave?.();}catch(_){}}
  function render(){
    const card=by('im119Completion');if(!card)return;const e=currentEvaluation();
    const value=by('im119Percent'),fill=by('im119Fill'),text=by('im119State'),items=by('im119Requirements');
    if(value)value.textContent=e.percent==null?'—':`${e.percent}٪`;
    if(fill)fill.style.width=`${e.percent??0}%`;
    if(text)text.textContent=e.critical.length?'نقص حرج':e.important.length?'توجد بيانات تحتاج استكمالًا':'البيانات المطلوبة مكتملة';
    if(items)items.innerHTML=e.checks.map(x=>`<button type="button" class="im119-item ${x.done?'done':x.severity}" data-target="${escape(x.target)}"><span>${x.done?'✓':'!'}</span>${escape(x.label)}</button>`).join('');
    card.dataset.status=e.critical.length?'critical':e.important.length?'important':'complete';
    const storage=by('im119SaveState');if(storage){const health=root.SaveHealth;const ses=current();const local=health?.ok===false?'فشل آخر حفظ محلي':health?.ok===true?'آخر حفظ محلي مؤكد':'لم يُتحقق من الحفظ بعد';const net=(typeof navigator!=='undefined'&&navigator.onLine===false)?'لا يوجد اتصال':'المزامنة: تُراجع بشكل مستقل';storage.textContent=`${ses?.completed?'حصة معتمدة':'حصة غير معتمدة'} · ${local} · ${net}`;}
    const count=by('im119ExtraCount');if(count)count.textContent=state.extra.length?`(${state.extra.length})`:'(لا يوجد)';
    const host=by('im119ExtraList');if(host)host.innerHTML=state.extra.map((x,i)=>`<div class="im119-extra"><div><b>${escape(ACTION_TYPES[x.type]||x.type)}</b> · سورة ${escape(x.surah)} (${x.from}–${x.to})${x.score!==null?` · ${x.score}٪`:''} ${escape(DECISIONS[x.decision]||'')}</div><div class="im119-extra-actions"><button type="button" data-view="${i}">📖 النص</button><button type="button" data-remove="${i}">حذف</button></div></div>`).join('');
  }
  function initSessionUi(){
    if(by('im119Completion')||!by('pg-session'))return;
    const head=by('pg-session');const target=by('sessionJourneyCard')||head.firstElementChild;
    target.insertAdjacentHTML('beforebegin',`<section class="card im119-card" id="im119Completion" dir="rtl" aria-label="مؤشر اكتمال الحصة"><div class="im119-top"><div><b>🛡️ فحص اكتمال الحصة</b><small id="im119State" role="status">جارٍ مراجعة البيانات</small></div><strong id="im119Percent">—</strong></div><div class="im119-track"><div id="im119Fill"></div></div><div id="im119SaveState" class="im119-save-state" role="status" aria-live="polite"></div><details><summary>عرض قائمة التحقق والنواقص</summary><div id="im119Requirements"></div></details><div class="im119-row"><label>نوع الحصة<select id="im119Kind">${options('auto',TYPES)}</select></label><details class="im119-range-disclosure"><summary>📖 مواضع تسميع إضافية <span id="im119ExtraCount" aria-live="polite"></span></summary><div class="im119-range-content"><button type="button" id="im119AddRange" class="btn btn-out btn-sm">+ إضافة موضع تسميع</button><div id="im119ExtraList"></div></div></details></div><div class="im119-row"><label><input type="checkbox" id="im119SkipNew"> لم يُنفذ حفظ جديد</label><label><input type="checkbox" id="im119SkipRec"> لم تُنفذ مراجعة</label></div><div class="im119-row"><label>تقييم المراجعة القريبة<select id="im119DecisionRec">${options('',{'':'لم يُحدد',...DECISIONS})}</select></label><label>تقييم المراجعة البعيدة<select id="im119DecisionFar">${options('',{'':'لم يُحدد',...DECISIONS})}</select></label></div><div class="im119-row"><label>سبب عدم تنفيذ الحفظ أو المراجعة (عند الحاجة)<input id="im119NoRecitation" type="text" maxlength="250" placeholder="مثل: مراجعة شفوية دون تكليف جديد"></label></div><label class="im119-audio-toggle"><input type="checkbox" id="im119AudioEnabled"> 🔔 تشغيل تنبيه صوتي قبل فتح رسالة ولي الأمر على واتساب</label><small class="im119-small">نسبة الاكتمال تخص بيانات الحصة، وليست نسبة إتقان الطالب. حالة الحفظ والمزامنة مستقلة عنها.</small></section>`);
    // Beta20: the completeness percentage stays visible. Uncommon test/extra
    // options are one accessible disclosure, closed for every new lesson view.
    const completion=by('im119Completion');
    if(completion&&!by('ia20SessionAdvanced')){
      const advanced=document.createElement('details');advanced.id='ia20SessionAdvanced';
      advanced.className='ia20-session-advanced';
      const caption=document.createElement('summary');
      caption.textContent='⚙️ نوع الحصة والتقييمات والمواضع الإضافية';
      advanced.append(caption);
      [...completion.querySelectorAll(':scope > .im119-row, :scope > .im119-audio-toggle, :scope > .im119-small')].forEach(el=>advanced.append(el));
      completion.append(advanced);
    }
    // Beta21: the percentage + warning remain visible. Open this one disclosure
    // for detailed verification, save/sync health, and advanced options.
    if(completion&&!by('ia21CompletionMore')){
      const more=document.createElement('details');more.id='ia21CompletionMore';more.className='ia21-completion-more';
      const summary=document.createElement('summary');summary.textContent='المزيد: النواقص والتقييمات ونوع الحصة';
      more.append(summary);
      const saveHealth=by('im119SaveState');
      const checklist=completion.querySelector(':scope > details:not(#ia20SessionAdvanced)');
      if(saveHealth)more.append(saveHealth);
      if(checklist)more.append(checklist);
      const advancedOptions=by('ia20SessionAdvanced');
      if(advancedOptions)more.append(advancedOptions);
      completion.append(more);
    }
    by('im119AudioEnabled').checked=audioEnabled();
    by('im119AudioEnabled').addEventListener('change',e=>{try{localStorage.setItem(AUDIO_PREF,e.target.checked?'on':'off');}catch(_){} });
    by('im119Kind').addEventListener('change',e=>{state.kind=e.target.value;writeKindPref(state.kind);touchDraft();render();});
    by('im119SkipNew').addEventListener('change',e=>{state.skip.new=e.target.checked;touchDraft();render();});
    by('im119SkipRec').addEventListener('change',e=>{state.skip.rec=e.target.checked;state.skip.far=e.target.checked;touchDraft();render();});
    by('im119DecisionRec').addEventListener('change',e=>{state.decisions.rec=e.target.value;touchDraft();render();});
    by('im119DecisionFar').addEventListener('change',e=>{state.decisions.far=e.target.value;touchDraft();render();});
    by('im119NoRecitation').addEventListener('input',e=>{state.skipReason=e.target.value;touchDraft();render();});
    by('im119AddRange').addEventListener('click',openRange);
    by('im119Requirements').addEventListener('click',e=>{const target=e.target.closest('button')?.dataset.target;if(target)focusMissing(target);});
    by('im119ExtraList').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.remove!==undefined){state.extra.splice(Number(b.dataset.remove),1);touchDraft();render();}if(b.dataset.view!==undefined){const x=state.extra[Number(b.dataset.view)];g.openQuranRangeText?.({surah:x.surah,from:x.from,to:x.to});}});
    head.addEventListener('input',e=>{if(e.target.closest('#im119Completion'))return;queueMicrotask(render);},true);
    head.addEventListener('change',()=>queueMicrotask(render),true);
    ['sesSt','sesDate'].forEach(id=>by(id)?.addEventListener('change',()=>setTimeout(loadSessionMetadata,0)));
    render();
  }
  function loadSessionMetadata(){
    const s=current();let meta=s?.teacher119||{};
    try{const key=typeof g.draftKey==='function'?g.draftKey():'';const draft=key?JSON.parse(localStorage.getItem(key)||'null'):null; if(draft?.teacher119&&(!s||Date.parse(draft.savedAt||'')>Date.parse(s.updatedAt||'')))meta=draft.teacher119;}catch(_){}

    state.kind=TYPES[meta.kind]?meta.kind:readKindPref();state.extra=Array.isArray(meta.extra)?meta.extra.filter(rangeValid).map(normalizedRange):[];state.skip={...(meta.notPerformed||{})};state.decisions={...(meta.decisions||{})};state.skipReason=String(meta.skipReason||'');
    if(by('im119NoRecitation'))by('im119NoRecitation').value=state.skipReason;
    if(by('im119Kind'))by('im119Kind').value=state.kind;
    if(by('im119SkipNew'))by('im119SkipNew').checked=!!state.skip.new;
    if(by('im119SkipRec'))by('im119SkipRec').checked=!!state.skip.rec;
    if(by('im119DecisionRec'))by('im119DecisionRec').value=state.decisions.rec||'';
    if(by('im119DecisionFar'))by('im119DecisionFar').value=state.decisions.far||'';
    render();
  }
  function ensureRangeModal(){if(by('im119RangeModal'))return;
    document.body.insertAdjacentHTML('beforeend',`<div class="mo im119-dialog" id="im119RangeModal"><div class="mo-box"><div class="mo-title"><b>📖 إضافة موضع أثناء التسميع</b><button type="button" class="mo-x" id="im119CloseRange">✕</button></div><div class="fld"><label>نوع الموضع</label><select id="im119RangeType">${options('rec',ACTION_TYPES)}</select></div><div class="fld"><label>السورة</label><select id="im119Surah"></select></div><div class="frow"><div class="fld"><label>من آية</label><input type="number" min="1" id="im119From" value="1"></div><div class="fld"><label>إلى آية</label><input type="number" min="1" id="im119To" value="1"></div></div><div class="frow"><div class="fld"><label>نسبة الإتقان (اختياري إلا في الاختبار)</label><input type="number" min="0" max="100" id="im119Score" placeholder="0 إلى 100"></div><div class="fld"><label>تقييم المحفظ</label><select id="im119RangeDecision">${options('',{'':'غير محدد',...DECISIONS})}</select></div></div><div class="fld"><label>ملاحظة</label><input id="im119RangeNotes" maxlength="500"></div><div class="im119-row"><button type="button" class="btn btn-out" id="im119Preview">معاينة النص</button><button type="button" class="btn btn-g" id="im119ConfirmRange">إضافة للحصة</button></div></div></div>`);
    by('im119CloseRange').onclick=()=>by('im119RangeModal').classList.remove('open');
    by('im119ConfirmRange').onclick=addRange;
    by('im119Preview').onclick=()=>{const r=getRange();if(!rangeValid(r)){g.toast?.('راجع السورة وأرقام الآيات','error');return;}by('im119RangeModal').classList.remove('open');state.resumeRangeModal=true;g.openQuranRangeText?.({surah:r.surah,from:r.from,to:r.to});};
    by('im119Surah').addEventListener('change',()=>{by('im119To').max=quran().find(x=>x.n===by('im119Surah').value)?.a||1;});
  }
  function getRange(){return{type:by('im119RangeType').value,surah:by('im119Surah').value,from:Number(by('im119From').value),to:Number(by('im119To').value),score:by('im119Score').value===''?null:Number(by('im119Score').value),decision:by('im119RangeDecision').value,notes:by('im119RangeNotes').value};}
  function openRange(){ensureRangeModal();by('im119Surah').innerHTML=quran().map(x=>`<option value="${escape(x.n)}">${escape(x.n)} — ${x.a} آية</option>`).join('');by('im119RangeType').value=state.kind==='placement'?'placement':state.kind==='exam'?'exam':'rec';by('im119RangeNotes').value='';by('im119Score').value='';by('im119RangeDecision').value='';by('im119RangeModal').classList.add('open');}
  function addRange(){const r=getRange();if(!rangeValid(r)){g.toast?.('نطاق السورة والآيات غير صحيح','error');return;}if(r.score!==null&&(r.score<0||r.score>100)){g.toast?.('النسبة يجب أن تكون من صفر إلى مئة','error');return;}
    const id=`${r.type}|${r.surah}|${r.from}|${r.to}`;if(state.extra.some(x=>`${x.type}|${x.surah}|${x.from}|${x.to}`===id)){g.toast?.('هذا الموضع مضاف بالفعل','info');return;}state.extra.push(normalizedRange(r));by('im119RangeModal').classList.remove('open');touchDraft();render();g.toast?.('تمت إضافة الموضع إلى الحصة الجارية. سيُحفظ مع الحصة','success');}
  function validateCurrent(){return currentEvaluation();}
  function addMetaToData(data){
    const actual={...(data.actualRecitation||{})};
    for(const type of ['new','rec','far']){const additional=state.extra.find(x=>x.type===type&&rangeValid(x));if(additional&&!actual[type])actual[type]={surahId:additional.surahId,surah:additional.surah,from:additional.from,to:additional.to,full:additional.from===1&&additional.to===quran()[additional.surahId-1]?.a};}
    data={...data,...(Object.keys(actual).length?{actualRecitation:actual}:null)};
    const has=state.extra.length||state.kind!=='auto'||Object.values(state.skip).some(Boolean)||Object.values(state.decisions).some(Boolean)||!!state.overrideReason;if(!has)return data;return {...data,teacher119:{kind:state.kind,extra:state.extra.map(normalizedRange),notPerformed:{...state.skip},decisions:{...state.decisions},skipReason:state.skipReason,...(state.overrideReason?{overrideReason:state.overrideReason,overrideAt:state.overrideAt,overrideIssues:state.overrideIssues}:null)}};}
  function showWarning(result,action){
    if(state.warning){const existing=by('im119Warning');if(existing){existing.scrollIntoView?.({block:'center',behavior:'smooth'});g.toast?.('نافذة مراجعة النواقص مفتوحة بالفعل؛ أكمل الحقول المحددة أو اختر إلغاء.','info');return;}state.warning=false;}
    // Recheck the real editor at the moment of opening, not a stale completion card.
    const latest=validateCurrent();if(!latest.outstanding.length)return execute(action);
    result=latest;state.warning=true;
    const prev=by('im119Warning');prev?.remove();const critical=result.critical.length>0;
    // The underlying save/send action enforces permissions; a noncritical reminder
    // must not become an extra permission gate, including in offline lessons.
    const canOverride=!critical;
    const box=document.createElement('div');box.id='im119Warning';box.className=critical?'mo open im119-dialog':'ia31-inline-warning';
    box.innerHTML=`<div class="mo-box" role="${critical?'alertdialog':'region'}" ${critical?'aria-modal="true"':''} aria-labelledby="im119WarningTitle"><h3 id="im119WarningTitle">⚠️ ${['send','short','detailed'].includes(action)?'تحذير: تقرير ولي الأمر غير مكتمل':'تنبيه مهم: بيانات الحصة غير مكتملة'}</h3><p>انتبه يا شيخنا، راجع النواقص التالية قبل المتابعة:</p><div class="im119-warning-list">${result.outstanding.map(x=>`<button type="button" data-missing-target="${escape(x.target)}">${escape(x.label)} ${x.severity==='critical'?'(نقص حرج)':''} ← فتح الحقل</button>`).join('')}</div>${canOverride?'<label>سبب التخطي (اختياري، يُحفظ مع الحصة)<textarea id="im119OverrideReason" rows="2" maxlength="250" placeholder="مثال: لم يتم التقييم في هذه الحصة"></textarea></label>':''}<div class="im119-actions"><button type="button" class="btn btn-g" data-action="review">استكمال البيانات</button><button type="button" class="btn btn-out" data-action="draft">حفظ كمسودة</button>${canOverride?'<button type="button" class="btn btn-wa" data-action="approve">تخطي التنبيه والمتابعة</button>':''}<button type="button" class="btn btn-out" data-action="cancel">إلغاء</button></div></div>`;// A hidden host made this refusal invisible on a phone: pick the first host that is actually on screen.
    const warningHost=!critical?([by('v9SessionFooter'),by('sesContent')].find(el=>el&&el.offsetParent!==null)||document.body):null;if(warningHost)warningHost.appendChild(box);else document.body.appendChild(box);
    // The box is appended at the end of a long form: bring it into view or the teacher sees nothing happen.
    try{box.scrollIntoView({block:'center',behavior:'smooth'});}catch(_){try{box.scrollIntoView();}catch(__){}}
    function close(){box.remove();state.warning=false;}
    box.querySelectorAll('[data-missing-target]').forEach(btn=>btn.onclick=()=>{const target=btn.dataset.missingTarget,issue=btn.textContent;const latest=validateCurrent();close();if(!latest.outstanding.some(x=>x.target===target)){g.toast?.('تم استكمال هذا الحقل بالفعل؛ راجع ما تبقى فقط','success');render();return;}focusMissing(target);});
    box.querySelectorAll('[data-action]').forEach(btn=>btn.onclick=()=>{
      const choice=btn.dataset.action,reason=by('im119OverrideReason')?.value.trim()||'';
      if(choice==='approve'&&!canOverride){g.toast?.('ليس لديك تصريح لتجاوز التنبيه','error');return;}
      if(choice==='draft'){
        const key=typeof g.draftKey==='function'?g.draftKey():'';
        if(!key){g.toast?.('اختر الطالب والتاريخ لحفظ المسودة','error');return;}
        try{
          g.saveDraftNow?.();
          const snapshot=JSON.parse(localStorage.getItem(key)||'null');
          if(!snapshot?.teacher119||snapshot.teacher119.kind!==state.kind)throw new Error('DRAFT_NOT_CONFIRMED');
          g.toast?.('تم حفظ المسودة في مساحة الحساب، دون اعتماد الحصة','success');close();
        }catch(err){g.toast?.('تعذر تأكيد حفظ المسودة، راجع مساحة التخزين','error');}
        return;
      }
      if(choice==='review'){const latest=validateCurrent(),target=latest.outstanding[0]?.target;close();if(!target){render();g.toast?.('البيانات مكتملة الآن','success');return;}focusMissing(target);return;}
      if(choice==='cancel'){close();return;}
      if(choice==='approve'){const latest=validateCurrent();if(latest.critical.length){close();focusMissing(latest.critical[0].target);g.toast?.('يوجد خطأ حرج لا يمكن تجاوزه؛ تم فتح الحقل المطلوب','error');return;}state.overrideReason=reason||'تم تخطي تنبيه النواقص باختيار المحفظ';state.overrideAt=new Date().toISOString();state.overrideIssues=latest.outstanding.map(x=>x.id);close();execute(action);}
    });
  }
  function reportTextForGuardian(){
    // Built from the live editor, so a lesson that failed to save can still be
    // kept or sent by hand. Nothing here writes to storage.
    try{
      const st=(app().students||[]).find(x=>String(x.id)===studentId());if(!st)return '';
      const data=editor();
      const ses={...data,studentId:String(st.id),sessionDate:by('sesDate')?.value||'',date:new Date().toISOString()};
      const build=typeof g.buildWAMsg==='function'?g.buildWAMsg:g.buildWAMsgMode;
      return typeof build==='function'?String(build.call(g,st,ses)||''):'';
    }catch(err){console.warn('[session intelligence] guardian report text failed',err);return '';}
  }
  async function copyText(text){
    try{if(g.navigator?.clipboard?.writeText){await g.navigator.clipboard.writeText(text);return true;}}catch(_){}
    try{
      const area=document.createElement('textarea');area.value=text;area.setAttribute('readonly','');
      area.style.position='fixed';area.style.top='-1000px';area.style.opacity='0';
      document.body.appendChild(area);area.select();
      const ok=typeof document.execCommand==='function'&&document.execCommand('copy');
      area.remove();return !!ok;
    }catch(_){return false;}
  }
  function showSaveRecovery(action){
    // A failed save must never read as a WhatsApp problem: name the real reason and
    // give the teacher two ways out that do not touch stored data.
    const host=by('v9SessionFooter')||by('sesContent')||document.body;
    by('im119SaveRecovery')?.remove();
    const box=document.createElement('div');box.id='im119SaveRecovery';box.className='ia31-inline-warning';box.setAttribute('role','alert');
    box.innerHTML=`<div class="mo-box"><h3>⚠️ الحصة لم تُحفظ على الجهاز</h3><p>الحصة موجودة الآن في هذه الشاشة فقط، وواتساب لم يُفتح. لا تغلق التطبيق. حرّر مساحة على الجهاز ثم أعد الحفظ، أو احتفظ بنسخة من التقرير أولًا.</p><div class="im119-actions"><button type="button" class="btn btn-g" data-recovery="space">🗜️ تحرير مساحة وإعادة المحاولة</button><button type="button" class="btn btn-out" data-recovery="export">📤 تصدير نسخة JSON</button><button type="button" class="btn btn-out" data-recovery="copy">📋 نسخ تقرير ولي الأمر</button><button type="button" class="btn btn-out" data-recovery="close">إغلاق</button></div><small id="im119SaveRecoveryStatus" role="status" aria-live="polite"></small></div>`;
    host.appendChild(box);
    const say=text=>{const line=by('im119SaveRecoveryStatus');if(line)line.textContent=text;};
    box.querySelectorAll('[data-recovery]').forEach(button=>button.onclick=async()=>{
      const choice=button.dataset.recovery;
      if(choice==='close'){box.remove();return;}
      if(choice==='export'){try{if(typeof g.exportData==='function'){g.exportData();say('تم تنزيل نسخة JSON من البيانات الحالية.');return;}}catch(err){console.warn('[session intelligence] export failed',err);}say('تعذر التصدير من هنا؛ افتح الإعدادات ثم تنزيل نسخة JSON.');return;}
      if(choice==='copy'){const text=reportTextForGuardian();if(!text){say('لا توجد بيانات كافية لبناء التقرير بعد.');return;}const done=await copyText(text);say(done?'تم نسخ التقرير. الصقه في واتساب عند الحاجة.':'تعذر النسخ؛ حدّد النص وانسخه يدويًا.');return;}
      if(choice==='space'){
        const reclaim=root.StorageReclaim;
        if(!reclaim?.run){say('أداة تحرير المساحة لم تُحمّل. أعد تحميل التطبيق ثم حاول مرة أخرى.');return;}
        say('جارٍ إزالة النسخ المكررة وأرشفة التفاصيل القديمة ثم إعادة المحاولة…');
        button.disabled=true;
        let result=null;try{result=await reclaim.run({force:true});}catch(err){console.warn('[session intelligence] reclaim failed',err);}
        button.disabled=false;
        if(!result?.ok){say(result?.message||'لم أستطع تحرير مساحة آمنة الآن، ولم أحذف شيئًا.');return;}
        const freed=Number(result.freedChars)||0;
        const trimmed=Number(result.archivedSessions)||0;
        const sizeText=n=>n>=1024?`${Math.round(n/1024)} كيلوبايت`:`${n} حرفًا`;
        const what=freed>0?`حُرّر ${sizeText(freed)} من نسخ مكررة`:(trimmed>0?`أُرشف تفصيل ${trimmed} حصة قديمة`:'');
        // Retry once, and only close the box on a save that actually landed.
        const out=execute(action);
        const health=root.SaveHealth;
        if(health?.ok===false||out===false){
          const why=what?`${what}، لكن المساحة ما زالت غير كافية لحفظ هذه الحصة.`:'لا يوجد ما يمكن تحريره: لا تفاصيل أخطاء أقدم من ٩٠ يومًا، ولا نسخ مكررة يمكن حذفها.';
          say(`${why} لا تغلق التطبيق: صدّر نسخة JSON الآن، أو احذف بيانات قديمة من الإعدادات ثم أعد الحفظ.`);
          return;
        }
        box.remove();
        g.toast?.(`${what?what+'، ':''}تم حفظ الحصة على الجهاز.`,'success');
      }
    });
    try{box.scrollIntoView?.({block:'center',behavior:'smooth'});}catch(_){}
  }
  function execute(action){
    const fn=action==='send'?g.saveAndSendWA:(action==='short'||action==='detailed'?g.saveAndSendWAMode:g.saveSession);
    if(typeof fn!=='function'){g.toast?.('وظيفة الحفظ أو الإرسال لم تكتمل بعد. أعد تحميل الأكاديمية ثم حاول مرة أخرى.','error');return false;}
    state.bypass=true;
    try{
      const out=(action==='short'||action==='detailed')?fn.call(g,action):fn.call(g);
      const health=root.SaveHealth;
      // A plain save that failed returns null; the send path returns false.
      const outcome=g.ImamApp?.SendOutcome;
      // The send path names the reason itself; a second generic line would contradict it.
      if(outcome&&outcome.ok===false&&action!=='save'){return out===false?false:out;}
      if(out===false||(out==null&&health?.ok===false)){
        // A storage failure is a save failure; saying "WhatsApp did not open" hides it.
        if(health?.ok===false){g.toast?.(health.message||'لم تُحفظ الحصة على الجهاز، لذلك لم يُفتح واتساب. حرّر مساحة ثم أعد الحفظ.','error');showSaveRecovery(action);return out===false?false:out;}
        g.toast?.('لم يكتمل الإرسال ولم تُفتح محادثة ولي الأمر. راجع حالة الحفظ ثم أعد المحاولة.','error');return false;
      }
      return out;
    }catch(err){console.error('[session intelligence] action failed',err);g.toast?.('حدث خطأ أثناء حفظ الحصة أو تجهيز رسالة ولي الأمر. لم يتم تأكيد الإرسال.','error');return false;}
    finally{state.bypass=false;state.overrideReason='';state.overrideIssues=[];}
  }
  function tryAction(action){
    let e=validateCurrent();
    // Order matters: an incomplete report is refused before anything is saved, even when the
    // guardian number is also wrong. A complete report with a bad number saves the lesson first.
    if(!e.outstanding.length&&['send','short','detailed'].includes(action)){
      const st=(app().students||[]).find(x=>String(x.id)===studentId());
      if(st&&typeof g.normalizeWhatsAppPhone==='function'&&!/^20(10|11|12|15)\d{8}$/.test(g.normalizeWhatsAppPhone(st.phone||''))){
        const saved=execute('save');
        const health=root.SaveHealth;
        const readBack=id=>{try{const key=Object.keys(localStorage).find(k=>k.endsWith('snapshot.v2'));if(!key)return false;const blob=JSON.parse(localStorage.getItem(key)||'null');const list=blob?.snapshot?.sessions||[];return !!list.find(x=>String(x.id)===String(id));}catch(_){return false;}};
        if(saved&&health?.ok!==false&&readBack(saved.id)){
          const outcome={ok:false,reason:'phone',canReshare:true,message:st.phone?'حُفظت الحصة على الجهاز. لم تُفتح محادثة ولي الأمر لأن رقم الواتساب غير صالح. صحّح الرقم من ملف الطالب ثم أعد المشاركة؛ الحصة محفوظة.':'حُفظت الحصة على الجهاز. لم تُفتح محادثة ولي الأمر لأن رقم الواتساب غير مسجل. صحّح الرقم من ملف الطالب ثم أعد المشاركة؛ الحصة محفوظة.'};
          g.ImamApp=Object.assign(g.ImamApp||{}, {SendOutcome:outcome});
          g.toast?.(outcome.message,'error');
        }
        return;
      }
    }
    // Play synchronously within the click gesture, even if the report is complete.
    // A stronger sequence alerts the teacher when the report is incomplete.
    if(['send','short','detailed'].includes(action))playGuardianWarning(e.outstanding.length>0);
    if(!e.outstanding.length)return execute(action);showWarning(e,action);
  }
  function installBridges(){
    const legacy=root.Legacy;if(!legacy)return;
    const closeQuran=g.closeQuranTextModal; if(typeof closeQuran==='function')legacy.override('closeQuranTextModal',function(...a){const out=closeQuran.apply(this,a);if(state.resumeRangeModal){state.resumeRangeModal=false;by('im119RangeModal')?.classList.add('open');}return out;},'v11.9-range-preview');
    const origDraft=g.captureDraft;
    if(typeof origDraft==='function')legacy.override('captureDraft',function(...a){const d=origDraft.apply(this,a);return {...d,teacher119:{kind:state.kind,extra:state.extra.map(normalizedRange),notPerformed:{...state.skip},decisions:{...state.decisions},skipReason:state.skipReason}};},'v11.9-session-intelligence');
    const origApply=g.applyDraft;
    if(typeof origApply==='function')legacy.override('applyDraft',function(...a){const out=origApply.apply(this,a);const meta=a[0]?.teacher119;if(meta){state.kind=TYPES[meta.kind]?meta.kind:'auto';state.extra=(meta.extra||[]).filter(rangeValid).map(normalizedRange);state.skip={...meta.notPerformed};state.decisions={...meta.decisions};state.skipReason=String(meta.skipReason||'');render();}return out;},'v11.9-session-intelligence');
    const origBuild=g.buildSesData;
    if(typeof origBuild==='function')legacy.override('buildSesData',function(...args){const base=origBuild.apply(this,args);return addMetaToData(reconcileDomSections(base));},'v11.9-session-intelligence');
    const extraLine=ses=>{
      const extras=ses?.teacher119?.extra||[];
      if(!extras.length)return '';
      const lines=extras.map(x=>`• ${ACTION_TYPES[x.type]||x.type}: سورة ${x.surah} (${x.from}–${x.to})${x.score!==null?` — ${x.score}٪`:''}${DECISIONS[x.decision]?` — ${DECISIONS[x.decision]}`:''}`);
      return `\n\n📖 *مواضع التسميع المسجلة أثناء الحصة:*\n${lines.join('\n')}`;
    };
    for(const name of ['buildWAMsg','buildWAMsgMode']){
      const base=g[name];if(typeof base==='function')legacy.override(name,function(st,ses,...rest){return String(base.call(this,st,ses,...rest)||'')+extraLine(ses);},'v11.9-extra-range-report');
    }
    const basicHtml=g.buildSumHTML;
    if(typeof basicHtml==='function')legacy.override('buildSumHTML',function(ses,...args){const base=basicHtml.call(this,ses,...args),extras=ses?.teacher119?.extra||[];return base+(extras.length?'<div class="im119-report-extras"><b>مواضع التسميع الإضافية:</b><br>'+extras.map(x=>`${escape(ACTION_TYPES[x.type]||x.type)}: سورة ${escape(x.surah)} (${Number(x.from)}–${Number(x.to)})${x.score!==null?' — '+Number(x.score)+'٪':''}`).join('<br>')+'</div>':'');},'v11.9-extra-range-report');
    const origSave=g.saveSession;
    if(typeof origSave==='function')legacy.override('saveSession',function(opts={}){
      if(!state.bypass&&!opts?.skipIntelligence){const r=validateCurrent();if(r.outstanding.length){showWarning(r,'save');return null;}}
      const saved=origSave.call(this,opts);
      if(saved){state.overrideReason='';render();}
      return saved;
    },'v11.9-session-intelligence');
    const doc=root.CorrectionDocument||g.ImamCorrectionDocument;
    if(doc&&typeof doc.reportHtml==='function'){
      const report=doc.reportHtml;
      doc.reportHtml=function(st,ses,...rest){
        let html=report.call(this,st,ses,...rest);
        const extras=ses?.teacher119?.extra||[];
        if(extras.length){const part='<section class="im119-report-extras" dir="rtl"><h3>مواضع التسميع الإضافية</h3>'+extras.map(x=>`<p>${escape(ACTION_TYPES[x.type]||x.type)} — سورة ${escape(x.surah)}، الآيات ${Number(x.from)}–${Number(x.to)}${x.score!==null?`، التقييم ${Number(x.score)}٪`:''} ${escape(DECISIONS[x.decision]||'')}</p>`).join('')+'</section>';html=html.includes('</body>')?html.replace('</body>',part+'</body>'):html+part;}
        return html;
      };
    }
    for(const [name,fn] of [['onSesSt',loadSessionMetadata],['onSesDateChange',loadSessionMetadata]]){
      const base=g[name];if(typeof base==='function')legacy.override(name,function(...args){const out=base.apply(this,args);setTimeout(fn,0);return out;},'v11.9-session-intelligence');
    }
  }
  function installStudentForm(){const input=by('m-level');if(!input||by('im119Prior'))return;
    input.closest('.fld').insertAdjacentHTML('afterend',`<section id="im119Prior" class="im119-prior"><label>هل سبق للطالب حفظ شيء من القرآن الكريم؟<select id="im119PriorStatus"><option value="unknown">لم يُحدد مستواه بعد</option><option value="beginner">يبدأ من الصفر</option><option value="previous">لديه محفوظات سابقة</option><option value="completed">أتم حفظ القرآن الكريم سابقًا</option></select></label><label>المحفوظات السابقة كما صرح بها الطالب (غير معتمدة)<textarea id="im119PriorNote" rows="2" maxlength="2000" placeholder="مثال: سور البقرة وآل عمران، وأجزاء عمّ وتبارك"></textarea></label><small>التصريح بالحفظ لا يُحسب إنجازًا داخل الأكاديمية حتى يتم اختباره.</small></section>`);
    const open=g.openAddSt,edit=g.editSt,saveSt=g.saveSt;
    if(typeof open==='function')root.Legacy.override('openAddSt',function(...a){const out=open.apply(this,a);by('im119PriorStatus').value='unknown';by('im119PriorNote').value='';return out;},'v11.9-prior');
    if(typeof edit==='function')root.Legacy.override('editSt',function(...a){const out=edit.apply(this,a);const st=(app().students||[]).find(s=>s.id===app().curStId);by('im119PriorStatus').value=st?.priorMemorization?.status||'unknown';by('im119PriorNote').value=st?.priorMemorization?.declared||'';return out;},'v11.9-prior');
    if(typeof saveSt==='function')root.Legacy.override('saveSt',function(...a){const prev=new Set((app().students||[]).map(x=>x.id));const selected=by('im119PriorStatus').value,declared=by('im119PriorNote').value.trim();const out=saveSt.apply(this,a);const finalize=()=>{if(by('stModal')?.classList.contains('open'))return;
      const st=(app().students||[]).find(x=>!prev.has(x.id))||(app().students||[]).find(x=>x.id===app().curStId);if(st){st.priorMemorization={...(st.priorMemorization||{}),status:selected,declared,updatedAt:new Date().toISOString()};if(g.save?.()===false)g.toast?.('تعذر تثبيت بيانات المحفوظات السابقة','error');}};if(out&&typeof out.then==='function')return out.then(result=>{if(result!==false)finalize();return result;});if(out!==false)finalize();return out;},'v11.9-prior');
  }
  function installProfileAction(){const host=by('profileActions');if(!host||by('im119PlacementBtn'))return;const btn=document.createElement('button');btn.id='im119PlacementBtn';btn.type='button';btn.className='btn btn-out btn-sm';btn.textContent='📋 اختبار تحديد مستوى';btn.onclick=()=>{const sid=app().curStId;g.goPage?.('session');if(by('sesSt'))by('sesSt').value=sid;g.onSesSt?.();state.kind='placement';if(by('im119Kind'))by('im119Kind').value='placement';render();openRange();};host.appendChild(btn);}
  function installActions(){const page=by('pg-session');if(!page)return;
    page.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
      let action='';if(b.id==='saveSessionBtn')action='save';else if(b.id==='saveSendSessionBtn')action='send';else if(b.closest('#sessionWaModes'))action=b.getAttribute('onclick')?.includes('short')?'short':'detailed';if(!action)return;
      e.preventDefault();e.stopImmediatePropagation();tryAction(action);
    },true);
  }
  function install(){g.addEventListener?.('online',render);g.addEventListener?.('offline',render);initSessionUi();installStudentForm();installProfileAction();installBridges();installActions();loadSessionMetadata();}
  root.SessionIntelligence={evaluate,rangeValid,normalizedRange,DECISIONS,TYPES,openRange,addRange,render,playGuardianWarning,getState:()=>state,validateCurrent,reportTextForGuardian,showSaveRecovery};
  if(typeof module!=='undefined'&&module.exports)module.exports={evaluate,rangeValid,normalizedRange,DECISIONS,TYPES};
  if(typeof document!=='undefined'){
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(install,180),{once:true});else setTimeout(install,180);
  }
})(typeof globalThis!=='undefined'?globalThis:this);
