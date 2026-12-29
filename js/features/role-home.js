"use strict";
/* Role-focused quick actions; server access remains enforced by existing RPCs. */
(function(g){
  const $=id=>g.document?.getElementById?.(id);
  let lastRole='',checking=false;
  // Each workspace owns its actions; shared shortcuts in the old home are hidden visually, not deleted.
  const actions={
    owner:[['🛡️','لوحة الإشراف','متابعة التفويض والتقييمات','supervision'],['📊','تحليلات الأكاديمية','المحفظون والمجموعات والطلاب','academy-analytics'],['💰','مستحقات المعلمين','كشف شهري ومكافآت وخصومات وسجل صرف','earnings'],['🧾','تسوية الحساب','المحصَّل من ولي الأمر مقابل أجر الشيخ','reconcile'],['🌍','الأكاديميات','مساحات العمل والعضويات','academy'],['👥','طلابي المحليون','الملفات المسجلة على هذا الجهاز','students'],['🎓','الاختبارات والإجازات','اختبارات الطلاب والإجازات والتواصل','academic-exams'],['🏫','إدارة الحلقات','التسميع الجماعي والحضور والجداول','circle-manager'],['📊','التقارير','تقارير العمل المحلي','reports'],['🧭','الملف التربوي','مهارات الطلاب والتحليل والمسابقات','learning-hub'],['💬','صندوق الرسائل','رسائل أولياء الأمور','inbox'],['⚙️','الإعدادات','المظهر والحماية والمزامنة','settings'],['📿','ضيوف التحفيظ','إحصاءات الحسابات المرتبطة','guests']],
    supervisor:[['📊','تحليلات نطاق الإشراف','المحفظون المصرح لك بمتابعتهم','academy-analytics'],['🎓','الاختبارات والإجازات','اختبارات الطلاب والإجازات والتواصل','academic-exams'],['🏫','إدارة الحلقات','الحضور والجداول والتسميع','circle-manager'],['⚙️','إعدادات الحساب','المظهر وتفضيلات العمل','settings'],['📗','المصحف','مصحف المدينة عالي الدقة','mushaf'],['📊','تقارير حلقتي','تقاريرك التعليمية المحلية','reports']],
    teacher:[['🎙️','التسميع المنزلي','استلام تسجيلات الطلاب والتعليقات الزمنية','home-recitation'],['💰','مستحقاتي','أجر الحصص والكشف الشهري وسجل الصرف','earnings'],['👥','طلابي','الملفات والتقدم','students'],['🧠','مراجعة اليوم','الأخطاء والمراجعة الذكية','followup'],['🧭','الملف التربوي','مهارات الطلاب والتحليل والمسابقات','learning-hub'],['🎓','الاختبارات والإجازات','اختبارات الطلاب والإجازات والتواصل','academic-exams'],['🏫','إدارة الحلقات','التسميع الجماعي والحضور والانضباط','circle-manager'],['✅','الحضور','تسجيل حضور طلاب الحلقة','checkin'],['💬','رسائل الأهالي','الوارد والردود','inbox'],['➕','طالب جديد','إضافة طالب للحلقة','add-student'],['📗','المصحف','مصحف المدينة عالي الدقة','mushaf']]
  };
  let authorizedRole='teacher', workspaceChoice='';
  function switchRole(target){
    if(target==='teacher'&&(authorizedRole==='owner'||authorizedRole==='supervisor')){workspaceChoice='teacher';paint('teacher');return;}
    if(target===authorizedRole){workspaceChoice=authorizedRole;paint(authorizedRole);}
  }
  function trigger(code){
    if(code==='supervision')return g.ImamApp?.Supervision?.open?.();
    if(code==='earnings')return g.ImamApp?.TeacherEarnings?.open?.();if(code==='reconcile')return g.ImamApp?.FinanceReconciliation?.open?.();
    if(code==='academy-analytics')return g.ImamApp?.AcademyAnalytics?.open?.();
    if(code==='academy'){g.goPage?.('settings');g.ImamApp?.AcademyTenancy?.initialize?.();$('academyWorkspaceFoundation')?.scrollIntoView?.({block:'start',behavior:'smooth'});return;}
    if(code==='inbox')return g.ImamApp?.TeacherInbox?.open?.();
    if(code==='learning-hub')return g.ImamApp?.LearningHub?.open?.();
    if(code==='home-recitation')return g.ImamApp?.HomeRecitations?.open?.();
    if(code==='add-student')return g.openAddSt?.();
    if(code==='guests')return showGuests();
    g.goPage?.(code);
  }
  async function showGuests(){
    if(!g.WeLiveQuranAuth?.isOwner?.())return;
    let modal=$('roleGuestReport');if(!modal){modal=g.document.createElement('div');modal.id='roleGuestReport';modal.className='role-report-modal';modal.dir='rtl';modal.innerHTML='<section class="role-report-card" role="dialog" aria-modal="true" aria-label="ضيوف التحفيظ"><div class="role-report-top"><h2>📿 ضيوف التحفيظ</h2><button type="button" id="roleGuestClose">إغلاق</button></div><p>يعرض مستخدمي جوجل الذين اختاروا ربط سجل التحفيظ فقط. الدخول المجهول لا يعرّف الأشخاص ولا يظهر هنا.</p><div id="roleGuestContent" role="status">جارٍ تحميل إحصائيات الضيوف…</div></section>';
      g.document.body.append(modal);$('roleGuestClose').addEventListener('click',()=>modal.hidden=true);modal.addEventListener('click',e=>{if(e.target===modal)modal.hidden=true;});}
    modal.hidden=false;const el=$('roleGuestContent');el.textContent='جارٍ تحميل إحصائيات الضيوف…';
    try{const sb=g.WeLiveQuranAuth.getClient?.();if(!sb)throw Error('NO_SESSION');const {data,error}=await sb.rpc('quran_guest_usage_overview');if(error)throw error;
      el.replaceChildren();const summary=g.document.createElement('strong');summary.textContent=`${Number(data?.google_guests||0)} حساب جوجل · ${Number(data?.active_30d||0)} نشط آخر 30 يومًا`;el.append(summary);
      for(const person of Array.isArray(data?.recent)?data.recent:[]){const row=g.document.createElement('p');row.className='role-report-person';row.textContent=`${person.name||'ضيف'} · ${person.email||''} · ${new Date(person.last_seen).toLocaleDateString('ar-EG')}`;el.append(row);}
    }catch(_){el.textContent='تعذر قراءة سجل الضيوف. تأكد من صلاحية مالك المنصة وتنفيذ SQL للإصدار الجديد.';}
  }
  function paint(role){
    const home=$('pg-home');if(!home)return;
    // The calm home owns #pg-home: it hides every legacy child on its next tick,
    // so prepending the workspace hub there only flashes it. Skip only when the
    // calm home is actually rendered; if it is missing, empty or hidden, paint
    // as before so a slow or failed home still shows something.
    const calmHome=home.querySelector(':scope > .c-home');
    if(calmHome && calmHome.offsetHeight>0 && String(calmHome.textContent||'').trim())return;
    if(!actions[role])role='teacher';
    let box=$('roleHomeHub');if(!box){box=g.document.createElement('section');box.id='roleHomeHub';box.className='role-home-hub';box.dir='rtl';home.prepend(box);}
    lastRole=role;
    home.dataset.workspaceRole=role;
    const title={owner:'لوحة قيادة الأكاديمية',supervisor:'لوحة الإشراف',teacher:'مساحة المحفظ'}[role];
    const desc={owner:'إدارة الأكاديمية والصلاحيات من مكان واحد',supervisor:'متابعة نطاقك المصرح به فقط',teacher:'أهم أعمال الحلقة بضغطة واحدة'}[role];
    box.replaceChildren();
    const head=g.document.createElement('div');head.className='role-home-head';
    const intro=g.document.createElement('div');intro.className='role-hero-copy';const eyebrow=g.document.createElement('span');eyebrow.className='role-hero-eyebrow';eyebrow.textContent='أكاديمية الإمام / مساحة العمل';const h=g.document.createElement('h2');h.textContent=title;const s=g.document.createElement('small');s.textContent=desc;intro.append(eyebrow,h,s);
    const tools=g.document.createElement('div');tools.className='role-home-tools';
    const tag=g.document.createElement('span');tag.className='role-home-tag';tag.textContent={owner:'المالك',supervisor:'مشرف',teacher:'محفظ'}[role];tools.append(tag);
    if(authorizedRole!=='teacher'){
      const toggle=g.document.createElement('button');toggle.type='button';toggle.className='role-workspace-toggle';
      toggle.textContent=role==='teacher'?'العودة إلى الإدارة':'مساحة التحفيظ';toggle.title='تغيير مساحة العمل المعروضة دون تغيير صلاحيات حسابك';
      toggle.addEventListener('click',()=>switchRole(role==='teacher'?authorizedRole:'teacher'));tools.append(toggle);
    }
    const help=g.document.createElement('button');help.type='button';help.className='role-help-toggle';help.textContent='؟ دليل الأزرار';help.title='شرح اختصارات هذه الصفحة';help.addEventListener('click',()=>g.ImamUXGuide?.open?.(role));tools.append(help);
    head.append(intro,tools);box.append(head);
    const heroActions=g.document.createElement('div');heroActions.className='role-hero-actions';
    const primary=g.document.createElement('button');primary.type='button';primary.className='role-hero-next';
    const nextMap={owner:['عرض التحليلات','academy-analytics'],supervisor:['فتح لوحة الإشراف','supervision'],teacher:['ابدأ حصة الآن','session']};
    primary.textContent=nextMap[role][0]+' ←';primary.addEventListener('click',()=>trigger(nextMap[role][1]));heroActions.append(primary);
    const board=g.document.createElement('button');board.type='button';board.className='role-hero-board';board.textContent='✎  افتح سبورة الإمام';board.title='فتح السبورة التفاعلية وفق صلاحيات حسابك';board.addEventListener('click',()=>{if(typeof g.ImamApp?.SmartBoard?.open==='function')g.ImamApp.SmartBoard.open();else g.toast?.('تعذر فتح السبورة الآن. يرجى إعادة تحميل التطبيق.','error');});heroActions.append(board);
    const recitation=g.document.createElement('button');recitation.type='button';recitation.className='role-hero-recitation';recitation.textContent='🎧 مراجعة تسميعات الطلاب';recitation.title='فتح التسجيلات المنزلية ومراجعتها وإضافة الملاحظات';recitation.addEventListener('click',()=>{if(typeof g.openHomeRecitations==='function')g.openHomeRecitations();else g.toast?.('خدمة مراجعة التسميعات غير جاهزة. أعد تحميل التطبيق.','error');});heroActions.append(recitation);
    const maqraa=g.document.createElement('a');maqraa.className='role-hero-maqraa';maqraa.href='maqraa.html';maqraa.target='_blank';maqraa.rel='noopener';maqraa.textContent='📿 مقرأة الإمام — تطبيق مستقل';maqraa.title='فتح المقرأة العامة القابلة للتثبيت على الهاتف';heroActions.append(maqraa);
    const next=g.document.createElement('span');next.className='role-hero-caption';next.textContent='ابدأ مباشرة أو اختر قسمك أدناه';heroActions.append(next);box.append(heroActions);
    const label=g.document.createElement('div');label.className='role-actions-heading';const labelTitle=g.document.createElement('h3');labelTitle.textContent='اختصارات مساحة العمل';const labelCaption=g.document.createElement('span');labelCaption.textContent='جميع الأدوات حسب صلاحية حسابك';label.append(labelTitle,labelCaption);box.append(label);
    const grid=g.document.createElement('div');grid.className='role-home-actions';
    const filter=g.document.createElement('div');filter.className='rc3-role-filter';const input=g.document.createElement('input');input.type='search';input.placeholder='ابحث في أدوات مساحة العمل';input.setAttribute('aria-label','البحث في أدوات مساحة العمل');const count=g.document.createElement('span');count.setAttribute('role','status');filter.append(input,count);box.append(filter);
    const groupMap={supervision:'الإدارة والإشراف','academy-analytics':'الإدارة والإشراف',academy:'الإدارة والإشراف',guests:'الإدارة والإشراف',settings:'الإدارة والإشراف','academic-exams':'التعليم والحلقات','circle-manager':'التعليم والحلقات',checkin:'التعليم والحلقات',mushaf:'التعليم والحلقات',students:'الطلاب والمتابعة',followup:'الطلاب والمتابعة','add-student':'الطلاب والمتابعة',inbox:'الطلاب والمتابعة',reports:'الطلاب والمتابعة','home-recitation':'الطلاب والمتابعة','learning-hub':'الطلاب والمتابعة',students:'الطلاب والمتابعة',followup:'الطلاب والمتابعة'};
    const grouped=new Map();for(const row of actions[role]){const group=groupMap[row[3]]||'أدوات أخرى';if(!grouped.has(group))grouped.set(group,[]);grouped.get(group).push(row);}
    const groupNodes=[];let idx=0;
    for(const [group,rows] of grouped){const heading=g.document.createElement('h4');heading.className='rc3-role-group-heading';heading.textContent=group;grid.append(heading);const groupButtons=[];groupNodes.push({heading,buttons:groupButtons});
    for(const [icon,label,detail,code] of rows){const index=idx++;
      const btn=g.document.createElement('button');btn.type='button';btn.className='role-home-action'+(index===0?' role-action-featured':'');btn.dataset.destination=code;
      const mark=g.document.createElement('span');mark.className='role-icon';mark.textContent=icon;
      const text=g.document.createElement('span');const b=g.document.createElement('b');b.textContent=label;const small=g.document.createElement('small');small.textContent=detail;text.append(b,small);btn.append(mark,text);
      btn.title=detail;btn.setAttribute('aria-label',`${label}: ${detail}`);btn.dataset.helpText=detail;
      btn.addEventListener('click',()=>trigger(code));grid.append(btn);groupButtons.push(btn);
    }}
    function filterActions(){const q=input.value.trim().toLocaleLowerCase('ar');let n=0;for(const group of groupNodes){let groupCount=0;for(const b of group.buttons){const ok=!q||b.textContent.toLocaleLowerCase('ar').includes(q)||group.heading.textContent.includes(q);b.classList.toggle('rc3-filtered',!ok);if(ok){n++;groupCount++;}}group.heading.hidden=groupCount===0;}count.textContent=n===0?'لا توجد أدوات مطابقة':`${n} أداة`;}input.addEventListener('input',filterActions);filterActions();
    box.append(grid);
    g.ImamUXGuide?.maybeOpen?.(role);
    if(role==='teacher'){
      const hint=g.document.createElement('p');hint.className='role-home-footnote';hint.textContent='للحصص والطلاب والمراجعة: اختر المهمة من هنا. بقية الأدوات موجودة في القائمة الجانبية.';box.append(hint);
    }
    const supervisorCard=$('supervisorShortcut');
    // The legacy shortcut is redundant with the role hub: hide it at DOM level,
    // not merely via CSS (the supervision module may inject it later).
    if(supervisorCard){supervisorCard.hidden=true;supervisorCard.setAttribute('aria-hidden','true');supervisorCard.tabIndex=-1;}
    if(supervisorCard&&supervisorCard.parentElement===home)supervisorCard.insertAdjacentElement('afterend',box);
    else home.prepend(box);
  }
  function syncSupervisorMoreEntry(){
    const more=$('v9MoreGrid');if(!more)return;
    let item=more.querySelector('[data-imam-supervisor-more]');
    if(authorizedRole!=='supervisor'){item?.remove();return;}
    if(item)return;
    item=g.document.createElement('button');item.type='button';item.className='v9-more-item';item.dataset.imamSupervisorMore='1';
    item.innerHTML='<b>🛡️ لوحة الإشراف</b><small>المحفظون والصلاحيات والتقييمات</small>';
    item.addEventListener('click',()=>{g.closeV9More?.();switchRole('supervisor');g.goPage?.('home');});
    more.append(item);
  }
  async function refresh(){
    if(!g.WeLiveQuranAuth?.isActive?.())return;
    if(g.WeLiveQuranAuth.isOwner?.()){authorizedRole='owner';paint(workspaceChoice==='teacher'?'teacher':'owner');return;}
    authorizedRole='teacher';paint('teacher');
    if(checking||g.navigator?.onLine===false)return;
    checking=true;
    try{
      const client=g.WeLiveQuranAuth.getClient?.();
      if(!client)return;
      const {data,error}=await client.rpc('app_supervision_access');
      if(error)throw error;
      if(data?.allowed===true&&!data?.owner){authorizedRole='supervisor';paint(workspaceChoice==='supervisor'?'supervisor':'teacher');syncSupervisorMoreEntry();}
    }catch(_){/* Fail closed; never unlock supervision based on UI. */}
    finally{checking=false;}
  }
  g.ImamApp=g.ImamApp||{};g.ImamApp.RoleHome={refresh,syncSupervisorMoreEntry};
  if(g.document.readyState==='loading')g.document.addEventListener('DOMContentLoaded',refresh,{once:true});else refresh();
  g.addEventListener?.('online',refresh);
})(globalThis);
