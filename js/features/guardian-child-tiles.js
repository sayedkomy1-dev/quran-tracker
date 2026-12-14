'use strict';
/* أكاديمية الإمام — gp-childtiles1
   شاشة الدخول كما طلبها: ترحيب لثوانٍ ثم بلاطات الأبناء الكبيرة بحركة، والضغط على بلاطة
   يفتح متابعة هذا الابن. تعمل حين يكون تحت الرقم أكثر من ابن؛ ومع ابن واحد يدخل مباشرة.
   أي خطأ هنا لا يوقف البوابة: إن تعطّل شيء تُترك الشاشة كما هي بلا هذه الطبقة. */
(function guardianChildTiles(g){
  const doc=g.document;
  const PICK_KEY='wlq_portal_child_picked_v1';
  const reduced=()=>{try{return g.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true;}catch(_){return false;}};
  const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  let shown=false, overlay=null;

  function picked(){try{return sessionStorage.getItem(PICK_KEY)==='1';}catch(_){return false;}}
  function remember(){try{sessionStorage.setItem(PICK_KEY,'1');}catch(_){}}
  function forget(){try{sessionStorage.removeItem(PICK_KEY);}catch(_){}}

  function style(){
    if(doc.getElementById('gct-style'))return;
    const s=doc.createElement('style');
    s.id='gct-style';
    s.textContent=`
.gct{position:fixed;inset:0;z-index:10060;display:flex;align-items:center;justify-content:center;padding:24px 18px;background:radial-gradient(120% 100% at 50% 0%,#fdfaf1 0%,#f6efe0 55%,#eee4d2 100%);color:#123a2b;font-family:inherit}
.gct[data-closing="1"]{opacity:0;transition:opacity .28s ease}
.gct-stage{width:100%;max-width:430px;text-align:center}
.gct-hello{display:flex;flex-direction:column;align-items:center;gap:10px;animation:gctIn .5s ease both}
.gct-mark{font-size:44px;line-height:1;filter:drop-shadow(0 6px 14px rgba(18,58,43,.18));animation:gctPulse 2.2s ease-in-out infinite}
.gct-hello b{font-size:26px}
.gct-hello small{color:#6b7f74;font-size:15px}
.gct-pick h2{font-size:20px;margin:0 0 16px;font-weight:800}
.gct-tiles{display:grid;grid-template-columns:1fr;gap:14px}
.gct-tile{display:flex;align-items:center;gap:14px;width:100%;min-height:96px;padding:16px 18px;border-radius:22px;border:1px solid #e2d7c2;background:#fffdf8;box-shadow:0 10px 26px rgba(18,58,43,.10);cursor:pointer;text-align:start;font:inherit;color:inherit;animation:gctUp .42s cubic-bezier(.22,.9,.3,1) both}
.gct-tile:nth-child(2){animation-delay:.07s}
.gct-tile:nth-child(3){animation-delay:.14s}
.gct-tile:nth-child(4){animation-delay:.21s}
.gct-tile:active{transform:scale(.985)}
.gct-avatar{flex:0 0 56px;width:56px;height:56px;border-radius:18px;display:grid;place-items:center;font-size:24px;font-weight:800;color:#0f3a29;background:linear-gradient(145deg,#d9f0e2,#bfe6cd)}
.gct-copy{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.gct-copy b{font-size:19px}
.gct-copy small{color:#6b7f74;font-size:13px}
.gct-go{flex:0 0 auto;font-size:13px;font-weight:800;color:#0f3a29;background:#eafaf0;border:1px solid #bfe6cd;border-radius:999px;padding:7px 12px}
.gct-note{margin-top:14px;color:#7b8b82;font-size:12px}
@keyframes gctIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes gctUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes gctPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.08)}}
@media (prefers-reduced-motion: reduce){.gct-mark,.gct-hello,.gct-tile{animation:none!important}}
`;
    doc.head.appendChild(s);
  }

  function tilesHtml(students,activeIndex){
    return students.map((row,i)=>{
      const snap=row&&row.snapshot?row.snapshot:{}, st=snap.student||{};
      const name=String(st.name||`ابن ${i+1}`).trim();
      const sub=[st.group,st.level].filter(Boolean).join(' · ')||'طالب';
      return `<button type="button" class="gct-tile" data-gct-pick="${i}" aria-label="افتح متابعة ${esc(name)}">
        <span class="gct-avatar" aria-hidden="true">${esc(name.charAt(0)||'؟')}</span>
        <span class="gct-copy"><b>${esc(name)}</b><small>${esc(sub)}</small></span>
        <span class="gct-go">${i===activeIndex?'مفتوح':'افتح'}</span>
      </button>`;
    }).join('');
  }

  function close(){
    if(!overlay)return;
    const el=overlay;overlay=null;
    try{el.dataset.closing='1';}catch(_){}
    g.setTimeout(()=>{try{el.remove();}catch(_){}},reduced()?0:280);
  }

  function open(students,activeIndex,onSelect,guardian,academy){
    try{
      style();
      const el=doc.createElement('div');
      el.className='gct';el.id='gctOverlay';
      el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','اختيار الابن');
      el.innerHTML=`<div class="gct-stage">
        <div class="gct-hello" id="gctHello">
          <span class="gct-mark" aria-hidden="true">☾</span>
          <b>أهلًا بك${guardian?` يا ${esc(guardian)}`:''}</b>
          <small>${academy?esc(academy):'متابعة الأبناء في الحلقات'}</small>
        </div>
        <div class="gct-pick" id="gctPick" hidden>
          <h2>اختر الابن للمتابعة</h2>
          <div class="gct-tiles" role="list">${tilesHtml(students,activeIndex)}</div>
          <p class="gct-note">يمكنك تغيير الابن في أي وقت من أعلى الصفحة.</p>
        </div>
      </div>`;
      doc.body.appendChild(el);
      overlay=el;
      const showPick=()=>{
        const hello=el.querySelector('#gctHello'), pick=el.querySelector('#gctPick');
        if(hello)hello.remove();
        if(pick)pick.hidden=false;
      };
      if(reduced())showPick(); else g.setTimeout(showPick,2600);
      el.querySelectorAll('[data-gct-pick]').forEach(btn=>{
        btn.addEventListener('click',()=>{
          const i=Number(btn.dataset.gctPick);
          remember();
          close();
          if(Number.isFinite(i)){try{onSelect?.(i);}catch(err){console.warn('[child tiles select]',err);}}
        });
      });
    }catch(err){console.warn('[child tiles]',err);}
  }

  function wrap(){
    const dash=g.ImamGuardianDashboard;
    if(!dash||dash.__gctWrapped)return !!dash;
    const origRender=dash.render, origClear=dash.clear;
    dash.render=function(host,opts){
      const ok=origRender.call(dash,host,opts||{});
      try{
        const st=Array.isArray(opts&&opts.students)?opts.students:[];
        if(ok&&!shown&&!picked()&&st.length>1){
          shown=true;
          open(st,Number(opts.activeIndex)||0,opts.onSelect,opts.data?.student?.guardian,opts.data?.academy?.name);
        }
      }catch(err){console.warn('[child tiles render]',err);}
      return ok;
    };
    dash.clear=function(host){
      shown=false;forget();close();
      return origClear?origClear.call(dash,host):undefined;
    };
    dash.__gctWrapped=true;
    return true;
  }

  g.ImamGuardianChildTiles={open,close,wrap,version:'gp-childtiles1'};
  if(!wrap()){if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',wrap,{once:true});else g.setTimeout(wrap,600);}
})(globalThis);
