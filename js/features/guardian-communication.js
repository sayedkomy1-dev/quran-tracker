/* We Live Quran v10.10.0 — Guardian Communication Center
 * Manual WhatsApp handoff only: the app prepares messages and opens WhatsApp.
 * Final send remains an explicit user action in WhatsApp.
 */
(function(){
  'use strict';

  const GC={mode:'session',scope:'none',group:'',previewId:'',invalid:[],valid:[]};
  const $=id=>document.getElementById(id);
  const safe=s=>typeof esc==='function'?esc(String(s??'')):String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const today=()=>typeof localDateKey==='function'?localDateKey():new Date().toISOString().slice(0,10);
  const phoneOk=st=>/^20\d{10}$/.test(String(st?.phone||''));
  const activeStudentsGC=()=>students.filter(st=>!st.studentStatus||st.studentStatus==='active');
  const latestPresent=st=>sessions.filter(x=>x.studentId===st.id&&x.status==='حضر').sort((a,b)=>new Date(b.date)-new Date(a.date))[0]||null;
  const todayAbsentIds=()=>new Set(sessions.filter(x=>(x.sessionDate||String(x.date||'').slice(0,10))===today()&&x.status==='غاب').map(x=>x.studentId));

  function academyTail(){
    const lines=[];
    if(settings?.name)lines.push(`— ${settings.name}`);
    if(settings?.circle)lines.push(settings.circle);
    if(typeof ACADEMY_TAGLINE!=='undefined'&&ACADEMY_TAGLINE)lines.push(ACADEMY_TAGLINE);
    return lines.length?'\n\n'+lines.join('\n'):'';
  }

  function sectionText(sec){
    if(!sec)return'';
    if(sec.full)return `سورة ${sec.surah} كاملة`;
    if(sec.surah)return `سورة ${sec.surah} — الآيات ${sec.from||1}–${sec.to||sec.from||1}`;
    return'';
  }

  function assignmentLines(ses){
    const lines=[];
    if(ses?.new)lines.push(`📖 الحفظ: ${sectionText(ses.new)}`);
    if(ses?.rec)lines.push(`🔁 المراجعة القريبة: ${sectionText(ses.rec)}`);
    if(ses?.far)lines.push(`🔁 المراجعة البعيدة: ${sectionText(ses.far)}`);
    const j=[...(ses?.juz?.chips||[])];
    const sr=[...(ses?.surahReview?.chips||[])];
    const carry=(ses?.carryForward?.items||[]).map(x=>x.label||x.surahName).filter(Boolean);
    if(j.length)lines.push(`📚 مراجعة الأجزاء: ${j.join('، ')}`);
    if(sr.length)lines.push(`🕌 مراجعة السور: ${sr.join('، ')}`);
    if(carry.length)lines.push(`🔄 إعادة: ${carry.join('، ')}`);
    return lines;
  }

  /* rc20 — رابط بوابة ولي الأمر داخل الرسالة: رابط واحد لكل ولي أمر، ويفتح كل أبنائه */
  const portalLinkCache=new Map();
  function portalPhone(st){try{const GP=globalThis.ImamApp?.GuardianPortal;return GP?.studentPhone?String(GP.studentPhone(st?.id)||''):'';}catch(_){return '';}}
  async function resolvePortalLink(st){
    const phone=portalPhone(st);if(!phone)return '';
    const hit=portalLinkCache.get(phone);
    if(hit&&hit.url&&Date.now()-hit.at<30*60*1000)return hit.url;
    if(hit&&!hit.url&&Date.now()-hit.at<5*60*1000)return '';
    try{
      const GP=globalThis.ImamApp?.GuardianPortal;
      if(!GP?.publishGuardian)return '';
      const out=await GP.publishGuardian(phone);
      const url=String(out?.url||'');portalLinkCache.set(phone,{url,at:Date.now()});return url;
    }catch(err){console.warn('[guardian portal link]',err);portalLinkCache.set(phone,{url:'',at:Date.now()});return '';}
  }
  async function warmPortalLinks(list){
    const uniq=[...new Set((list||[]).map(st=>portalPhone(st)).filter(Boolean))];
    await Promise.all(uniq.map(phone=>{const st=(list||[]).find(x=>portalPhone(x)===phone);return st?resolvePortalLink(st):null;}));
  }
  function applyPortalLink(msg,st){
    const raw=String(msg||'');
    if(raw.indexOf('{{رابط_البوابة}}')<0)return raw;
    const url=(portalLinkCache.get(portalPhone(st))||{}).url||'';
    if(!url){
      const out=[];let dropping=false;
      for(const line of raw.split('\n')){
        if(line.trim().indexOf('🔗')===0)dropping=true;
        if(dropping){if(line.indexOf('{{رابط_البوابة}}')>=0)dropping=false;continue;}
        out.push(line);
      }
      return out.join('\n').replace(/\n{3,}/g,'\n\n').trim();
    }
    return raw.split('{{رابط_البوابة}}').join(url);
  }

  function guardianMessageRaw(st,mode=GC.mode){
    const ses=latestPresent(st);
    const d=new Date().toLocaleDateString('ar-EG',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
    if(mode==='session'){
      if(!ses)return `السلام عليكم ورحمة الله وبركاته 🌿\n\nولي أمر الطالب *${st.name}*،\nلا توجد حصة مكتملة مسجلة بعد لإعداد تقرير.\n${academyTail()}`;
      return buildWAMsg(st,ses);
    }
    if(mode==='absence'){
      const lines=assignmentLines(ses);
      let msg=`السلام عليكم ورحمة الله وبركاته 🌿\n\nولي أمر الطالب *${st.name}*،\n\nنحيطكم علمًا بغياب الطالب عن حصة اليوم:\n*${d}*\n`;
      if(lines.length)msg+=`\n📌 *للمتابعة قبل الحصة القادمة*\n${lines.join('\n')}\n`;
      msg+=`\nنسأل الله له التوفيق، وننتظره في الحصة القادمة بإذن الله.`;
      return msg+academyTail();
    }
    if(mode==='assignment'){
      const lines=assignmentLines(ses);
      let msg=`السلام عليكم ورحمة الله وبركاته 🌿\n\nتذكير لولي أمر الطالب *${st.name}* بالتكليف القادم:`;
      msg+=lines.length?`\n\n${lines.join('\n')}`:`\n\nلا يوجد تكليف مسجل حاليًا.`;
      if(ses?.notes?.trim())msg+=`\n\n📝 *ملاحظة المحفظ*\n${ses.notes.trim()}`;
      msg+=`\n\nبارك الله في جهده ووفقه لإتقان كتاب الله.`;
      return msg+academyTail();
    }
    const raw=$('broadcastText')?.value||'';
    return personalizeBroadcast(raw,st);
  }
  /* rc21 — ولي أمر عنده أكتر من ابن: رسالة واحدة، ورابط واحد، والأسماء كلها في السطر الأول. */
  function familyGroups(list){
    const map=new Map();
    (list||[]).forEach(st=>{
      const p=normalizeGuardianPhone(st&&st.phone)||String(st&&st.phone||'');
      if(!map.has(p))map.set(p,[]);
      map.get(p).push(st);
    });
    return [...map.entries()].map(([phone,members])=>({
      phone,
      rep:members[0],
      ids:members.map(x=>String(x.id)),
      names:members.map(x=>String(x.name||'').trim()).filter(Boolean)
    }));
  }
  function familyNamesText(names){
    const n=(names||[]).filter(Boolean);
    if(n.length<=1)return n[0]||'';
    return n.slice(0,-1).join('، ')+' و'+n[n.length-1];
  }
  function guardianMessage(st,mode=GC.mode){
    let msg=applyPortalLink(guardianMessageRaw(st,mode),st);
    const fam=st&&st.__family;
    if(fam&&Array.isArray(fam.names)&&fam.names.length>1){
      const names=familyNamesText(fam.names);
      const first=String(st.name||'').trim();
      msg=msg.split(`ولي أمر الطالب ${first}`).join(`ولي أمر الطلاب ${names}`);
      msg=msg.split(`ولي أمر الطالب *${first}*`).join(`ولي أمر الطلاب *${names}*`);
      msg=msg.split(`الطالب ${first}`).join(`الطلاب ${names}`);
    }
    return msg;
  }

  /* نسخ آمن: كان في app.js، نُقل هنا لتبقى نافذة التواصل تنفيذًا واحدًا. */
  async function copyTextSafe(text){
    try{await navigator.clipboard.writeText(text);return true;}catch(_){}
    const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';
    document.body.appendChild(ta);ta.select();let ok=false;
    try{ok=document.execCommand('copy');}catch(_){}
    ta.remove();return ok;
  }

  function selectedStudents(){return activeStudentsGC().filter(st=>broadcastSelected.has(st.id));}
  function refreshValidation(){
    const selected=selectedStudents();
    GC.valid=selected.filter(phoneOk);GC.invalid=selected.filter(st=>!phoneOk(st));
    const count=$('broadcastCount');if(count)count.textContent=`${selected.length} محدد`;
    const valid=$('guardianValidCount');if(valid)valid.textContent=String(GC.valid.length);
    const invalid=$('guardianInvalidCount');if(invalid)invalid.textContent=String(GC.invalid.length);
    const box=$('guardianPhoneIssues');
    if(box){
      if(!GC.invalid.length){box.hidden=true;box.innerHTML='';}
      else{box.hidden=false;box.innerHTML=`<strong>⚠️ ${GC.invalid.length} رقم يحتاج مراجعة قبل الإرسال</strong><div>${GC.invalid.slice(0,6).map(st=>`<span>${safe(st.name)}</span>`).join('')}${GC.invalid.length>6?`<span>+${GC.invalid.length-6}</span>`:''}</div>`;}
    }
  }

  function setGuardianMode(mode){
    GC.mode=mode;
    document.querySelectorAll('[data-guardian-mode]').forEach(b=>b.classList.toggle('on',b.dataset.guardianMode===mode));
    const custom=$('guardianCustomPanel');if(custom)custom.hidden=mode!=='custom';
    const note=$('guardianModeHint');if(note){
      const hints={session:'يُنشئ تقرير آخر حصة مكتملة لكل طالب تلقائيًا.',absence:'رسالة غياب محترمة مع تذكير بالتكليف السابق.',assignment:'تذكير مباشر بالتكليف القادم لكل طالب.',custom:'رسالة واحدة قابلة للتخصيص باسم الطالب وولي الأمر.'};note.textContent=hints[mode]||'';
    }
    updateBroadcastPreview();
  }

  function populateGroups(){
    const sel=$('guardianGroup');if(!sel)return;
    const groups=[...new Set(activeStudentsGC().map(s=>String(s.group||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
    sel.innerHTML='<option value="">اختر المجموعة...</option>'+groups.map(g=>`<option value="${safe(g)}">${safe(g)}</option>`).join('');
  }

  function scopeIds(mode){
    const active=activeStudentsGC();
    if(mode==='all')return new Set(active.map(s=>s.id));
    if(mode==='today')return new Set((typeof expectedStudentsForDate==='function'?expectedStudentsForDate(today()):[]).map(s=>s.id));
    if(mode==='absent')return todayAbsentIds();
    if(mode==='group')return new Set(active.filter(s=>String(s.group||'')===String($('guardianGroup')?.value||'')).map(s=>s.id));
    return new Set();
  }

  function setBroadcastRecipients(mode){
    GC.scope=mode;
    if(mode!=='manual'){
      broadcastSelected=scopeIds(mode);
    }
    document.querySelectorAll('[data-guardian-scope]').forEach(b=>b.classList.toggle('on',b.dataset.guardianScope===mode));
    renderBroadcastRecipients();updateBroadcastPreview();
  }

  function renderBroadcastRecipients(){
    const el=$('broadcastRecipients');if(!el)return;
    const q=($('broadcastSearch')?.value||'').trim().toLowerCase();
    const rows=activeStudentsGC().filter(st=>!q||[st.name,st.parent,st.group,st.phone].some(v=>String(v||'').toLowerCase().includes(q)));
    el.innerHTML=rows.map(st=>{
      const valid=phoneOk(st),checked=broadcastSelected.has(st.id);
      return `<label class="recipient-item ${valid?'':'phone-invalid'}"><input type="checkbox" ${checked?'checked':''} onchange="toggleBroadcastRecipient('${safe(st.id)}',this.checked)"><span><strong>${safe(st.name)}</strong><small>${safe(st.parent||'ولي الأمر')} · ${st.group?safe(st.group)+' · ':''}<b dir="ltr">${safe(st.phone||'لا يوجد رقم')}</b></small></span><em class="guardian-phone-state ${valid?'ok':'bad'}">${valid?'✓ صالح':'مراجعة'}</em></label>`;
    }).join('')||'<div class="txt-mut" style="padding:12px">لا توجد نتائج.</div>';
    refreshValidation();refreshPreviewStudents();
  }

  function toggleBroadcastRecipient(id,checked){
    GC.scope='manual';
    document.querySelectorAll('[data-guardian-scope]').forEach(b=>b.classList.remove('on'));
    if(checked)broadcastSelected.add(id);else broadcastSelected.delete(id);
    refreshValidation();refreshPreviewStudents();updateBroadcastPreview();
  }

  function refreshPreviewStudents(){
    const sel=$('guardianPreviewStudent');if(!sel)return;
    const list=selectedStudents();
    const keep=GC.previewId&&list.some(s=>s.id===GC.previewId)?GC.previewId:(list[0]?.id||'');GC.previewId=keep;
    sel.innerHTML=list.length?list.map(st=>`<option value="${safe(st.id)}" ${st.id===keep?'selected':''}>${safe(st.name)}</option>`).join(''):'<option value="">لا يوجد مستلم محدد</option>';
  }

  function updateBroadcastCount(){refreshValidation();}

  let portalWarming=false;
  function updateBroadcastPreview(){
    try{
      if(!portalWarming){
        const need=selectedStudents().some(st=>{const p=portalPhone(st);return p&&!portalLinkCache.has(p);});
        if(need){
          portalWarming=true;
          warmPortalLinks(selectedStudents()).then(()=>{portalWarming=false;updateBroadcastPreview();}).catch(()=>{portalWarming=false;});
        }
      }
    }catch(_){ }
    refreshValidation();refreshPreviewStudents();
    const el=$('broadcastPreview');if(!el)return;
    const st=students.find(x=>x.id===($('guardianPreviewStudent')?.value||GC.previewId))||selectedStudents()[0];
    if(!st){el.innerHTML='<div class="txt-mut">حدد طالبًا لعرض معاينة الرسالة.</div>';return;}
    GC.previewId=st.id;
    const msg=guardianMessage(st);
    el.innerHTML=`<div class="preview-title"><span>معاينة: ${safe(st.name)}</span><small>${safe(st.parent||'ولي الأمر')}</small></div><div class="preview-msg">${safe(msg).replace(/\n/g,'<br>')}</div>`;
  }

  function presetById(id){
    const P=globalThis.GuardianMessagePresets;if(!P||!Array.isArray(P.templates))return null;
    const key=String(id||'');return P.templates.find(t=>t&&t.id===key)||null;
  }
  function broadcastPresetText(type){
    const rawType=String(type||'');
    if(rawType.indexOf('preset:')===0){const t=presetById(rawType.slice(7));if(t)return String(t.body||'');}
    const academy=settings.circle||((typeof ACADEMY_NAME!=='undefined'&&ACADEMY_NAME)||'');
    let footer=[academy,(typeof ACADEMY_TAGLINE!=='undefined'?ACADEMY_TAGLINE:'')].filter(Boolean).join('\n');
    const fb=String(settings?.facebookUrl||'').trim();
    if(fb)footer+=`\n\nتابعونا على فيسبوك:\n${fb}`;
    const portalBlock=`\n\n🔗 رابط بوابة ابنكم (حفظ ومراجعة وحسنات، من غير تسجيل دخول):\n{{رابط_البوابة}}`;
    const map={
      general:`السلام عليكم ورحمة الله وبركاته 🌿\n\nولي أمر الطالب {{اسم_الطالب}}،\n\n[اكتب رسالتك هنا]\n\nجزاكم الله خيرًا.\n${footer}${portalBlock}`,
      schedule:`السلام عليكم ورحمة الله وبركاته 🌿\n\nولي أمر الطالب {{اسم_الطالب}}،\nنحيطكم علمًا بتغيير موعد الحصة.\n\n🕐 الموعد الجديد: [اكتب اليوم والساعة]\n\nنرجو تأكيد الاطلاع، وجزاكم الله خيرًا.\n${footer}`,
      holiday:`السلام عليكم ورحمة الله وبركاته 🌿\n\nنحيطكم علمًا بأن الحصص ستكون إجازة في: [اكتب التاريخ/الفترة]\nوتُستأنف الحصص بإذن الله في: [اكتب الموعد].\n\n${footer}`,
      greeting:`السلام عليكم ورحمة الله وبركاته 🌿\n\nيتقدم ${academy||'فريق التحفيظ'} بأطيب التهاني لأسرتكم الكريمة بمناسبة [اكتب المناسبة].\nنسأل الله أن يجعل أبناءنا من أهل القرآن وخاصته.\n\n${footer}`,
      reminder:`السلام عليكم ورحمة الله وبركاته 🌿\n\nتذكير لولي أمر الطالب {{اسم_الطالب}}:\n[اكتب التذكير هنا]\n\nجزاكم الله خيرًا.\n${footer}${portalBlock}`
    };return map[type]||map.general;
  }

  function applyBroadcastPreset(){
    const ta=$('broadcastText'),val=$('broadcastPreset')?.value||'general';
    if(ta)ta.value=broadcastPresetText(val);
    const box=$('broadcastPresetWhen'),preset=val.indexOf('preset:')===0?presetById(val.slice(7)):null;
    if(box){if(preset&&preset.whenToSend){box.textContent=preset.whenToSend;box.hidden=false;}else{box.textContent='';box.hidden=true;}}
    updateBroadcastPreview();
  }
  function insertBroadcastVar(v){const ta=$('broadcastText');if(!ta)return;const a=ta.selectionStart||0,b=ta.selectionEnd||a;ta.value=ta.value.slice(0,a)+v+ta.value.slice(b);ta.focus();ta.setSelectionRange(a+v.length,a+v.length);updateBroadcastPreview();}

  async function copyBroadcastMessage(){
    const st=students.find(x=>x.id===($('guardianPreviewStudent')?.value||GC.previewId))||selectedStudents()[0];
    if(!st){toast('حدد طالبًا أولاً','error');return;}
    const ok=await copyTextSafe(guardianMessage(st));toast(ok?'تم نسخ المعاينة':'تعذر النسخ',ok?'success':'error');
  }

  /* ── قائمة البث: تنفيذ واحد فقط هنا ──────────────────────────────
     لا نسخة ثانية في app.js ولا ملف استمرار منفصل. الحالة: تاريخ القائمة،
     ومن أُرسل له فعلًا (done) لا موضع مؤشر فقط، والنص المحفوظ مع القائمة. */
  const BATCH_KEY='wlq:broadcast-batch:v1';
  const BQ={date:'',queue:[],done:[],text:'',preset:'general',edited:false,owner:''};
  const MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  const AR='٠١٢٣٤٥٦٧٨٩';
  const arNum=n=>String(n).replace(/\d/g,d=>AR[Number(d)]);
  function batchDateLabel(){
    if(!BQ.date)return '';
    const [y,m,d]=BQ.date.split('-').map(Number);
    if(!y||!m||!d)return '';
    return `${arNum(d)} ${MONTHS[m-1]}`;
  }
  /* الهاتف يتناقل بين المحفظين: قائمة محفظ لا تُستأنف لمحفظ آخر. */
  function teacherIdentity(){
    try{const a=globalThis.WeLiveQuranAuth&&globalThis.WeLiveQuranAuth.getAccess?globalThis.WeLiveQuranAuth.getAccess():null;const u=a&&a.user;if(u)return String(u.email||u.id||'');}catch(_){}
    try{if(typeof settings!=='undefined'&&settings&&settings.name)return 'teacher:'+String(settings.name)+'|'+String(settings.circle||'');}catch(_){}
    return '';
  }
  function saveBatch(){
    if(!BQ.queue.length){clearBatch();return;}
    try{
      sessionStorage.setItem(BATCH_KEY,JSON.stringify({v:1,date:BQ.date,queue:BQ.queue.map(st=>st.id),done:BQ.done.slice(),text:BQ.text,preset:BQ.preset,edited:!!BQ.edited,owner:BQ.owner||teacherIdentity(),at:Date.now()}));
    }catch(_){}
  }
  function clearBatch(){
    BQ.date='';BQ.queue=[];BQ.done=[];BQ.edited=false;
    try{sessionStorage.removeItem(BATCH_KEY);}catch(_){}
  }
  function readBatch(){
    try{const raw=JSON.parse(sessionStorage.getItem(BATCH_KEY)||'null');return raw&&Array.isArray(raw.queue)&&raw.queue.length?raw:null;}catch(_){return null;}
  }
  function remaining(){return BQ.queue.filter(st=>!BQ.done.includes(String(st.id)));}
  function nextStudent(){return remaining()[0]||null;}

  /* صندوق تقدّم واحد فقط، يحمل العدد والتاريخ والاسم التالي. */
  function renderProgress(){
    const p=$('broadcastProgress');if(!p)return;
    if(!BQ.queue.length){p.style.display='none';p.innerHTML='';return;}
    const total=BQ.queue.length,done=BQ.done.length,next=nextStudent();
    const pct=total?Math.round(done/total*100):0;
    const label=`تم ${arNum(done)} من ${arNum(total)}${BQ.date?` · قائمة ${batchDateLabel()}`:''}`;
    p.style.display='block';
    p.innerHTML=
      `<div class="guardian-queue-head"><strong>${label}</strong>${next?`<span>التالي: ${safe(next.name)}</span>`:'<span>اكتملت القائمة</span>'}</div>`+
      `<div class="guardian-progress-track"><i style="width:${pct}%"></i></div>`+
      (BQ.edited&&next?`<p class="guardian-queue-note">النص تغيّر: الرسائل المتبقية (${arNum(remaining().length)}) ستُرسل بالنص المعدّل، والذي أُرسل قبل التعديل يبقى كما كان.</p>`:'')+
      `<p>${next?'بعد إرسال الرسالة في WhatsApp ارجع واضغط «التالي».':'وصلت لنهاية القائمة.'}</p>`+
      `<div class="guardian-queue-actions">${next?'<button class="btn btn-wa btn-sm" onclick="sendNextBroadcast()">فتح الرسالة التالية ←</button>':''}<button class="btn btn-sm guardian-queue-cancel" onclick="cancelBroadcastQueue()">إنهاء القائمة</button></div>`;
  }

  function restoreBatch(){
    const saved=readBatch();
    if(!saved)return false;
    const me=teacherIdentity();
    if(saved.owner&&me&&saved.owner!==me){clearBatch();return false;}   // محفظ آخر على نفس الهاتف
    const ids=new Set(saved.queue.map(String));
    const list=students.filter(st=>ids.has(String(st.id)));
    if(!list.length){clearBatch();return false;}
    BQ.date=saved.date||'';BQ.queue=list;BQ.done=(saved.done||[]).map(String);BQ.text=typeof saved.text==='string'?saved.text:'';BQ.preset=saved.preset||'general';BQ.edited=!!saved.edited;ownerSet(saved.owner||me);
    broadcastSelected=new Set(list.map(st=>st.id));
    broadcastQueue=list;broadcastQueueIndex=BQ.done.length;
    if($('broadcastText')&&BQ.text)$('broadcastText').value=BQ.text;
    if($('broadcastPreset')&&BQ.preset)$('broadcastPreset').value=BQ.preset;
    try{renderBroadcastRecipients();}catch(_){}
    try{updateBroadcastPreview();}catch(_){}
    renderProgress();
    return true;
  }
  function ownerSet(v){BQ.owner=v||teacherIdentity();}

  function openBroadcastComposer(options={}){
    GC.mode=options.mode||'session';GC.scope='none';GC.previewId='';broadcastSelected=new Set();broadcastQueue=[];broadcastQueueIndex=0;
    populateGroups();
    if($('broadcastPreset'))$('broadcastPreset').value='general';
    if($('broadcastText'))$('broadcastText').value=broadcastPresetText('general');
    if($('broadcastSearch'))$('broadcastSearch').value='';
    if($('broadcastProgress')){$('broadcastProgress').style.display='none';$('broadcastProgress').innerHTML='';}
    setGuardianMode(GC.mode);
    const resumed=restoreBatch();
    if(!resumed)setBroadcastRecipients(options.scope||'none');
    $('broadcastModal')?.classList.add('open');
    setTimeout(()=>{warmPortalLinks(selectedStudents()).then(()=>updateBroadcastPreview());},150);
  }

  function closeBroadcastComposer(){
    $('broadcastModal')?.classList.remove('open');
    saveBatch();
    if(!BQ.queue.length){broadcastQueue=[];broadcastQueueIndex=0;}
  }

  function startBroadcastQueue(){
    refreshValidation();
    if(!GC.valid.length){toast(GC.invalid.length?'راجع أرقام واتساب المحددة أولاً':'حدد ولي أمر واحدًا على الأقل','error');return;}
    if(BQ.queue.length&&remaining().length&&!confirm('هناك قائمة جارية. أتبدأ قائمة جديدة وتُلغي المتبقي منها؟'))return;
    const groups=familyGroups(GC.valid);
    BQ.date=today();BQ.queue=groups.map(gp=>Object.assign({},gp.rep,{__family:gp}));BQ.done=[];BQ.edited=false;ownerSet(teacherIdentity());
    BQ.text=$('broadcastText')?.value||'';BQ.preset=$('broadcastPreset')?.value||'general';
    broadcastQueue=BQ.queue;broadcastQueueIndex=0;
    if(GC.invalid.length)toast(`سيتم تجاهل ${GC.invalid.length} رقم غير صالح`,'error');
    const needLink=BQ.queue.some(st=>{const p=portalPhone(st);return p&&!portalLinkCache.has(p);});
    if(needLink){warmPortalLinks(BQ.queue).then(()=>sendNextBroadcast()).catch(()=>sendNextBroadcast());}
    else sendNextBroadcast();
  }

  function sendNextBroadcast(){
    const st=nextStudent();
    if(!st){broadcastQueueIndex=BQ.done.length;renderProgress();toast('اكتملت قائمة التواصل','success');saveBatch();return;}
    const text=guardianMessage(st);
    openWhatsApp(st,text);
    BQ.done.push(String(st.id));
    broadcastQueueIndex=BQ.done.length;
    BQ.text=$('broadcastText')?.value||BQ.text;
    saveBatch();renderProgress();
  }

  function cancelBroadcastQueue(){
    if(!BQ.queue.length){toast('لا توجد قائمة جارية','info');return;}
    clearBatch();broadcastQueue=[];broadcastQueueIndex=0;renderProgress();toast('أُنهيت القائمة','success');
  }

  /* تعديل النص بعد بدء القائمة: يصل للمتبقّين، ويُقال بوضوح، ولا يُعاد كتابة ما أُرسل. */
  function onBroadcastTextEdited(){
    if(!BQ.queue.length||!remaining().length)return;
    const v=$('broadcastText')?.value||'';
    if(v===BQ.text)return;
    BQ.text=v;BQ.edited=true;saveBatch();renderProgress();
  }

  function guardianOpenInvalidStudents(){
    if(!GC.invalid.length){toast('لا توجد أرقام تحتاج مراجعة','success');return;}
    const names=GC.invalid.map(s=>s.name).join('، ');alert(`راجع رقم واتساب للطلاب:\n${names}\n\nيمكن تعديل الرقم من ملف الطالب.`);
  }

  function guardianSelectPreview(){GC.previewId=$('guardianPreviewStudent')?.value||'';updateBroadcastPreview();}
  function guardianGroupChanged(){if($('guardianGroup')?.value)setBroadcastRecipients('group');}

  function initQueue(){
    const ta=$('broadcastText');
    if(ta&&!ta.__wlqBatchHook){ta.__wlqBatchHook=1;ta.addEventListener('input',onBroadcastTextEdited);}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initQueue,{once:true});else initQueue();

  /* ── نسخ أرقام كل أولياء الأمور ──────────────────────────────────
     نسخ محلي فقط: مفيش أي رقم بيطلع من الجهاز ولا أي طلب شبكة هنا.
     الصيغة دولية +20xxxxxxxxxx، رقم واحد في كل سطر، من غير تكرار،
     والرقم الناقص أو غير الصالح مايتحطش ويُبلَّغ بعدده. */
  function normalizeGuardianPhone(raw){
    let p=String(raw||'').replace(/\D/g,'');
    if(p.startsWith('0020'))p=p.slice(2);
    if(/^01[0125]\d{8}$/.test(p))p='20'+p.slice(1);
    if(/^20\d{10}$/.test(p))return '+'+p;
    if(p.startsWith('0'))return '';          /* رقم محلي مكسور أو ناقص: مايتنسخش */
    if(/^\d{10,15}$/.test(p))return '+'+p;
    return '';
  }
  function collectGuardianPhones(){
    const list=activeStudentsGC(),seen=new Set(),lines=[],dropped=[];
    let dupes=0;
    list.forEach(st=>{
      const p=normalizeGuardianPhone(st&&st.phone);
      if(!p){dropped.push(st);return;}
      if(seen.has(p)){dupes++;return;}
      seen.add(p);lines.push(p);
    });
    return {lines,dropped,dupes,total:list.length};
  }
  async function copyAllGuardianPhones(){
    const {lines,dropped,dupes}=collectGuardianPhones();
    const wrap=$('guardianPhonesFallbackWrap'),box=$('guardianPhonesFallback');
    if(!lines.length){
      if(wrap)wrap.hidden=true;
      toast('لا يوجد رقم ولي أمر صالح لنسخه','error');
      return {ok:false,copied:0,dropped:dropped.length,dupes:dupes,text:''};
    }
    const text=lines.join('\n');
    const ok=await copyTextSafe(text);
    if(ok){
      if(wrap)wrap.hidden=true;
      if(box)box.value='';
      toast(`تم نسخ ${lines.length} رقم${dropped.length?` — ${dropped.length} رقم اتشال لأنه غير صالح`:''}`,'success');
      return {ok:true,copied:lines.length,dropped:dropped.length,dupes:dupes,text};
    }
    /* الموبايل ممكن يرفض الـclipboard: صندوق نص محدد كله جاهز للنسخ اليدوي. */
    if(box){box.value=text;}
    if(wrap)wrap.hidden=false;
    if(box){box.focus();box.select();}
    toast(`تعذر النسخ المباشر — النص محدد، اضغط نسخ`,'error');
    return {ok:false,copied:0,dropped:dropped.length,dupes:dupes,text,fallback:true};
  }

  Object.assign(globalThis,{openBroadcastComposer,closeBroadcastComposer,cancelBroadcastQueue,guardianRenderQueue:renderProgress,setGuardianMode,setBroadcastRecipients,renderBroadcastRecipients,toggleBroadcastRecipient,updateBroadcastCount,updateBroadcastPreview,broadcastPresetText,applyBroadcastPreset,insertBroadcastVar,copyBroadcastMessage,startBroadcastQueue,sendNextBroadcast,guardianOpenInvalidStudents,guardianSelectPreview,guardianGroupChanged,copyAllGuardianPhones,collectGuardianPhones,normalizeGuardianPhone});
})();
