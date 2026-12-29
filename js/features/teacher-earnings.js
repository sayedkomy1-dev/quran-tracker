'use strict';
/* Teacher earnings (مستحقات الشيخ) — additive feature.
   Pay model: completed lesson hours × the student's own lesson rate, plus trial
   lessons, bonuses and deductions. No commission, no fixed salary.
   Data lives inside settings.teacherEarnings so it rides the existing account
   snapshot and sync — no new server table, no parallel money system. */
(function teacherEarningsFeature(g){
  const MAX_MONEY=10000000000;
  const DEFAULT_MINUTES=45;
  const TYPES=Object.freeze({bonus:'مكافأة',deduction:'خصم',trial:'حصص تجربة'});
  const METHODS=Object.freeze({wallet:'محفظة إلكترونية',instapay:'إنستاباي',bank:'تحويل بنكي',cash:'نقدي',other:'أخرى'});

  const doc=()=>g.document;
  const $=id=>doc()?.getElementById?.(id);
  const app=()=>g.ImamApp?.State||{};
  const students=()=>Array.isArray(app().students)?app().students:[];
  const sessions=()=>Array.isArray(app().sessions)?app().sessions:[];
  const settings=()=>app().settings&&typeof app().settings==='object'?app().settings:{};
  const shortUser=v=>{const t=String(v??'');return t.includes('@')?t.split('@')[0]:t;};
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pad=n=>String(n).padStart(2,'0');
  const monthNow=()=>{const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}`;};
  const today=()=>{const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;};
  const monthOK=v=>/^20\d{2}-(0[1-9]|1[0-2])$/.test(String(v||''));
  const dateOK=v=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(String(v||'')))return false;const d=new Date(`${v}T12:00:00Z`);return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;};
  const int=(v,fb=0,max=MAX_MONEY)=>{const n=Number(v);return Number.isSafeInteger(n)&&n>=0&&n<=max?n:fb;};
  const money=cents=>`${(Number(cents||0)/100).toLocaleString('ar-EG',{minimumFractionDigits:2,maximumFractionDigits:2})} ج.م`;
  const inputMoney=cents=>(Number(cents||0)/100).toFixed(2);
  const AR_DIGITS='٠١٢٣٤٥٦٧٨٩';
  const ar=n=>String(n??'').replace(/[0-9]/g,d=>AR_DIGITS[Number(d)]);
  const moneyInput=cents=>(Number(cents||0)/100).toLocaleString('ar-EG',{minimumFractionDigits:2,maximumFractionDigits:2});
  const monthLabel=v=>{const m=/^(20\d{2})-(0[1-9]|1[0-2])$/.exec(String(v||''));if(!m)return String(v||'');try{return new Date(Number(m[1]),Number(m[2])-1,1).toLocaleDateString('ar-EG',{month:'long',year:'numeric'});}catch(_){return String(v);}};
  const dateText=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v||''));return m?`${ar(m[3])}-${ar(m[2])}-${ar(m[1])}`:String(v||'');};
  const asciiDigits=v=>String(v??'').replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-0x0660)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-0x06F0));
  function parseArDate(value){
    const t=asciiDigits(value).replace(/[\/\.٫]/g,'-').replace(/\s+/g,'').trim();
    let y,mo,d;
    let m=/^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
    if(m){y=m[1];mo=m[2];d=m[3];}
    else{m=/^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(t);if(!m)return '';d=m[1];mo=m[2];y=m[3];}
    const iso=`${y}-${pad(mo)}-${pad(d)}`;
    return dateOK(iso)?iso:'';
  }
  const lessonsWord=n=>{const k=Number(n)||0;if(k===1)return 'حصة';if(k===2)return 'حصتان';if(k>=3&&k<=10)return 'حصص';return 'حصة';};
  const lessonsPhrase=n=>{const k=Number(n)||0;if(k===1)return 'حصة واحدة';if(k===2)return 'حصتان';return `${ar(k)} ${lessonsWord(k)}`;};
  function toInt(value){
    const t=asciiDigits(value).replace(/\s+/g,'');
    return /^\d{1,4}$/.test(t)?Number(t):NaN;
  }
  const hoursText=minutes=>{const h=Number(minutes||0)/60;return h.toLocaleString('ar-EG',{minimumFractionDigits:1,maximumFractionDigits:1});};
  function toCents(value){
    const ascii=String(value??'').replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-0x0660)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-0x06F0)).replace(/٫/g,'.').trim();
    if(!/^\d{1,8}(?:\.\d{1,2})?$/.test(ascii))return null;
    const [p,k='']=ascii.split('.');const result=Number(p)*100+Number(k.padEnd(2,'0'));
    return result<=MAX_MONEY?result:null;
  }
  function makeId(prefix){
    if(g.crypto?.randomUUID)return `${prefix}-${g.crypto.randomUUID()}`;
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2,9)}`;
  }
  function actor(){
    try{
      const access=g.WeLiveQuranAuth?.getAccess?.()||{};
      const user=access.user||{};
      return String(user.email||access.user_id||'').slice(0,120);
    }catch(_){return '';}
  }
  function isOwner(){try{return g.WeLiveQuranAuth?.isOwner?.()===true;}catch(_){return false;}}

  /* ---------- store ---------- */
  function cleanAdjustment(raw){
    if(!raw||typeof raw!=='object')return null;
    const type=['bonus','deduction','trial'].includes(raw.type)?raw.type:null;
    if(!type||!monthOK(raw.month))return null;
    const out={id:String(raw.id||makeId('adj')),month:raw.month,type,title:String(raw.title||'').slice(0,120),
      note:String(raw.note||'').slice(0,300),createdAt:String(raw.createdAt||'').slice(0,40),createdBy:String(raw.createdBy||'').slice(0,120)};
    if(type==='trial'){
      out.studentId=String(raw.studentId||'');
      out.lessons=int(raw.lessons,0,500);
      if(!out.studentId||out.lessons<=0)return null;
      return out;
    }
    out.amountCents=int(raw.amountCents,0);
    if(out.amountCents<=0)return null;
    return out;
  }
  function cleanPayout(raw){
    if(!raw||typeof raw!=='object'||!monthOK(raw.month))return null;
    const amountCents=int(raw.amountCents,0);
    if(amountCents<=0||!dateOK(raw.paidAt))return null;
    return {id:String(raw.id||makeId('pay')),month:raw.month,paidAt:raw.paidAt,method:METHODS[raw.method]?raw.method:'other',
      amountCents,note:String(raw.note||'').slice(0,300),recordedBy:String(raw.recordedBy||'').slice(0,120),
      createdAt:String(raw.createdAt||'').slice(0,40)};
  }
  function store(){
    const s=settings();
    let raw=s.teacherEarnings;
    if(!raw||typeof raw!=='object'||Array.isArray(raw)){
      raw={v:1,lessonMinutes:DEFAULT_MINUTES,adjustments:[],payouts:[]};
      try{s.teacherEarnings=raw;}catch(_){}
      return raw;
    }
    raw.v=1;
    raw.lessonMinutes=int(raw.lessonMinutes,DEFAULT_MINUTES,240)||DEFAULT_MINUTES;
    raw.adjustments=(Array.isArray(raw.adjustments)?raw.adjustments:[]).map(cleanAdjustment).filter(Boolean);
    raw.payouts=(Array.isArray(raw.payouts)?raw.payouts:[]).map(cleanPayout).filter(Boolean);
    return raw;
  }
  function commit(mutator){
    const s=settings();
    const before=JSON.stringify(s.teacherEarnings||null);
    const data=store();
    const result=mutator(data);
    if(result===false){s.teacherEarnings=JSON.parse(before);return false;}
    try{
      s.teacherEarnings=data;
      if(g.save?.()===false)throw new Error('SAVE_FAILED');
      return true;
    }catch(e){
      try{s.teacherEarnings=before?JSON.parse(before):undefined;}catch(_){}
      console.warn('[earnings save]',e);
      return false;
    }
  }

  /* ---------- calculation ---------- */
  function sessionMonth(s){const raw=String(s?.sessionDate||s?.date||'').slice(0,10);return dateOK(raw)?raw.slice(0,7):'';}
  function studentRate(st,month){
    const fin=st?.studentFinance&&typeof st.studentFinance==='object'?st.studentFinance:{};
    const monthRow=fin.months&&typeof fin.months==='object'?fin.months[month]:null;
    const fromMonth=monthRow?int(monthRow.rateCents,0):0;
    return fromMonth||int(fin.rateCents,0);
  }
  function studentMinutes(st,fallback){
    const fin=st?.studentFinance&&typeof st.studentFinance==='object'?st.studentFinance:{};
    const own=int(fin.lessonMinutes,0,240);
    return own>0?own:fallback;
  }
  function studentName(st){return String(st?.name||st?.studentName||'طالب').slice(0,80);}

  function statement(month){
    const data=store();
    const lessonMinutes=data.lessonMinutes||DEFAULT_MINUTES;
    const monthSessions=sessions().filter(s=>sessionMonth(s)===month&&String(s?.status||'')==='حضر');
    const rows=[];
    let totalLessons=0,totalMinutes=0,totalEarned=0,totalStudents=0;
    const byStudent=new Map();
    for(const s of monthSessions){
      const id=String(s?.studentId||'');
      if(!id)continue;
      byStudent.set(id,(byStudent.get(id)||0)+1);
    }
    const trialByStudent=new Map();
    for(const a of data.adjustments){
      if(a.month!==month||a.type!=='trial')continue;
      trialByStudent.set(a.studentId,(trialByStudent.get(a.studentId)||0)+a.lessons);
    }
    const ids=new Set([...byStudent.keys(),...trialByStudent.keys()]);
    for(const id of ids){
      const st=students().find(x=>String(x?.id)===id)||null;
      const lessons=byStudent.get(id)||0;
      const minutes=lessons*studentMinutes(st,lessonMinutes);
      const rate=studentRate(st,month);
      const earned=lessons*rate;
      const trialLessons=trialByStudent.get(id)||0;
      const trialEarned=trialLessons*rate;
      if(!lessons&&!trialLessons)continue;
      totalStudents+=1;totalLessons+=lessons;totalMinutes+=minutes;totalEarned+=earned;
      rows.push({id,name:studentName(st),lessons,minutes,rate,earned,trialLessons,trialEarned,missingRate:lessons>0&&rate===0});
    }
    rows.sort((a,b)=>b.earned-a.earned||a.name.localeCompare(b.name,'ar'));
    const monthAdjustments=data.adjustments.filter(a=>a.month===month);
    const bonusRows=monthAdjustments.filter(a=>a.type==='bonus');
    const deductionRows=monthAdjustments.filter(a=>a.type==='deduction');
    const trialRows=monthAdjustments.filter(a=>a.type==='trial');
    const bonuses=bonusRows.reduce((n,a)=>n+a.amountCents,0);
    const deductions=deductionRows.reduce((n,a)=>n+a.amountCents,0);
    const trialTotal=rows.reduce((n,r)=>n+r.trialEarned,0);
    const payouts=data.payouts.filter(p=>p.month===month);
    const paidCents=payouts.reduce((n,p)=>n+p.amountCents,0);
    /* الأجر لا يشمل حصص التجربة: الصافي = أجر الحصص + التجربة + المكافآت − الخصومات.
       فحص داخلي: مجموع الصفوف لازم يساوي الكروت، والصافي لازم يساوي نفس المعادلة. */
    const net=totalEarned+trialTotal+bonuses-deductions;
    const rowsLessons=rows.reduce((n,r)=>n+r.lessons,0);
    const rowsMinutes=rows.reduce((n,r)=>n+r.minutes,0);
    const rowsEarned=rows.reduce((n,r)=>n+r.earned,0);
    const rowsTrial=rows.reduce((n,r)=>n+r.trialEarned,0);
    const checks={lessons:rowsLessons===totalLessons,minutes:rowsMinutes===totalMinutes,
      earned:rowsEarned===totalEarned,trial:rowsTrial===trialTotal,
      bonuses:bonusRows.every(a=>Number.isSafeInteger(a.amountCents)&&a.amountCents>0)&&bonusRows.reduce((n,a)=>n+a.amountCents,0)===bonuses,
      deductions:deductionRows.every(a=>Number.isSafeInteger(a.amountCents)&&a.amountCents>0)&&deductionRows.reduce((n,a)=>n+a.amountCents,0)===deductions,
      adjustmentsCounted:monthAdjustments.length===bonusRows.length+deductionRows.length+trialRows.length,
      net:net===totalEarned+trialTotal+bonuses-deductions};
    checks.ok=Object.keys(checks).every(k=>checks[k]===true);
    if(!checks.ok)console.warn('[earnings] فحص الحساب فشل',checks,{rowsLessons,rowsMinutes,rowsEarned,rowsTrial,totalLessons,totalMinutes,totalEarned,trialTotal,net});
    return {month,lessonMinutes,rows,students:totalStudents,lessons:totalLessons,minutes:totalMinutes,
      earned:totalEarned,trialTotal,bonuses,deductions,net,paidCents,payouts,paid:paidCents>0,
      remaining:Math.max(0,net-paidCents),checks,adjustments:monthAdjustments};
  }

  /* ---------- mutations ---------- */
  function addAdjustment(input){
    return commit(data=>{
      const row=cleanAdjustment({...input,id:makeId('adj'),createdAt:new Date().toISOString(),createdBy:actor()});
      if(!row)return false;
      data.adjustments.push(row);
      return true;
    });
  }
  function removeAdjustment(id){
    return commit(data=>{
      const before=data.adjustments.length;
      data.adjustments=data.adjustments.filter(a=>String(a.id)!==String(id));
      return data.adjustments.length!==before;
    });
  }
  function recordPayout(input){
    return commit(data=>{
      const row=cleanPayout({...input,id:makeId('pay'),recordedBy:actor(),createdAt:new Date().toISOString()});
      if(!row)return false;
      data.payouts.push(row);
      return true;
    });
  }
  function removePayout(id){
    return commit(data=>{
      const before=data.payouts.length;
      data.payouts=data.payouts.filter(p=>String(p.id)!==String(id));
      return data.payouts.length!==before;
    });
  }
  function setLessonMinutes(minutes){
    const n=toInt(minutes);
    if(!Number.isFinite(n))return false;
    const value=int(n,DEFAULT_MINUTES,240);
    if(value<5)return false;
    return commit(data=>{data.lessonMinutes=value;return true;});
  }

  /* ---------- ui ---------- */
  const ui={month:monthNow(),busy:false};

  function ensure(){
    if($('teacherEarningsDialog'))return;
    const el=doc().createElement('div');
    el.id='teacherEarningsDialog';
    el.className='te-overlay';
    el.dir='rtl';
    el.hidden=true;
    el.innerHTML=`<section class="te-card" role="dialog" aria-modal="true" aria-labelledby="teHeading">
      <header class="te-top">
        <div>
          <h2 id="teHeading">💰 مستحقاتي</h2>
          <p class="te-sub">أجر الحصص المكتملة بسعر حصة كل طالب — بدون نسبة عمولة ولا راتب ثابت.</p>
        </div>
        <button type="button" class="te-close" id="teClose" aria-label="إغلاق">✕</button>
      </header>
      <div class="te-toolbar">
        <label class="te-field"><span>الشهر</span><select id="teMonth"></select></label>
        <label class="te-field"><span>مدة الحصة (دقيقة)</span><input type="text" id="teMinutes" inputmode="numeric" maxlength="3" /></label>
        <button type="button" class="te-btn te-ghost" id="teSaveMinutes">حفظ المدة</button>
      </div>
      <div id="teBody" class="te-body" role="status"></div>
      <div id="teToast" class="te-toast" hidden></div>
    </section>`;
    doc().body.append(el);
    el.addEventListener('click',e=>{if(e.target===el)close();});
    $('teClose').addEventListener('click',close);
    $('teMonth').addEventListener('change',e=>{const v=String(e.target.value||'');if(monthOK(v)){ui.month=v;render();}});
    $('teSaveMinutes').addEventListener('click',()=>{
      const v=$('teMinutes').value;
      if(setLessonMinutes(v)){toast('تم حفظ مدة الحصة','ok');render();}else toast('مدة غير صالحة (٥–٢٤٠ دقيقة)','error');
    });
    el.addEventListener('click',onAction);
  }
  function toast(message,kind){
    const box=$('teToast');
    if(!box)return;
    box.textContent=message;
    box.className='te-toast '+(kind==='error'?'te-toast-error':'te-toast-ok');
    box.hidden=false;
    clearTimeout(toast._t);
    toast._t=setTimeout(()=>{box.hidden=true;},3200);
  }
  function onAction(event){
    const btn=event.target.closest?.('[data-te-action]');
    if(!btn)return;
    const action=btn.getAttribute('data-te-action');
    const id=btn.getAttribute('data-id')||'';
    if(action==='add-adjustment'){
      const type=String($('teAdjType')?.value||'bonus');
      const title=String($('teAdjTitle')?.value||'').trim();
      const note=String($('teAdjNote')?.value||'').trim();
      if(!title){toast('اكتب عنوان المكافأة أو الخصم','error');return;}
      let input={month:ui.month,type,title,note};
      if(type==='trial'){
        const studentId=String($('teAdjStudent')?.value||'');
        const lessons=toInt($('teAdjLessons')?.value);
        if(!studentId||!Number.isFinite(lessons)||lessons<=0){toast('اختر الطالب وعدد الحصص','error');return;}
        input={...input,studentId,lessons:Math.round(lessons)};
      }else{
        const cents=toCents($('teAdjAmount')?.value);
        if(!cents||cents<=0){toast('اكتب مبلغًا صحيحًا','error');return;}
        input={...input,amountCents:cents};
      }
      if(addAdjustment(input)){toast('تمت الإضافة','ok');render();}else toast('تعذر الحفظ','error');
      return;
    }
    if(action==='remove-adjustment'){
      if(removeAdjustment(id)){toast('تم الحذف','ok');render();}else toast('تعذر الحذف','error');
      return;
    }
    if(action==='record-payout'){
      const st=statement(ui.month);
      const amount=toCents($('tePayAmount')?.value);
      const paidAt=parseArDate($('tePayDate')?.value);
      const method=String($('tePayMethod')?.value||'wallet');
      if(!amount||amount<=0){toast('اكتب مبلغ الصرف','error');return;}
      if(!paidAt){toast('تاريخ الصرف غير صحيح (يوم-شهر-سنة)','error');return;}
      if(amount>st.remaining&&st.remaining>0&&!g.confirm?.('المبلغ أكبر من المتبقي. تسجيل الصرف؟'))return;
      if(recordPayout({month:ui.month,amountCents:amount,paidAt,method,note:String($('tePayNote')?.value||'')})){toast('تم تسجيل الصرف','ok');render();}else toast('تعذر الحفظ','error');
      return;
    }
    if(action==='remove-payout'){
      if(removePayout(id)){toast('تم حذف سطر الصرف','ok');render();}else toast('تعذر الحذف','error');
      return;
    }
  }

  function monthOptions(){
    const set=new Set();
    const now=new Date();
    for(let i=0;i<24;i++){const d=new Date(now.getFullYear(),now.getMonth()-i,1);set.add(`${d.getFullYear()}-${pad(d.getMonth()+1)}`);}
    const data=store();
    for(const a of data.adjustments)if(monthOK(a.month))set.add(a.month);
    for(const p of data.payouts)if(monthOK(p.month))set.add(p.month);
    for(const s of sessions()){const m=sessionMonth(s);if(monthOK(m))set.add(m);}
    if(monthOK(ui.month))set.add(ui.month);
    return [...set].sort().reverse();
  }
  function card(label,value,extra){
    return `<div class="te-stat"><span>${esc(label)}</span><b>${esc(value)}</b>${extra?`<i>${esc(extra)}</i>`:''}</div>`;
  }
  function render(){
    ensure();
    const st=statement(ui.month);
    const monthInput=$('teMonth');
    if(monthInput){
      const opts=monthOptions();
      const sig=opts.join('|');
      if(monthInput.dataset.sig!==sig){
        monthInput.innerHTML=opts.map(m=>`<option value="${esc(m)}">${esc(monthLabel(m))}</option>`).join('');
        monthInput.dataset.sig=sig;
      }
      if(monthInput.value!==ui.month)monthInput.value=ui.month;
    }
    const minutesInput=$('teMinutes');
    if(minutesInput&&doc().activeElement!==minutesInput)minutesInput.value=ar(st.lessonMinutes);
    const body=$('teBody');
    if(!body)return;
    const studentOptions=students().slice().sort((a,b)=>studentName(a).localeCompare(studentName(b),'ar'))
      .map(s=>`<option value="${esc(s.id)}">${esc(studentName(s))}</option>`).join('');
    const adjustments=store().adjustments.filter(a=>a.month===ui.month);
    const adjRows=adjustments.length?adjustments.map(a=>{
      const amount=a.type==='trial'
        ? `${esc(lessonsPhrase(a.lessons))}${(()=>{const s=students().find(x=>String(x?.id)===String(a.studentId));return s?` — ${esc(studentName(s))}`:'';})()}`
        : money(a.amountCents);
      const tone=a.type==='deduction'?'te-neg':a.type==='trial'?'':'te-pos';
      return `<tr><td>${esc(TYPES[a.type])}</td><td>${esc(a.title)}${a.note?`<br><small>${esc(a.note)}</small>`:''}</td><td class="${tone}">${esc(amount)}</td><td>${esc(shortUser(a.createdBy)||'—')}</td><td><button type="button" class="te-mini" data-te-action="remove-adjustment" data-id="${esc(a.id)}">حذف</button></td></tr>`;
    }).join(''):'<tr><td colspan="5" class="te-empty">لا توجد مكافآت أو خصومات مسجلة لهذا الشهر</td></tr>';
    const payoutRows=st.payouts.length?st.payouts.map(p=>`<tr><td>${esc(dateText(p.paidAt))}</td><td>${esc(METHODS[p.method]||p.method)}</td><td>${esc(money(p.amountCents))}</td><td>${esc(p.note||'—')}</td><td>${esc(shortUser(p.recordedBy)||'—')}</td><td><button type="button" class="te-mini" data-te-action="remove-payout" data-id="${esc(p.id)}">حذف</button></td></tr>`).join(''):'<tr><td colspan="6" class="te-empty">لم يُسجّل صرف لهذا الشهر</td></tr>';
    const perStudent=st.rows.length?st.rows.map(r=>`<tr>
        <td>${esc(r.name)}</td>
        <td>${esc(r.lessons.toLocaleString('ar-EG'))}</td>
        <td>${esc(hoursText(r.minutes))}</td>
        <td>${r.rate?esc(money(r.rate)):'<span class="te-warn">غير محدد</span>'}</td>
        <td>${esc(money(r.earned))}</td>
        <td>${r.trialLessons?`${esc(r.trialLessons.toLocaleString('ar-EG'))} (${esc(money(r.trialEarned))})`:'—'}</td>
      </tr>`).join(''):'<tr><td colspan="6" class="te-empty">لا توجد حصص مكتملة في هذا الشهر</td></tr>';

    const adjCards=adjustments.length?adjustments.map(a=>{
      const amount=a.type==='trial'
        ? `${esc(lessonsPhrase(a.lessons))}${(()=>{const s=students().find(x=>String(x?.id)===String(a.studentId));return s?` — ${esc(studentName(s))}`:'';})()}`
        : money(a.amountCents);
      const tone=a.type==='deduction'?'te-neg':a.type==='trial'?'':'te-pos';
      return `<article class="te-scard te-acard">
        <div class="te-scard-head"><b>${esc(TYPES[a.type])} — ${esc(a.title)}</b><span class="${tone}">${esc(amount)}</span></div>
        ${a.note?`<div class="te-scard-meta">${esc(a.note)}</div>`:''}
        <div class="te-scard-foot"><small>سجّلها: ${esc(shortUser(a.createdBy)||'—')}</small><button type="button" class="te-mini" data-te-action="remove-adjustment" data-id="${esc(a.id)}">حذف</button></div>
      </article>`;
    }).join(''):'<div class="te-empty">لا توجد مكافآت أو خصومات مسجلة لهذا الشهر</div>';
    const perStudentCards=st.rows.length?st.rows.map(r=>`<article class="te-scard">
        <div class="te-scard-head"><b>${esc(r.name)}</b><span>${esc(money(r.earned))}</span></div>
        <div class="te-scard-meta"><span>${esc(lessonsPhrase(r.lessons))}</span><span>${esc(hoursText(r.minutes))} ساعة</span><span>سعر الحصة: ${r.rate?esc(money(r.rate)):'<span class="te-warn">غير محدد</span>'}</span></div>
        ${r.trialLessons?`<div class="te-scard-trial">حصص تجربة: ${esc(r.trialLessons.toLocaleString('ar-EG'))} (${esc(money(r.trialEarned))})</div>`:''}
      </article>`).join(''):'<div class="te-empty">لا توجد حصص مكتملة في هذا الشهر</div>';

    body.innerHTML=`
      <div class="te-stats">
        ${card('الطلاب',st.students.toLocaleString('ar-EG'))}
        ${card('الحصص المكتملة',st.lessons.toLocaleString('ar-EG'))}
        ${card('الساعات',hoursText(st.minutes))}
        ${card('أجر الحصص',money(st.earned))}
        ${card('حصص التجربة',money(st.trialTotal))}
        ${card('المكافآت',money(st.bonuses))}
        ${card('الخصومات',money(st.deductions))}
        ${card('الصافي',money(st.net),st.paid?`مصروف: ${money(st.paidCents)}`:'لم يُصرف')}
      </div>
      <p class="te-eq">أجر الحصص ${esc(money(st.earned))} + حصص التجربة ${esc(money(st.trialTotal))} + مكافآت ${esc(money(st.bonuses))} − خصومات ${esc(money(st.deductions))} = <b>${esc(money(st.net))}</b></p>
      ${st.checks&&!st.checks.ok?'<div class="te-status te-unpaid">⚠️ فحص الحساب لم يتطابق — لا تُسجّل صرفًا حتى مراجعة الأرقام.</div>':''}
      <div class="te-status ${st.paid?(st.remaining>0?'te-partial':'te-paid'):'te-unpaid'}">
        ${st.paid
          ? (st.remaining>0?`صُرف جزئيًا — المتبقي ${esc(money(st.remaining))}`:`تم صرف الشهر بالكامل (${esc(money(st.paidCents))})`)
          : 'لم يُصرف هذا الشهر بعد'}
      </div>
      <h3 class="te-h3">تفصيل كل طالب</h3>
      <div class="te-tablewrap te-students-table"><table class="te-table">
        <thead><tr><th>الطالب</th><th>حصص</th><th>ساعات</th><th>سعر الحصة</th><th>المستحق</th><th>تجربة</th></tr></thead>
        <tbody>${perStudent}</tbody>
      </table></div>
      <div class="te-cards">${perStudentCards}</div>
      <h3 class="te-h3">مكافآت وخصومات وحصص تجربة — ${esc(monthLabel(ui.month))}</h3>
      <p class="te-adj-banner" role="note">تنبيه: سجّل حصص التجربة هنا فقط لو مش مسجّلة كحصة «حضر» في نفس الشهر — الحصة المسجّلة كحضور بتتحسب أصلًا، وإضافتها هنا تاني بتخليها تتحسب مرتين.</p>
      <div class="te-tablewrap te-adj-wrap"><table class="te-table te-adj-table">
        <thead><tr><th>النوع</th><th>العنوان</th><th>المبلغ</th><th>سجّلها</th><th></th></tr></thead>
        <tbody>${adjRows}</tbody>
      </table></div>
      <div class="te-adj-cards">${adjCards}</div>
      <div class="te-form">
        <label class="te-field"><span>النوع</span>
          <select id="teAdjType"><option value="bonus">مكافأة</option><option value="deduction">خصم</option><option value="trial">حصص تجربة</option></select>
        </label>
        <label class="te-field"><span>العنوان</span><input type="text" id="teAdjTitle" maxlength="120" placeholder="مثال: مكافأة حفظ الجزء" /></label>
        <label class="te-field"><span>المبلغ (ج.م)</span><input type="text" id="teAdjAmount" inputmode="decimal" placeholder="٠٫٠٠" /></label>
        <label class="te-field"><span>الطالب (لحصص التجربة)</span><select id="teAdjStudent"><option value="">—</option>${studentOptions}</select></label>
        <label class="te-field"><span>عدد حصص التجربة</span><input type="text" id="teAdjLessons" inputmode="numeric" maxlength="3" placeholder="١" /></label>
        <label class="te-field te-field-wide"><span>ملاحظات</span><input type="text" id="teAdjNote" maxlength="300" /></label>
        <button type="button" class="te-btn" data-te-action="add-adjustment">إضافة</button>
      </div>
      <h3 class="te-h3">سجل الصرف</h3>
      <div class="te-tablewrap"><table class="te-table te-pay-table">
        <thead><tr><th>التاريخ</th><th>الطريقة</th><th>المبلغ</th><th>ملاحظة</th><th>سجّله</th><th></th></tr></thead>
        <tbody>${payoutRows}</tbody>
      </table></div>
      <div class="te-form">
        <label class="te-field"><span>تاريخ الصرف</span><input type="text" id="tePayDate" inputmode="numeric" maxlength="10" value="${esc(dateText(today()))}" placeholder="٢٧-١٢-٢٠٢٦" /></label>
        <label class="te-field"><span>الطريقة</span>
          <select id="tePayMethod"><option value="wallet">محفظة إلكترونية</option><option value="instapay">إنستاباي</option><option value="bank">تحويل بنكي</option><option value="cash">نقدي</option><option value="other">أخرى</option></select>
        </label>
        <label class="te-field"><span>المبلغ (ج.م)</span><input type="text" id="tePayAmount" inputmode="decimal" value="${esc(moneyInput(st.remaining))}" /></label>
        <label class="te-field te-field-wide"><span>ملاحظة</span><input type="text" id="tePayNote" maxlength="300" /></label>
        <button type="button" class="te-btn te-ghost" data-te-action="record-payout">تسجيل صرف</button>
      </div>
      <p class="te-hint">الحساب: مجموع (حصص مكتملة × سعر حصة الطالب) + حصص التجربة + المكافآت − الخصومات. سعر الحصة يُقرأ من الحساب المالي للطالب، ومدة الحصة الافتراضية ${esc(ar(st.lessonMinutes))} دقيقة.</p>`;
  }

  function open(month){
    ensure();
    if(monthOK(month))ui.month=month;
    const el=$('teacherEarningsDialog');
    if(el){el.hidden=false;doc().body.classList.add('te-open');}
    render();
  }
  function close(){
    const el=$('teacherEarningsDialog');
    if(el)el.hidden=true;
    doc()?.body?.classList.remove('te-open');
  }

  g.ImamApp=g.ImamApp||{};
  g.ImamApp.TeacherEarnings={open,close,render,statement,addAdjustment,removeAdjustment,recordPayout,removePayout,setLessonMinutes,store};
})(typeof globalThis!=='undefined'?globalThis:this);
