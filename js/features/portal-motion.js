'use strict';
/* أكاديمية الإمام — gp-refresh1
   حركة وانتقالات بوابة ولي الأمر: ظهور تدريجي للأقسام، وبانر واحد واضح أعلى الصفحة.
   القاعدة: لا حركة تخفي معلومة، وكل شيء يتوقف عند prefers-reduced-motion. */
(function portalMotion(g){
  const reduced=()=>{try{return g.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true;}catch(_){return false;}};
  const KEY='wlq_portal_banner_dismissed_v1';

  function dismissed(id){try{const raw=JSON.parse(g.localStorage?.getItem(KEY)||'{}');return !!raw[id];}catch(_){return false;}}
  function remember(id){try{const raw=JSON.parse(g.localStorage?.getItem(KEY)||'{}');raw[id]=1;g.localStorage?.setItem(KEY,JSON.stringify(raw));}catch(_){}}

  function ensureBanner(){
    let el=document.getElementById('portalBanner');
    if(el)return el;
    const host=document.getElementById('portalContent');
    if(!host)return null;
    el=document.createElement('div');
    el.id='portalBanner';
    el.className='portal-banner';
    el.setAttribute('role','status');
    el.hidden=true;
    host.insertBefore(el,host.firstElementChild);
    return el;
  }

  function banner({id='notice',tone='',title='',note='',action=null}={}){
    const el=ensureBanner();
    if(!el||!title)return;
    if(dismissed(id)){el.hidden=true;return;}
    el.dataset.tone=tone||'';
    el.innerHTML='';
    const close=document.createElement('button');
    close.type='button';close.className='portal-banner-close';close.setAttribute('aria-label','إغلاق التنبيه');close.textContent='×';
    close.addEventListener('click',()=>{remember(id);el.hidden=true;});
    el.appendChild(close);
    const copy=document.createElement('div');
    const titleEl=document.createElement('b');titleEl.textContent=title;copy.appendChild(titleEl);
    if(note){const noteEl=document.createElement('small');noteEl.textContent=note;copy.appendChild(noteEl);}
    el.appendChild(copy);
    if(action?.label){
      const btn=document.createElement('button');
      btn.type='button';btn.className='portal-banner-action';btn.textContent=action.label;
      btn.addEventListener('click',()=>{try{action.onClick?.();}catch(_){}});
      el.appendChild(btn);
    }
    el.hidden=false;
  }

  function financeNotice(statement){
    const panel=g.ImamGuardianFinance;
    if(!panel||!statement||!panel.validStatement?.(statement))return;
    const balance=Number(statement.balanceCents)||0;
    const prepaid=Number(statement.prepaidCents)||0;
    const net=Math.max(0,balance-prepaid);
    const money=panel.money;
    const go=()=>{const card=document.getElementById('portalFinanceCard');if(card){card.hidden=false;card.scrollIntoView({behavior:reduced()?'auto':'smooth',block:'start'});}};
    if(net>0){
      banner({id:`due-${statement.month}-${net}`,tone:'due',title:`مطلوب سداد ${money(net)}`,note:'حساب الشهر الحالي — التفاصيل في قسم الحسابات.',action:{label:'عرض الحساب',onClick:go}});
    }else if(prepaid>0||balance<0){
      banner({id:`credit-${statement.month}-${prepaid||-balance}`,tone:'gold',title:`رصيد مقدم متاح ${money(prepaid||-balance)}`,note:'يُخصم تلقائيًا من مستحقات الأشهر القادمة.',action:{label:'عرض الحساب',onClick:go}});
    }else{
      banner({id:`paid-${statement.month}`,tone:'',title:'الحساب مسدد لهذا الشهر',note:'شكرًا لمتابعتك — التفاصيل متاحة في قسم الحسابات.'});
    }
  }

  function reveal(){
    if(reduced())return;
    const host=document.getElementById('portalContent');
    if(!host)return;
    const nodes=[...host.querySelectorAll('.portal-card,.portal-kpis,.portal-learning-entry,.portal-quick-nav,.portal-hero')];
    if(!nodes.length)return;
    if(!('IntersectionObserver' in g))return;
    const io=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{
        if(!entry.isIntersecting)return;
        entry.target.classList.add('gp-in');
        io.unobserve(entry.target);
      });
    },{rootMargin:'0px 0px -8% 0px',threshold:.06});
    nodes.forEach(node=>{
      if(node.closest('[hidden]'))return;
      if(node.classList.contains('gp-in'))return;
      node.classList.add('gp-reveal');
      io.observe(node);
    });
  }

  g.ImamPortalMotion={banner,financeNotice,reveal,version:'gp-refresh1'};
  const boot=()=>{try{reveal();}catch(err){console.warn('[portal motion]',err);}};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})(globalThis);
