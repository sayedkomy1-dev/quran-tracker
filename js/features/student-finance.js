'use strict';
/* Imam Academy v11.5 Stage 2 — offline-first monthly ledger + secure guardian statements.
   Additive student.studentFinance. Financial data NEVER enters public guardian snapshots.
   Currency: EGP, stored as integer piasters. Closed months are immutable. */
(function studentFinanceFeature(g){
  const MAX_MONEY=10000000000; // piasters; defensive limit on each entry
  const app=()=>g.ImamApp?.State||{};
  const students=()=>Array.isArray(app().students)?app().students:[];
  const sessions=()=>Array.isArray(app().sessions)?app().sessions:[];
  const studentById=id=>students().find(st=>String(st.id)===String(id));
  const esc=v=>g.ImamApp?.Utils?.escapeHtml?.(v??'')||String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pad=n=>String(n).padStart(2,'0');
  const monthNow=()=>{const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}`;};
  const today=()=>{const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;};
  const monthOK=v=>/^20\d{2}-(0[1-9]|1[0-2])$/.test(String(v||''));
  const dateOK=v=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(String(v||'')))return false;const d=new Date(`${v}T12:00:00Z`);return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;};
  const int=(value,fallback=0,max=MAX_MONEY)=>Number.isSafeInteger(Number(value))&&Number(value)>=0&&Number(value)<=max?Number(value):fallback;
  const signed=(value,fallback=0)=>Number.isSafeInteger(Number(value))&&Math.abs(Number(value))<=MAX_MONEY?Number(value):fallback;
  const amountText=cents=>(Number(cents||0)/100).toLocaleString('ar-EG',{minimumFractionDigits:2,maximumFractionDigits:2});
  const money=cents=>`${amountText(cents)} ج.م`;
  const inputMoney=cents=>(Number(cents||0)/100).toFixed(2);
  function toCents(value){
    const ascii=String(value??'').replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-0x0660)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-0x06F0)).replace(/٫/g,'.').trim();
    if(!/^\d{1,8}(?:\.\d{1,2})?$/.test(ascii))return null;
    const [p,k='']=ascii.split('.');const result=Number(p)*100+Number(k.padEnd(2,'0'));
    return result<=MAX_MONEY?result:null;
  }
  function signedCents(value){const str=String(value??'').trim();if(str.startsWith('-')){const amount=toCents(str.slice(1));return amount===null?null:-amount;}return toCents(str);}
  function monthDate(session){
    const raw=String(session?.sessionDate||session?.date||'');
    return dateOK(raw.slice(0,10))?raw.slice(0,10):'';
  }
  function monthSessions(studentId,month){
    if(!monthOK(month))return[];
    return sessions().filter(s=>String(s?.studentId)===String(studentId)&&monthDate(s).slice(0,7)===month);
  }
  const METHODS=Object.freeze({cash:'نقدي',transfer:'تحويل بنكي',instapay:'إنستاباي',wallet:'محفظة إلكترونية',other:'أخرى'});
  function cleanPayment(p){
    if(!p||typeof p!=='object')return null;
    const amountCents=int(p.amountCents,-1);
    if(amountCents<=0||!dateOK(p.date)||!/^pay-[a-zA-Z0-9._-]{1,100}$/.test(String(p.id||'')))return null;
    return {id:String(p.id),date:p.date,paidAt:dateOK(p.paidAt)?p.paidAt:'',amountCents,method:METHODS[p.method]?p.method:'other',note:String(p.note||'').slice(0,350),createdAt:String(p.createdAt||'').slice(0,40),
      voidedAt:String(p.voidedAt||'').slice(0,40),voidReason:String(p.voidReason||'').slice(0,200),prepaid:p.prepaid===true};
  }
  function cleanSnapshot(raw){
    if(!raw||typeof raw!=='object')return null;
    return {
      billingMode:raw.billingMode==='eight'?'eight':'legacy',makeupCount:int(raw.makeupCount,0,100000),extraCount:int(raw.extraCount,0,100000),earned:raw.earned===true,attendance:int(raw.attendance,0,100000),absence:int(raw.absence,0,100000),vacation:int(raw.vacation,0,100000),
      billedSessions:int(raw.billedSessions,0,100000),plannedSessions:int(raw.plannedSessions,0,1000),
      rateCents:int(raw.rateCents),openingCents:signed(raw.openingCents),discountCents:int(raw.discountCents),
      additionCents:int(raw.additionCents),dueCents:signed(raw.dueCents),paidCents:int(raw.paidCents),
      balanceCents:signed(raw.balanceCents),sessionFingerprint:String(raw.sessionFingerprint||'').slice(0,10000)
    };
  }
  function cleanFinance(raw){
    if(!raw||typeof raw!=='object'||Array.isArray(raw))return {rateCents:0,plannedSessions:0,chargeAbsence:false,months:{}};
    const out={rateCents:int(raw.rateCents),plannedSessions:int(raw.plannedSessions,0,1000),chargeAbsence:raw.chargeAbsence===true,months:{},billingMode:raw.billingMode==='eight'?'eight':'legacy'};
    const source=raw.months&&typeof raw.months==='object'&&!Array.isArray(raw.months)?raw.months:{};
    Object.keys(source).filter(monthOK).sort().forEach(month=>{
      const row=source[month];if(!row||typeof row!=='object')return;
      const payments=Array.isArray(row.payments)?row.payments.map(cleanPayment).filter(x=>x&&x.date.slice(0,7)===month):[];
      const seen=new Set();const unique=payments.filter(p=>{if(seen.has(p.id))return false;seen.add(p.id);return true;});
      const closedAt=String(row.closedAt||'').slice(0,40);
      const closedSnapshot=closedAt?cleanSnapshot(row.closedSnapshot):null;
      out.months[month]={billingMode:row.billingMode==='eight'?'eight':'legacy',rateCents:int(row.rateCents,out.rateCents),plannedSessions:int(row.plannedSessions,out.plannedSessions,1000),chargeAbsence:row.chargeAbsence===true,
        openingCents:signed(row.openingCents),discountCents:int(row.discountCents),additionCents:int(row.additionCents),
        openingMode:row.openingMode==='auto'?'auto':'manual',payments:unique,closedAt:closedSnapshot?closedAt:'',closedSnapshot};
    });
    return out;
  }
  function financeFor(studentId){const st=studentById(studentId);return st?cleanFinance(st.studentFinance):null;}
  function previousMonth(month){if(!monthOK(month))return '';const [y,m]=month.split('-').map(Number);return m===1?`${y-1}-12`:`${y}-${pad(m-1)}`;}
  function derivedMonth(finance,month){
    const saved=finance.months[month];if(saved)return {...saved,payments:saved.payments.slice()};
    const prev=finance.months[previousMonth(month)];
    const carry=prev?.closedAt?prev.closedSnapshot?.balanceCents||0:0;
    return {billingMode:finance.billingMode==='eight'?'eight':'legacy',rateCents:finance.rateCents,plannedSessions:finance.billingMode==='eight'?8:finance.plannedSessions,chargeAbsence:finance.chargeAbsence,
      openingCents:carry,openingMode:prev?.closedAt?'auto':'manual',discountCents:0,additionCents:0,payments:[],closedAt:'',closedSnapshot:null};
  }
  function fingerprint(rows,eight=false){const raw=rows.map(r=>`${String(r.id||'')}:${monthDate(r)}:${String(r.status||'')}${eight?':'+String(r.makeupForSessionId||'')+':'+(r.completed!==false):''}`).sort().join('|');let h=2166136261;for(let i=0;i<raw.length;i++){h^=raw.charCodeAt(i);h=Math.imul(h,16777619);}return `${rows.length}:${(h>>>0).toString(16)}`;}
  // The existing ledger and its frozen snapshots remain authoritative. Eight-session mode
  // is explicit per month; no historical ledger is silently recalculated.
  function eightCycle(rows,allRows,studentId,month){
    const seen=new Set(),absences=new Map(allRows.filter(r=>String(r.studentId)===String(studentId)&&r.status==='غاب'&&r.id&&monthDate(r)).map(r=>[String(r.id),r]));
    const isLaterMakeup=r=>String(r.studentId)===String(studentId)&&monthDate(r).slice(0,7)>month&&monthDate(absences.get(String(r.makeupForSessionId||''))).slice(0,7)===month;
    const related=[...rows,...allRows.filter(isLaterMakeup)];
    const ordered=related.filter(r=>r.status==='حضر'&&r.completed!==false&&monthDate(r)).sort((a,b)=>monthDate(a).localeCompare(monthDate(b))||String(a.id||'').localeCompare(String(b.id||'')));
    let billedSessions=0,makeupCount=0,extraCount=0;const allocations=[];const usedAbsences=new Set();
    for(const row of ordered){const id=String(row.id||monthDate(row));if(seen.has(id))continue;seen.add(id);
      const ref=String(row.makeupForSessionId||''),absence=absences.get(ref);let type;
      if(ref){makeupCount++;if(!absence||monthDate(row)<=monthDate(absence)||usedAbsences.has(ref)){type='review';}else{usedAbsences.add(ref);type=monthDate(absence).slice(0,7)!==month?'prior-makeup':billedSessions<8?'makeup':'extra-makeup';}}
      else type=billedSessions<8?'regular':'gift';
      const billed=type==='regular'||type==='makeup';if(billed)billedSessions++;else extraCount++;
      allocations.push({id,type,billed});
    }
    return {billedSessions,makeupCount,extraCount,earned:billedSessions===8,allocations,fingerprint:fingerprint(related,true)};
  }
  function calculate(studentId,month=monthNow()){
    const finance=financeFor(studentId);if(!finance||!monthOK(month))return null;
    const ledger=derivedMonth(finance,month),rows=monthSessions(studentId,month);
    const attendance=rows.filter(s=>s.status==='حضر').length,absence=rows.filter(s=>s.status==='غاب').length,vacation=rows.filter(s=>s.status==='إجازة').length;
    const paidCents=ledger.payments.reduce((sum,p)=>sum+(p.voidedAt?0:p.amountCents),0);
    const billingMode=ledger.billingMode==='eight'?'eight':'legacy';const cycle=billingMode==='eight'?eightCycle(rows,sessions(),studentId,month):null;
    const billedSessions=cycle?cycle.billedSessions:attendance+(ledger.chargeAbsence?absence:0);
    const dueCents=billedSessions*ledger.rateCents+ledger.discountCents*-1+ledger.additionCents;
    const live={billingMode,makeupCount:cycle?.makeupCount||0,extraCount:cycle?.extraCount||0,earned:!!cycle?.earned,attendance,absence,vacation,billedSessions,plannedSessions:cycle?8:ledger.plannedSessions,
      rateCents:ledger.rateCents,openingCents:ledger.openingCents,discountCents:ledger.discountCents,
      additionCents:ledger.additionCents,dueCents,paidCents,balanceCents:ledger.openingCents+dueCents-paidCents,
      sessionFingerprint:cycle?cycle.fingerprint:fingerprint(rows)};
    const data=ledger.closedAt&&ledger.closedSnapshot?ledger.closedSnapshot:live;
    return {studentId,month,ledger,closed:!!ledger.closedAt,changedAfterClosing:!!ledger.closedAt&&live.sessionFingerprint!==data.sessionFingerprint,...data,
      payments:ledger.payments,live,allocations:cycle?.allocations||[]};
  }
  function commit(student,finance){const old=student.studentFinance,oldAt=student.updatedAt,oldBy=student.updatedByDevice;student.studentFinance=finance;student.updatedAt=new Date().toISOString();if(app().settings?.sync?.deviceId)student.updatedByDevice=app().settings.sync.deviceId;
    try{if(g.save?.()!==false)return true;}catch(e){console.warn('[finance save]',e);}student.studentFinance=old;if(oldAt===undefined)delete student.updatedAt;else student.updatedAt=oldAt;if(oldBy===undefined)delete student.updatedByDevice;else student.updatedByDevice=oldBy;return false;}
  function ensureMutable(studentId,month){const st=studentById(studentId);if(!st||!monthOK(month))return null;const finance=cleanFinance(st.studentFinance);
    const ledger=derivedMonth(finance,month);if(ledger.closedAt)return null;
    finance.months[month]=ledger;return {st,finance,ledger};
  }
  function updateMonth(studentId,month,values){
    const next=ensureMutable(studentId,month);if(!next)return false;
    const {st,finance,ledger}=next;
    const moneyFields=['rateCents','discountCents','additionCents'];for(const field of moneyFields){if(!Number.isSafeInteger(values[field])||values[field]<0||values[field]>MAX_MONEY)return false;}
    if(!Number.isInteger(values.plannedSessions)||values.plannedSessions<0||values.plannedSessions>1000)return false;
    if(!Number.isSafeInteger(values.openingCents)||Math.abs(values.openingCents)>MAX_MONEY)return false;
    const billingMode=values.billingMode==='eight'?'eight':values.billingMode==='legacy'?'legacy':ledger.billingMode||'legacy';
    Object.assign(ledger,{billingMode,rateCents:values.rateCents,plannedSessions:billingMode==='eight'?8:values.plannedSessions,chargeAbsence:billingMode==='eight'?false:!!values.chargeAbsence,
      discountCents:values.discountCents,additionCents:values.additionCents,openingCents:values.openingCents,openingMode:'manual'});
    // Default tariff updates future unsaved months; already saved months retain snapshots.
    finance.billingMode=billingMode;finance.rateCents=ledger.rateCents;finance.plannedSessions=ledger.plannedSessions;finance.chargeAbsence=ledger.chargeAbsence;
    return commit(st,finance);
  }
  function addPayment(studentId,month,input){
    const amountCents=int(input?.amountCents,-1);
    if(amountCents<=0||!dateOK(input?.date)||input.date.slice(0,7)!==month||!METHODS[input?.method])return false;
    const next=ensureMutable(studentId,month);if(!next)return false;
    const {st,finance,ledger}=next;
    const id=g.ImamApp?.Utils?.makeId?.('pay')||`pay-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    ledger.payments.push({id,date:input.date,amountCents,method:input.method,note:String(input.note||'').slice(0,350),createdAt:new Date().toISOString()});
    return commit(st,finance);
  }
  function voidPayment(studentId,month,paymentId,reason){
    if(!String(reason||'').trim())return false;
    const next=ensureMutable(studentId,month);if(!next)return false;
    const {st,finance,ledger}=next;
    const payment=ledger.payments.find(p=>p.id===String(paymentId));
    if(!payment||payment.voidedAt)return false;
    payment.voidedAt=new Date().toISOString();payment.voidReason=String(reason).trim().slice(0,200);
    return commit(st,finance);
  }
  // gp-refresh1 — الدفع المقدم: دفعة تُسجَّل في الشهر الذي تغطيه، مع تاريخ دفع حقيقي (paidAt).
  // لا تغيير في معادلة الشهر: الرصيد السالب في شهر مستقبلي هو الرصيد المقدم، ويُخصم من المستحق القادم.
  function nextMonths(count=6){
    const out=[];const now=new Date();
    for(let i=1;i<=count;i++){const d=new Date(now.getFullYear(),now.getMonth()+i,1);out.push(`${d.getFullYear()}-${pad(d.getMonth()+1)}`);}
    return out;
  }
  function addPrepayment(studentId,input){
    const amountCents=int(input?.amountCents,-1);
    const targetMonth=monthOK(input?.targetMonth)?input.targetMonth:'';
    if(amountCents<=0||!dateOK(input?.date)||!targetMonth||!METHODS[input?.method])return false;
    const next=ensureMutable(studentId,targetMonth);if(!next)return false;
    const {st,finance,ledger}=next;
    const id=g.ImamApp?.Utils?.makeId?.('pre')||`pre-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    ledger.payments.push({id,date:`${targetMonth}-01`,paidAt:input.date,amountCents,method:input.method,note:String(input.note||'').slice(0,350),createdAt:new Date().toISOString(),prepaid:true});
    return commit(st,finance);
  }
  function prepayments(studentId){
    const finance=financeFor(studentId);if(!finance)return[];
    const current=monthNow(),out=[];
    Object.keys(finance.months).sort().forEach(month=>{
      if(month<=current)return;
      (finance.months[month].payments||[]).forEach(p=>{
        if(!p.prepaid)return;
        out.push({id:p.id,month,date:p.paidAt||p.date,amountCents:p.amountCents,method:p.method,note:p.note,voidedAt:p.voidedAt});
      });
    });
    return out;
  }
  function prepaidCents(studentId){
    return prepayments(studentId).reduce((sum,p)=>sum+(p.voidedAt?0:p.amountCents),0);
  }
  /* الدفعة المقدمة تُخصم من مستحق الشهر الذي تغطيه (targetMonth) — لا من الشهر الحالي. */
  function prepaidForMonth(studentId,month){
    const finance=financeFor(studentId);
    const payments=finance?.months?.[month]?.payments;
    if(!Array.isArray(payments))return 0;
    return payments.filter(p=>p&&p.prepaid&&!p.voidedAt).reduce((sum,p)=>sum+(Number(p.amountCents)||0),0);
  }
  function monthHistory(studentId,count=6){
    const out=[];const now=new Date();const finance=financeFor(studentId);
    for(let i=count-1;i>=0;i--){
      const d=new Date(now.getFullYear(),now.getMonth()-i,1),month=`${d.getFullYear()}-${pad(d.getMonth()+1)}`;
      const row=calculate(studentId,month);if(!row)continue;
      const saved=finance?.months?.[month];
      const touched=!!saved||row.closed||row.paidCents>0||row.billedSessions>0;
      if(!touched)continue;
      out.push({month,dueCents:row.dueCents,paidCents:row.paidCents,balanceCents:row.balanceCents,closed:!!row.closed});
    }
    return out;
  }
  function closeMonth(studentId,month){
    if(month>monthNow())return false;
    const current=calculate(studentId,month);if(current?.billingMode==='eight'&&month===monthNow()&&!current.earned)return false;
    const next=ensureMutable(studentId,month);if(!next)return false;
    const {st,finance,ledger}=next;
    // Initialize month config before deriving final immutable figures.
    const final=current;if(!final)return false;
    ledger.closedSnapshot={...final.live};ledger.closedAt=new Date().toISOString();
    return commit(st,finance);
  }
  const ui={studentId:'',month:monthNow(),editing:false};
  function $ (id){return document.getElementById(id);}
  function displayDate(v){return dateOK(v)?new Date(`${v}T12:00:00Z`).toLocaleDateString('ar-EG',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'—';}
  function monthLabel(month){return monthOK(month)?new Date(`${month}-01T12:00:00Z`).toLocaleDateString('ar-EG',{month:'long',year:'numeric',timeZone:'UTC'}):month;}
  function ensureCard(){
    let box=$('studentFinanceCard');if(box)return box;
    const anchor=$('profHist');if(!anchor)return null;
    box=document.createElement('section');box.id='studentFinanceCard';box.className='card student-finance-card v11-profile-section';
    anchor.insertAdjacentElement('beforebegin',box);
    box.addEventListener('click',event=>{
      const btn=event.target.closest('[data-fin-act]');if(!btn)return;
      const action=btn.dataset.finAct;
      if(action==='edit'){ui.editing=true;renderProfile();}
      if(action==='cancel'){ui.editing=false;renderProfile();}
      if(action==='save')saveFromForm();
      if(action==='payment')addFromForm();
      if(action==='close')closeFromForm();
      if(action==='void')voidFromForm(btn.dataset.finId);
      if(action==='whatsapp')shareWhatsapp();
      if(action==='print')printStatement();
      if(action==='prepay')prepayFromForm();
      if(action==='voidpre')voidPreFromForm(btn.dataset.finId,btn.dataset.finMonth);
      if(action==='publish')publishToGuardian();
      if(action==='revoke')revokeFromGuardian();
    });
    box.addEventListener('change',event=>{if(event.target.id==='finMonth'){ui.month=event.target.value;ui.editing=false;renderProfile();}});
    return box;
  }
  function ensureShortcut(id){
    const header=$('profHdr');if(!header||!studentById(id))return;
    let button=$('studentFinanceShortcut');
    if(!button){
      button=document.createElement('button');button.id='studentFinanceShortcut';button.className='fin-shortcut';button.type='button';
      button.setAttribute('aria-controls','studentFinanceCard');
      button.innerHTML='<span class="fin-shortcut-icon" aria-hidden="true">💰</span><span class="fin-shortcut-copy"><strong>الحسابات المالية</strong><small>المستحقات · الدفعات · كشف الحساب</small></span><span class="fin-shortcut-arrow" aria-hidden="true">←</span>';
      // Keep it in the first visible screen, just after the student name, not below a long profile.
      if(header.firstElementChild)header.firstElementChild.insertAdjacentElement('afterend',button);
      else header.prepend(button);
      button.addEventListener('click',()=>{const card=$('studentFinanceCard');if(card&&!card.hidden){card.scrollIntoView({block:'start',behavior:'smooth'});card.setAttribute('tabindex','-1');card.focus({preventScroll:true});}});
    }
  }
  function statement(studentId,month){
    const s=calculate(studentId,month),st=studentById(studentId);if(!s||!st)return null;
    return {v:1,month,studentName:String(st.name||'طالب').slice(0,120),academy:String(app().settings?.circle||'أكاديمية الإمام لتحفيظ القرآن الكريم').slice(0,160),
      billingMode:s.billingMode,makeupCount:s.makeupCount,extraCount:s.extraCount,earned:s.earned,teacher:String(app().settings?.name||'').slice(0,120),closed:s.closed,generatedAt:new Date().toISOString(),attendance:s.attendance,
      absence:s.absence,billedSessions:s.billedSessions,plannedSessions:s.plannedSessions,rateCents:s.rateCents,
      openingCents:s.openingCents,discountCents:s.discountCents,additionCents:s.additionCents,dueCents:s.dueCents,
      paidCents:s.paidCents,balanceCents:s.balanceCents,
      prepaidCents:prepaidForMonth(studentId,month),
      prepaidTotalCents:prepaidCents(studentId),
      prepayments:prepayments(studentId).map(p=>({date:p.date,amountCents:p.amountCents,method:METHODS[p.method],voided:!!p.voidedAt,note:p.note,targetMonth:p.month})).slice(0,60),
      history:monthHistory(studentId,6),
      netDueCents:Math.max(0,s.balanceCents-prepaidForMonth(studentId,month)),
      payments:s.payments.map(q=>({date:q.date,paidAt:q.paidAt||'',amountCents:q.amountCents,method:METHODS[q.method],voided:!!q.voidedAt,prepaid:!!q.prepaid,note:q.note})).slice(0,200)};
  }
  function plainStatement(x){
    if(!x)return '';
    const balance=x.balanceCents<0?`رصيد دائن لصالح الطالب: ${money(-x.balanceCents)}`:`المتبقي: ${money(x.balanceCents)}`;
    return [`📿 ${x.academy}`,`💰 كشف حساب الطالب: ${x.studentName}`,`📅 شهر ${monthLabel(x.month)}`,
      `الحضور: ${x.attendance} | الغياب: ${x.absence} | الحصص المحتسبة: ${x.billedSessions}`,
      x.billingMode==='eight'?`استحقاق دورة الثماني حصص: ${x.earned?'مكتملة':'قيد الاستكمال'} | تعويضية: ${x.makeupCount} | غير محتسبة: ${x.extraCount}`:'',`سعر الحصة: ${money(x.rateCents)}`,`الرصيد السابق: ${money(x.openingCents)}`,
      `الخصم: ${money(x.discountCents)} | الإضافة: ${money(x.additionCents)}`,
      `إجمالي المستحق: ${money(x.dueCents)}`,`المدفوع: ${money(x.paidCents)}`,balance,
      x.prepaidCents>0?`رصيد مقدم متاح: ${money(x.prepaidCents)}`:'',
      `حالة الشهر: ${x.closed?'مغلق':'مفتوح (كشف مبدئي)'}`,x.teacher?`المحفظ: ${x.teacher}`:''].filter(Boolean).join('\n');
  }
  function shareWhatsapp(){
    const st=studentById(ui.studentId),x=statement(ui.studentId,ui.month);
    if(!st||!x)return;
    const phone=String(st.phone||'').replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-0x0660)).replace(/[^0-9]/g,'');
    const normalized=phone.startsWith('0020')?phone.slice(2):/^01[0125]\d{8}$/.test(phone)?'20'+phone.slice(1):phone;
    if(!/^20(10|11|12|15)\d{8}$/.test(normalized)){show('أضف رقم واتساب مصري صحيح لولي الأمر أولًا','error');return;}
    const text=encodeURIComponent(plainStatement(x)),offline=g.navigator?.onLine===false;
    const url=offline?`whatsapp://send?phone=${normalized}&text=${text}`:`https://wa.me/${normalized}?text=${text}`;
    if(offline)g.location.href=url;else g.open?.(url,'_blank','noopener');
  }
  function printStatement(){
    const x=statement(ui.studentId,ui.month);if(!x)return;
    $('finPrintSheet')?.remove();
    const root=document.createElement('section');root.id='finPrintSheet';root.dir='rtl';root.className='fin-print-sheet';
    root.innerHTML=`<h1>${esc(x.academy)}</h1><p>💰 كشف حساب الطالب · ${esc(monthLabel(x.month))}</p><h2>${esc(x.studentName)}</h2>
      <p>${x.closed?'حساب مغلق — نهائي':'حساب مفتوح — كشف مبدئي قابل للتحديث'}</p>
      <table><tbody>${[['سعر الحصة',money(x.rateCents)],['عدد الحصص المستهدفة',x.plannedSessions],['الحضور',x.attendance],['الغياب',x.absence],['الحصص المحسوبة',x.billedSessions],['الرصيد السابق',money(x.openingCents)],['الخصم',money(x.discountCents)],['الإضافة',money(x.additionCents)],['إجمالي المستحق',money(x.dueCents)],['المدفوع',money(x.paidCents)],[x.balanceCents<0?'رصيد دائن لصالح الطالب':'المتبقي',money(Math.abs(x.balanceCents))]].map(row=>`<tr><th>${esc(row[0])}</th><td>${esc(row[1])}</td></tr>`).join('')}</tbody></table>
      <h3>سجل الدفعات</h3><table><thead><tr><th>التاريخ</th><th>المبلغ</th><th>الطريقة</th><th>الحالة</th></tr></thead><tbody>${x.payments.map(q=>`<tr><td>${esc(q.date)}</td><td>${esc(money(q.amountCents))}</td><td>${esc(q.method)}</td><td>${q.voided?'ملغاة':'سارية'}</td></tr>`).join('')||'<tr><td colspan="4">لا توجد دفعات</td></tr>'}</tbody></table>
      <p class="fin-print-footer">${esc(x.teacher)} · تم إعداد هذا الكشف في ${esc(displayDate(x.generatedAt.slice(0,10)))}</p>`;
    document.body.appendChild(root);document.body.classList.add('fin-printing');
    const cleanup=()=>{document.body.classList.remove('fin-printing');root.remove();};
    g.addEventListener?.('afterprint',cleanup,{once:true});
    try{g.print?.();}catch(err){cleanup();show('تعذر فتح نافذة الطباعة','error');}
  }
  async function secureRpc(method,ref,payload){
    const client=g.WeLiveQuranAuth?.getClient?.();if(!g.WeLiveQuranAuth?.isActive?.()||!client||g.navigator?.onLine===false)throw new Error('NEED_ONLINE_AUTH');
    const response=await client.rpc(method,method==='guardian_finance_publish'?{p_student_ref:ref,p_statement:payload}:{p_student_ref:ref});
    if(response.error)throw response.error;return response.data;
  }
  async function publishToGuardian(){
    const x=statement(ui.studentId,ui.month),api=g.ImamApp?.GuardianPortal;
    if(!x||typeof api?.studentRef!=='function'){show('بوابة ولي الأمر غير جاهزة','error');return;}
    if(!g.confirm?.('إرسال كشف هذا الشهر لبوابة ولي الأمر المسجل برقم الهاتف وPIN؟ هذا لا يرسل رسالة WhatsApp.'))return;
    try{const ref=await api.studentRef(ui.studentId);await secureRpc('guardian_finance_publish',ref,x);show('تم تحديث كشف الحساب في بوابة ولي الأمر بأمان','success');}
    catch(err){console.warn('[finance publish]',err);show('تعذر نشر الكشف. تأكد من تفعيل دخول ولي الأمر وتشغيل SQL الجديد والاتصال بالإنترنت','error');}
  }
  async function revokeFromGuardian(){
    if(!g.confirm?.('هل تريد إخفاء كشوف الحساب المنشورة من بوابة ولي الأمر لهذا الطالب؟'))return;
    try{const ref=await g.ImamApp.GuardianPortal.studentRef(ui.studentId);await secureRpc('guardian_finance_revoke',ref);show('تم إخفاء الحساب المالي من البوابة','success');}
    catch(err){console.warn('[finance revoke]',err);show('تعذر إخفاء الكشف الآن. تحقق من الإنترنت وSQL','error');}
  }
  const field=(label,id,value,options={})=>`<label class="fin-field"><span>${label}</span><input id="${id}" type="${options.type||'number'}" ${options.type==='number'?'min="0" step="0.01" inputmode="decimal"':''} value="${esc(value)}" ${options.disabled?'disabled':''} ${options.max?`max="${options.max}"`:''}></label>`;
  function renderProfile(id=String(app().curStId||'')){
    const box=ensureCard();if(!box)return;const st=studentById(id);
    if(!st){box.hidden=true;return;}box.hidden=false;
    if(ui.studentId!==String(id)){ui.studentId=String(id);ui.month=monthNow();ui.editing=false;}
    ensureShortcut(id);
    const s=calculate(id,ui.month);if(!s){box.innerHTML='<p>لا يمكن فتح الحساب المالي.</p>';return;}
    const {ledger}=s;
    const status=s.closed?'<span class="fin-pill closed">🔒 شهر مغلق</span>':'<span class="fin-pill">شهر مفتوح</span>';
    box.innerHTML=`<div class="fin-head"><div><div class="ch">💰 الحساب الشهري</div><small>الجنيه المصري · النشر لولي الأمر اختياري وآمن برقم الهاتف وPIN</small></div>${status}</div>
      <div class="fin-period"><label for="finMonth">اختر الشهر</label><input type="month" id="finMonth" value="${esc(ui.month)}" min="2020-01" max="2099-12"></div>
      <div class="fin-stats"><div><strong>${s.attendance}</strong><span>حضور</span></div><div><strong>${s.absence}</strong><span>غياب</span></div><div><strong>${s.billedSessions}</strong><span>حصص محسوبة</span></div><div><strong>${s.plannedSessions||'—'}</strong><span>حصص مستهدفة</span></div></div>
      ${s.billingMode==='eight'?`<div class="fin-cycle-note"><b>دورة ٨ حصص — ${s.earned?'اكتمل استحقاق الأجر':'متبقي '+(8-s.billedSessions)+' حصص لاستكمال الاستحقاق'}</b><progress max="8" value="${s.billedSessions}"></progress><small>تعويضية: ${s.makeupCount} · غير محتسبة: ${s.extraCount} · الحصص الزائدة لا تزيد المستحق. يُحسب التعويض للشهر الأصلي إن كان مفتوحًا؛ إن كان مغلقًا تظهر إشارة للمراجعة دون تغيير كشفه.</small></div>`:''}
      <div class="fin-balances"><div><small>المستحق عن الشهر</small><strong>${money(s.dueCents)}</strong></div><div><small>المدفوع</small><strong>${money(s.paidCents)}</strong></div><div><small>${s.balanceCents<0?'رصيد دائن للطالب':'المتبقي شامل الرصيد السابق'}</small><strong class="${s.balanceCents>0?'fin-owed':'fin-credit'}">${money(Math.abs(s.balanceCents))}</strong></div></div>
      ${(()=>{const list=prepayments(id),total=prepaidCents(id);return `<div class="fin-prepay"><div class="fin-prepay-head"><div><b>💳 الدفع المقدم</b><small>دفعة تُسجَّل الآن وتُخصم من مستحقات الشهر الذي تختاره.</small></div><strong>${money(total)}</strong></div>
        ${list.length?`<div class="fin-prepay-list">${list.map(p=>`<div class="fin-prepay-row ${p.voidedAt?'voided':''}"><span><b>${money(p.amountCents)}</b><small>${esc(monthLabel(p.month))} · ${esc(METHODS[p.method])} · ${esc(displayDate(p.date))}</small></span>${p.voidedAt?'<em>ملغاة</em>':`<button type="button" class="fin-void-btn" data-fin-act="voidpre" data-fin-id="${esc(p.id)}" data-fin-month="${esc(p.month)}">إلغاء</button>`}</div>`).join('')}</div>`:'<p class="fin-hint">لا يوجد رصيد مقدم مسجل.</p>'}
        <div class="fin-grid"><label class="fin-field"><span>الشهر الذي تغطيه الدفعة</span><select id="finPrepayMonth">${nextMonths(6).map(m=>`<option value="${m}">${monthLabel(m)}</option>`).join('')}</select></label>${field('المبلغ المقدم (ج.م)','finPrepayAmount','0.00')}</div>
        <label class="fin-field"><span>طريقة الدفع</span><select id="finPrepayMethod">${Object.entries(METHODS).filter(([k])=>k!=='prepaid').map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
        <label class="fin-field"><span>ملاحظات (اختياري)</span><input id="finPrepayNote" type="text" maxlength="350" placeholder="مثال: دفعة شهرين مقدمًا"></label>
        <button type="button" class="fin-primary" data-fin-act="prepay">+ تسجيل دفعة مقدمة</button></div>`;})()}
      <div class="fin-export-actions"><button type="button" data-fin-act="print">🖨️ حفظ PDF / طباعة</button><button type="button" data-fin-act="whatsapp">📲 إرسال حساب WhatsApp</button></div>
      <div class="fin-guardian-actions"><div><b>🔐 كشف ولي الأمر</b><small>لا يظهر إلا بعد دخوله برقم الهاتف وPIN، وبعد مزامنتك يدويًا</small></div><button type="button" data-fin-act="publish">🔄 تحديث بوابة ولي الأمر</button><button type="button" class="fin-revoke" data-fin-act="revoke">إخفاء من البوابة</button></div>
      ${s.closed?`<p class="fin-closed-msg">🔒 تم إغلاق شهر ${esc(monthLabel(s.month))} في ${esc(displayDate(s.ledger.closedAt.slice(0,10)))}. الأرقام محفوظة ولا تتغير بأثر رجعي.</p>${s.changedAfterClosing?'<p class="fin-warning">⚠️ تغيّرت سجلات الحصص بعد إغلاق الشهر. الكشف المغلق محفوظ كما كان؛ راجع الفروق يدويًا في الشهر التالي.</p>':''}`:''}
      <div class="fin-row"><span>سعر الحصة</span><b>${money(ledger.rateCents)}</b></div><div class="fin-row"><span>احتساب الغياب</span><b>${ledger.chargeAbsence?'نعم':'لا'}</b></div>
      <div class="fin-row"><span>الرصيد السابق</span><b>${money(ledger.openingCents)}</b></div><div class="fin-row"><span>خصم / إضافة</span><b>${money(ledger.discountCents)} / ${money(ledger.additionCents)}</b></div>
      ${!s.closed?`<div class="fin-buttons"><button type="button" data-fin-act="${ui.editing?'cancel':'edit'}">${ui.editing?'إلغاء التعديل':'⚙️ إعدادات الشهر'}</button></div>`:''}
      ${ui.editing&&!s.closed?`<div class="fin-editor"><p class="fin-hint">سعر الحصة الجديد سيصبح الافتراضي للأشهر الجديدة فقط. الأشهر المحفوظة والمغلقة لا تتغير تلقائيًا.</p>
         <label class="fin-field"><span>نظام الاحتساب</span><select id="finBillingMode"><option value="eight" ${(ledger.billingMode==='eight'||(!s.closed&&!ledger.rateCents&&!ledger.plannedSessions))?'selected':''}>دورة شهرية (٨ حصص)</option><option value="legacy" ${(ledger.billingMode!=='eight'&&(ledger.rateCents||ledger.plannedSessions))?'selected':''}>النظام السابق (حسب الحضور)</option></select></label><small>في نظام الثماني حصص: لا يُحسب الغياب، ولا تزيد الحصص اللاحقة المستحق. إغلاق الكشف المالي منفصل عن استحقاق الأجر.</small>
         <div class="fin-grid">${field('سعر الحصة (ج.م)','finRate',inputMoney(ledger.rateCents))}${field('عدد الحصص الشهري المستهدف','finPlanned',ledger.plannedSessions,{max:1000})}${field('الخصم (ج.م)','finDiscount',inputMoney(ledger.discountCents))}${field('الإضافة (ج.م)','finAddition',inputMoney(ledger.additionCents))}</div>
         <label class="fin-field"><span>الرصيد السابق (ج.م، يمكن أن يكون دائنًا بالسالب)</span><input type="number" id="finOpening" step="0.01" inputmode="decimal" value="${esc((ledger.openingCents/100).toFixed(2))}"></label>
         <label class="fin-check"><input id="finChargeAbs" type="checkbox" ${ledger.chargeAbsence?'checked':''}> احتساب حصة الغياب ضمن المستحق</label>
         <button type="button" class="fin-primary" data-fin-act="save">حفظ إعدادات الشهر</button></div>`:''}
      <div class="fin-payments"><h3>💳 سجل الدفعات (${s.payments.length})</h3>${s.payments.length?`<div class="fin-pay-list">${s.payments.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(p=>`<div class="fin-payment ${p.voidedAt?'voided':''}"><span><b>${money(p.amountCents)}</b><small>${esc(displayDate(p.date))} · ${esc(METHODS[p.method])}</small>${p.note?`<small>${esc(p.note)}</small>`:''}${p.voidedAt?`<small class="fin-void-tag">ملغاة: ${esc(p.voidReason)}</small>`:''}</span>${!s.closed&&!p.voidedAt?`<button type="button" class="fin-void-btn" data-fin-act="void" data-fin-id="${esc(p.id)}">إلغاء الدفعة</button>`:`<span class="fin-ref">${esc(p.id.slice(-8))}</span>`}</div>`).join('')}</div>`:'<p class="fin-hint">لم يتم تسجيل دفعات لهذا الشهر.</p>'}</div>
      ${!s.closed?`<div class="fin-payment-form"><h3>إضافة دفعة</h3><div class="fin-grid">${field('المبلغ (ج.م)','finPayAmount','0.00')}${field('تاريخ الدفع','finPayDate',ui.month===monthNow()?today():ui.month+'-01',{type:'date'})}</div><label class="fin-field"><span>طريقة الدفع</span><select id="finPayMethod">${Object.entries(METHODS).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label><label class="fin-field"><span>ملاحظات (اختياري)</span><input id="finPayNote" type="text" maxlength="350" placeholder="رقم إيصال أو توضيح"></label><button type="button" class="fin-primary" data-fin-act="payment">+ تسجيل الدفعة</button></div>
      <div class="fin-close"><p>إغلاق الشهر يثبت الكشف ماليًا ويمنع تعديل الإعدادات وإضافة دفعات إليه. الدفعات اللاحقة تُسجّل في شهرها الجديد.</p><button type="button" data-fin-act="close">🔒 إغلاق شهر ${esc(monthLabel(ui.month))}</button></div>`:''}`;
  }
  function show(text,type='info'){g.toast?.(text,type);}
  function prepayFromForm(){
    if(ui.editing){show('احفظ إعدادات الشهر أو ألغِ التعديل أولًا','error');return;}
    const value=toCents($('finPrepayAmount')?.value),month=$('finPrepayMonth')?.value,method=$('finPrepayMethod')?.value;
    if(!value||!monthOK(month)||!METHODS[method]){show('أدخل مبلغًا صحيحًا واختر الشهر الذي تغطيه الدفعة','error');return;}
    if(!g.confirm?.(`تسجيل دفعة مقدمة بقيمة ${money(value)} تُخصم من مستحقات ${monthLabel(month)}؟`))return;
    if(addPrepayment(ui.studentId,{amountCents:value,date:today(),method,targetMonth:month,note:$('finPrepayNote')?.value})){renderProfile();show('تم تسجيل الدفعة المقدمة','success');}
    else show('تعذر تسجيل الدفعة المقدمة (قد يكون الشهر مغلقًا)','error');
  }
  function voidPreFromForm(paymentId,month){
    if(!paymentId||!monthOK(month))return;
    const reason=g.prompt?.('سبب إلغاء الدفعة المقدمة؟ (لن تُحذف من السجل)');
    if(!String(reason||'').trim())return;
    if(voidPayment(ui.studentId,month,paymentId,reason)){renderProfile();show('تم إلغاء الدفعة المقدمة','success');}
    else show('تعذر إلغاء الدفعة المقدمة','error');
  }
  function saveFromForm(){
    const moneyFields=['finRate','finDiscount','finAddition'];const v=moneyFields.map(key=>toCents($(key)?.value));
    const n=Number($('finPlanned')?.value),opening=signedCents($('finOpening')?.value);
    if(v.some(x=>x===null)||!Number.isInteger(n)||n<0||n>1000||opening===null){show('راجع الأرقام: استخدم مبلغًا صحيحًا حتى منزلتين عشريتين','error');return;}
    const ok=updateMonth(ui.studentId,ui.month,{rateCents:v[0],discountCents:v[1],additionCents:v[2],plannedSessions:n,billingMode:$('finBillingMode')?.value,openingCents:opening,chargeAbsence:!!$('finChargeAbs')?.checked});
    if(!ok){show('تعذر حفظ الشهر (قد يكون مغلقًا)','error');return;}ui.editing=false;renderProfile();show('تم حفظ إعدادات الشهر','success');
  }
  function addFromForm(){
    if(ui.editing){show('احفظ إعدادات الشهر أو ألغِ التعديل أولًا','error');return;}
    const value=toCents($('finPayAmount')?.value),date=$('finPayDate')?.value,method=$('finPayMethod')?.value;
    if(!value||!dateOK(date)||date.slice(0,7)!==ui.month){show('أدخل مبلغًا موجبًا وتاريخًا داخل الشهر المحدد','error');return;}
    const amount=money(value);if(!g.confirm?.(`تأكيد تسجيل دفعة بقيمة ${amount} بتاريخ ${date}؟`))return;
    if(addPayment(ui.studentId,ui.month,{amountCents:value,date,method,note:$('finPayNote')?.value})){renderProfile();show('تم تسجيل الدفعة وحفظها','success');}else show('تعذر تسجيل الدفعة','error');
  }
  function voidFromForm(paymentId){
    if(ui.editing){show('احفظ إعدادات الشهر أو ألغِ التعديل أولًا','error');return;}
    const reason=g.prompt?.('سبب إلغاء الدفعة؟ (لن تُحذف من السجل)');
    if(!String(reason||'').trim())return;
    if(!g.confirm?.('هل تؤكد إلغاء الدفعة؟ ستظل ظاهرة في السجل مع سبب الإلغاء.'))return;
    if(voidPayment(ui.studentId,ui.month,paymentId,reason)){renderProfile();show('تم إلغاء الدفعة مع الاحتفاظ بسجلها','success');}
    else show('تعذر إلغاء الدفعة','error');
  }
  function closeFromForm(){
    if(ui.editing){show('احفظ إعدادات الشهر قبل إغلاقه','error');return;}
    const s=calculate(ui.studentId,ui.month);if(!s||s.closed)return;
    if(s.billingMode==='eight'&&ui.month===monthNow()&&!s.earned){show('لم تكتمل ٨ حصص بعد؛ يمكن تسجيل الدفعات دون إغلاق الدورة','error');return;}
    if(ui.month===monthNow()&&g.prompt?.('أنت على وشك إغلاق الشهر الجاري قبل انتهائه. إذا كنت متأكدًا، اكتب كلمة إغلاق:')!=='إغلاق'){show('تم إلغاء إغلاق الشهر الجاري لحماية حسابات الطالب','info');return;}
    if(!g.confirm?.(`إغلاق حساب شهر ${monthLabel(ui.month)}؟\nالمستحق: ${money(s.dueCents)}\nالمدفوع: ${money(s.paidCents)}\nالمتبقي: ${money(s.balanceCents)}\n\nبعد الإغلاق لا يمكن تعديل هذا الشهر. تأكد من جميع الدفعات أولًا.`))return;
    if(closeMonth(ui.studentId,ui.month)){renderProfile();show('تم إغلاق الشهر وتثبيت الكشف','success');}else show('تعذر إغلاق الشهر','error');
  }
  function installHooks(){
    const legacy=g.ImamApp?.Legacy;
    const base=g.openProf;
    if(typeof base==='function'){
      const wrapped=function(id,...args){const out=base.call(this,id,...args);setTimeout(()=>renderProfile(id),0);return out;};
      if(legacy?.override)legacy.override('openProf',wrapped,'v11.5-finance-stage1');else g.openProf=wrapped;
    }
    // Import sanitizer removes unknown student fields; explicitly retain only validated financial data.
    const sanitize=g.sanitizeBackupData;
    if(typeof sanitize==='function'){
      const wrapped=function(d,...args){const clean=sanitize.call(this,d,...args);clean.students.forEach((st,i)=>{
        const raw=d.students?.find(x=>String(x?.id)===String(st.id))||d.students?.[i];
        if(raw?.studentFinance)st.studentFinance=cleanFinance(raw.studentFinance);
      });return clean;};
      if(legacy?.override)legacy.override('sanitizeBackupData',wrapped,'v11.5-finance-stage1');else g.sanitizeBackupData=wrapped;
    }
  }
  g.ImamApp=g.ImamApp||{};
  g.ImamApp.StudentFinance={cleanFinance,monthSessions,financeFor,calculate,eightCycle,updateMonth,addPayment,voidPayment,closeMonth,toCents,money,renderProfile,statement,plainStatement,ensureShortcut,addPrepayment,prepayments,prepaidCents,prepaidForMonth,monthHistory,nextMonths};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',installHooks,{once:true});else installHooks();
})(globalThis);
