/* We Live Quran — Authentication & Access Control v10.10.0 Stage 5.3
 * Google OAuth via Supabase, server-enforced app access, trusted-device offline fallback.
 */
'use strict';

(()=>{
  const CONFIG=Object.freeze({
    supabaseUrl:'https://svtcntalwfmexthcnvqe.supabase.co',
    publishableKey:'sb_publishable_qYw8VdT1IXQ5WsdB2rhtEA_F6dSAN-j',
    siteUrl:'https://welivequran.online/',
    ownerEmail:'info.welivequran@gmail.com'
  });
  const SUPABASE_CDN='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
  const SUPABASE_LOAD_TIMEOUT=2200;
  const PROFILE_VERIFY_TIMEOUT=3500;
  let supabaseLoadPromise=null;
  const TRUST_KEY='wlq.auth.trusted.v1';
  const TRUST_MAX_AGE_MS=14*24*60*60*1000; // Explicit security policy: verify at least every 14 days.
  const TRUST_CLOCK_SKEW_MS=5*60*1000;
  const PROJECT_REF='svtcntalwfmexthcnvqe';
  let client=null;
  let access=null;
  let onlineVerified=false;
  let gateEl=null;
  let adminCard=null;

  function cleanEmail(v){return String(v||'').trim().toLowerCase();}
  function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));}
  function trustedRead(){
    try{
      const x=JSON.parse(localStorage.getItem(TRUST_KEY)||'null');
      if(!x||x.status!=='active'||!x.userId||!x.email)return null;
      const at=Date.parse(x.verifiedAt||''),age=Date.now()-at;
      if(!Number.isFinite(at)||!Number.isFinite(age)||age>TRUST_MAX_AGE_MS||age < -TRUST_CLOCK_SKEW_MS)return null;
      return x;
    }catch(_){return null;}
  }
  function trustedWrite(profile){
    const value={userId:profile.user_id,email:cleanEmail(profile.email),displayName:profile.display_name||'',role:profile.role||'teacher',status:'active',verifiedAt:new Date().toISOString()};
    localStorage.setItem(TRUST_KEY,JSON.stringify(value));
    return value;
  }
  function trustedClear(){localStorage.removeItem(TRUST_KEY);}
  function getSupabaseGlobal(){return globalThis.supabase&&typeof globalThis.supabase.createClient==='function'?globalThis.supabase:null;}
  function withTimeout(promise,ms,code='TIMEOUT'){
    let timer;
    const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(code)),ms);});
    return Promise.race([Promise.resolve(promise).finally(()=>clearTimeout(timer)),timeout]);
  }
  async function ensureSupabaseLibrary(){
    if(getSupabaseGlobal())return true;
    if(navigator.onLine===false)return false;
    if(supabaseLoadPromise)return supabaseLoadPromise;
    supabaseLoadPromise=new Promise(resolve=>{
      let done=false;
      const finish=value=>{if(done)return;done=true;clearTimeout(timer);resolve(Boolean(value));};
      const existing=document.querySelector?.('script[data-wlq-supabase]');
      if(existing){
        if(getSupabaseGlobal())return finish(true);
        existing.addEventListener?.('load',()=>finish(Boolean(getSupabaseGlobal())),{once:true});
        existing.addEventListener?.('error',()=>finish(false),{once:true});
      }else{
        const script=document.createElement('script');
        script.src=SUPABASE_CDN;
        script.async=true;
        script.dataset.wlqSupabase='1';
        script.setAttribute('data-wlq-supabase','1');
        script.onload=()=>finish(Boolean(getSupabaseGlobal()));
        script.onerror=()=>finish(false);
        (document.head||document.documentElement||document.body)?.appendChild(script);
      }
      var timer=setTimeout(()=>finish(Boolean(getSupabaseGlobal())),SUPABASE_LOAD_TIMEOUT);
    }).finally(()=>{if(!getSupabaseGlobal())supabaseLoadPromise=null;});
    return supabaseLoadPromise;
  }
  function getClient(){
    if(client)return client;
    const lib=getSupabaseGlobal();
    if(!lib)return null;
    client=lib.createClient(CONFIG.supabaseUrl,CONFIG.publishableKey,{
      auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'implicit'}
    });
    return client;
  }
  function sessionToken(){
    try{return client?.auth?.getSession?null:null;}catch(_){return null;}
  }
  function clearOAuthUrl(){
    try{
      if(location.hash&&/(access_token|refresh_token|error_description)=/.test(location.hash)) history.replaceState({},document.title,location.pathname+location.search);
    }catch(_){ }
  }
  function ensureGate(){
    if(gateEl&&document.body.contains(gateEl))return gateEl;
    gateEl=document.createElement('div');
    gateEl.id='wlqAuthGate';
    gateEl.className='wlq-auth-gate';
    gateEl.setAttribute('role','dialog');
    gateEl.setAttribute('aria-modal','true');
    gateEl.innerHTML=`
      <main class="wlq-auth-card">
        <img src="icon-192.png" class="wlq-auth-logo" alt="شعار We Live Quran">
        <h1>We Live Quran</h1>
        <p class="wlq-auth-ar">أكاديمية الإمام لتحفيظ القرآن الكريم</p>
        <p class="wlq-auth-tag">بالقرآن نحيا</p>
        <div id="wlqAuthState" class="wlq-auth-state">جارٍ التحقق من الحساب…</div>
        <button type="button" class="wlq-google-btn" id="wlqGoogleLogin" hidden>متابعة باستخدام Google</button>
        <a class="wlq-guardian-btn" id="wlqGuardianLogin" href="guardian-login.html" hidden>👨‍👩‍👧 دخول ولي الأمر / الطالب</a>
        <a class="wlq-guest-link" href="maqraa.html">📿 ابدأ التحفيظ كضيف — بدون حساب</a>
        <button type="button" class="wlq-auth-secondary" id="wlqAuthRetry" hidden>إعادة المحاولة</button>
        <button type="button" class="wlq-auth-secondary" id="wlqAuthSignOut" hidden>تسجيل الخروج</button>
        <div class="wlq-auth-note" id="wlqAuthNote"></div>
      </main>`;
    document.body.appendChild(gateEl);
    gateEl.querySelector('#wlqGoogleLogin')?.addEventListener('click',signInGoogle);
    gateEl.querySelector('#wlqAuthRetry')?.addEventListener('click',()=>location.reload());
    gateEl.querySelector('#wlqAuthSignOut')?.addEventListener('click',signOut);
    return gateEl;
  }
  function setGate({state='',note='',login=false,guardian=false,retry=false,signout=false,kind=''}){
    const gate=ensureGate();
    gate.dataset.kind=kind||'';
    const stateEl=gate.querySelector('#wlqAuthState'),noteEl=gate.querySelector('#wlqAuthNote');
    if(stateEl)stateEl.textContent=state;
    if(noteEl)noteEl.textContent=note;
    const bLogin=gate.querySelector('#wlqGoogleLogin'),bGuardian=gate.querySelector('#wlqGuardianLogin'),bRetry=gate.querySelector('#wlqAuthRetry'),bOut=gate.querySelector('#wlqAuthSignOut');
    if(bLogin)bLogin.hidden=!login;if(bGuardian)bGuardian.hidden=!guardian;if(bRetry)bRetry.hidden=!retry;if(bOut)bOut.hidden=!signout;
    gate.classList.remove('wlq-auth-hidden');
    document.documentElement.classList.add('wlq-auth-locked');
    document.getElementById('splash')?.classList.add('hide');
  }
  function unlockGate(){
    ensureGate().classList.add('wlq-auth-hidden');
    document.documentElement.classList.remove('wlq-auth-locked');
    clearOAuthUrl();
  }
  async function signInGoogle(){
    if(!(await ensureSupabaseLibrary())){setGate({state:'تعذر تحميل خدمة تسجيل الدخول.',note:'تحقق من اتصال الإنترنت ثم أعد المحاولة.',retry:true,kind:'error'});return;}
    const sb=getClient();
    if(!sb){setGate({state:'تعذر تحميل خدمة تسجيل الدخول.',note:'تحقق من اتصال الإنترنت ثم أعد المحاولة.',retry:true,kind:'error'});return;}
    setGate({state:'جارٍ فتح تسجيل الدخول باستخدام Google…',kind:'loading'});
    const {error}=await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:CONFIG.siteUrl,queryParams:{prompt:'select_account'}}});
    if(error)setGate({state:'تعذر بدء تسجيل الدخول.',note:error.message||'حدث خطأ غير متوقع.',login:true,retry:true,kind:'error'});
  }
  function clearSupabaseLocalSession(){
    try{
      const keys=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&(k===`sb-${PROJECT_REF}-auth-token`||k.startsWith(`sb-${PROJECT_REF}-auth-token`)))keys.push(k);}keys.forEach(k=>localStorage.removeItem(k));
    }catch(_){ }
  }
  async function signOut(){
    trustedClear();access=null;onlineVerified=false;
    const sb=getClient();
    try{if(sb)await sb.auth.signOut({scope:'local'});}catch(_){ }
    clearSupabaseLocalSession();
    location.replace(CONFIG.siteUrl);
  }
  async function fetchProfile(user){
    const sb=getClient();
    if(!sb)throw new Error('AUTH_LIBRARY_UNAVAILABLE');
    const {data,error}=await sb.from('app_users').select('user_id,email,display_name,role,status,created_at,approved_at').eq('user_id',user.id).maybeSingle();
    if(error)throw error;
    if(!data)throw new Error('ACCESS_PROFILE_MISSING');
    return data;
  }
  function profileFromTrusted(t){return {user_id:t.userId,email:t.email,display_name:t.displayName||'',role:t.role||'teacher',status:'active',offline:true};}
  async function useTrustedFallback(reason=''){
    const t=trustedRead();
    if(!t)return false;
    access=profileFromTrusted(t);onlineVerified=false;unlockGate();
    document.documentElement.dataset.wlqAuth='offline-trusted';
    if(reason)console.warn('[auth] using trusted-device offline fallback:',reason);
    return true;
  }
  async function verifyTrustedInBackground(){
    // navigator.onLine is not reliable on every Android/PWA build. Never block
    // a previously approved device on it; verify opportunistically in background.
    if(navigator.onLine===false)return;
    try{
      if(!(await ensureSupabaseLibrary()))return;
      const sb=getClient();if(!sb)return;
      const {data,error}=await withTimeout(sb.auth.getSession(),1800,'AUTH_SESSION_TIMEOUT');
      if(error)throw error;
      const session=data?.session;if(!session?.user)return;
      const profile=await withTimeout(fetchProfile(session.user),2200,'AUTH_VERIFY_TIMEOUT');
      if(profile?.status!=='active'){
        trustedClear();access=profile||null;onlineVerified=true;
        if(profile?.status==='blocked')setGate({state:'تم إيقاف هذا الحساب',note:'تواصل مع إدارة We Live Quran إذا كنت تعتقد أن هذا الإجراء غير صحيح.',signout:true,kind:'blocked'});
        else{setGate({state:'الحساب في انتظار التفعيل',note:'يلزم تفعيل الحساب من الإدارة قبل متابعة الاستخدام.',signout:true,retry:true,kind:'pending'});offerPhoneStep(profile);}
        return;
      }
      access=profile;trustedWrite(profile);onlineVerified=true;
      document.documentElement.dataset.wlqAuth='verified';
      try{await globalThis.ImamApp?.Supervision?.initialize?.();}catch(_){}
    }catch(err){console.warn('[auth] background verification deferred',err?.message||err);}
  }
  async function beforeAppInit(){
    ensureGate();

    // Stage 5.3: trusted-first boot. Android can report navigator.onLine=true
    // even in airplane/no-route states. If this device was already approved,
    // open the local-first app immediately and verify in the background when
    // connectivity actually works. This removes the auth splash dead-wait.
    const trusted=trustedRead();
    if(trusted){
      access=profileFromTrusted(trusted);onlineVerified=false;unlockGate();
      document.documentElement.dataset.wlqAuth='trusted-fast';
      setTimeout(verifyTrustedInBackground,0);
      return true;
    }

    setGate({state:'جارٍ التحقق من الحساب…',kind:'loading'});

    if(navigator.onLine===false){
      const previouslyTrusted=!!localStorage.getItem(TRUST_KEY);
      setGate({state:previouslyTrusted?'انتهت صلاحية الثقة بهذا الجهاز':'يلزم الاتصال بالإنترنت لتسجيل الدخول أول مرة.',note:previouslyTrusted?'اتصل بالإنترنت مرة واحدة لتجديد صلاحية الدخول، دون حذف أي بيانات محفوظة.':'بعد اعتماد هذا الجهاز يمكن فتح التطبيق بدون إنترنت.',retry:true,kind:'offline'});
      return false;
    }

    const libReady=await ensureSupabaseLibrary();
    if(!libReady){
      if(await useTrustedFallback('Supabase library timeout'))return true;
      setGate({state:'تعذر تحميل خدمة تسجيل الدخول.',note:'تحقق من اتصال الإنترنت ثم أعد المحاولة.',retry:true,kind:'error'});
      return false;
    }
    const sb=getClient();
    if(!sb){
      if(await useTrustedFallback('Supabase client unavailable'))return true;
      setGate({state:'تعذر تحميل خدمة تسجيل الدخول.',note:'تحقق من اتصال الإنترنت ثم أعد المحاولة.',retry:true,kind:'error'});
      return false;
    }
    try{
      const {data,error}=await sb.auth.getSession();
      if(error)throw error;
      const session=data?.session;
      if(!session?.user){
        // Supabase keeps its own local session, but browsers may evict that key
        // independently from the app's trusted-device marker. While genuinely
        // offline, keep the already-approved teacher inside the local-first app.
        // An explicit sign-out still clears both stores, so this cannot bypass
        // a user-initiated logout.
        if(navigator.onLine===false&&await useTrustedFallback('Supabase session unavailable while offline'))return true;
        trustedClear();
        setGate({state:'سجّل الدخول للوصول إلى التطبيق',note:'للمحفظ: استخدم Google. لولي الأمر أو الطالب: استخدم بوابة المتابعة.',login:true,guardian:true,kind:'login'});
        return false;
      }
      let profile;
      try{profile=await withTimeout(fetchProfile(session.user),PROFILE_VERIFY_TIMEOUT,'AUTH_VERIFY_TIMEOUT');}catch(err){
        if(!navigator.onLine&&await useTrustedFallback(err.message))return true;
        const transient=/fetch|network|Failed to fetch|AUTH_VERIFY_TIMEOUT/i.test(String(err?.message||err));
        if(transient&&await useTrustedFallback(err.message))return true;
        throw err;
      }
      access=profile;
      if(profile.status!=='active'){
        trustedClear();
        if(profile.status==='blocked') setGate({state:'تم إيقاف هذا الحساب',note:'تواصل مع إدارة We Live Quran إذا كنت تعتقد أن هذا الإجراء غير صحيح.',signout:true,kind:'blocked'});
        else{setGate({state:'الحساب في انتظار التفعيل',note:`تم تسجيل ${profile.email||session.user.email||'الحساب'} بنجاح. سيصبح التطبيق متاحًا بعد موافقة الإدارة.`,signout:true,retry:true,kind:'pending'});offerPhoneStep(profile);}
        return false;
      }
      trustedWrite(profile);onlineVerified=true;unlockGate();document.documentElement.dataset.wlqAuth='verified';return true;
    }catch(err){
      console.error('[auth] startup check failed',err);
      if(await useTrustedFallback(err?.message||String(err)))return true;
      const missing=/relation .*app_users|ACCESS_PROFILE_MISSING|schema cache|42P01/i.test(String(err?.message||err));
      setGate({state:missing?'إعداد قاعدة بيانات الدخول غير مكتمل':'تعذر التحقق من الحساب',note:missing?'يلزم تشغيل ملف إعداد Supabase الخاص بالإصدار 10.1.4 أولًا.':'تحقق من الإنترنت ثم أعد المحاولة.',retry:true,signout:true,kind:'error'});
      return false;
    }
  }
  function userLabel(){if(!access)return '';return access.display_name||access.email||'';}
  function injectHeaderUser(){
    const host=document.querySelector('.hdr-actions');if(!host||document.getElementById('wlqUserMenu'))return;
    const wrap=document.createElement('div');wrap.id='wlqUserMenu';wrap.className='wlq-user-menu';
    wrap.innerHTML=`<button class="hdr-btn wlq-user-btn" type="button" title="الحساب" aria-label="الحساب">👤</button><div class="wlq-user-pop" hidden><strong>${esc(userLabel())}</strong><span>${access?.role==='owner'?'المالك':'محفظ'}</span>${onlineVerified?'':'<em>وضع Offline موثوق</em>'}<button type="button" data-auth-signout>تسجيل الخروج</button></div>`;
    host.prepend(wrap);const btn=wrap.querySelector('.wlq-user-btn'),pop=wrap.querySelector('.wlq-user-pop');btn.addEventListener('click',e=>{e.stopPropagation();pop.hidden=!pop.hidden;});wrap.querySelector('[data-auth-signout]').addEventListener('click',signOut);document.addEventListener('click',e=>{if(!wrap.contains(e.target))pop.hidden=true;});
  }
  async function loadAdminUsers(){
    if(access?.role!=='owner'||!adminCard||adminCard===true)return;
    const list=adminCard.querySelector('[data-auth-users]');if(!list)return;
    if(!navigator.onLine){list.innerHTML='<div class="wlq-access-empty">إدارة المستخدمين تحتاج اتصالًا بالإنترنت.</div>';return;}
    const sb=getClient();if(!sb){list.innerHTML='<div class="wlq-access-empty">تعذر تحميل خدمة الدخول.</div>';return;}
    list.innerHTML='<div class="wlq-access-empty">جارٍ تحميل المستخدمين…</div>';
    const {data,error}=await sb.from('app_users').select('user_id,email,display_name,role,status,created_at,approved_at').order('created_at',{ascending:true});
    if(error){list.innerHTML=`<div class="wlq-access-empty">تعذر التحميل: ${esc(error.message)}</div>`;return;}
    list.innerHTML=(data||[]).map(u=>{
      const self=u.user_id===access.user_id;
      return `<div class="wlq-access-row"><div><b>${esc(u.display_name||u.email||'مستخدم')}</b><small>${esc(u.email||'')}</small><span class="wlq-status wlq-${esc(u.status)}">${u.status==='active'?'نشط':u.status==='blocked'?'موقوف':'في الانتظار'}</span>${u.role==='owner'?'<span class="wlq-role">Owner</span>':''}</div><div class="wlq-access-actions">${self?'<small>حسابك</small>':`<button type="button" data-user="${esc(u.user_id)}" data-status="active">تفعيل</button><button type="button" data-user="${esc(u.user_id)}" data-status="blocked">إيقاف</button>`}</div></div>`;
    }).join('')||'<div class="wlq-access-empty">لا يوجد مستخدمون.</div>';
    list.querySelectorAll('button[data-user]').forEach(btn=>btn.addEventListener('click',()=>setUserStatus(btn.dataset.user,btn.dataset.status)));
  }
  async function setUserStatus(userId,status){
    if(access?.role!=='owner'||!['active','blocked','pending'].includes(status))return;
    const sb=getClient();if(!sb)return;
    const patch={status,approved_at:status==='active'?new Date().toISOString():null};
    const {error}=await sb.from('app_users').update(patch).eq('user_id',userId);
    if(error){alert('تعذر تحديث المستخدم: '+error.message);return;}await loadAdminUsers();
  }
  // New teacher accounts must prove a WhatsApp number before the owner activates
  // them. The step itself lives in js/features/teacher-admin.js; if that module
  // has not loaded yet, retry briefly instead of dropping the requirement.
  function offerPhoneStep(profile){
    let tries=0;
    const tick=()=>{
      const mod=globalThis.ImamApp?.TeacherAdmin;
      if(mod?.renderPhoneStep){try{Promise.resolve(mod.renderPhoneStep(profile)).catch(()=>{});}catch(_){ }return;}
      if(++tries<15)setTimeout(tick,400);
    };
    setTimeout(tick,150);
  }
  function injectAdminCard(){
    if(access?.role!=='owner'||adminCard)return;
    const pg=document.getElementById('pg-settings');if(!pg)return;
    const mod=globalThis.ImamApp?.TeacherAdmin;
    if(mod?.refresh){
      adminCard=true;
      try{Promise.resolve(mod.refresh()).catch(()=>{});}catch(_){ }
      return;
    }
    adminCard=document.createElement('div');adminCard.className='card wlq-access-card';adminCard.id='wlqAccessAdmin';
    adminCard.innerHTML=`<div class="ch">👥 صلاحيات الدخول</div><p class="txt-mut mb8" style="font-size:12px">أي حساب Google جديد يبدأ بحالة «في الانتظار». فعّل فقط المحفظين المصرح لهم باستخدام التطبيق.</p><div class="settings-actions mb8"><button type="button" class="btn btn-out btn-sm" data-auth-refresh>تحديث المستخدمين</button></div><div data-auth-users></div>`;
    pg.prepend(adminCard);adminCard.querySelector('[data-auth-refresh]').addEventListener('click',loadAdminUsers);loadAdminUsers();
  }
  let persistenceAttempted=false;
  async function requestDurableStorage(){
    // Browser-controlled storage durability request. Never blocks authentication;
    // cannot promise that the browser will grant persistence.
    if(persistenceAttempted)return;
    persistenceAttempted=true;
    try{
      const api=navigator?.storage;
      if(!api?.persisted||!api?.persist)return;
      const already=await api.persisted();
      const granted=already||await api.persist();
      globalThis.ImamApp=globalThis.ImamApp||{};
      globalThis.ImamApp.StoragePersistence={requested:true,granted:!!granted};
    }catch(_){/* private browsers may reject; keep normal local-first storage */}
  }
  async function afterAppInit(){requestDurableStorage();injectHeaderUser();injectAdminCard();try{globalThis.ImamApp?.RoleHome?.refresh?.();}catch(_){}try{globalThis.ImamApp?.AcademyTenancy?.initialize?.();}catch(err){console.warn("[academy workspace init]",err);}try{await globalThis.ImamApp?.Supervision?.initialize?.();}catch(err){console.warn("[supervisor startup]",err);}}
  async function getAccessToken(){
    const sb=getClient();if(!sb)return '';
    try{return (await sb.auth.getSession())?.data?.session?.access_token||'';}catch(_){return '';}
  }
  function isActive(){return access?.status==='active';}
  function isOwner(){return isActive()&&access?.role==='owner';}

  globalThis.WeLiveQuranAuth={config:CONFIG,beforeAppInit,afterAppInit,signInGoogle,signOut,getAccessToken,getClient,ensureSupabaseLibrary,getAccess:()=>access,isActive,isOwner,loadAdminUsers};
})();
