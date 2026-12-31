'use strict';
/* دورة الحصة — مراقب فقط.
   - مفيش زرار جديد في سير الحصة، ومفيش تغيير في أزرار الحفظ أو الحفظ نفسه.
   - بيلف دوال الحفظ الموجودة (نفس نمط session-intelligence-119) ويسجّل مراحل الحصة من بياناتها.
   - مفيش أي كتابة على Supabase: التخزين محلي بمفتاح لكل مستخدم. */
(function initSessionCycle(g){
  const root=g.ImamApp||(g.ImamApp={});
  const L=root.Legacy;
  if(!L||typeof L.override!=='function')return;
  const KEY_PREFIX='imam:cycle:v1:';
  const STAGES=[['prep','تحضير'],['recite','تسميع'],['correct','تصحيح'],['reinforce','تثبيت'],['report','تقرير']];
  const AR_DIGITS='٠١٢٣٤٥٦٧٨٩';
  const ar=n=>String(n==null?'':n).replace(/[0-9]/g,d=>AR_DIGITS[Number(d)]);

  function currentUser(){
    try{const a=g.WeLiveQuranAuth;const ac=a&&typeof a.getAccess==='function'?a.getAccess():null;if(ac&&ac.user_id)return String(ac.user_id);}catch(_){}
    try{const st=root.State;if(st&&st.currentUser&&st.currentUser.id)return String(st.currentUser.id);}catch(_){}
    return null;
  }
  /* الكارت للمحفظ فقط: لو الدور مش محفظ/مالك، الموديول يسجّل ولا يرسم شيء. */
  function isTeacher(){
    try{const a=g.WeLiveQuranAuth;const ac=a&&typeof a.getAccess==='function'?a.getAccess():null;
      const role=ac&&(ac.role||(ac.profile&&ac.profile.role));if(role)return ['teacher','owner','admin','supervisor'].includes(String(role));
    }catch(_){}
    return false;
  }
  function storageKey(){if(!isTeacher())return null;const u=currentUser();return u?KEY_PREFIX+u:null;}
  function readAll(){
    const k=storageKey();if(!k)return [];
    try{const v=JSON.parse(g.localStorage.getItem(k)||'[]');return Array.isArray(v)?v:[];}catch(_){return [];}
  }
  function writeAll(list){
    const k=storageKey();if(!k)return false;
    try{g.localStorage.setItem(k,JSON.stringify(list.slice(-120)));return true;}catch(_){return false;}
  }

  /* المراحل بتتستنتج من اللي المحفظ سجّله فعلًا — مفيش تخمين لدقايق مش موجودة. */
  function stagesOf(ses){
    if(!ses||typeof ses!=='object')return [];
    const actual=ses.actualRecitation||{};
    const hasNew=!!(ses.new||actual.new);
    const hasReview=!!(ses.rec||ses.far||actual.rec||actual.far);
    const hasGrade=!!((ses.juz&&ses.juz.grade)||(ses.prevGrades&&Object.keys(ses.prevGrades).length));
    const hasPlan=!!((ses.notes&&String(ses.notes).trim())||(ses.juz&&Array.isArray(ses.juz.chips)&&ses.juz.chips.length));
    const hasReport=!!(ses.summary&&String(ses.summary).trim());
    return [
      {id:'prep',done:hasPlan},
      {id:'recite',done:hasNew},
      {id:'correct',done:hasGrade},
      {id:'reinforce',done:hasReview},
      {id:'report',done:hasReport}
    ];
  }

  function record(ses){
    if(!ses||typeof ses!=='object'||!ses.id)return null;
    if(ses.status&&ses.status!=='حضر'&&ses.status!=='غاب'&&ses.status!=='إجازة')return null;
    const list=readAll();
    const entry={
      id:String(ses.id),
      studentId:ses.studentId?String(ses.studentId):null,
      date:ses.sessionDate||null,
      status:ses.status||null,
      summary:ses.summary?String(ses.summary).slice(0,300):'',
      stages:stagesOf(ses),
      updatedAt:Date.now()
    };
    const i=list.findIndex(x=>x&&x.id===entry.id);
    if(i>=0)list[i]=entry;else list.push(entry);
    writeAll(list);
    render();
    return entry;
  }

  function fmtRange(sec){
    if(!sec||!sec.surah)return '';
    const name=String(sec.surah);
    if(sec.full)return `${name} كاملة`;
    if(sec.from!=null&&sec.to!=null)return `${name} (${ar(sec.from)}–${ar(sec.to)})`;
    return name;
  }

  /* تقرير ولي الأمر: محتوى تعليمي فقط، مفيش اسم ولي أمر ولا رقم ولا أي بيانات شخصية. */
  function reportOf(entryId){
    const entry=readAll().find(x=>x&&x.id===entryId);
    if(!entry)return '';
    const line=[];
    const raw=entry.date?String(entry.date):'';
    const dm=raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const dateText=dm?`${ar(Number(dm[3]))}/${ar(Number(dm[2]))}/${ar(dm[1])}`:(raw?ar(raw):'');
    if(dateText)line.push(`حصة ${dateText}`);
    if(entry.summary){
      /* كل جزء من ملخص الحصة في سطر لوحده — أوضح لولي الأمر وأبعد عن لفّ الأسطر */
      String(entry.summary).split(/\s*[·•]\s*/).filter(Boolean).forEach(part=>line.push(ar(plainRange(part.trim()))));
    }
    const done=entry.stages.filter(s=>s.done).map(s=>STAGES.find(x=>x[0]===s.id)[1]);
    if(done.length)line.push(`تم في الحصة: ${done.join('، ')}`);
    const missing=entry.stages.filter(s=>!s.done).map(s=>STAGES.find(x=>x[0]===s.id)[1]);
    if(missing.length&&missing.length<STAGES.length)line.push(`لسه محتاج متابعة: ${missing.join('، ')}`);
    return ar(plainRange(line.join('\n')));
  }

  /* النطاقات في النص العربي بتنعكس مع الأقواس والأرقام العربية-الهندية،
     فبنكتبها كلام: «من ١ إلى ٧»، وبنستبدل الفاصل النقطي بفاصلة عربية. */
  function plainRange(text){
    return String(text==null?'':text)
      .replace(/\((\d+)\s*[-–]\s*(\d+)\)/g,(m,a,b)=>` من ${a} إلى ${b} `)
      .replace(/[ \t]{2,}/g,' ')
      .replace(/[ \t]+$/gm,'')
      .replace(/\s*[·•]\s*/g,'، ')
      .replace(/\s*،\s*،\s*/g,'، ');
  }
  function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

  function host(){
    const d=g.document;
    if(!d||typeof d.getElementById!=='function')return null;
    return d.getElementById('integratedTeacherBrief')||null;
  }

  function render(){
    const box=host();
    if(!box)return;
    const list=readAll().slice(-5).reverse();
    if(!list.length)return;
    const latest=list[0];
    const chips=latest.stages.map(s=>{
      const label=STAGES.find(x=>x[0]===s.id)[1];
      return `<span class="ibc-chip ${s.done?'is-done':'is-todo'}">${s.done?'✓':'—'} ${esc(label)}</span>`;
    }).join('');
    let card=g.document.getElementById('sessionCycleCard');
    if(!card){
      card=g.document.createElement('section');
      card.id='sessionCycleCard';
      card.className='ibc-card';
      box.appendChild(card);
    }
    card.innerHTML=`<div class="ibc-head"><b>دورة الحصة</b><small>${list.length>1?ar(list.length)+' حصص مسجّلة':'آخر حصة'}</small></div>
      <div class="ibc-chips">${chips}</div>
      <button type="button" class="ibc-report-btn" id="sessionCycleReport">تقرير الحصة</button>
      <pre class="ibc-report" id="sessionCycleReportText" hidden></pre>`;
    const btn=card.querySelector('#sessionCycleReport');
    if(btn)btn.addEventListener('click',()=>{
      const pre=card.querySelector('#sessionCycleReportText');
      if(!pre)return;
      pre.textContent=reportOf(latest.id);
      pre.hidden=false;
    });
  }

  ['saveSession','saveAndSendWA','saveAndSendWAMode'].forEach(name=>{
    const prev=g[name];
    if(typeof prev!=='function')return;
    L.override(name,function(){
      const out=prev.apply(this,arguments);
      try{record(out);}catch(_){}
      return out;
    },'session-cycle-1');
  });

  root.SessionCycle=Object.freeze({stagesOf,reportOf,list:readAll,render,key:storageKey});
})(globalThis);
