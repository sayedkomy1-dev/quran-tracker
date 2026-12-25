'use strict';
/* أكاديمية الإمام — لوحة ولي الأمر بعد الدخول (gp-dashboard1)
   ترتيب الشاشة كما طلبه: ترحيب ← عدّاد حسنات ← بلاطات الأبناء ← تكليف اليوم
   (حفظ جديد / مراجعة قريبة / مراجعة بعيدة / سور وأجزاء) مع «استمع» و«احفظ» لكل مقدار،
   ثم تقرير الابن: الحصة السابقة، ملاحظات المحفظ من الحصة، الأخطاء، ما أُتقن وما بقي، ورسوم الأداء.
   لا رقم يُخترع هنا: كل قيمة تأتي من اللقطة المنشورة، وما لم يُسجَّل يظهر كـ«غير مسجل». */
(function guardianDashboard(g){
  const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  /* غير المسجّل (null / undefined / نص فارغ) ليس صفرًا: يرجع null ويُعرض «—». الصفر الحقيقي يبقى صفرًا. */
  const n=v=>{if(v===null||v===undefined)return null;if(typeof v==='string'&&v.trim()==='')return null;const x=Number(v);return Number.isFinite(x)?x:null;};
  function fmt(v){const x=n(v);return x===null?'—':x.toLocaleString('ar-EG');}
  function money0(){return '';}
  function pct(v){const x=n(v);return x===null?'—':`${x.toLocaleString('ar-EG',{minimumFractionDigits:0,maximumFractionDigits:1})}%`;}
  function icon(path,w=16){return `<svg class="gp-ico" viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;}
  const IC={
    spark:icon('<path d="M12 4l1.8 5.2L19 11l-5.2 1.8L12 18l-1.8-5.2L5 11l5.2-1.8z"/>'),
    book:icon('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 5.5v15"/>'),
    near:icon('<path d="M20 12a8 8 0 1 0-8 8"/><path d="M12 7v5l3 2"/>'),
    far:icon('<circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16"/>'),
    list:icon('<path d="M8 6h12M8 12h12M8 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>'),
    play:icon('<path d="M8 5.5 18 12 8 18.5z"/>'),
    memorize:icon('<path d="M12 4a3 3 0 0 1 3 3v4a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3z"/><path d="M6.5 11a5.5 5.5 0 0 0 11 0"/><path d="M12 16.5V20"/>')
  };

  function hasanatBlock(data){
    const h=data?.hasanat;
    if(!h||(!h.today&&!h.total))return `<div class="gpd-bank gpd-bank-empty"><small>بنك الحسنات</small><p>لم يُسجَّل بعد مقدار محفوظ لعدّ الحروف. سيظهر العدّاد بعد أول حصة تسميع مسجّلة.</p></div>`;
    const today=h.today||{},total=h.total||{};
    return `<div class="gpd-bank">
      <div class="gpd-bank-cell gpd-bank-today">
        <small>بنك حسناتك اليوم</small>
        <strong>${fmt(today.hasanat)}</strong>
        <span>${n(today.letters)!==null?`${fmt(today.letters)} حرفًا × ١٠`:'—'}</span>
      </div>
      <div class="gpd-bank-cell">
        <small>إجمالي الحسنات</small>
        <strong>${fmt(total.hasanat)}</strong>
        <span>${n(total.letters)!==null?`من ${fmt(total.letters)} حرفًا محفوظًا`:'—'}</span>
      </div>
      <p class="gpd-bank-note">«من قرأ حرفًا من كتاب الله فله به حسنة، والحسنة بعشر أمثالها»</p>
    </div>`;
  }

  function tilesBlock(students,activeIndex){
    if(!Array.isArray(students)||!students.length)return '';
    return `<div class="gpd-tiles" role="list">${students.map((row,i)=>{
      const snap=row.snapshot||{},name=snap.student?.name||`ابن ${i+1}`,group=snap.student?.group||'',level=snap.student?.level||'';
      return `<button type="button" class="gpd-tile ${i===activeIndex?'active':''}" role="listitem" data-gpd-student="${i}" aria-pressed="${i===activeIndex?'true':'false'}">
        <span class="gpd-tile-avatar" aria-hidden="true">${esc((name||'؟').trim().charAt(0))}</span>
        <span class="gpd-tile-copy"><b>${esc(name)}</b><small>${esc([group,level].filter(Boolean).join(' · ')||'طالب')}</small></span>
        <span class="gpd-tile-go" aria-hidden="true">${i===activeIndex?'مفتوح':'فتح'}</span>
      </button>`;}).join('')}</div>`;
  }

  function amountCard(kind,item){
    if(!item)return '';
    const labels={new:'الحفظ الجديد',near:'المراجعة القريبة',far:'المراجعة البعيدة',juz:'السور والأجزاء'};
    const icons={new:IC.book,near:IC.near,far:IC.far,juz:IC.list};
    const range=item.label||'';
    const letters=n(item.letters),hasanat=n(item.hasanat);
    const canPlay=!!(item.surah&&item.from);
    return `<article class="gpd-amount gpd-amount-${kind}">
      <div class="gpd-amount-head"><span class="gpd-amount-icon" aria-hidden="true">${icons[kind]}</span>
        <div><b>${labels[kind]}</b><small>${esc(range||'غير محدد')}</small></div></div>
      ${letters!==null?`<div class="gpd-amount-meta"><span>${fmt(letters)} حرفًا</span><span>${fmt(hasanat)} حسنة</span></div>`:''}
      ${canPlay?`<div class="gpd-amount-actions">
        <button type="button" class="gpd-btn gpd-btn-listen" data-gpd-listen="${kind}">${IC.play} استمع</button>
        <button type="button" class="gpd-btn gpd-btn-memorize" data-gpd-memorize="${kind}">${IC.memorize} احفظ</button>
      </div>`:`<p class="gpd-amount-none">لا يوجد مقدار مسجّل في هذا القسم.</p>`}
    </article>`;
  }

  function assignmentBlock(data){
    const a=data?.assignmentDetail||null;
    if(!a)return `<section class="gpd-card"><div class="gpd-card-head"><b>تكليف اليوم</b><small>لم يُنشر تكليف بعد</small></div><p class="gpd-empty">لم يسجّل المحفظ تكليفًا لهذا الطالب بعد.</p></section>`;
    const juz=(Array.isArray(a.juz)?a.juz:[]).filter(Boolean);
    const juzCard=juz.length?`<article class="gpd-amount gpd-amount-juz"><div class="gpd-amount-head"><span class="gpd-amount-icon" aria-hidden="true">${IC.list}</span><div><b>السور والأجزاء</b><small>${esc(juz.slice(0,6).join(' · '))}${juz.length>6?` و${juz.length-6} غيرها`:''}</small></div></div>${n(a.juzLetters)!==null?`<div class="gpd-amount-meta"><span>${fmt(a.juzLetters)} حرفًا</span><span>${fmt(a.juzHasanat)} حسنة</span></div>`:''}</article>`:'';
    const cards=[amountCard('new',a.new),amountCard('near',a.near),amountCard('far',a.far),juzCard].filter(Boolean).join('');
    return `<section class="gpd-card gpd-assignment">
      <div class="gpd-card-head"><div><b>تكليف اليوم</b><small>${esc(a.date&&a.date!=='—'?`من حصة ${a.date}`:'من آخر حصة مسجّلة')}</small></div></div>
      ${cards||'<p class="gpd-empty">لا يوجد تكليف مسجّل.</p>'}
    </section>`;
  }

  function sparkline(series){
    const rows=(Array.isArray(series)?series:[]).filter(x=>n(x.score)!==null).slice(-8);
    if(rows.length<2)return '';
    const w=280,h=64,pad=6,max=100;
    const step=(w-pad*2)/(rows.length-1);
    const pts=rows.map((r,i)=>[pad+i*step,h-pad-((Math.max(0,Math.min(max,n(r.score)))/max)*(h-pad*2))]);
    const d=pts.map((p,i)=>`${i?'L':'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
    const dots=pts.map(p=>`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.4" fill="currentColor"/>`).join('');
    return `<svg class="gpd-spark" viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" aria-label="درجات آخر الحصص">
      <path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${dots}</svg>`;
  }
  function bars(items){
    const rows=(Array.isArray(items)?items:[]).filter(x=>x&&x.label);
    if(!rows.length)return '';
    const max=Math.max(1,...rows.map(r=>Number(r.value)||0));
    return `<ul class="gpd-bars">${rows.map(r=>`<li><span class="gpd-bar-label">${esc(r.label)}</span><span class="gpd-bar-track"><i style="width:${Math.round((Number(r.value)||0)/max*100)}%"></i></span><b>${fmt(r.value)}</b></li>`).join('')}</ul>`;
  }

  function reportBlock(data){
    const rep=data?.report||null,vis=data?.visibility||{};
    if(!rep)return '';
    const lesson=rep.lastLesson||null,notes=String(rep.notes||'').trim();
    const mistakes=(Array.isArray(rep.mistakes)?rep.mistakes:[]).filter(x=>x&&x.label);
    const mastered=rep.mastered||null,remaining=rep.remaining||null;
    const series=Array.isArray(rep.series)?rep.series:[];
    const showNotes=vis.notes!==false,showMistakes=vis.mistakes!==false,showCharts=vis.charts!==false;
    const lessonLine=lesson?`<div class="gpd-lesson">
        <div class="gpd-lesson-head"><b>الحصة السابقة</b><small>${esc(lesson.date||'—')}</small></div>
        ${Array.isArray(lesson.items)&&lesson.items.length?`<ul class="gpd-lesson-items">${lesson.items.map(it=>`<li><span>${esc(it.label||'')}</span><b>${esc(it.text||'')}</b></li>`).join('')}</ul>`:'<p class="gpd-empty">لم تُسجَّل بنود لهذه الحصة.</p>'}
        ${lesson.attendance?`<p class="gpd-lesson-att">الحضور: <b>${esc(lesson.attendance)}</b></p>`:''}
      </div>`:'<p class="gpd-empty">لا توجد حصة سابقة مسجّلة.</p>';
    const notesLabel=String(rep.notesLabel||'ملاحظات المحفظ من الحصة');
    const notesBlock=showNotes&&notes?`<div class="gpd-notes"><b>${esc(notesLabel)}</b><p>${esc(notes)}</p>${rep.notesSource==='session-notes'?'<small>مكتوبة داخل تسجيل الحصة</small>':''}</div>`:'';
    const mistakesBlock=showMistakes?(mistakes.length?`<div class="gpd-mistakes"><b>سجل الأخطاء (${mistakes.length})</b><ul>${mistakes.slice(0,10).map(m=>`<li class="${m.resolved?'done':''}"><span>${esc(m.label)}</span><b>${esc(m.type||'')}</b>${m.resolved?'<em>تم تصحيحه</em>':'<em>يحتاج تثبيتًا</em>'}</li>`).join('')}</ul></div>`:'<div class="gpd-mistakes gpd-mistakes-norecord"><b>سجل الأخطاء</b><p class="gpd-empty">لم يُسجَّل بعد — لم يسجّل المحفظ أي خطأ في الحصص حتى الآن. غياب السجل لا يعني غياب الأخطاء.</p></div>'):'';
    const masteryBlock=(mastered||remaining)?`<div class="gpd-mastery">
        <b>ما أُتقن وما بقي</b>
        <div class="gpd-mastery-grid">
          <div><small>أُتقن</small><strong>${fmt(mastered?.ayat)}</strong><span>آية من ٦٢٣٦${mastered?.percent!=null?` · ${pct(mastered.percent)}`:''}</span></div>
          <div><small>بقي</small><strong>${fmt(remaining?.ayat)}</strong><span>آية${remaining?.percent!=null?` · ${pct(remaining.percent)}`:''}</span></div>
          <div><small>حروف محفوظة</small><strong>${fmt(mastered?.letters)}</strong><span>حرفًا</span></div>
        </div>
        <div class="gpd-mastery-track"><i style="width:${Math.max(1,Math.min(100,Number(mastered?.percent)||0))}%"></i></div>
      </div>`:'';
    const charts=(showCharts&&(series.length>1||mistakes.length))?`<div class="gpd-charts">
        ${series.length>1?`<div class="gpd-chart"><b>أداء الحصص الأخيرة</b>${sparkline(series)}<small>${esc(series.filter(x=>n(x.score)!==null).slice(-1)[0]?.date||'')}</small></div>`:''}
        ${(showMistakes&&mistakes.length)?`<div class="gpd-chart"><b>الأخطاء حسب النوع</b>${bars(Object.entries(mistakes.reduce((acc,m)=>{const k=String(m.type||'غير مصنّف');acc[k]=(acc[k]||0)+1;return acc;},{})).map(([label,value])=>({label,value})).slice(0,5))}</div>`:''}
      </div>`:'';
    return `<section class="gpd-card gpd-report">
      <div class="gpd-card-head"><div><b>تقرير ${esc(data?.student?.name||'الابن')}</b><small>كل ما يظهر هنا منشور من المحفظ، ولا يمكن تعديله من البوابة</small></div></div>
      ${lessonLine}
      ${notesBlock}
      ${masteryBlock}
      ${mistakesBlock}
      ${charts}
    </section>`;
  }

  function render(host,{data,students,activeIndex=0,onSelect}={}){
    if(!host||!data)return false;
    const guardian=String(data?.student?.guardian||'').trim();
    const name=String(data?.student?.name||'الابن').trim();
    host.innerHTML=`
      <div class="gpd-hello">
        <div><b>أهلًا بك${guardian?` يا ${esc(guardian)}`:''}</b>
          <p>هذه متابعة <strong>${esc(name)}</strong>${data?.academy?.name?` في ${esc(data.academy.name)}`:''}.</p></div>
        <span class="gpd-hello-mark" aria-hidden="true">${IC.spark}</span>
      </div>
      ${hasanatBlock(data)}
      ${tilesBlock(students,activeIndex)}
      ${assignmentBlock(data)}
      ${reportBlock(data)}`;
    host.hidden=false;
    host.querySelectorAll('[data-gpd-student]').forEach(btn=>{
      btn.addEventListener('click',()=>{const i=Number(btn.dataset.gpdStudent);if(Number.isFinite(i))onSelect?.(i);});
    });
    const openRange=(kind,mode)=>{
      const a=data?.assignmentDetail;if(!a)return;
      const item=kind==='juz'?null:a[kind];if(!item||!item.surah)return;
      try{g.ImamGuardianTahfeez?.openCorrectionRange?.({surah:item.surah,from:item.from,to:item.to,practiceMode:mode});}
      catch(err){console.warn('[guardian dashboard range]',err);}
      try{g.ImamGuardianEngagement?.log?.('guardian_amount_open',1,{kind,mode});}catch(_){}
    };
    host.querySelectorAll('[data-gpd-listen]').forEach(btn=>btn.addEventListener('click',()=>openRange(btn.dataset.gpdListen,'listen')));
    host.querySelectorAll('[data-gpd-memorize]').forEach(btn=>btn.addEventListener('click',()=>openRange(btn.dataset.gpdMemorize,'tutor')));
    return true;
  }
  function clear(host){if(host){host.innerHTML='';host.hidden=true;}}
  g.ImamGuardianDashboard={render,clear,version:'gp-dashboard1'};
})(globalThis);
