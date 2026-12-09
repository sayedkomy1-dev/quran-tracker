'use strict';
/* Portal clarity layer (Dec 2026) — upgrades the existing hero into a real banner, adds a
   plain-Arabic how-to strip, a readable-text switch and transitions.
   Presentation only: no data access, no student data stored, no handler replacement, no new hero block
   (the page's own hero is restyled in place, so nothing is duplicated or reordered). */
(function portalClarity(g){
  const d=g.document;if(!d)return;
  const FONT_KEY='wlq_portal_font_v1',GUIDE_KEY='wlq_portal_guide_closed_v1';
  function el(tag,cls,text){const n=d.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;}

  const MODES={
    guardian:{
      hero:()=>d.querySelector('#portalContent .portal-hero'),
      host:()=>d.getElementById('portalContent'),
      kicker:'بوابة الأسرة',
      alwaysSub:true,
      sub:'التكليف، التدريب على التلاوة، وتقارير الحفظ والحضور — في صفحة واحدة. اضغط أي زر كبير لتنتقل مباشرة.',
      actions:[
        {label:'📝 التكليف الحالي',primary:true,call:()=>g.guardianGoTo?.('portalAssignmentCard')},
        {label:'▶ ابدأ التدريب',call:()=>g.openGuardianTahfeez?.()}
      ],
      steps:[
        ['اعرف المطلوب','افتح «التكليف» لتقرأ السورة والآيات المطلوبة هذا الأسبوع.'],
        ['درّب ابنك','اضغط «ابدأ التدريب» ليسمع القارئ ويكرر معه آية بآية.'],
        ['تابع التقدم','نسبة الإتقان والحضور في قسم التقدم، وتقرير آخر حصة أسفل الصفحة.']
      ],
      note:'هذه الصفحة للعرض فقط: لا يمكن تعديل بيانات الأكاديمية منها، وأي شخص يملك الرابط يستطيع الاطلاع عليها.'
    },
    maqraa:{
      hero:()=>d.querySelector('.guest-hero'),
      host:()=>d.querySelector('.guest-hero')?.parentElement||d.body,
      kicker:'مساحة مفتوحة للجميع',
      sub:'اختر القارئ والسورة والآيات، واستمع وكرر. تعمل دون تسجيل دخول، ويمكنك تثبيت الصفحة على الهاتف.',
      actions:[],
      steps:[
        ['اختر القارئ','من قائمة القارئ في الأعلى اختر الصوت الذي تحبه.'],
        ['اختر السورة والآيات','اكتب اسم السورة أو اخترها، ثم حدّد من آية إلى آية.'],
        ['استمع وكرر','اضغط تشغيل وكرر بعد القارئ، ويمكنك إبطاء التلاوة أو إعادة الآية.']
      ],
      note:'لا تحتاج إلى حساب، ولا تُحفظ أي بيانات شخصية في هذه المساحة.'
    },
    portals:{
      hero:()=>d.querySelector('.portals-intro'),
      host:()=>d.querySelector('main'),
      kicker:'مركز البوابات',
      sub:'كل بوابة لها دور واحد واضح. ابدأ من بوابة الأسرة لمتابعة الطالب، أو من المقرأة للتدريب الحر.',
      actions:[],
      steps:[
        ['ولي الأمر','بوابة الأسرة: التكليف، التدريب، والتقارير.'],
        ['الطالب','مساحة الطالب داخل بوابة الأسرة للتدريب والتسميع.'],
        ['التدريب الحر','المقرأة الحرة: تلاوة وحفظ بدون حساب.']
      ],
      note:''
    }
  };

  function mode(){
    if(d.getElementById('portalContent'))return MODES.guardian;
    if(d.querySelector('.guest-hero'))return MODES.maqraa;
    if(d.querySelector('.portals-intro'))return MODES.portals;
    return null;
  }

  function fontButton(){
    const b=el('button','pc-font-toggle','أ+');
    b.type='button';b.title='تكبير الخط لقراءة أسهل';b.setAttribute('aria-label','تكبير الخط');
    b.setAttribute('aria-pressed',String(d.body.classList.contains('pc-large')));
    b.addEventListener('click',()=>{
      const on=!d.body.classList.contains('pc-large');
      d.body.classList.toggle('pc-large',on);
      b.setAttribute('aria-pressed',String(on));
      try{g.localStorage?.setItem(FONT_KEY,on?'1':'0');}catch(_){}
    });
    return b;
  }

  function enhanceHero(cfg){
    const hero=cfg.hero();if(!hero||hero.classList.contains('pc-hero'))return;
    hero.classList.add('pc-hero');
    const kicker=hero.querySelector('.portal-kicker,.portals-kicker');
    if(kicker)kicker.classList.add('pc-hero-kicker');
    const sub=el('p','pc-hero-sub',cfg.sub);
    const anchor=hero.querySelector('p')||hero.querySelector('h1');
    const addSub=cfg.alwaysSub||!hero.querySelector('p');
    if(addSub){if(anchor&&anchor.parentElement)anchor.insertAdjacentElement('afterend',sub);else hero.append(sub);}
    const row=el('div','pc-hero-actions');
    for(const a of cfg.actions){
      const b=el('button',a.primary?'pc-primary':null,a.label);b.type='button';
      b.addEventListener('click',()=>{try{a.call();}catch(_){}});
      row.append(b);
    }
    row.append(fontButton());
    hero.append(row);
  }

  function buildGuide(cfg){
    const wrap=el('details','pc-guide');
    try{if(g.localStorage?.getItem(GUIDE_KEY)!=='1')wrap.open=true;}catch(_){wrap.open=true;}
    wrap.addEventListener('toggle',()=>{try{g.localStorage?.setItem(GUIDE_KEY,wrap.open?'0':'1');}catch(_){}});
    wrap.append(el('summary',null,'كيف تستخدم هذه الصفحة في ٣ خطوات'));
    const steps=el('div','pc-steps');
    cfg.steps.forEach((row,i)=>{
      const step=el('div','pc-step');
      step.append(el('div','pc-step-num',String(i+1)),el('b',null,row[0]),el('span',null,row[1]));
      steps.append(step);
    });
    wrap.append(steps);
    if(cfg.note)wrap.append(el('p','pc-guide-note',cfg.note));
    return wrap;
  }

  function reveal(){
    const targets=[...d.querySelectorAll('#portalContent > section:not([hidden]), #portalContent .portal-kpis article, main section, .guest-hero')];
    if(!('IntersectionObserver' in g)||!targets.length)return;
    const io=new g.IntersectionObserver(entries=>{
      for(const e of entries){if(e.isIntersecting){e.target.classList.add('pc-in');io.unobserve(e.target);}}
    },{rootMargin:'0px 0px -8% 0px',threshold:.08});
    targets.forEach(t=>{if(t.classList.contains('pc-in'))return;t.classList.add('pc-reveal');io.observe(t);});
    g.setTimeout?.(()=>targets.forEach(t=>t.classList.add('pc-in')),1500);
  }

  function transitions(){
    const host=d.getElementById('portalContent');
    if(!host)return;
    d.addEventListener('click',ev=>{
      const tab=ev.target.closest?.('[data-rc3-tab]');
      if(!tab)return;
      host.classList.remove('pc-fading');void host.offsetWidth;host.classList.add('pc-fading');
      g.setTimeout?.(()=>host.classList.remove('pc-fading'),300);
    },true);
    const kpis=d.querySelector('#portalContent .portal-kpis');
    if(kpis){kpis.classList.add('pc-stagger');[...kpis.children].forEach((c,i)=>c.style.setProperty('--pc-i',String(i)));}
  }

  function boot(){
    const cfg=mode();if(!cfg)return;
    const host=cfg.host();if(!host)return;
    d.body.classList.add('pc-clarity');
    try{if(g.localStorage?.getItem(FONT_KEY)==='1')d.body.classList.add('pc-large');}catch(_){}
    enhanceHero(cfg);
    const hero=cfg.hero();
    const nativeSteps=!!d.querySelector('.rc14-learning-steps');
    if(!host.querySelector('.pc-guide')&&!nativeSteps){
      const guide=buildGuide(cfg);
      if(hero&&hero.parentElement)hero.insertAdjacentElement('afterend',guide);
      else host.prepend(guide);
    }
    transitions();reveal();
    const content=d.getElementById('portalContent');
    if(content&&g.MutationObserver){
      const obs=new g.MutationObserver(()=>{if(!content.hidden){obs.disconnect();reveal();}});
      obs.observe(content,{attributes:true,attributeFilter:['hidden']});
    }
  }

  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
  g.PortalClarity={boot,mode};
})(globalThis);
