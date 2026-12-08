'use strict';
/* Safe storage reclaim for the account snapshot.
   The localStorage snapshot grows with every lesson until the write fails and the
   lesson cannot be saved at all. This module trims only the heaviest, least-used
   detail — resolved per-word correction marks on old sessions — and only after a
   verified archive copy of that exact detail exists in IndexedDB.

   Guarantees:
   - A session record, student or task is never deleted or dropped.
   - Unresolved correction marks are never removed, whatever their age.
   - The newest FLOOR_SESSIONS sessions per student and everything newer than
     FLOOR_DAYS are never touched.
   - Nothing is trimmed unless the archive was read back and matched.
   - The cloud snapshot is a mirror, not an archive, so it is never treated as
     the archive copy. Off-device copies come from the JSON export. */
(function(g){
  const root=g.ImamApp||(g.ImamApp={});
  const DB_NAME='QuranApp',STORE='kv',ARCHIVE_PREFIX='errors-archive';
  const HIGH_WATER=3000000;   // localStorage UTF-16 units; browser ceiling is ~5M
  const FLOOR_DAYS=90;       // history newer than this stays exactly as it is
  const FLOOR_SESSIONS=40;    // newest sessions per student stay exactly as they are

  function accountId(){
    try{for(let i=0;i<g.localStorage.length;i++){const key=g.localStorage.key(i)||'';const m=key.match(/^wlq\.account\.(.*)\.snapshot\.v2$/);if(m)return m[1];}}catch(_){}
    return '';
  }
  function snapshotKey(){
    try{for(let i=0;i<g.localStorage.length;i++){const key=g.localStorage.key(i)||'';if(/^wlq\.account\..*\.snapshot\.v2$/.test(key))return key;}}catch(_){}
    return '';
  }
  function snapshotChars(){
    const key=snapshotKey();if(!key)return 0;
    try{return String(g.localStorage.getItem(key)||'').length;}catch(_){return 0;}
  }
  function openDb(){
    return new Promise(resolve=>{
      try{
        if(!('indexedDB' in g))return resolve(null);
        const req=g.indexedDB.open(DB_NAME);
        req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'key'});};
        req.onsuccess=()=>{const db=req.result;if(!db.objectStoreNames.contains(STORE)){try{db.close();}catch(_){}return resolve(null);}resolve(db);};
        req.onerror=()=>resolve(null);
        req.onblocked=()=>resolve(null);
      }catch(_){resolve(null);}
    });
  }
  function idbPut(db,key,val){
    return new Promise((resolve,reject)=>{
      try{
        const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put({key,val});
        tx.oncomplete=()=>resolve(true);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
      }catch(err){reject(err);}
    });
  }
  function idbGet(db,key){
    return new Promise((resolve,reject)=>{
      try{
        const tx=db.transaction(STORE,'readonly'),req=tx.objectStore(STORE).get(key);
        req.onsuccess=()=>resolve(req.result?.val||'');req.onerror=()=>reject(req.error);
      }catch(err){reject(err);}
    });
  }
  function ageOf(session){
    const raw=String(session?.sessionDate||session?.date||'').slice(0,10);
    const at=Date.parse(raw+'T00:00:00');return Number.isFinite(at)?at:0;
  }
  function plan(snapshot,now=Date.now()){
    const sessions=Array.isArray(snapshot?.sessions)?snapshot.sessions:[];
    const cutoff=now-FLOOR_DAYS*86400000;
    const byStudent=new Map();
    for(const session of sessions){
      const id=String(session?.studentId||'');
      if(!byStudent.has(id))byStudent.set(id,[]);
      byStudent.get(id).push(session);
    }
    const floor=new Set();
    for(const list of byStudent.values()){
      list.slice().sort((a,b)=>String(b?.sessionDate||b?.date||'').localeCompare(String(a?.sessionDate||a?.date||'')))
        .slice(0,FLOOR_SESSIONS).forEach(session=>{if(session?.id)floor.add(session.id);});
    }
    const rows=[],next=[];
    for(const session of sessions){
      const marks=Array.isArray(session?.recitationErrors)?session.recitationErrors:[];
      const older=ageOf(session)>0&&ageOf(session)<cutoff;
      if(!marks.length||!older||floor.has(session?.id)){next.push(session);continue;}
      const keep=marks.filter(mark=>mark&&mark.resolved!==true);
      const drop=marks.filter(mark=>mark&&mark.resolved===true);
      if(!drop.length){next.push(session);continue;}
      rows.push({sessionId:session.id||'',studentId:session.studentId||'',sessionDate:session.sessionDate||session.date||'',errors:drop});
      const trimmed={...session};
      if(keep.length)trimmed.recitationErrors=keep;else delete trimmed.recitationErrors;
      next.push(trimmed);
    }
    return {rows,next,floorCount:floor.size};
  }
  async function archive(rows,meta){
    const db=await openDb();
    if(!db)return {ok:false,reason:'IDB_UNAVAILABLE'};
    const key=`${ARCHIVE_PREFIX}:${accountId()}:${meta.at}`;
    const record={key,at:meta.at,account:accountId(),reason:'storage-reclaim',rows};
    try{
      await idbPut(db,key,JSON.stringify(record));
      const back=await idbGet(db,key);
      const parsed=JSON.parse(back);
      const expected=rows.reduce((n,row)=>n+(row.errors?.length||0),0);
      const stored=(parsed?.rows||[]).reduce((n,row)=>n+(row.errors?.length||0),0);
      if(!parsed||parsed.rows?.length!==rows.length||stored!==expected||expected<=0)return {ok:false,reason:'ARCHIVE_UNVERIFIED'};
      return {ok:true,key,errors:expected};
    }catch(err){console.warn('[storage reclaim] archive write failed',err);return {ok:false,reason:'ARCHIVE_WRITE_FAILED'};}
  }
  function syncMemory(next,meta){
    // The live arrays must lose the trimmed detail too, otherwise the next save
    // writes the full copy back and the reclaim is undone.
    const state=root.State;
    if(!state||!Array.isArray(state.sessions))return false;
    const byId=new Map(next.map(session=>[session?.id,session]));
    for(let i=0;i<state.sessions.length;i++){
      const fresh=byId.get(state.sessions[i]?.id);
      if(fresh)state.sessions[i]=fresh;
    }
    if(meta&&state.settings&&typeof state.settings==='object')state.settings.storageReclaim=meta;
    return true;
  }
  function storageChars(){let n=0;try{for(let i=0;i<g.localStorage.length;i++){const k=g.localStorage.key(i)||'';n+=k.length+String(g.localStorage.getItem(k)||'').length;}}catch(_){}return n;}
  const SAFETY_KEY='wlq.offline.last-good.v1';
  function isLegacySafetyKey(key){
    const k=String(key||'');
    if(!k||k===SAFETY_KEY)return false;
    if(!/^wlq[.:]/i.test(k))return false;
    return /safety/i.test(k);
  }
  function snapshotShape(value){
    // Older safety copies were stored either bare or inside a wrapper; accept both
    // and never guess: a value that does not parse to a students/sessions pair is
    // not treated as a copy of anything.
    const seen=new Set();
    const walk=(node,depth)=>{
      if(!node||typeof node!=='object'||depth>3||seen.has(node))return null;
      seen.add(node);
      if(Array.isArray(node.students)&&Array.isArray(node.sessions))return node;
      for(const k of ['snapshot','data','payload','backup']){
        const found=walk(node[k],depth+1);
        if(found)return found;
      }
      return null;
    };
    return walk(value,0);
  }
  function legacySafetyCandidates(){
    const out=[];
    try{
      for(let i=0;i<g.localStorage.length;i++){
        const key=g.localStorage.key(i)||'';
        if(!isLegacySafetyKey(key))continue;
        const raw=String(g.localStorage.getItem(key)||'');
        if(!raw)continue;
        let value=null,shape=null;
        try{value=JSON.parse(raw);shape=snapshotShape(value);}catch(_){value=null;shape=null;}
        out.push({key,raw,chars:key.length+raw.length,students:shape?.students?.length||0,sessions:shape?.sessions?.length||0,parsed:!!shape,shape,scope:value?copyScope(value):''});
      }
    }catch(_){}
    return out;
  }
  function accountIdFromAnyKey(){
    // A stuck install may have no snapshot.v2 key at all; the account id still
    // shows up in its remaining account keys.
    try{
      for(let i=0;i<g.localStorage.length;i++){
        const m=String(g.localStorage.key(i)||'').match(/^wlq\.account\.([^.]+)\./);
        if(m&&m[1])return m[1];
      }
    }catch(_){}
    return '';
  }
  function bestSnapshotCounts(){
    // A device can hold more than one account snapshot (an empty one for a
    // signed-out scope next to the real one). Coverage must be judged against the
    // most complete copy on the device, never against whichever key happened to
    // come first, or a full safety copy would be kept forever on a stuck install.
    let best=null;
    try{
      for(let i=0;i<g.localStorage.length;i++){
        const key=String(g.localStorage.key(i)||'');
        if(!/^wlq\.account\..*\.snapshot\.v2$/.test(key))continue;
        let rec=null;
        try{rec=JSON.parse(String(g.localStorage.getItem(key)||''));}catch(_){continue;}
        const snap=rec&&rec.snapshot;
        if(!snap||!Array.isArray(snap.students)||!Array.isArray(snap.sessions))continue;
        if(!best||snap.sessions.length>best.sessions)best={students:snap.students.length,sessions:snap.sessions.length,from:'snapshot'};
      }
    }catch(_){}
    return best;
  }
  async function currentCopyCounts(record){
    if(record?.snapshot&&Array.isArray(record.snapshot.sessions)&&Array.isArray(record.snapshot.students)&&record.snapshot.students.length)
      return {students:record.snapshot.students.length,sessions:record.snapshot.sessions.length,from:'snapshot'};
    const best=bestSnapshotCounts();
    if(best&&best.students)return best;
    // Rule 3: the device store may only stand in for a copy when this boot actually
    // read it. If the boot fell back to LocalStorage, the store's contents were
    // never seen, so they cannot be used to judge anything.
    if(root.DeviceStore?.read!==true)return null;
    const id=accountId()||accountIdFromAnyKey();
    if(!id)return null;
    const db=await openDb();
    if(!db)return null;
    try{
      const students=JSON.parse(String(await idbGet(db,`acct:${id}:students`)||'[]'));
      const sessions=JSON.parse(String(await idbGet(db,`acct:${id}:sessions`)||'[]'));
      if(Array.isArray(students)&&Array.isArray(sessions)&&students.length&&sessions.length)
        return {students:students.length,sessions:sessions.length,from:'indexeddb'};
    }catch(_){}
    return null;
  }
  function liveScope(){
    // The scope this app is actually running in, for rule 4.
    const owner=root.State?.settings?.accountOwner;
    return String(owner?.userId||'')||accountId()||accountIdFromAnyKey()||'';
  }
  function copyScope(value){
    // Where older builds recorded which account a copy belongs to, if anywhere.
    const seen=new Set();
    const walk=(node,depth)=>{
      if(!node||typeof node!=='object'||depth>3||seen.has(node))return '';
      seen.add(node);
      for(const k of ['userId','accountId','user_id']){const v=node[k];if(typeof v==='string'&&v)return v;}
      for(const k of ['owner','accountOwner']){const v=node[k];if(v&&typeof v==='object'&&typeof v.userId==='string'&&v.userId)return v.userId;}
      for(const k of ['snapshot','data','payload','backup','settings']){const found=walk(node[k],depth+1);if(found)return found;}
      return '';
    };
    return walk(value,0);
  }
  function loadedRoster(){
    // Rule 2 measures the roster the teacher is looking at, never a copy's own
    // claim about itself.
    const state=root.State;
    const students=Array.isArray(state?.students)?state.students:[];
    const sessions=Array.isArray(state?.sessions)?state.sessions:[];
    return {students,sessions,count:{students:students.length,sessions:sessions.length}};
  }
  function copyHoldsOnlyRosterData(shape,roster){
    // A copy with no declared account scope may only go when every student and
    // session in it is already in the loaded roster. An id the roster does not
    // hold is data this build cannot see, so the copy stays.
    const students=Array.isArray(shape?.students)?shape.students:[];
    const sessions=Array.isArray(shape?.sessions)?shape.sessions:[];
    if(!students.length)return false;
    const studentIds=new Set(roster.students.map(st=>st&&st.id).filter(Boolean));
    for(const st of students){if(!st||!st.id||!studentIds.has(st.id))return false;}
    const sessionIds=new Set(roster.sessions.map(se=>se&&se.id).filter(Boolean));
    for(const se of sessions){if(!se||!se.id||!sessionIds.has(se.id))return false;}
    return true;
  }
  const LEGACY_ARCHIVE_PREFIX='legacy-safety-archive:';
  async function moveLegacyCopyToDeviceStore(c,db){
    // Nothing is destroyed: the value is written into the device store under a
    // named archive key, read back, and compared byte for byte before the
    // LocalStorage key is released. If the write or the read-back fails, the key
    // stays exactly where it is. This never calls save().
    if(!db)return {ok:false,reason:'NO_DEVICE_STORE'};
    const archiveKey=LEGACY_ARCHIVE_PREFIX+c.key;
    try{
      await idbPut(db,archiveKey,c.raw);
      const back=String((await idbGet(db,archiveKey))||'');
      if(back!==c.raw)return {ok:false,reason:'VERIFY_MISMATCH',archiveKey};
      g.localStorage.removeItem(c.key);
      return {ok:true,archiveKey,freedChars:c.chars};
    }catch(err){return {ok:false,reason:'DEVICE_STORE_WRITE_FAILED',archiveKey};}
  }
  /* Retiring an old safety copy, guarded by four invariants (2026-12-08 incident:
     a copy was retired on a boot that could not see the roster, and the empty
     state that followed was then saved over the good one).
       1. this module never calls save(): freeing space is never a reason to write.
       2. the copy is only moved when the loaded, rendered roster is non-empty and
          its student and session counts equal the covering copy's counts.
       3. a device-store copy is coverage only when this boot actually read the
          device store (enforced in currentCopyCounts).
       4. a copy that belongs to another account is never touched.
     The copy is moved into the device store and verified, never destroyed. */
  async function retireLegacySafetyCopies(record){
    const candidates=legacySafetyCandidates();
    if(!candidates.length)return {removed:0,freedChars:0,kept:[],reason:'NO_CANDIDATES'};
    const keptAll=candidates.map(c=>c.key);
    const roster=loadedRoster();
    if(!roster.count.students)return {removed:0,freedChars:0,kept:keptAll,reason:'EMPTY_ROSTER',loaded:roster.count};
    const current=await currentCopyCounts(record);
    if(!current||!current.students)return {removed:0,freedChars:0,kept:keptAll,reason:'NO_CURRENT_COPY',loaded:roster.count};
    if(current.students!==roster.count.students||current.sessions!==roster.count.sessions)
      return {removed:0,freedChars:0,kept:keptAll,reason:'ROSTER_MISMATCH',loaded:roster.count,current};
    const scope=liveScope();
    const db=await openDb();
    let removed=0,freedChars=0;const kept=[];
    for(const c of candidates){
      if(!c.parsed||!c.students){kept.push(c.key);continue;}
      const copyScopeId=String(c.scope||'');
      if(copyScopeId&&copyScopeId!==scope){kept.push(c.key);continue;}
      if(!copyHoldsOnlyRosterData(c.shape,roster)){kept.push(c.key);continue;}
      const moved=await moveLegacyCopyToDeviceStore(c,db);
      if(moved.ok){removed++;freedChars+=moved.freedChars;}
      else kept.push(c.key);
    }
    return {removed,freedChars,kept,current,scope,reason:removed?'LEGACY_SAFETY_MOVED':'COPY_NOT_COVERED'};
  }

  async function run(opts={}){
    // Redundant copies of the same account data are the cheapest space to reclaim
    // and the safest: app.js removes one only when the complete snapshot already
    // holds the same parsed data.
    const charsBefore=storageChars();
    let mirrorsRemoved=0;
    try{mirrorsRemoved=Number(root.compactRedundantAccountMirrors?.()||0);}catch(_){}
    const key=snapshotKey();
    let raw='';
    if(key){try{raw=String(g.localStorage.getItem(key)||'');}catch(_){raw='';}}
    let record=null;
    if(raw){try{record=JSON.parse(raw);}catch(_){record=null;}}
    // A full account copy written by an older build under a safety key this version
    // no longer reads. On a long-lived install it is the largest value in
    // LocalStorage, nothing else can reclaim it, and it blocks every later save.
    let legacy={removed:0,freedChars:0,kept:[],reason:''};
    try{
      // The move is lossless, so it runs on every path that reclaims space: the value
      // is copied into the device store, read back, compared, and only then released.
      // No roster check, no counts to match, nothing to infer.
      const moved=await moveLegacyCopies();
      legacy={removed:moved.moved||0,freedChars:moved.freedChars||0,kept:moved.kept||[],reason:moved.reason||''};
    }catch(_){}
    const freedChars=Math.max(0,charsBefore-storageChars());
    const legacyRemoved=legacy.removed||0,legacyKept=legacy.kept||[],legacyReason=legacy.reason||'';
    if(!key)return {ok:false,reason:'NO_ACCOUNT',freedChars,mirrorsRemoved,legacyRemoved,legacyKept,legacyReason,message:'لم أجد نسخة الحساب على هذا الجهاز.'};
    if(!raw)return {ok:false,reason:'NO_SNAPSHOT',freedChars,mirrorsRemoved,legacyRemoved,legacyKept,legacyReason,message:'لم أجد نسخة الحساب على هذا الجهاز.'};
    const before=raw.length;
    if(!record)return {ok:false,reason:'SNAPSHOT_UNREADABLE',freedChars,mirrorsRemoved,legacyRemoved,legacyKept,legacyReason,message:'نسخة الحساب غير مقروءة، لم أحذف شيئًا.'};
    if(!opts.force&&before<HIGH_WATER)return {ok:true,skipped:true,reason:legacyRemoved?'LEGACY_SAFETY_MOVED':'BELOW_HIGH_WATER',chars:before,freedChars,mirrorsRemoved,legacyRemoved,legacyKept,legacyReason};
    if(!record?.snapshot||!Array.isArray(record.snapshot.sessions))return {ok:false,reason:'SNAPSHOT_INCOMPLETE',message:'نسخة الحساب غير مكتملة، لم أحذف شيئًا.'};
    const planned=plan(record.snapshot,Date.now());
    if(!planned.rows.length)return {ok:true,skipped:mirrorsRemoved===0&&legacyRemoved===0,reason:legacyRemoved?'LEGACY_SAFETY_MOVED':mirrorsRemoved>0?'MIRRORS_FREED':'NOTHING_TO_TRIM',chars:before,freedChars,mirrorsRemoved,legacyRemoved,legacyKept,legacyReason,floorCount:planned.floorCount};
    const at=new Date().toISOString();
    const archived=await archive(planned.rows,{at});
    if(!archived.ok)return {ok:false,reason:archived.reason,chars:before,freedChars,mirrorsRemoved,message:'لم أستطع أرشفة التفاصيل القديمة على الجهاز، لذلك لم أحذف شيئًا. صدّر نسخة JSON ثم حاول مرة أخرى.'};
    const trimmedCount=planned.rows.length;
    record.snapshot.sessions=planned.next;
    const meta={at,archiveKey:archived.key,archivedSessions:trimmedCount,archivedErrors:archived.errors,beforeChars:before};
    record.snapshot.settings={...(record.snapshot.settings||{}),storageReclaim:meta};
    const out=JSON.stringify(record);
    try{g.localStorage.setItem(key,out);}
    catch(err){
      console.warn('[storage reclaim] trimmed snapshot did not fit',err);
      return {ok:false,reason:'WRITE_FAILED',chars:before,freedChars,mirrorsRemoved,archiveKey:archived.key,message:'أُرشفِت التفاصيل، لكن النسخة الأصغر لم تُكتب. لم يُحذف شيء من بيانات الحصص.'};
    }
    syncMemory(planned.next,meta);
    return {ok:true,chars:before,afterChars:out.length,archivedSessions:trimmedCount,archivedErrors:archived.errors,archiveKey:archived.key,floorCount:planned.floorCount,freedChars,mirrorsRemoved};
  }
  let lastAttempt=0;
  async function autoRun(){
    // Stays ahead of the ceiling instead of waiting for the first failed save:
    // the check runs after every successful save, throttled to once every ten minutes.
    try{
      let hasLegacy=false;
      try{hasLegacy=legacySafetyCandidates().length>0;}catch(_){}
      if(!hasLegacy&&snapshotChars()<HIGH_WATER)return {ok:true,skipped:true,reason:'BELOW_HIGH_WATER'};
      if(Date.now()-lastAttempt<10*60000)return {ok:true,skipped:true,reason:'THROTTLED'};
      lastAttempt=Date.now();
      const result=await run({});
      if(result.ok&&!result.skipped)console.info('[storage reclaim] trimmed old correction detail',result);
      return result;
    }catch(err){console.warn('[storage reclaim] automatic reclaim skipped',err);return {ok:false,reason:'ERROR'};}
  }
  let lastMove=null;
  function legacyCopies(){
    // The storage panel asks this to decide whether to offer the move button.
    return legacySafetyCandidates().map(c=>({key:c.key,chars:c.chars,students:c.students,sessions:c.sessions}));
  }
  async function moveLegacyCopies(){
    // The teacher's own decision, taken with a button in the storage panel: move the
    // old safety copies into the device store and free the LocalStorage space. No
    // roster check and no coverage check, because the guard is exactly what cannot
    // prove coverage here. Each value is written and read back before its key is
    // released, so nothing is lost, and this never calls save().
    const candidates=legacySafetyCandidates();
    if(!candidates.length)return {moved:0,freedChars:0,movedKeys:[],kept:[],reason:'NO_CANDIDATES'};
    const db=await openDb();
    if(!db)return {moved:0,freedChars:0,movedKeys:[],kept:candidates.map(c=>c.key),reason:'NO_DEVICE_STORE'};
    let moved=0,freedChars=0;const movedKeys=[],kept=[];
    for(const c of candidates){
      const result=await moveLegacyCopyToDeviceStore(c,db);
      if(result.ok){moved++;freedChars+=result.freedChars;movedKeys.push(c.key);}
      else kept.push(c.key);
    }
    if(moved){
      lastMove={moved,freedChars,movedKeys,at:new Date().toISOString()};
      // The storage panel is painted at DOMContentLoaded, before this boot-time move
      // runs. Without this the panel keeps showing the old key and its button until
      // someone presses refresh.
      try{g.document?.dispatchEvent(new CustomEvent('imam:storage-moved',{detail:{moved,freedChars}}));}catch(_){}
    }
    return {moved,freedChars,movedKeys,kept,reason:moved?'LEGACY_SAFETY_MOVED':'NOT_MOVED'};
  }
  root.StorageReclaim={run,autoRun,plan,retireLegacySafetyCopies,legacyCopies,moveLegacyCopies,lastMove:()=>lastMove,inspect:()=>({chars:snapshotChars(),highWater:HIGH_WATER,floorDays:FLOOR_DAYS,floorSessions:FLOOR_SESSIONS}),constants:{HIGH_WATER,FLOOR_DAYS,FLOOR_SESSIONS}};
  if(g.document){
    setTimeout(()=>{void autoRun();},2500);
    // app.js dispatches imam:local-save after every successful write, so a teacher
    // who never opens the storage panel is still kept below the ceiling.
    g.document.addEventListener('imam:local-save',()=>{void autoRun();});
  }
})(globalThis);
