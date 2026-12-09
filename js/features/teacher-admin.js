'use strict';
/* Teacher account panel + WhatsApp phone verification for new teachers.
 *
 * Extends the two owner surfaces that already exist instead of adding a new
 * dashboard:
 *   - Settings -> "حسابات المحفظين": pending-first list with the teacher's
 *     phone, WhatsApp verification state, activate/block, and a jump into the
 *     existing supervision panel for that teacher.
 *   - The pending-account gate: the new teacher enters a WhatsApp number and
 *     sends the code from that WhatsApp to the academy number.
 *
 * Server side lives in sql/teacher-whatsapp-verification.sql. The panel keeps
 * working (without the phone column) on a database that has not run it yet.
 */
(function teacherAdmin(g){
  const $=id=>document.getElementById(id);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const STATUS_LABEL={active:'نشط',pending:'في الانتظار',blocked:'موقوف'};
  const STATUS_ORDER={pending:0,active:1,blocked:2};
  const POLL_MS=6000;
  const BASE_FIELDS='user_id,email,display_name,role,status,created_at,approved_at';
  const PHONE_FIELDS=BASE_FIELDS+',phone,phone_verified_at,phone_verified_via';

  let card=null,rows=[],phoneColumns=true,settings=null,verifyNumber='',settingsMissing=false,busy=false,pollTimer=null,lastError='';

  function client(){return g.WeLiveQuranAuth?.getClient?.()||null;}
  function access(){return g.WeLiveQuranAuth?.getAccess?.()||null;}
  function isOwner(){return g.WeLiveQuranAuth?.isOwner?.()===true;}
  async function rpc(name,args){
    const c=client();if(!c)throw new Error('NO_CLIENT');
    const {data,error}=await c.rpc(name,args||{});if(error)throw error;return data;
  }
  function fmtDate(v){if(!v)return '—';const d=new Date(v);return Number.isFinite(d.getTime())?d.toLocaleDateString('ar-EG',{day:'numeric',month:'short',year:'numeric'}):'—';}
  function digits(v){return String(v??'').replace(/[^0-9]/g,'');}

  function ensureStyles(){
    if($('wtaStyles'))return;
    const s=document.createElement('style');s.id='wtaStyles';
    s.textContent=`
.wta-summary{display:flex;gap:10px;flex-wrap:wrap;margin:6px 0 12px}
.wta-summary span{background:var(--soft,#f4f7f5);border:1px solid var(--bdr,#e2e7e4);border-radius:12px;padding:7px 11px;font-size:12px;font-weight:700}
.wta-row{display:flex;gap:12px;align-items:flex-start;justify-content:space-between;padding:12px;border:1px solid var(--bdr,#e2e7e4);border-radius:14px;background:var(--card,#fff);margin-bottom:8px;flex-wrap:wrap}
.wta-row.wta-pending{border-color:#e8d79a;background:#fffdf3}
.wta-main{min-width:0;display:flex;flex-direction:column;gap:3px}
.wta-main b{font-size:14px}
.wta-main small{font-size:11.5px;color:var(--mut,#6e7d73);overflow-wrap:anywhere}
.wta-badges{display:flex;gap:5px;flex-wrap:wrap;margin:2px 0 2px}
.wta-badge{font-size:10px;padding:3px 8px;border-radius:999px;background:#f0f2f1;color:#4a5a50;font-weight:700}
.wta-badge.wta-active{background:#e5f7ea;color:#236b39}
.wta-badge.wta-pending{background:#fff5ce;color:#7b6111}
.wta-badge.wta-blocked{background:#ffe5e5;color:#8a2929}
.wta-badge.wta-verified{background:#e3f2fd;color:#14507d}
.wta-badge.wta-unverified{background:#fdecec;color:#8a2929}
.wta-actions{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.wta-actions button{border:1px solid var(--bdr,#dfe5e1);background:var(--card,#fff);border-radius:9px;padding:7px 10px;font:inherit;font-size:11.5px;cursor:pointer;min-height:34px}
.wta-actions button.wta-go{background:#145a3a;color:#fff;border-color:#145a3a}
.wta-actions button[disabled]{opacity:.55;cursor:default}
.wta-settings{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 12px;padding:10px;border-radius:12px;background:var(--soft,#f4f7f5)}
.wta-settings input{flex:1;min-width:160px;padding:9px;border-radius:10px;border:1px solid var(--bdr,#dfe5e1);font:inherit;direction:ltr;text-align:left}
.wta-empty{padding:12px;border-radius:11px;background:var(--soft,#f5f7f6);color:var(--mut,#6a786f);font-size:12px}
.wta-note{font-size:11.5px;color:var(--mut,#6a786f);margin:0 0 8px}
.wta-phone{margin-top:10px;padding:12px;border-radius:14px;background:#fffdf3;border:1px solid #e8d79a;text-align:right}
.wta-phone label{display:block;font-size:12px;font-weight:800;margin-bottom:6px}
.wta-phone input{width:100%;box-sizing:border-box;padding:11px;border-radius:11px;border:1px solid #dfe5e1;font:inherit;direction:ltr;text-align:left;margin-bottom:8px}
.wta-phone button{width:100%;min-height:44px;border-radius:12px;border:0;background:#145a3a;color:#fff;font:inherit;font-weight:800;cursor:pointer;margin-top:4px}
.wta-phone button.wta-wa{background:#25d366;color:#0b3d20}
.wta-phone button[disabled]{opacity:.6;cursor:default}
.wta-code{display:block;direction:ltr;font-size:26px;font-weight:900;letter-spacing:6px;margin:8px 0;color:#145a3a}
.wta-phone small{display:block;font-size:11.5px;color:#6b6340;line-height:1.7;margin-top:6px}
.wta-phone .wta-err{color:#8a2929;font-weight:700}
.wta-phone .wta-ok{color:#236b39;font-weight:800}
`;
    document.head.appendChild(s);
  }

  /* ── owner panel ─────────────────────────────────────────── */
  async function fetchUsers(){
    const c=client();if(!c)throw new Error('NO_CLIENT');
    let res=await c.from('app_users').select(PHONE_FIELDS).order('created_at',{ascending:true});
    if(res.error){phoneColumns=false;res=await c.from('app_users').select(BASE_FIELDS).order('created_at',{ascending:true});}
    else{phoneColumns=true;}
    if(res.error)throw res.error;
    return res.data||[];
  }
  async function fetchVerifyNumber(){
    try{const n=await rpc('app_whatsapp_verify_number');verifyNumber=String(n||'').replace(/[^0-9]/g,'');}
    catch(_){verifyNumber='';}
    return verifyNumber;
  }
  async function fetchSettings(){
    try{settings=await rpc('app_owner_settings_get');settingsMissing=false;}
    catch(err){
      settings=null;
      // Before the SQL is applied the RPC does not exist; hide the field rather
      // than offer a button that cannot work.
      settingsMissing=/does not exist|schema cache|PGRST202|Could not find the function/i.test(String(err?.message||err||''));
    }
    return settings;
  }
  /* ── activation guard (off until the phone step is proven) ── */
  function activationGuard(){
    const s=settings||{};
    const on=String(s.phone_require_activation||'')==='1';
    const from=Date.parse(String(s.phone_require_from||''))||0;
    return {on,from};
  }
  function guardBlocks(u){
    const guard=activationGuard();
    if(!guard.on)return false;
    if(String(u?.role||'teacher')==='owner')return false;
    if(u?.phone_verified_at)return false;
    const created=Date.parse(String(u?.created_at||''))||0;
    if(guard.from&&created&&created<guard.from)return false;
    return true;
  }
  function summaryHtml(){
    const teachers=rows.filter(r=>r.role==='teacher');
    const pending=teachers.filter(r=>r.status==='pending').length;
    const active=teachers.filter(r=>r.status==='active').length;
    const blocked=teachers.filter(r=>r.status==='blocked').length;
    return `<div class="wta-summary"><span>⏳ في الانتظار: ${pending}</span><span>✅ نشط: ${active}</span><span>⛔ موقوف: ${blocked}</span></div>`;
  }
  function phoneLine(u){
    if(!phoneColumns)return '<small>📱 الأرقام تحتاج تحديث قاعدة البيانات (SQL) قبل عرضها.</small>';
    if(!u.phone)return '<small>📱 لا يوجد رقم مسجل.</small>';
    const verified=Boolean(u.phone_verified_at);
    const via=u.phone_verified_via==='owner'?' (تأكيد يدوي)':u.phone_verified_via==='whatsapp_code'?' (كود)':u.phone_verified_via==='whatsapp_reply'?' (رسالة واتساب)':'';
    return `<small>📱 <span dir="ltr">${esc(u.phone)}</span> ${verified?`<span class="wta-badge wta-verified">واتساب موثّق${via}</span>`:'<span class="wta-badge wta-unverified">غير موثّق</span>'}</small>`;
  }
  function rowHtml(u){
    const self=u.user_id===access()?.user_id;
    const actions=[];
    if(!self){
      if(u.status!=='active')actions.push(`<button type="button" class="wta-go" data-wta="activate" data-user="${esc(u.user_id)}">تفعيل</button>`);
      if(u.status==='active')actions.push(`<button type="button" data-wta="block" data-user="${esc(u.user_id)}">إيقاف</button>`);
      if(phoneColumns&&u.phone&&!u.phone_verified_at)actions.push(`<button type="button" data-wta="confirm-phone" data-user="${esc(u.user_id)}">تأكيد الرقم</button>`);
      if(phoneColumns)actions.push(`<button type="button" data-wta="set-phone" data-user="${esc(u.user_id)}">${u.phone?'تغيير الرقم':'إضافة رقم'}</button>`);
      if(u.status==='active')actions.push(`<button type="button" data-wta="open-teacher" data-user="${esc(u.user_id)}">لوحة المحفظ</button>`);
    }
    return `<div class="wta-row ${u.status==='pending'?'wta-pending':''}" data-row="${esc(u.user_id)}">
      <div class="wta-main">
        <b>${esc(u.display_name||u.email||'مستخدم')}${self?' <small>(حسابك)</small>':''}</b>
        <div class="wta-badges"><span class="wta-badge wta-${esc(u.status)}">${esc(STATUS_LABEL[u.status]||u.status)}</span>${u.role==='owner'?'<span class="wta-badge">Owner</span>':''}</div>
        <small>${esc(u.email||'')}</small>
        ${phoneLine(u)}
        <small>سجّل: ${esc(fmtDate(u.created_at))} · فُعّل: ${esc(u.approved_at?fmtDate(u.approved_at):'لم يُفعّل')}</small>
      </div>
      <div class="wta-actions">${actions.join('')||'<small>—</small>'}</div>
    </div>`;
  }
  function listHtml(){
    const sorted=[...rows].sort((a,b)=>{
      const d=(STATUS_ORDER[a.status]??9)-(STATUS_ORDER[b.status]??9);
      if(d)return d;
      if(a.status==='pending'&&b.status==='pending')return String(b.created_at||'').localeCompare(String(a.created_at||''));
      return String(a.display_name||a.email||'').localeCompare(String(b.display_name||b.email||''),'ar');
    });
    return sorted.map(rowHtml).join('')||'<div class="wta-empty">لا يوجد مستخدمون.</div>';
  }
  function settingsHtml(){
    if(settingsMissing)return '';
    const configured=Boolean(digits(settings?.whatsapp_verify_number));
    return `<div class="wta-settings"><label for="wtaWaNumber" style="font-size:12px;font-weight:700">رقم واتساب الأكاديمية (يُستقبل عليه كود التحقق):</label>
      <input id="wtaWaNumber" type="tel" inputmode="tel" placeholder="2010xxxxxxxx" value="${esc(settings?.whatsapp_verify_number||'')}">
      <button type="button" class="btn btn-out btn-sm" data-wta="save-number">حفظ الرقم</button>
      ${configured?'':'<small style="width:100%;font-size:11.5px;color:#8a2929">لم يُضبط بعد — المحفظ الجديد مش هيعرف يبعت الكود.</small>'}</div>`;
  }
  function render(){
    if(!card)return;
    card.innerHTML=`<div class="ch">👥 حسابات المحفظين</div>
      <p class="wta-note">كل حساب Google جديد يبدأ «في الانتظار» ولا يستخدم التطبيق قبل التفعيل. رقم الواتساب يظهر هنا، ويؤكده المحفظ بإرسال الكود من واتسابه أو تؤكده أنت.</p>
      ${settingsHtml()}
      ${activationGuard().on?'<p class="wta-note">🔒 تفعيل المحفظين الجدد يحتاج رقم واتساب موثّقًا. الحسابات المسجّلة قبل تفعيل القاعدة تُفعّل كالمعتاد.</p>':''}
      ${summaryHtml()}
      ${lastError?`<div class="wta-empty">${esc(lastError)}</div>`:''}
      <div class="wta-list">${listHtml()}</div>`;
    $('wtaWaNumber')?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();saveNumber();}});
  }
  async function refresh(){
    if(!isOwner())return false;
    const host=$('pg-settings');if(!host)return false;
    ensureStyles();
    if(!card){card=document.createElement('div');card.className='card wta-card';card.id='wtaTeacherAdmin';host.prepend(card);card.addEventListener('click',onClick);}
    if(!client()){card.innerHTML='<div class="ch">👥 حسابات المحفظين</div><div class="wta-empty">تحتاج اتصالًا بالإنترنت.</div>';return false;}
    card.innerHTML='<div class="ch">👥 حسابات المحفظين</div><div class="wta-empty">جارٍ تحميل الحسابات…</div>';
    try{
      rows=await fetchUsers();
      await fetchSettings();
      lastError='';
    }catch(err){
      lastError='تعذر تحميل الحسابات: '+String(err?.message||err);
      rows=[];
    }
    render();
    return true;
  }
  async function onClick(event){
    const btn=event.target.closest('[data-wta]');if(!btn||busy)return;
    const action=btn.dataset.wta,userId=btn.dataset.user;
    if(action==='save-number')return saveNumber(btn);
    if(busy)return;
    busy=true;btn.disabled=true;
    try{
      if(action==='activate'){
        const target=rows.find(r=>r.user_id===userId);
        if(guardBlocks(target)){
          lastError='لا يمكن تفعيل محفظ جديد قبل تأكيد رقم واتسابه. اطلب منه الرقم والكود أولًا، أو أضف الرقم وأكّده من هنا.';
          render();
          return;
        }
        const c=client();
        const {error}=await c.from('app_users').update({status:'active',approved_at:new Date().toISOString()}).eq('user_id',userId);
        if(error)throw error;
      }else if(action==='block'){
        if(!g.confirm?.('إيقاف هذا الحساب؟ لن يستطيع استخدام التطبيق حتى تعيد تفعيله.'))return;
        const c=client();
        const {error}=await c.from('app_users').update({status:'blocked',approved_at:null}).eq('user_id',userId);
        if(error)throw error;
      }else if(action==='confirm-phone'){
        await rpc('app_owner_confirm_phone',{p_user_id:userId});
      }else if(action==='set-phone'){
        const current=rows.find(r=>r.user_id===userId)?.phone||'';
        const value=g.prompt?.('رقم واتساب المحفظ (01xxxxxxxxx أو 201xxxxxxxxx):',current);
        if(value===null||value===undefined)return;
        await rpc('app_owner_set_teacher_phone',{p_user_id:userId,p_phone:String(value)});
      }else if(action==='open-teacher'){
        const openTeacher=g.ImamApp?.Supervision?.openTeacher;
        if(typeof openTeacher!=='function')throw new Error('لوحة الإشراف غير محمّلة على هذه الصفحة.');
        const ok=await openTeacher(userId);
        if(!ok)throw new Error('لم يظهر هذا المحفظ في لوحة الإشراف (الحساب غير نشط أو لم يُزامن بعد).');
        return;
      }
      await refresh();
    }catch(err){
      lastError=friendlyError(err);
      render();
    }finally{busy=false;if(btn.isConnected)btn.disabled=false;}
  }
  async function saveNumber(btn){
    const input=$('wtaWaNumber');if(!input)return;
    const raw=String(input.value||'').trim();
    const clean=digits(raw);
    if(raw&&!/^20(10|11|12|15)[0-9]{8}$/.test(clean)&&!/^0(10|11|12|15)[0-9]{8}$/.test(clean)){
      lastError='رقم غير صالح. اكتبه بالشكل 01xxxxxxxxx أو 201xxxxxxxxx.';render();return;
    }
    if(btn)btn.disabled=true;
    try{
      await rpc('app_owner_settings_set',{p_key:'whatsapp_verify_number',p_value:clean});
      lastError='';await refresh();
    }catch(err){lastError=friendlyError(err);render();}
    finally{if(btn&&btn.isConnected)btn.disabled=false;}
  }
  function friendlyError(err){
    const code=String(err?.message||err||'');
    if(/OWNER_REQUIRED/.test(code))return 'هذه العملية للمالك فقط.';
    if(/INVALID_PHONE/.test(code))return 'رقم غير صالح. اكتبه بالشكل 01xxxxxxxxx أو 201xxxxxxxxx.';
    if(/CODE_EXPIRED/.test(code))return 'انتهت صلاحية الكود. اطلب كودًا جديدًا.';
    if(/NO_PHONE_ON_FILE/.test(code))return 'لا يوجد رقم على الحساب لتأكيده.';
    if(/RATE_LIMITED/.test(code))return 'تم إرسال كود قبل قليل. انتظر دقيقة.';
    if(/function .* does not exist|schema cache|PGRST202/i.test(code))return 'قاعدة البيانات تحتاج تشغيل ملف SQL الخاص بالتحقق قبل استخدام هذه الأزرار.';
    if(/TEACHER_NOT_FOUND/.test(code))return 'الحساب غير موجود.';
    if(/PHONE_VERIFICATION_REQUIRED/.test(code))return 'لا يمكن تفعيل محفظ جديد قبل تأكيد رقم واتسابه.';
    return 'تعذر تنفيذ العملية: '+code;
  }

  /* ── pending gate: phone step for a new teacher ──────────── */
  let stepEl=null,stepUser=null;
  function waLink(number,code){
    const text=`رمز التحقق ${code}`;
    return `https://wa.me/${digits(number)}?text=${encodeURIComponent(text)}`;
  }
  async function renderPhoneStep(profile){
    const gate=$('wlqAuthGate');if(!gate)return false;
    ensureStyles();
    const cardEl=gate.querySelector('.wlq-auth-card');if(!cardEl)return false;
    if(!stepEl||!stepEl.isConnected){
      stepEl=document.createElement('div');stepEl.id='wtaPhoneStep';stepEl.className='wta-phone';
      cardEl.appendChild(stepEl);
    }
    stepUser=profile?.user_id||access()?.user_id||null;
    let state=null,statusError='';
    try{state=await rpc('app_teacher_phone_status');}catch(err){state=null;statusError=String(err?.message||err||'');}
    if(!state){
      // Before the SQL is applied the RPC does not exist; the gate must keep
      // working exactly as it does today rather than show a scary error.
      if(/does not exist|schema cache|PGRST202|Could not find the function/i.test(statusError)){stepEl.remove();stepEl=null;return false;}
      stepEl.innerHTML='<small class="wta-err">تعذر قراءة حالة الرقم. تأكد من الإنترنت وأعد المحاولة.</small>';return false;
    }
    if(state.verified_at){
      stepEl.innerHTML=`<div class="wta-ok">✅ رقم واتسابك موثّق: <span dir="ltr">${esc(state.phone||'')}</span></div>
        <small>حسابك الآن في انتظار تفعيل الإدارة. سيصبح التطبيق متاحًا بعد الموافقة.</small>`;
      stopPoll();
      return true;
    }
    const number=await fetchVerifyNumber();
    stepEl.innerHTML=`<label for="wtaPhoneInput">رقم واتساب للتحقق (مطلوب للمحفظين الجدد)</label>
      <input id="wtaPhoneInput" type="tel" inputmode="tel" placeholder="01xxxxxxxxx" value="${esc(state.phone||'')}">
      <button type="button" id="wtaPhoneRequest">أرسل كود التحقق</button>
      <small>${number?'هيفتح واتساب برسالة فيها الكود. ابعت الرسالة من نفس الرقم اللي كتبته.':'الإدارة لم تضبط رقم واتساب الأكاديمية بعد؛ كلّم الإدارة لإكمال التحقق.'}</small>
      <div id="wtaPhoneOut"></div>`;
    $('wtaPhoneRequest')?.addEventListener('click',requestCode);
    startPoll();
    return true;
  }
  async function requestCode(){
    const input=$('wtaPhoneInput'),out=$('wtaPhoneOut'),btn=$('wtaPhoneRequest');
    if(!input||!out)return;
    const value=String(input.value||'').trim();
    if(!value){out.innerHTML='<small class="wta-err">اكتب رقم الواتساب أولًا.</small>';return;}
    if(btn)btn.disabled=true;
    try{
      const data=await rpc('app_teacher_phone_request',{p_phone:value});
      const number=await fetchVerifyNumber();
      const code=String(data?.code||'');
      out.innerHTML=`<small>كود التحقق:</small><span class="wta-code">${esc(code)}</span>
        ${number?`<button type="button" class="wta-wa" id="wtaWaSend">افتح واتساب وابعت الكود</button>`:''}
        <small>افتح واتساب على الرقم <span dir="ltr">${esc(data?.phone||value)}</span> وابعت الكود للإدارة. التحقق يتم خلال لحظات بعد وصول الرسالة.</small>`;
      const send=$('wtaWaSend');
      if(send)send.addEventListener('click',()=>{g.open?.(waLink(number,code),'_blank','noopener');});
    }catch(err){
      out.innerHTML=`<small class="wta-err">${esc(friendlyError(err))}</small>`;
    }finally{if(btn&&btn.isConnected)btn.disabled=false;}
  }
  function startPoll(){
    if(pollTimer)return;
    pollTimer=g.setInterval(async()=>{
      if(!stepEl||!stepEl.isConnected){stopPoll();return;}
      try{
        const state=await rpc('app_teacher_phone_status');
        if(state?.status==='active'){stopPoll();g.location?.reload?.();return;}
        if(state?.verified_at){stopPoll();await renderPhoneStep(access());}
      }catch(_){/* keep the gate usable offline */}
    },POLL_MS);
  }
  function stopPoll(){if(pollTimer){g.clearInterval(pollTimer);pollTimer=null;}}

  g.ImamApp=g.ImamApp||{};
  g.ImamApp.TeacherAdmin={refresh,renderPhoneStep,isOwner};
})(globalThis);
