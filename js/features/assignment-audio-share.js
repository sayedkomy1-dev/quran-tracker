'use strict';
/* RC17 — offline assignment-audio outbox + direct guardian WhatsApp link.
   WhatsApp deep links can prefill a message to a number; they cannot silently attach/send a file.
   This module therefore offers a private, expiring audio link plus native file sharing as a separate action. */
(function teacherAssignmentAudio(g){
  const $=id=>g.document?.getElementById?.(id);
  const BUCKET='teacher-assignment-audio',DB_NAME='imam-teacher-assignment-audio-outbox-v1',STORE='items',LINK_TTL=30*24*60*60;
  let dbPromise=null,working=false,lastItemId='';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function say(msg,type='info'){try{if(typeof g.toast==='function')g.toast(msg,type);else if($('teacherAssignmentAudioStatus'))$('teacherAssignmentAudioStatus').textContent=msg;}catch(_){} }
  function resolveGuardian(studentId){
    const student=(g.ImamApp?.State?.students||[]).find(s=>String(s.id)===String(studentId));
    const phone=typeof g.normalizeWhatsAppPhone==='function'?g.normalizeWhatsAppPhone(student?.phone||''):String(student?.phone||'').replace(/\D/g,'');
    return {student,phone,valid:/^20(10|11|12|15)\d{8}$/.test(phone)};
  }
  function populateReciters(){const select=$('teacherAssignmentAudioReciter'),map=g.ImamQuranAudioExport?.RECITERS;if(!select||!map)return;const current=select.value||'mishary';select.replaceChildren(...Object.entries(map).map(([id,row])=>{const o=g.document.createElement('option');o.value=id;o.textContent=String(row.label||id).replace(/^الشيخ\s*/,'');return o;}));select.value=map[current]?current:(map.mishary?'mishary':Object.keys(map)[0]);}
  function sectionSignature(section){
    if(section?.segments?.length)return section.segments.map(x=>`${x.chapter}:${x.from}-${x.to}`).join(',');
    return section?[section.surahId,section.surah,section.from,section.to,section.full?'1':'0'].join('|'):'';
  }
  function juzNames(){return (typeof JZ!=='undefined'&&Array.isArray(JZ))?JZ:[];}
  // A hizb or a rub' can cross a surah boundary: build the exact ordered segments
  // from the app's own structure metadata, never from a guess.
  function reviewSegments(kind){
    const rt=g.ImamApp?.RevisionQuranText;if(!rt?.segments)return null;
    const collect=(juz,quarters)=>{const out=[];for(const q of quarters){for(const r of rt.segments(juz,q)){if(r&&r.chapter&&r.to>=r.from)out.push({chapter:Number(r.chapter),from:Number(r.from),to:Number(r.to)});}}return out;};
    let segs=null;
    if(kind==='hizb'){
      const juz=Number($('hizb-j')?.value||0),hizb=Number($('hizb-h')?.value||0);
      if(!juz||!hizb)return null;
      segs=collect(juz,hizb===1?[1,2,3,4]:[5,6,7,8]);
    }else if(kind==='rub'){
      const juz=Number($('rub-j')?.value||0),quarter=Number($('rub-q')?.value||0);
      if(!juz||!quarter)return null;
      segs=collect(juz,[quarter]);
    }else if(kind==='juz'){
      const list=(typeof juzChips!=='undefined'&&Array.isArray(juzChips))?juzChips:[];
      const carry=g.ImamApp?.RecitationCarry,names=juzNames();
      if(!carry?.parseJuzChip||!list.length)return null;
      const out=[];
      for(const chip of list){
        const parsed=carry.parseJuzChip(chip,names);if(!parsed)continue;
        const idx=names.indexOf(parsed.juzName)+1;if(idx<=0)continue;
        out.push(...collect(idx,parsed.quarter?[parsed.quarter]:[1,2,3,4,5,6,7,8]));
      }
      segs=out;
    }
    if(!segs||!segs.length)return null;
    const seen=new Set(),uniq=[];
    for(const seg of segs){const key=`${seg.chapter}:${seg.from}-${seg.to}`;if(seen.has(key))continue;seen.add(key);uniq.push(seg);}
    return uniq;
  }
  function reviewLabel(kind){
    const names=juzNames(),ord=['الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن'];
    if(kind==='hizb'){
      const juz=Number($('hizb-j')?.value||0),hizb=Number($('hizb-h')?.value||0);
      return `مراجعة الحزب ${hizb===1?'الأول':'الثاني'} من ${names[juz-1]||''}`.trim();
    }
    if(kind==='rub'){
      const juz=Number($('rub-j')?.value||0),quarter=Number($('rub-q')?.value||0);
      return `مراجعة الربع ${ord[quarter-1]||quarter} (${quarter}/8) من ${names[juz-1]||''}`.trim();
    }
    const list=(typeof juzChips!=='undefined'&&Array.isArray(juzChips))?juzChips:[];
    return `مراجعة ${list.join('، ')}`.trim();
  }
  function currentSignature(key){try{return sectionSignature(typeof g.readSection==='function'?g.readSection(key||'new'):null);}catch(_){return '';}}
  function resolveSection(kind){
    if(kind==='surah'){
      const chips=(typeof surahReviewChips!=='undefined'&&Array.isArray(surahReviewChips))?surahReviewChips:[];
      const name=String(chips[0]||'').replace(/^سورة\s+/,'').trim();if(!name)return null;
      const list=(typeof S!=='undefined'&&Array.isArray(S))?S:[];const idx=list.findIndex(x=>x&&x.n===name);
      if(idx<0)return null;const total=Number(list[idx].a)||0;if(!total)return null;
      return {surahId:idx+1,surah:name,from:1,to:total,full:true};
    }
    if(kind==='juz'||kind==='hizb'||kind==='rub'){
      const segs=reviewSegments(kind);if(!segs)return null;
      const first=segs[0],list=(typeof S!=='undefined'&&Array.isArray(S))?S:[];
      return {segments:segs,label:reviewLabel(kind),surahId:first.chapter,surah:list[first.chapter-1]?.n||'',from:first.from,to:first.to,full:false};
    }
    return typeof g.readSection==='function'?g.readSection(kind):null;
  }
  function localId(){try{return g.crypto.randomUUID();}catch(_){return `assignment-${Date.now()}-${Math.random().toString(36).slice(2,10)}`;}}
  function client(){return g.WeLiveQuranAuth?.getClient?.()||null;}
  function authReady(){return !!(g.WeLiveQuranAuth?.isActive?.()&&client());}
  function openDb(){if(!g.indexedDB)return Promise.reject(Error('AUDIO_OUTBOX_UNAVAILABLE'));if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const req=g.indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE)){const st=req.result.createObjectStore(STORE,{keyPath:'id'});st.createIndex('createdAt','createdAt');}};req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();dbPromise=null;};resolve(db);};req.onerror=()=>reject(req.error||Error('AUDIO_OUTBOX_OPEN'));}).catch(e=>{dbPromise=null;throw e;});return dbPromise;}
  async function put(item){const db=await openDb();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(item);tx.oncomplete=()=>resolve(item);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
  async function get(id){const db=await openDb();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readonly'),req=tx.objectStore(STORE).get(String(id));req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);tx.onerror=()=>reject(tx.error);});}
  async function all(){const db=await openDb();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readonly'),req=tx.objectStore(STORE).getAll();req.onsuccess=()=>resolve((req.result||[]).sort((a,b)=>Number(b.createdAt)-Number(a.createdAt)));req.onerror=()=>reject(req.error);tx.onerror=()=>reject(tx.error);});}
  async function remove(id){const db=await openDb();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).delete(String(id));tx.oncomplete=()=>resolve(true);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
  async function uploadAndSign(item){
    if(g.navigator?.onLine===false)throw Error('OFFLINE');if(!authReady())throw Error('TEACHER_AUTH_REQUIRED');
    const sb=client(),{data:userData,error:userError}=await sb.auth.getUser();if(userError||!userData?.user?.id)throw Error('TEACHER_AUTH_REQUIRED');
    if(!item.path)item.path=`${userData.user.id}/${item.id}.mp3`;
    if(!item.uploaded){
      const {error}=await sb.storage.from(BUCKET).upload(item.path,item.blob,{contentType:'audio/mpeg',upsert:false,cacheControl:'3600'});
      if(error){const existing=await sb.storage.from(BUCKET).createSignedUrl(item.path,60).catch(()=>null);if(!existing?.data?.signedUrl)throw error;}
      item.uploaded=true;await put(item);
    }
    const {data,error}=await sb.storage.from(BUCKET).createSignedUrl(item.path,LINK_TTL);if(error||!data?.signedUrl)throw error||Error('SIGNED_URL_FAILED');
    item.signedUrl=data.signedUrl;item.expiresAt=Date.now()+LINK_TTL*1000;item.status=item.lastOpenedAt?'awaiting_confirmation':'ready';item.lastError='';await put(item);return item;
  }
  async function flushItem(id){const item=await get(id);if(!item||item.status==='sent')return item;try{return await uploadAndSign(item);}catch(err){item.status='queued';item.lastError=String(err?.message||err);await put(item);return item;}}
  async function flushQueue(){if(working||g.navigator?.onLine===false||!authReady())return;working=true;try{for(const item of await all()){if(g.navigator?.onLine===false)break;if(item.status==='sent')continue;if(!item.signedUrl||Number(item.expiresAt||0)<Date.now())await flushItem(item.id);}await renderQueue();}catch(err){console.warn('[assignment audio outbox]',err);}finally{working=false;}}
  const KINDS={
    new:{heading:'تكليف الحفظ الجديد',short:'حفظ جديد',empty:'حدد الحفظ الجديد أولًا'},
    rec:{heading:'تكليف المراجعة القريبة',short:'مراجعة قريبة',empty:'حدد المراجعة القريبة أولًا'},
    far:{heading:'تكليف المراجعة البعيدة',short:'مراجعة بعيدة',empty:'حدد المراجعة البعيدة أولًا'},
    surah:{heading:'تكليف السورة',short:'سورة',empty:'اختر سورة من مراجعة السور أولًا'},
    juz:{heading:'تكليف مراجعة الأجزاء',short:'مراجعة أجزاء',empty:'أضف الجزء أو الحزب أو الربع إلى قائمة المراجعة أولًا'},
    hizb:{heading:'تكليف مراجعة الأحزاب',short:'مراجعة أحزاب',empty:'اختر الجزء والحزب أولًا'},
    rub:{heading:'تكليف مراجعة الأرباع',short:'مراجعة أرباع',empty:'اختر الجزء والربع أولًا'}
  };
  function kindOf(item){const k=String(item?.kind||'new');return KINDS[k]?k:'new';}
  function rangeText(assignment){
    if(assignment?.label)return assignment.label;
    return assignment?.full?`سورة ${assignment.surah} كاملة`:`سورة ${assignment.surah}، الآيات ${assignment.from}–${assignment.to}`;
  }
  function assignmentText(item){
    const meta=KINDS[kindOf(item)];
    const lines=[
      `${meta.heading} للطالب ${item.studentName}: ${rangeText(item.assignment)}.`,
      `القارئ: ${item.reciterLabel}.`
    ];
    if(item.signedUrl&&Number(item.expiresAt||0)>Date.now()){
      lines.push('رابط الاستماع والتنزيل (صالح لمدة 30 يومًا):',item.signedUrl,'يمكنك فتح الرابط للاستماع أو تنزيل ملف MP3.');
    }else{
      lines.push('سيُتاح رابط الاستماع والتنزيل بعد رفع الملف عند توفر اتصال الإنترنت.');
    }
    return lines.join('\n');
  }
  function chatText(item){return assignmentText(item);}
  async function openChat(item){if(!item?.signedUrl||Number(item.expiresAt||0)<Date.now())return say('رابط الصوت غير جاهز أو انتهت صلاحيته. أعد رفعه أولًا.','error');const current=resolveGuardian(item.studentId);if(!current.valid||current.phone!==item.phone)return say('رقم ولي الأمر تغيّر أو لم يعد صحيحًا. حدّث ملف الطالب قبل فتح واتساب.','error');item.lastOpenedAt=Date.now();item.status='awaiting_confirmation';await put(item);const url=`https://wa.me/${item.phone}?text=${encodeURIComponent(chatText(item))}`;g.location.assign(url);}
  async function renderQueue(){
    const host=$('teacherAssignmentAudioOutbox');if(!host)return;
    try{
      const rows=await all();host.hidden=!rows.length;
      if(!rows.length){host.replaceChildren();return;}
      host.innerHTML=`<div class="taa-outbox-head"><b>قائمة صوت التكليف</b><span>${rows.length}</span></div>${rows.map(x=>{
        const ready=!!x.signedUrl&&Number(x.expiresAt||0)>Date.now();
        const status=x.status==='sent'?'تم تأكيد الإرسال':ready?(x.lastFileShareAt?'تم فتح مشاركة الفويس — بانتظار التأكيد':'رابط الاستماع والتنزيل جاهز'):g.navigator?.onLine===false?'محفوظ محليًا — بانتظار الإنترنت':'الملف محفوظ — بانتظار رفع الرابط';
        return `<article class="taa-outbox-item"><div><b>${esc(KINDS[kindOf(x)].short)} · ${esc(x.studentName)} · ${x.assignment?.label?esc(x.assignment.label):`سورة ${esc(x.assignment?.surah||'—')} ${x.assignment?.full?'كاملة':`(${Number(x.assignment?.from)||1}–${Number(x.assignment?.to)||1})`}`}</b><small>${esc(status)} · ${esc(new Date(x.createdAt||Date.now()).toLocaleString('ar-EG',{dateStyle:'short',timeStyle:'short'}))}</small></div><div class="taa-outbox-actions">${x.status!=='sent'&&x.blob?`<button type="button" data-taa-file="${esc(x.id)}">إرسال الفويس${ready?' + الرابط':''}</button>`:''}${ready&&x.status!=='sent'?`<button type="button" data-taa-open="${esc(x.id)}">فتح واتساب بالرابط</button>`:''}${x.lastFileShareAt&&x.status!=='sent'?`<button type="button" data-taa-confirm="${esc(x.id)}">تم الإرسال</button>`:''}${!ready&&x.status!=='sent'&&g.navigator?.onLine!==false?`<button type="button" data-taa-retry="${esc(x.id)}">رفع رابط الاستماع</button>`:''}<button type="button" class="danger" data-taa-delete="${esc(x.id)}">حذف</button></div></article>`;
      }).join('')}`;
    }catch(err){host.hidden=false;host.textContent='تعذر قراءة قائمة صوت التكليف المحفوظة.';console.warn('[assignment audio queue render]',err);}
  }
  async function shareFile(id){
    const item=await get(id);if(!item?.blob)return say('ملف الصوت غير موجود في قائمة الانتظار.','error');
    try{
      const file=new File([item.blob],item.fileName||'assignment.mp3',{type:'audio/mpeg',lastModified:item.createdAt||Date.now()});
      const out=await g.ImamQuranAudioExport.shareFile(file,{
        title:`صوت تكليف ${item.studentName}`,
        text:assignmentText(item)
      });
      if(out.shared){
        item.lastFileShareAt=Date.now();
        if(item.status!=='sent')item.status='awaiting_confirmation';
        await put(item);await renderQueue();
        say('تم فتح مشاركة ملف الفويس. اختر واتساب ثم محادثة ولي الأمر وأكمل الإرسال. رابط الاستماع والتنزيل مرفق إذا كان الرفع قد اكتمل.','success');
      }else if(out.cancelled)say('أُلغيت مشاركة الفويس. الملف ما زال محفوظًا في قائمة التكليفات.','info');
      else say('مشاركة الملفات غير مدعومة في هذا المتصفح. الملف ما زال محفوظًا؛ استخدم جهازًا يدعم مشاركة الملفات أو افتح واتساب بالرابط عند جاهزيته.','warn');
      return out;
    }catch(err){console.warn('[assignment audio file share]',err);say('تعذرت مشاركة ملف MP3 من هذا الجهاز. الملف ما زال محفوظًا في قائمة التكليفات.','error');return {shared:false,error:true};}
  }
  async function queueDelete(id){const item=await get(id);if(!item)return;if(item.path&&authReady()){try{await client().storage.from(BUCKET).remove([item.path]);}catch(err){console.warn('[assignment audio cloud delete]',err);}}await remove(id);await renderQueue();say('تم حذف ملف التكليف من قائمة هذا الجهاز.','success');}
  async function share(kind){
    const key=KINDS[kind]?kind:'new',meta=KINDS[key];
    const section=resolveSection(key);if(!section?.surahId){say(meta.empty,'error');return;}
    const limit=g.ImamOfflineAudio?.SURAHS?.[section.surahId-1]?.[1];
    if(key!=='surah'&&!$(`${key}-full`)?.checked&&$(`${key}-f`)&&$(`${key}-t`)){const from=Number($(`${key}-f`).value),to=Number($(`${key}-t`).value);if(!Number.isInteger(from)||!Number.isInteger(to)||from<1||to<1||from>limit||to>limit||from>to){say(`راجع نطاق آيات ${meta.heading} قبل المشاركة`,'error');return;}}
    const selectedStudent=$('sesSt')?.value,selectedDate=$('sesDate')?.value;if(!selectedStudent)return say('اختر الطالب لتحديد رقم ولي أمره قبل مشاركة الصوت','error');
    const guardian=resolveGuardian(selectedStudent);if(!guardian.student)return say('لم يتم العثور على ملف الطالب الحالي','error');if(!guardian.valid)return say('رقم واتساب ولي الأمر مفقود أو غير صحيح. صحّحه من ملف الطالب أولًا','error');
    const reciter=$('teacherAssignmentAudioReciter')?.value||'mishary',sectionAtStart=sectionSignature(section),btn=$('teacherAssignmentAudioBtn'),original=btn?.textContent;if(btn)btn.disabled=true;
    try{
      say(g.navigator?.onLine===false?'جارٍ إنشاء ملف التكليف من الصوت المحفوظ على الجهاز…':'جارٍ تجهيز صوت التكليف…');
      const buildInput=section.segments?.length
        ?{segments:section.segments,title:section.label,reciter}
        :{chapter:section.surahId,surah:section.surah,from:section.from,to:section.to,reciter};
      const file=await g.ImamQuranAudioExport.buildFile(buildInput,p=>{if(btn)btn.textContent=`تجهيز ${p.done}/${p.total}`;});
      if($('sesSt')?.value!==selectedStudent||$('sesDate')?.value!==selectedDate||(key==='new'?currentSignature()!==sectionAtStart:sectionSignature(resolveSection(key))!==sectionAtStart)||($('teacherAssignmentAudioReciter')?.value||'mishary')!==reciter){say('تغير الطالب أو التاريخ أو نطاق الآيات أو القارئ أثناء تجهيز الصوت؛ أعد المحاولة من الحصة الحالية','info');return;}
      const latest=resolveGuardian(selectedStudent);if(!latest.valid||latest.phone!==guardian.phone)return say('تغير رقم ولي الأمر أثناء تجهيز الصوت؛ راجعه وأعد المشاركة','info');
      const item={id:localId(),kind:key,studentId:String(selectedStudent),studentName:String(guardian.student.name||'الطالب'),phone:guardian.phone,assignment:{surah:String(section.surah),number:Number(section.surahId),from:Number(section.from),to:Number(section.to),full:!!section.full,...(section.segments?.length?{label:section.label,segments:section.segments.map(x=>({chapter:x.chapter,from:x.from,to:x.to}))}:{})},reciter,reciterLabel:String(g.ImamQuranAudioExport.RECITERS[reciter]?.label||reciter),fileName:file.name,blob:file,createdAt:Date.now(),status:'queued',path:'',uploaded:false,signedUrl:'',expiresAt:0};
      await put(item);lastItemId=item.id;await renderQueue();
      if(g.navigator?.onLine===false){
        say('تم حفظ ملف التكليف محليًا. يمكنك مشاركة الفويس الآن، وسيُرفع رابط الاستماع والتنزيل عند عودة الإنترنت.','success');
        await shareFile(item.id);return;
      }
      const ready=await flushItem(item.id);await renderQueue();
      if(ready?.signedUrl)say('تم تجهيز ملف الفويس ورابط الاستماع والتنزيل. اختر واتساب ثم محادثة ولي الأمر من نافذة المشاركة.','success');
      else say('تم حفظ ملف الفويس. سأفتح مشاركته الآن، وسيُرفع رابط الاستماع والتنزيل عند نجاح الاتصال.','warn');
      await shareFile(item.id);
    }catch(err){if(err?.name!=='AbortError'){console.warn('[teacher assignment audio]',err);say(g.ImamOfflineAudio?.message(err)||'تعذر تجهيز ملف الصوت. إذا كنت دون إنترنت فتأكد من تنزيل تلاوة القارئ المحدد مسبقًا.','error');}}
    finally{if(btn){btn.disabled=false;btn.textContent=original;}await renderQueue();}
  }
  async function shareLatestAssignmentAudioFile(){const rows=await all();if(!rows.length)return say('لا يوجد ملف صوت محفوظ للمشاركة.','warn');return shareFile(rows[0].id);}
  async function handleQueueClick(e){const b=e.target.closest('[data-taa-open],[data-taa-file],[data-taa-confirm],[data-taa-retry],[data-taa-delete]');if(!b)return;const id=b.dataset.taaOpen||b.dataset.taaFile||b.dataset.taaConfirm||b.dataset.taaRetry||b.dataset.taaDelete;if(b.dataset.taaOpen){const item=await get(id);await openChat(item);return;}if(b.dataset.taaFile){await shareFile(id);return;}if(b.dataset.taaRetry){const item=await flushItem(id);await renderQueue();if(item?.signedUrl)say('الرابط جاهز. اضغط فتح واتساب لإرساله للرقم المرتبط بالطالب.','success');else say('تعذرت إعادة الرفع؛ بقي الملف محفوظًا محليًا.','warn');return;}if(b.dataset.taaConfirm){const item=await get(id);if(item){item.status='sent';item.confirmedAt=Date.now();await put(item);await renderQueue();say('سُجل تأكيدك لإرسال رسالة واتساب.','success');}return;}if(b.dataset.taaDelete){if(g.confirm?.('حذف ملف الصوت من الجهاز والتخزين الخاص؟ قد يتوقف الرابط المرسل لولي الأمر.'))await queueDelete(id);}}
  function bindQueue(){
    const host=$('teacherAssignmentAudioOutbox');
    if(host&&!host.dataset.bound){host.dataset.bound='1';host.addEventListener('click',e=>void handleQueueClick(e));}
    g.addEventListener?.('online',()=>void flushQueue());
    g.addEventListener?.('focus',()=>void flushQueue());
    g.document?.addEventListener?.('visibilitychange',()=>{if(g.document.visibilityState==='visible')void flushQueue();});
  }
  populateReciters();bindQueue();void renderQueue();
  g.setTimeout?.(()=>void flushQueue(),1500);
  if(g.document?.readyState==='loading')g.document.addEventListener('DOMContentLoaded',()=>{bindQueue();void renderQueue();},{once:true});
  g.ImamTeacherAssignmentAudio={share,shareSection:share,shareFile,shareLatestAssignmentAudioFile,flushQueue,renderQueue,KINDS};g.shareCurrentAssignmentAudio=share;g.shareAssignmentAudio=(kind)=>share(kind||'new');g.shareLatestAssignmentAudioFile=shareLatestAssignmentAudioFile;
})(globalThis);
