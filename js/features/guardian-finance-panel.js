'use strict';
/* أكاديمية الإمام — gp-refresh1
   لوحة الحسابات في بوابة ولي الأمر: مستحق الشهر، المدفوع، والدفع المقدم، وسجل الأشهر.
   تُقرأ من كشف الحساب الذي ينشره المحفظ فقط (guardian_finance_session_read) ولا تعدّل أي بيانات.
   توافق خلفي: الكشوف القديمة (v1 بدون حقول الدفع المقدم) تُعرض كما هي بدون أخطاء. */
(function guardianFinancePanel(g){
  const MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  const METHODS={cash:'نقدي',transfer:'تحويل بنكي',instapay:'إنستاباي',wallet:'محفظة إلكترونية',other:'أخرى',prepaid:'دفعة مقدمة'};
  const MAX=1e10;

  function esc(v){return String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
  function int(v){return Number.isSafeInteger(Number(v))&&Math.abs(Number(v))<=MAX?Number(v):null;}
  function monthOK(v){return /^20\d{2}-(0[1-9]|1[0-2])$/.test(String(v||''));}
  function monthLabel(month){
    if(!monthOK(month))return '—';
    const [y,m]=month.split('-').map(Number);
    return `${MONTHS[m-1]} ${String(y).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[Number(d)])}`;
  }
  function money(cents){
    const value=Number(cents||0)/100;
    return `${value.toLocaleString('ar-EG',{minimumFractionDigits:0,maximumFractionDigits:2})} ج.م`;
  }
  function dateLabel(value){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value||'')))return '';
    const d=new Date(`${value}T12:00:00Z`);
    if(Number.isNaN(d.getTime()))return '';
    return d.toLocaleDateString('ar-EG',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  }
  function methodLabel(key){
    const raw=String(key||'').trim();
    if(METHODS[raw])return METHODS[raw];
    return raw||'أخرى';
  }
  function validStatement(x){
    if(!x||typeof x!=='object'||x.v!==1||!monthOK(x.month))return false;
    return ['rateCents','openingCents','dueCents','paidCents','balanceCents','discountCents','additionCents'].every(k=>int(x[k])!==null);
  }
  function paymentsOf(x){
    const rows=Array.isArray(x.payments)?x.payments:[];
    return rows.filter(q=>q&&Number.isSafeInteger(Number(q.amountCents))&&Number(q.amountCents)>0)
      .map(q=>({date:/^\d{4}-\d{2}-\d{2}$/.test(String(q.date||''))?String(q.date):'',paidAt:/^\d{4}-\d{2}-\d{2}$/.test(String(q.paidAt||''))?String(q.paidAt):'',amountCents:Number(q.amountCents),method:methodLabel(q.method),voided:!!q.voided,note:String(q.note||'').slice(0,160),prepaid:!!q.prepaid}));
  }
  function prepaidCentsOf(x){
    const direct=int(x.prepaidCents);
    if(direct!==null&&direct>0)return direct;
    return paymentsOf(x).filter(q=>q.prepaid&&!q.voided).reduce((s,q)=>s+q.amountCents,0);
  }
  function historyOf(x){
    const rows=Array.isArray(x.history)?x.history:[];
    return rows.filter(r=>r&&monthOK(r.month)&&int(r.balanceCents)!==null)
      .map(r=>({month:String(r.month),dueCents:int(r.dueCents)||0,paidCents:int(r.paidCents)||0,balanceCents:int(r.balanceCents)||0,closed:!!r.closed}))
      .slice(-6);
  }
  function statusPill(x){
    return x.closed?'<span class="gpf-pill closed">شهر مغلق</span>':'<span class="gpf-pill">كشف جارٍ</span>';
  }

  function render(statement,updatedAt,target){
    const box=target||document.getElementById('portalFinanceBody');
    if(!box)return false;
    if(!validStatement(statement)){box.innerHTML='';return false;}
    const x=statement;
    const balance=int(x.balanceCents)||0;
    const prepaid=prepaidCentsOf(x);
    /* الرصيد المقدم الكلي (كل الأشهر) مقابل الجزء الذي يغطي هذا الشهر */
    const prepaidTotal=Number(x.prepaidTotalCents)||prepaid;
    const netDue=Math.max(0,balance-prepaid);
    const covered=prepaid>0&&Number(x.rateCents)>0?Math.floor(prepaid/Number(x.rateCents)):0;
    const prepaidRows=(Array.isArray(x.prepayments)?x.prepayments:[]).filter(p=>p&&Number(p.amountCents)>0).map(p=>({
      date:/^\d{4}-\d{2}-\d{2}$/.test(String(p.date||''))?String(p.date):'',
      paidAt:/^\d{4}-\d{2}-\d{2}$/.test(String(p.date||''))?String(p.date):'',
      amountCents:Number(p.amountCents),method:methodLabel(p.method),voided:!!p.voided,note:String(p.note||'').slice(0,160),prepaid:true,targetMonth:monthOK(p.targetMonth)?String(p.targetMonth):''
    }));
    const seenPay=new Set();
    const payments=[...paymentsOf(x),...prepaidRows].filter(q=>{
      const key=`${q.amountCents}|${q.paidAt||q.date}|${q.method}|${q.prepaid?1:0}`;
      if(seenPay.has(key))return false;seenPay.add(key);return true;
    }).sort((a,b)=>String(b.paidAt||b.date).localeCompare(String(a.paidAt||a.date)));
    const history=historyOf(x);

    const coveredByCredit=prepaid>=balance&&balance>0;
    const heroLabel=netDue>0?'المطلوب الآن':balance<0?'رصيد لصالح الطالب':coveredByCredit?'لا حاجة للدفع الآن':'لا يوجد مستحق';
    const heroValue=netDue>0?money(netDue):balance<0?money(-balance):money(0);
    const heroNote=netDue>0
      ? (prepaid>0?`بعد خصم رصيد مقدم ${money(prepaid)}`:'لم يُسجَّل سداد لهذا الشهر بعد')
      : balance<0?'مدفوع أكثر من المستحق — الرصيد يُرحَّل للشهر القادم'
      : coveredByCredit?`المتبقي ${money(balance)} مغطّى بالرصيد المقدم`
      : (prepaid>0?`رصيد مقدم متاح ${money(prepaid)}`:'تم سداد مستحق الشهر بالكامل');

    const sessionsWord=n=>n===1?'حصة':n===2?'حصتان':n<=10?`${n} حصص`:`${n} حصة`;
    const tiles=[
      {label:'المستحق عن الشهر',value:money(int(x.dueCents)||0),note:`${sessionsWord(Math.max(0,Number(x.billedSessions)||0))} محتسبة`},
      {label:'المدفوع',value:money(int(x.paidCents)||0),note:x.billingMode==='eight'?(x.earned===true?'دورة ٨ حصص مكتملة':'دورة ٨ حصص جارية'):'دفعات مسجلة'},
      {label:'رصيد مقدم',value:money(prepaidTotal),note:prepaidTotal>0?(prepaid>0?`منه ${money(prepaid)} لهذا الشهر`:'يُخصم من الشهر الذي يغطيه'):'لا يوجد رصيد'}
    ];

    /* رصيد مقدم لكل شهر: تجميع الدفعات المقدمة حسب الشهر الذي تغطيه، بنفس أرقام الكشف المنشور. */
    const prepaidByMonth=(()=>{
      const map=new Map();
      for(const p of prepaidRows){
        if(p.voided||p.amountCents<=0)continue;
        const key=p.targetMonth||'';
        map.set(key,(map.get(key)||0)+p.amountCents);
      }
      const rate=Number(x.rateCents)||0;
      return [...map.entries()].sort((a,b)=>String(a[0]).localeCompare(String(b[0])))
        .map(([month,amountCents])=>({month,amountCents,lessons:rate>0?Math.floor(amountCents/rate):0}));
    })();
    const prepaidMonthsBlock=prepaidByMonth.length>1?`
        <ul class="gpf-prepaid-months" aria-label="الرصيد المقدم لكل شهر">
          ${prepaidByMonth.map(r=>`<li><b>${esc(r.month?monthLabel(r.month):'غير محدد')}</b><span>${esc(money(r.amountCents))}</span><small>${r.lessons===1?'يغطي حصة واحدة':r.lessons===2?'يغطي حصتين':r.lessons>2?`يغطي ${sessionsWord(r.lessons)}`:'—'}</small></li>`).join('')}
        </ul>`:'';

    const prepaidBlock=prepaid>0?`
      <section class="gpf-prepaid" aria-label="الدفع المقدم">
        <div class="gpf-prepaid-head">
          <div><b>الدفع المقدم</b><small>مبالغ دفعتها مقدمًا، وتُخصم من مستحق الشهر الذي تغطيه.</small></div>
          <strong>${esc(money(prepaidTotal))}</strong>
        </div>
        ${covered>0?`<div class="gpf-prepaid-bar"><i style="width:${Math.max(6,Math.min(100,Math.round((prepaid/(Number(x.rateCents)*Math.max(covered,1)))*100)))}%"></i></div>
        <div class="gpf-prepaid-foot"><span>يغطي ${sessionsWord(covered)}</span><span>بعد الخصم: ${esc(money(netDue))}</span></div>`:'<div class="gpf-prepaid-foot"><span>تُخصم تلقائيًا من مستحق الشهر الذي تغطيه</span></div>'}
        ${prepaidMonthsBlock}
        <div class="gpf-prepaid-foot gpf-prepaid-rule"><span>القاعدة الحالية: كل دفعة مقدمة تُخصم من مستحق الشهر الذي تغطيه، والباقي يظل رصيدًا للأشهر القادمة.</span></div>
      </section>`:'';

    const payRows=payments.length?payments.map(q=>`
      <li class="gpf-pay ${q.voided?'voided':''}">
        <span class="gpf-pay-main"><b>${esc(money(q.amountCents))}</b>
          <small>${esc(methodLabel(q.method))}${q.voided?' · ملغاة':''}${q.prepaid?` · مقدمة${q.targetMonth?` تُخصم من ${esc(monthLabel(q.targetMonth))}`:''}`:''}</small></span>
        <span class="gpf-pay-date">${esc(dateLabel(q.paidAt||q.date)||q.date||'—')}</span>
        ${q.note?`<em class="gpf-pay-note">${esc(q.note)}</em>`:''}
      </li>`).join(''):'<li class="gpf-empty">لا توجد دفعات مسجلة لهذا الشهر.</li>';

    const historyRows=history.length?history.map(r=>{
      // نفس قاعدة العنوان: الرصيد المقدم يُسوّي الشهر الحالي، فلا يظهر «متبقي» و«لا حاجة للدفع» معًا.
      const covered=r.month===x.month&&netDue===0&&r.balanceCents>0;
      const chip=covered?'<span class="gpf-chip ok" title="مغطّى بالرصيد المقدم">مغطّى بالرصيد</span>'
        :r.balanceCents>0?'<span class="gpf-chip due">متبقي</span>'
        :'<span class="gpf-chip ok">مسدد</span>';
      const closedMark=r.closed?'<span class="gpf-hist-closed" title="شهر مغلق">مغلق</span>':'';
      return `<li class="gpf-hist-row"><b>${esc(monthLabel(r.month))}</b><span>${esc(money(r.dueCents))}</span><span>${esc(money(r.paidCents))}</span><span class="gpf-hist-state">${chip}${closedMark}</span></li>`;
    }).join(''):'';

    const breakdown=[
      `حضور ${Math.max(0,Number(x.attendance)||0)}`,
      `غياب ${Math.max(0,Number(x.absence)||0)}`,
      int(x.discountCents)?`خصم ${money(int(x.discountCents))}`:'',
      int(x.additionCents)?`إضافة ${money(int(x.additionCents))}`:'',
      int(x.openingCents)?`رصيد سابق ${money(int(x.openingCents))}`:''
    ].filter(Boolean).join(' · ');

    box.innerHTML=`
      <div class="gpf-head">
        <div><b>الحساب المالي</b><small>شهر ${esc(monthLabel(x.month))} · الجنيه المصري</small></div>
        ${statusPill(x)}
      </div>
      <div class="gpf-hero ${netDue>0?'is-due':'is-ok'}">
        <small>${esc(heroLabel)}</small>
        <strong>${esc(heroValue)}</strong>
        <span>${esc(heroNote)}</span>
      </div>
      <div class="gpf-tiles">
        ${tiles.map(t=>`<div class="gpf-tile"><small>${esc(t.label)}</small><b>${esc(t.value)}</b><em>${esc(t.note)}</em></div>`).join('')}
      </div>
      ${prepaidBlock}
      ${breakdown?`<p class="gpf-breakdown">${esc(breakdown)}</p>`:''}
      <section class="gpf-section" aria-label="سجل الدفعات">
        <h3>الدفعات</h3>
        <ul class="gpf-pay-list">${payRows}</ul>
      </section>
      ${historyRows?`<section class="gpf-section" aria-label="سجل الأشهر">
        <h3>آخر الأشهر</h3>
        <ul class="gpf-hist">
          <li class="gpf-hist-head"><span>الشهر</span><span>المستحق</span><span>المدفوع</span><span>الحالة</span></li>
          ${historyRows}
        </ul>
      </section>`:''}
      <p class="gpf-foot">آخر تحديث من المحفظ: ${esc(updatedAt||'—')} · هذه الأرقام للعرض فقط ولا يمكن تعديلها من البوابة.</p>`;
    box.hidden=false;
    const nav=document.getElementById('portalFinanceNav');if(nav)nav.hidden=false;
    return true;
  }

  g.ImamGuardianFinance={render,validStatement,money,monthLabel,version:'gp-refresh1'};
})(globalThis);
