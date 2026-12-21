'use strict';
/* We Live Quran v10.10.0 — Guardian Phone + PIN Login (Stage 3.3 access polish).
   Public page: no teacher auth bootstrap and no direct table access. */
(function guardianPhoneLogin(){
  const SUPABASE_URL='https://svtcntalwfmexthcnvqe.supabase.co';
  const PUBLISHABLE_KEY='sb_publishable_qYw8VdT1IXQ5WsdB2rhtEA_F6dSAN-j';
  const form=document.getElementById('guardianLoginForm');
  const phone=document.getElementById('guardianPhone');
  const pin=document.getElementById('guardianPin');
  const submit=document.getElementById('guardianLoginSubmit');
  const state=document.getElementById('guardianLoginState');
  const forgotBtn=document.getElementById('guardianForgotBtn');
  const forgotState=document.getElementById('guardianForgotState');

  const forgotHelp=document.getElementById('guardianForgotHelp');
  const idleLabel=submit.textContent;
  let pending=false;
  function setState(kind,text){state.className=`guardian-login-state ${kind||''}`;state.textContent=text||'';}
  function setForgotState(kind,text){if(!forgotState)return;forgotState.className=`guardian-forgot-state ${kind||''}`;forgotState.textContent=text||'';}
  function setPending(kind){
    pending=!!kind;submit.disabled=pending;if(forgotBtn)forgotBtn.disabled=pending;
    phone.readOnly=pending;pin.readOnly=pending;
    submit.textContent=kind==='login'?'جارٍ التحقق…':idleLabel;
    submit.setAttribute('aria-busy',String(kind==='login'));
    forgotBtn?.setAttribute('aria-busy',String(kind==='reset'));
  }
  function invalid(field){field.setAttribute('aria-invalid','true');field.focus();}
  function clearInvalid(field){field.removeAttribute('aria-invalid');}
  function asciiDigits(value){
    return String(value||'')
      .replace(/[٠-٩]/g,ch=>String(ch.charCodeAt(0)-0x0660))
      .replace(/[۰-۹]/g,ch=>String(ch.charCodeAt(0)-0x06F0));
  }
  function normalizeForDisplay(value){
    const original=asciiDigits(value).trim();
    let v=original.replace(/[\s()-]/g,'');
    if(/^\+20(10|11|12|15)\d{8}$/.test(v))v=v.slice(1);
    if(/^0020(10|11|12|15)\d{8}$/.test(v))v=v.slice(2);
    if(/^20(10|11|12|15)\d{8}$/.test(v))return '0'+v.slice(2);
    return /^01(0|1|2|5)\d{8}$/.test(v)?v:original;
  }
  function validPhone(value){return /^01(0|1|2|5)\d{8}$/.test(value);}
  function normalizePin(value){return asciiDigits(value);}
  function validPin(value){return /^[0-9]{6}$/.test(value);}
  async function rpc(name,args){
    const controller=new AbortController();
    let timer;
    try{
      const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{reject(new Error('TIMEOUT'));controller.abort();},15000);});
      const request=(async()=>{
        const res=await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`,{
          method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','apikey':PUBLISHABLE_KEY},body:JSON.stringify(args||{}),signal:controller.signal
        });
        if(!res.ok)throw new Error(`HTTP_${res.status}`);
        return res.json();
      })();
      return await Promise.race([request,timeout]);
    }finally{clearTimeout(timer);}
  }

  async function requestPinReset(){
    if(pending)return;
    if(forgotHelp)forgotHelp.hidden=false;
    clearInvalid(phone);setState('','');
    const phoneValue=normalizeForDisplay(phone.value);phone.value=phoneValue;
    if(!validPhone(phoneValue)){setForgotState('error','اكتب رقم الهاتف المصري المسجل أولًا.');invalid(phone);return;}
    if(navigator.onLine===false){setForgotState('error','لا يوجد اتصال بالإنترنت. حاول عند توفر الاتصال.');return;}
    setPending('reset');setForgotState('loading','جارٍ إرسال طلب استعادة الرمز…');
    try{
      const out=await rpc('guardian_portal_request_pin_reset',{p_phone:phoneValue});
      if(out?.ok!==true)throw new Error('RESET_NOT_CONFIRMED');
      setForgotState('success','تم إرسال طلب استعادة الرمز. إذا كان الرقم مسجلًا، يمكن للمحفظ مراجعة الطلب وإنشاء رمز جديد. تواصل معه للحصول على الرمز.');
    }catch(err){
      setForgotState('error',navigator.onLine===false?'لا يوجد اتصال بالإنترنت. حاول عند توفر الاتصال.':err.message==='TIMEOUT'?'لم يصل تأكيد الطلب في الوقت المحدد. تحقق مع المحفظ قبل إعادة الإرسال.':'تعذر تأكيد إرسال الطلب الآن. حاول مرة أخرى بعد قليل.');
    }finally{setPending('');}
  }

  async function login(e){
    e.preventDefault();
    if(pending)return;
    clearInvalid(phone);clearInvalid(pin);setForgotState('','');
    const phoneValue=normalizeForDisplay(phone.value),pinValue=normalizePin(pin.value);
    phone.value=phoneValue;pin.value=pinValue;
    if(!validPhone(phoneValue)){setState('error','اكتب رقم هاتف مصري صحيح مثل ⁦٠١٢٣٤٥٦٧٨٩٠⁩.');invalid(phone);return;}
    if(!validPin(pinValue)){setState('error','رمز الدخول يجب أن يتكوّن من ٦ أرقام فقط.');invalid(pin);return;}
    if(navigator.onLine===false){setState('error','لا يوجد اتصال بالإنترنت. تسجيل الدخول يحتاج اتصالًا بالإنترنت.');return;}
    setPending('login');setState('loading','جارٍ التحقق من بيانات الدخول…');
    let navigating=false;
    try{
      const out=await rpc('guardian_portal_login',{p_phone:phoneValue,p_pin:pinValue});
      if(!out?.ok){
        if(out?.error==='TOO_MANY_ATTEMPTS')setState('error','تم إيقاف المحاولات مؤقتًا لكثرة المحاولات غير الصحيحة. حاول بعد ١٥ دقيقة.');
        else setState('error','رقم الهاتف أو رمز الدخول غير صحيح.');
        return;
      }
      const token=String(out.session_token||'');
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token))throw new Error('INVALID_SESSION');
      setState('success','تم التحقق بنجاح — جارٍ فتح صفحة الطالب…');
      const target=new URL('guardian-portal.html',location.href);target.hash='s='+token;
      location.replace(target.toString());navigating=true;
    }catch(err){
      setState('error',navigator.onLine===false?'لا يوجد اتصال بالإنترنت. تسجيل الدخول يحتاج اتصالًا بالإنترنت.':err.message==='TIMEOUT'?'استغرق التحقق وقتًا أطول من المتوقع. حاول مرة أخرى.':'تعذر تسجيل الدخول الآن. حاول مرة أخرى بعد قليل.');
    }finally{if(!navigating)setPending('');}
  }
  phone.addEventListener('input',()=>{clearInvalid(phone);});
  phone.addEventListener('blur',()=>{phone.value=normalizeForDisplay(phone.value);});
  pin.addEventListener('input',()=>{pin.value=normalizePin(pin.value);clearInvalid(pin);});
  form.addEventListener('submit',login);
  forgotBtn?.addEventListener('click',requestPinReset);
})();
