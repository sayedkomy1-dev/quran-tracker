'use strict';
/* تسوية الحساب (owner-only) — additive feature.
   تقرأ من مصدرين موجودين فقط: كشف حساب الطالب (StudentFinance.statement) وأجر
   الحصص (TeacherEarnings.statement). لا تحسب فلوسًا من عندها ولا تكتب أي بيانات.
   الهدف: يشوف المالك نفس الحصص من الناحيتين — المحصَّل من ولي الأمر وأجر الشيخ. */
(function financeReconciliationFeature(g){
  const TYPES=Object.freeze({bonus:'مكافأة',deduction:'خصم',trial:'حصص تجربة'});
  const doc=()=>g.document;
  const $=id=>doc()?.getElementById?.(id);
  const app=()=>g.ImamApp?.State||{};
  const students=()=>Array.isArray(app().students)?app().students:[];
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pad=n=>String(n).padStart(2,'0');
  const AR='٠١٢٣٤٥٦٧٨٩';
  const ar=n=>String(n??'').replace(/[0-9]/g,d=>AR[Number(d)]);
  const monthNow=()=>{const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}`;};
  const monthOK=v=>/^20\d{2}-(0[1-9]|1[0-2])$/.test(String(v||''));
  const money=cents=>{
    const value=(Number(cents||0)/100).toLocaleString('ar-EG',{minimumFractionDigits:2,maximumFractionDigits:2});
    return `${String(value).replace(/^\u061C?-/,'−')} ج.م`;
  };
  const num=n=>Number(n||0).toLocaleString('ar-EG');
  const monthLabel=v=>{const m=/^(20\d{2})-(0[1-9]|1[0-2])$/.exec(String(v||''));if(!m)return String(v||'');try{return new Date(Number(m[1]),Number(m[2])-1,1).toLocaleDateString('ar-EG',{month:'long',year:'numeric'});}catch(_){return String(v);}};
  const studentName=st=>String(st?.name||st?.studentName||'طالب').slice(0,80);

  const ui={month:monthNow()};

  /* مكان هامش الأكاديمية: جاهز ومطفي. صفر افتراضيًا ولا يدخل في أي حساب. */
  function marginPct(){
    try{ return Math.max(0,Math.min(100,Number(g.ImamApp?.app?.()?.settings?.academyMarginPct)||0)); }catch(_){ return 0; }
  }

  function monthOptions(){
    const set=new Set();
    const now=new Date();
    for(let i=0;i<24;i++){const d=new Date(now.getFullYear(),now.getMonth()-i,1);set.add(`${d.getFullYear()}-${pad(d.getMonth()+1)}`);}
    if(monthOK(ui.month))set.add(ui.month);
    return [...set].sort().reverse();
  }

  /* ---------- data (قراءة فقط من الميزتين القائمتين) ---------- */
  function rows(month){
    const earnings=g.ImamApp?.TeacherEarnings?.statement?.(month)||null;
    const finance=g.ImamApp?.StudentFinance;
    const byId=new Map();
    for(const st of students())byId.set(String(st?.id),st);
    const payById=new Map();
    if(earnings)for(const r of earnings.rows)payById.set(String(r.id),r);
    const ids=new Set([...payById.keys(),...byId.keys()]);
    const out=[];
    for(const id of ids){
      const st=byId.get(id)||null;
      const pay=payById.get(id)||null;
      let fin=null;
      try{fin=finance?.statement?finance.statement(id,month):null;}catch(_){fin=null;}
      const lessons=pay?pay.lessons:0;
      const teacherPay=pay?pay.earned:0;
      const trialLessons=pay?pay.trialLessons:0;
      const trialPay=pay?pay.trialEarned:0;
      const billed=fin?Number(fin.dueCents)||0:0;
      const collected=fin?Number(fin.paidCents)||0:0;
      const remaining=fin?Number(fin.balanceCents)||0:0;
      const prepaid=fin?Number(fin.prepaidCents)||0:0;
      if(!lessons&&!trialLessons&&!billed&&!collected&&!remaining&&!prepaid)continue;
      out.push({id,name:studentName(st),lessons,teacherPay,trialLessons,trialPay,
        rate:pay?pay.rate:(fin?Number(fin.rateCents)||0:0),
        billed,collected,remaining,prepaid,netDue:fin?Number(fin.netDueCents)||0:null,
        hasFinance:!!fin,missingRate:pay?!!pay.missingRate:false});
    }
    /* نفس ترتيب شاشة مستحقات الشيخ (أجر أعلى أولًا) عشان الصفوف تتقابل واحد بواحد. */
    out.sort((a,b)=>b.teacherPay-a.teacherPay||a.name.localeCompare(b.name,'ar'));
    const total=k=>out.reduce((n,r)=>n+(Number(r[k])||0),0);
    const totals={lessons:total('lessons'),teacherPay:total('teacherPay'),trialPay:total('trialPay'),
      billed:total('billed'),collected:total('collected'),remaining:total('remaining'),prepaid:total('prepaid')};
    /* فحص داخلي: كل رقم هنا لازم يساوي مجموع صفوفه، والمتبقي = المستحق − المحصّل (لو الكشف متاح). */
    const rowsSum=k=>out.reduce((n,r)=>n+(Number(r[k])||0),0);
    const checks={rowsMatch:['teacherPay','billed','collected'].every(k=>rowsSum(k)===totals[k])};
    const withFinance=out.filter(r=>r.hasFinance);
    checks.remaining=withFinance.every(r=>r.remaining===r.billed-r.collected);
    checks.ok=checks.rowsMatch&&checks.remaining;
    if(!checks.ok)console.warn('[reconciliation] فحص التسوية فشل',checks,totals);
    return {month,rows:out,totals,checks,
      earningsNet:earnings?earnings.net:0,earningsBonuses:earnings?earnings.bonuses:0,
      earningsDeductions:earnings?earnings.deductions:0,earningsTrial:earnings?earnings.trialTotal:0,
      teacherTotal:totals.teacherPay+totals.trialPay,
      gap:totals.collected-(totals.teacherPay+totals.trialPay)};
  }

  function ensure(){
    if($('financeReconciliationDialog'))return;
    const el=doc().createElement('div');
    el.id='financeReconciliationDialog';
    el.className='fr-overlay';
    el.dir='rtl';
    el.hidden=true;
    el.innerHTML=`<section class="fr-card" role="dialog" aria-modal="true" aria-labelledby="frHeading">
      <header class="fr-top">
        <div>
          <h2 id="frHeading">🧾 تسوية الحساب</h2>
          <p class="fr-sub">نفس الحصص من الناحيتين: المحصَّل من ولي الأمر، وأجر الشيخ المستحق. قراءة فقط — لا تعدّل أي حساب.</p>
        </div>
        <button type="button" class="fr-close" id="frClose" aria-label="إغلاق">✕</button>
      </header>
      <div class="fr-toolbar">
        <label class="fr-field"><span>الشهر</span><select id="frMonth"></select></label>
      </div>
      <div id="frBody" class="fr-body"></div>
    </section>`;
    doc().body.append(el);
    el.addEventListener('click',e=>{if(e.target===el)close();});
    $('frClose').addEventListener('click',close);
    $('frMonth').addEventListener('change',e=>{const v=String(e.target.value||'');if(monthOK(v)){ui.month=v;render();}});
  }

  function card(label,value,note){
    return `<div class="fr-stat"><span>${esc(label)}</span><b>${esc(value)}</b>${note?`<i>${esc(note)}</i>`:''}</div>`;
  }

  function render(){
    ensure();
    const data=rows(ui.month);
    const monthInput=$('frMonth');
    if(monthInput){
      const opts=monthOptions();
      const sig=opts.join('|');
      if(monthInput.dataset.sig!==sig){
        monthInput.innerHTML=opts.map(m=>`<option value="${esc(m)}">${esc(monthLabel(m))}</option>`).join('');
        monthInput.dataset.sig=sig;
      }
      if(monthInput.value!==ui.month)monthInput.value=ui.month;
    }
    const body=$('frBody');
    if(!body)return;
    const t=data.totals;
    const gapTone=data.gap<0?'fr-neg':'fr-pos';

    const tableRows=data.rows.length?data.rows.map(r=>`<tr>
        <td>${esc(r.name)}${r.missingRate?' <span class="fr-warn">سعر غير محدد</span>':''}</td>
        <td>${esc(num(r.lessons))}</td>
        <td>${esc(money(r.teacherPay))}${r.trialLessons?`<br><small>+ تجربة ${esc(num(r.trialLessons))} (${esc(money(r.trialPay))})</small>`:''}</td>
        <td>${r.hasFinance?esc(money(r.billed)):'<span class="fr-muted">—</span>'}</td>
        <td>${r.hasFinance?esc(money(r.collected)):'<span class="fr-muted">—</span>'}</td>
        <td>${r.hasFinance?esc(money(r.remaining)):'<span class="fr-muted">—</span>'}</td>
        <td>${r.prepaid?esc(money(r.prepaid)):'<span class="fr-muted">—</span>'}</td>
      </tr>`).join(''):'<tr><td colspan="7" class="fr-empty">لا توجد بيانات لهذا الشهر</td></tr>';

    const cards=data.rows.length?data.rows.map(r=>`<article class="fr-scard">
        <div class="fr-scard-head"><b>${esc(r.name)}</b><span>${esc(money(r.teacherPay))}</span></div>
        <div class="fr-scard-meta">
          <span>${esc(num(r.lessons))} حصة</span>
          <span>مستحق ولي الأمر: ${r.hasFinance?esc(money(r.billed)):'—'}</span>
          <span>محصَّل: ${r.hasFinance?esc(money(r.collected)):'—'}</span>
          <span>متبقي: ${r.hasFinance?esc(money(r.remaining)):'—'}</span>
        </div>
      </article>`).join(''):'<div class="fr-empty">لا توجد بيانات لهذا الشهر</div>';

    body.innerHTML=`
      <div class="fr-stats">
        ${card('أجر الشيخ عن الحصص',money(t.teacherPay),`${num(t.lessons)} حصة مكتملة`)}
        ${card('المحصَّل من أولياء الأمور',money(t.collected),'دفعات مسجلة في كشوف الشهر')}
        ${card('إجمالي المستحق على أولياء الأمور',money(t.billed),'مستحق الشهر من كشوف الطلاب')}
        ${card('المتبقي عند أولياء الأمور',money(t.remaining),'لم يُسدد بعد')}
        ${card('رصيد مقدم',money(t.prepaid),'يُخصم من مستحق الشهر الذي يغطيه')}
        ${card('الفرق (محصَّل − إجمالي أجر الشيخ)',money(data.gap),data.gap<0?'الشيخ مستحق أكثر مما حُصّل':'المحصَّل يغطي أجر الشيخ')}
      </div>
      <p class="fr-eq">المعادلة: أجر الشيخ ${esc(money(t.teacherPay))} + حصص تجربة ${esc(money(t.trialPay))} = ${esc(money(t.teacherPay+t.trialPay))} · المحصَّل ${esc(money(t.collected))} · المتبقي ${esc(money(t.remaining))} · إجمالي أجر الشيخ ${esc(money(data.teacherTotal))} · الفرق <b class="${gapTone}">${esc(money(data.gap))}</b></p>
      ${data.checks&&!data.checks.ok?'<div class="fr-banner fr-bad">⚠️ فحص التسوية لم يتطابق — راجع الأرقام قبل أي قرار.</div>':''}
      <h3 class="fr-h3">تفصيل لكل طالب — ${esc(monthLabel(ui.month))}</h3>
      <div class="fr-tablewrap fr-table-desktop"><table class="fr-table">
        <thead><tr><th>الطالب</th><th>حصص</th><th>أجر الشيخ</th><th>مستحق الشهر</th><th>المحصَّل</th><th>المتبقي</th><th>رصيد مقدم</th></tr></thead>
        <tbody>${tableRows}</tbody>
      </table></div>
      <div class="fr-cards">${cards}</div>
      <p class="fr-hint fr-margin">هامش الأكاديمية: ${marginPct()>0?esc(`${marginPct()}%`):'معطّل (٠٪) — سعر واحد لولي الأمر وللشيخ'}</p>
      <p class="fr-hint">القراءة من نفس مصدر الحقيقة: أجر الشيخ من كشف مستحقات الشيخ (حصص مكتملة × سعر حصة الطالب)، والمبالغ من كشف حساب الطالب المنشور لولي الأمر. القاعدة الحالية: الرصيد المقدم يُخصم من مستحق الشهر الذي يغطيه. هذه الشاشة لا تسجّل صرفًا ولا تعدّل أي دفعة.</p>`;
  }

  function open(month){
    ensure();
    if(monthOK(month))ui.month=month;
    const el=$('financeReconciliationDialog');
    if(el){el.hidden=false;doc().body.classList.add('fr-open');}
    render();
  }
  function close(){
    const el=$('financeReconciliationDialog');
    if(el)el.hidden=true;
    doc()?.body?.classList.remove('fr-open');
  }

  g.ImamApp=g.ImamApp||{};
  g.ImamApp.FinanceReconciliation={open,close,render,rows,monthLabel};
})(typeof globalThis!=='undefined'?globalThis:this);
