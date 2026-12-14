'use strict';
/* الفرز التربوي — ped1
   سبعة أسئلة قصيرة يرسم بها المحفظ صورة تلميذه: كيف يلتقط، وأين يتعثر، وما الطريقة
   التي تناسبه. النتيجة مسار مقترح وملاحظات مرجّحة، ولا تُنفَّذ من تلقاء نفسها:
   حكم المحفظ فوقها دائمًا، ويُحفظ الحكمان معًا ليُراجَعا لاحقًا.
   تُحفظ على كائن الطالب نفسه (st.pedagogical) بلا تغيير في المخطط. */
(function pedagogicalScreening(g){
  const doc=g.document,$=id=>doc.getElementById(id);
  const esc=v=>g.ImamApp?.Utils?.escapeHtml?g.ImamApp.Utils.escapeHtml(v??''):String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

  const QUESTIONS=[
    {id:'q1_modality',n:1,text:'كيف يلتقط الآية الجديدة أسرع أثناء الحلقة؟',options:[
      {id:'q1_auditory',label:'يردد خلف الشيخ بالسمع والنغمة فورًا',style:'سمعي'},
      {id:'q1_visual',label:'يحتاج إلى رؤية الكلمة ومكانها في السطر',style:'بصري'},
      {id:'q1_kinesthetic',label:'يتفاعل مع العد بالإصبع والإشارة والتسميع التفاعلي',style:'حركي'}]},
    {id:'q2_pronunciation',n:2,text:'ما مستوى نطق الحروف والمخارج عند القراءة أو الترديد؟',options:[
      {id:'q2_clear',label:'ينطق المخارج بوضوح',challenge:'balanced'},
      {id:'q2_mild_swap',label:'يخلط أحيانًا بين الحروف المتقاربة وبين المفخم والمرقق',challenge:'pronunciation_makharij',weight:2},
      {id:'q2_severe',label:'إبدال متكرر للحروف أو لثغة تحتاج تلقينًا مشافهًا',challenge:'pronunciation_makharij',weight:4}]},
    {id:'q3_attention',n:3,text:'كيف تجلسه وتركيزه في الحلقة؟',options:[
      {id:'q3_focused',label:'يحافظ على تركيزه ويتابع موضع الآية بهدوء',challenge:'balanced'},
      {id:'q3_short',label:'يركز في أول خمس دقائق ثم يفقد موضع الآية',challenge:'attention_hyperactivity',weight:3},
      {id:'q3_hyper',label:'كثير الحركة والتململ ويملّ سريعًا',challenge:'attention_hyperactivity',weight:4}]},
    {id:'q4_memory',n:4,text:'ماذا يحدث حين ينتقل من الآية الأولى إلى التي تليها؟',options:[
      {id:'q4_solid',label:'يثبت الأولى ويربطها بالثانية بسهولة',challenge:'balanced'},
      {id:'q4_forgets',label:'ينسى الأولى فور الانتقال إلى الثانية',challenge:'slow_memorization',weight:4},
      {id:'q4_mixes',label:'يخلط نهايات الآيات والمتشابهات عند الوصل',challenge:'slow_memorization',weight:3}]},
    {id:'q5_reading',n:5,text:'ما مستواه عند قراءة كلمة مشكّلة من المصحف مباشرة؟',options:[
      {id:'q5_fluent',label:'يقرأ الكلمات المشكّلة بطلاقة',challenge:'balanced'},
      {id:'q5_stumbles',label:'يتعثر في السكون والتنوين والشدة والمدود',challenge:'weak_reading_foundation',weight:3},
      {id:'q5_letters',label:'لم يتقن الحركات القصيرة ويعتمد على السماع وحده',challenge:'weak_reading_foundation',weight:4}]},
    {id:'q6_confidence',n:6,text:'كيف يتصرف إذا توقف أو أخطأ في كلمة أثناء التسميع؟',options:[
      {id:'q6_confident',label:'يحاول أن يسترجع الآية بهدوء وثقة',challenge:'balanced'},
      {id:'q6_waits',label:'يتردد كثيرًا وينتظر أول حرف من المحفظ',challenge:'slow_memorization',weight:2},
      {id:'q6_anxious',label:'يرتبك ويحتاج تشجيعًا مستمرًا وجرعات صغيرة',challenge:'attention_hyperactivity',weight:2}]},
    {id:'q7_tajweed',n:7,text:'ما الطريقة التي يستجيب لها عند تعليمه حكمًا تجويديًا؟',options:[
      {id:'q7_echo',label:'محاكاة نبرة صوت الشيخ مباشرة',style:'سمعي'},
      {id:'q7_color',label:'رؤية الحرف ملونًا في المصحف والسبورة',style:'بصري'},
      {id:'q7_hand',label:'حركة اليد والعد بالأصابع والقصة المحسوسة',style:'حركي'}]}
  ];

  const CHALLENGES={
    pronunciation_makharij:{label:'مخارج الحروف والنطق',plan:'تلقين مشافه بصري، وتقطيع الكلمة الطويلة إلى مقاطع صوتية، وتدريب ثلاثة دقائق على مخرج الحرف قبل الحصة.'},
    attention_hyperactivity:{label:'التركيز والانتباه',plan:'تقسيم الحصة إلى فقرات من خمس دقائق، وتسميع متناوب، وإعطاؤه مهمة قيادية صغيرة بين الفقرات.'},
    slow_memorization:{label:'سرعة التثبيت',plan:'الربط التراكمي آية بآية، وتقليل المقدار مع زيادة الاستماع للمقرئ المعلم قبل الحصة.'},
    weak_reading_foundation:{label:'التأسيس القرائي',plan:'التدرج في التأسيس قبل التحفيظ: الحروف ثم الحركات ثم المدود ثم السكون والتنوين والشدة.'}
  };
  const TRACKS=['تلقين سمعي','تأسيس قرائي','تحفيظ بجرعات صغيرة'];
  const LADDER=['الحروف الهجائية وأشكالها في الكلمة','الحركات القصيرة: الفتح والكسر والضم','المدود الطبيعية: الألف والواو والياء','السكون والتصادم الصوتي','التنوين بالفتح والكسر والضم','الشدة: الحرف المضعف ساكن ثم متحرك'];
  const KIDS_TAJWEED=['النون والميم المشددتان: مقدار الغنة','القلقلة في قطب جد','المدود القرآنية','أحكام النون الساكنة والتنوين بالمحاكاة السمعية'];

  const KEY='pedagogical';
  const students=()=>{const v=g.ImamApp?.State?.students;return Array.isArray(v)?v:[];};
  const studentById=id=>students().find(s=>String(s?.id)===String(id))||null;
  function currentStudentId(){
    const a=String(g.ImamApp?.State?.curStId||'');if(a)return a;
    try{return String(typeof curStId!=='undefined'?curStId:'');}catch(_){return '';}
  }
  function evaluate(answers){
    const styles={سمعي:0,بصري:0,حركي:0};
    const challenges={pronunciation_makharij:0,attention_hyperactivity:0,slow_memorization:0,weak_reading_foundation:0};
    QUESTIONS.forEach(q=>{
      const chosen=answers&&answers[q.id];
      const opt=q.options.find(o=>o.id===chosen);
      if(!opt)return;
      if(opt.style)styles[opt.style]=(styles[opt.style]||0)+3;
      if(opt.challenge&&challenges[opt.challenge]!==undefined)challenges[opt.challenge]+=(opt.weight||2);
    });
    const learningStyle=Object.keys(styles).sort((a,b)=>styles[b]-styles[a])[0]||'سمعي';
    const top=Object.keys(challenges).sort((a,b)=>challenges[b]-challenges[a])[0];
    const primaryChallengeKey=challenges[top]>=2?top:'balanced';
    let suggestedTrack='تلقين سمعي';
    if(primaryChallengeKey==='weak_reading_foundation')suggestedTrack='تأسيس قرائي';
    else if(primaryChallengeKey==='attention_hyperactivity'||primaryChallengeKey==='slow_memorization')suggestedTrack='تحفيظ بجرعات صغيرة';
    const flags=Object.keys(challenges).filter(k=>challenges[k]>0).map(k=>({key:k,label:CHALLENGES[k].label,weight:challenges[k]})).sort((a,b)=>b.weight-a.weight);
    return {v:1,answers:{...answers},learningStyle,primaryChallengeKey,suggestedTrack,weights:challenges,flags,
      teacherRecommendation:CHALLENGES[primaryChallengeKey]?CHALLENGES[primaryChallengeKey].plan:'الجمع بين التلقين السمعي المتقن والمراجعة التراكمية.'};
  }
  function profileOf(st){
    const p=st&&st[KEY];
    if(!p||typeof p!=='object'||p.v!==1||!Array.isArray(p.flags))return null;
    return p;
  }
  function effectiveTrack(p){return p&&p.override&&p.override.track?p.override.track:p?.suggestedTrack||'';}
  function persist(st,next){
    if(!st)return false;
    st[KEY]=next;st.updatedAt=new Date().toISOString();
    try{g.save?.();}catch(err){console.warn('[pedagogical save]',err);}
    try{renderCard();}catch(_){}
    return true;
  }

  /* ── البطاقة داخل ملف الطالب ── */
  function ensureCard(){
    if($('pedagogicalCard'))return $('pedagogicalCard');
    const anchor=$('goalPlanningCard')||$('profStop')||$('profTrack')||$('profHist');
    if(!anchor||!anchor.parentNode)return null;
    const card=doc.createElement('div');
    card.id='pedagogicalCard';card.className='card ped-card';
    anchor.parentNode.insertBefore(card,anchor);
    return card;
  }
  function style(){
    if($('ped-style'))return;
    const s=doc.createElement('style');s.id='ped-style';
    s.textContent=`
.ped-card{padding:14px 16px}
.ped-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
.ped-head b{font-size:1rem}
.ped-sub{color:#6b7f74;font-size:.85rem;margin:4px 0 10px}
.ped-track{display:inline-flex;align-items:center;gap:8px;background:#eafaf0;border:1px solid #bfe6cd;color:#0f3a29;border-radius:999px;padding:8px 14px;font-weight:800}
.ped-flag{display:flex;align-items:center;justify-content:space-between;gap:10px;border-top:1px dashed #e2d7c2;padding:8px 0;font-size:.9rem}
.ped-flag small{color:#6b7f74}
.ped-plan{background:#fbf7ee;border:1px solid #eee4d2;border-radius:14px;padding:10px 12px;font-size:.9rem;margin-top:8px}
.ped-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
.ped-btn{border:1px solid #cfd8d2;background:#fff;border-radius:12px;padding:9px 14px;font:inherit;font-weight:700;cursor:pointer}
.ped-btn.primary{background:#0f3a29;color:#fff;border-color:#0f3a29}
.ped-note{color:#6b7f74;font-size:.8rem;margin-top:8px}
.ped-sheet{position:fixed;inset:0;z-index:10070;display:flex;align-items:flex-end;background:rgba(18,58,43,.45)}
.ped-box{background:#fffdf8;width:100%;max-height:92vh;overflow:auto;border-radius:22px 22px 0 0;padding:18px 16px 26px}
.ped-box h3{margin:0 0 4px;font-size:1.1rem}
.ped-q{border-top:1px solid #eee4d2;padding:12px 0}
.ped-q b{display:block;font-size:.95rem;margin-bottom:8px}
.ped-opt{display:block;width:100%;text-align:start;border:1px solid #e2d7c2;background:#fff;border-radius:14px;padding:11px 12px;margin-bottom:8px;font:inherit;cursor:pointer}
.ped-opt[aria-pressed="true"]{border-color:#0f3a29;background:#eafaf0;font-weight:700}
.ped-result{background:#f2fbf6;border:1px solid #bfe6cd;border-radius:16px;padding:12px 14px;margin:12px 0}
.ped-ovr{display:flex;flex-direction:column;gap:8px;margin-top:10px}
.ped-ovr select,.ped-ovr textarea{font:inherit;border:1px solid #cfd8d2;border-radius:12px;padding:9px 10px;background:#fff}
@media (prefers-reduced-motion: no-preference){.ped-sheet{animation:pedIn .18s ease both}.ped-box{animation:pedUp .22s ease both}}
@keyframes pedIn{from{opacity:0}to{opacity:1}}
@keyframes pedUp{from{transform:translateY(18px)}to{transform:none}}
`;
    doc.head.appendChild(s);
  }

  function renderCard(studentId){
    const card=ensureCard();if(!card)return;
    style();
    const id=studentId||currentStudentId();
    const st=studentById(id);
    if(!st){card.innerHTML='';card.hidden=true;return;}
    card.hidden=false;
    const p=profileOf(st);
    if(!p){
      card.innerHTML=`<div class="ped-head"><b>🧭 الفرز التربوي</b></div>
        <p class="ped-sub">سبعة أسئلة قصيرة ترسم صورة ${esc(st.name||'الطالب')}: كيف يلتقط، وأين يتعثر، وما الطريقة التي تناسبه.</p>
        <div class="ped-actions"><button type="button" class="ped-btn primary" data-ped-open>ابدأ الفرز</button></div>`;
    }else{
      const track=effectiveTrack(p);
      const overridden=!!(p.override&&p.override.track);
      const flags=p.flags.filter(f=>f.weight>0);
      const ladder=(p.primaryChallengeKey==='weak_reading_foundation'||track==='تأسيس قرائي')
        ? `<div class="ped-plan"><b>سلّم التأسيس المقترح</b><br>${LADDER.map(x=>'• '+esc(x)).join('<br>')}</div>`:'';
      const why=(p.override&&p.override.note)?`<p class="ped-note">سبب حكمك: ${esc(p.override.note)}</p>`:'';
      card.innerHTML=`<div class="ped-head"><b>🧭 الفرز التربوي</b><small>${esc((p.updatedAt||'').slice(0,10))}</small></div>
        <div class="ped-track">${esc(track)}</div>
        ${overridden?`<p class="ped-note">حكم المحفظ. أداة الفرز اقترحت: ${esc(p.suggestedTrack)}</p>${why}`:''}
        <p class="ped-sub">أسرع ما يلتقط به: ${esc(p.learningStyle)}</p>
        ${flags.length?flags.map(f=>`<div class="ped-flag"><span>${esc(f.label)}</span><small>وزن ${esc(f.weight)}</small></div>`).join(''):'<div class="ped-flag"><span>لا ملاحظة تحتاج تدخلًا</span><small>متوازن</small></div>'}
        <div class="ped-plan">${overridden?'<b>خطة الأداة للطالب:</b> ':''}${esc(p.teacherRecommendation||'')}</div>
        ${ladder}
        <div class="ped-actions">
          <button type="button" class="ped-btn" data-ped-open>إعادة الفرز</button>
          <button type="button" class="ped-btn" data-ped-override>حكم المحفظ</button>
          ${overridden?'<button type="button" class="ped-btn" data-ped-clear>العودة إلى اقتراح الأداة</button>':''}
        </div>`;
    }
    card.querySelectorAll('[data-ped-open]').forEach(b=>b.addEventListener('click',()=>openSheet(id)));
    card.querySelectorAll('[data-ped-override]').forEach(b=>b.addEventListener('click',()=>openOverride(id)));
    card.querySelectorAll('[data-ped-clear]').forEach(b=>b.addEventListener('click',()=>{
      const cur=profileOf(studentById(id));if(!cur)return;
      const next={...cur};delete next.override;persist(studentById(id),next);
      try{g.toast?.('عدنا إلى اقتراح الأداة','success');}catch(_){}
    }));
  }

  function sheet(html,onMount){
    const el=doc.createElement('div');
    el.className='ped-sheet';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
    el.innerHTML=`<div class="ped-box">${html}</div>`;
    doc.body.appendChild(el);
    const close=()=>{try{el.remove();}catch(_){}};
    el.addEventListener('click',e=>{if(e.target===el)close();});
    el.querySelectorAll('[data-ped-close]').forEach(b=>b.addEventListener('click',close));
    onMount&&onMount(el,close);
    return {el,close};
  }

  function openSheet(studentId){
    const st=studentById(studentId);if(!st)return;
    const answers={};
    const qs=QUESTIONS.map(q=>`<div class="ped-q"><b>${q.n}. ${esc(q.text)}</b>
      ${q.options.map(o=>`<button type="button" class="ped-opt" data-q="${q.id}" data-o="${o.id}" aria-pressed="false">${esc(o.label)}</button>`).join('')}</div>`).join('');
    sheet(`<h3>الفرز التربوي — ${esc(st.name||'')}</h3>
      <p class="ped-sub">اختر أقرب وصف لما تراه في الحلقة. لا يوجد جواب صحيح أو خاطئ.</p>
      ${qs}
      <div class="ped-actions">
        <button type="button" class="ped-btn primary" data-ped-calc disabled>احسب النتيجة</button>
        <button type="button" class="ped-btn" data-ped-close>إلغاء</button>
      </div>
      <p class="ped-note">النتيجة اقتراح، وحكمك أنت فوقها.</p>`,(el,close)=>{
      const calc=el.querySelector('[data-ped-calc]');
      const paint=()=>{calc.disabled=Object.keys(answers).length<QUESTIONS.length;};
      el.querySelectorAll('.ped-opt').forEach(btn=>btn.addEventListener('click',()=>{
        const q=btn.dataset.q;
        answers[q]=btn.dataset.o;
        el.querySelectorAll(`.ped-opt[data-q="${q}"]`).forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
        paint();
      }));
      calc.addEventListener('click',()=>{
        const result=evaluate(answers);
        result.updatedAt=new Date().toISOString().slice(0,19);
        persist(st,result);close();
        try{g.toast?.(`المسار المقترح: ${result.suggestedTrack}`,'success');}catch(_){}
      });
      paint();
    });
  }

  function openOverride(studentId){
    const st=studentById(studentId);const p=profileOf(st);if(!st||!p)return;
    const current=(p.override&&p.override.track)||p.suggestedTrack;
    sheet(`<h3>حكم المحفظ — ${esc(st.name||'')}</h3>
      <p class="ped-sub">الأداة اقترحت «${esc(p.suggestedTrack)}». اختر ما تراه أنت، واكتب سببه إن أردت.</p>
      <div class="ped-ovr">
        <select data-ped-track>${TRACKS.map(t=>`<option value="${esc(t)}" ${t===current?'selected':''}>${esc(t)}</option>`).join('')}</select>
        <textarea data-ped-why rows="3" placeholder="سبب الحكم (اختياري)">${esc(p.override?.note||'')}</textarea>
        <div class="ped-actions">
          <button type="button" class="ped-btn primary" data-ped-save>اعتمد حكمي</button>
          <button type="button" class="ped-btn" data-ped-close>إلغاء</button>
        </div>
      </div>`,(el,close)=>{
      el.querySelector('[data-ped-save]').addEventListener('click',()=>{
        const track=el.querySelector('[data-ped-track]').value;
        const note=String(el.querySelector('[data-ped-why]').value||'').slice(0,300);
        const next={...p,override:{track,note,at:new Date().toISOString().slice(0,19)}};
        persist(st,next);close();
        try{g.toast?.('حُفظ حكمك','success');}catch(_){}
      });
    });
  }

  function boot(){
    if(doc.documentElement.dataset.portal!=='1'&&!$('profStop')&&!$('goalPlanningCard'))return;
    style();
    const tryRender=()=>{try{renderCard();}catch(err){console.warn('[pedagogical]',err);}};
    tryRender();
    g.setInterval(tryRender,800);
    doc.addEventListener('click',e=>{
      const b=e.target?.closest?.('[data-student-open],[data-st-open]');
      if(b)g.setTimeout(tryRender,400);
    },true);
  }
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
  g.ImamPedagogicalScreening={QUESTIONS,TRACKS,CHALLENGES,evaluate,open:openSheet,override:openOverride,render:renderCard,version:'ped2'};
})(globalThis);
