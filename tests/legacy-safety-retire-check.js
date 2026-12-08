'use strict';
/* beta.38 — the old safety copy is MOVED, never destroyed, and the automatic
   retire stays behind four invariants after the 2026-12-08 incident (a copy was
   retired on a boot that could not see the roster, and the empty state that
   followed was saved over the good one).

   1. the reclaim module never calls save(); freeing space is never a reason to write.
   2. the automatic path moves a copy only when the loaded, rendered roster is
      non-empty AND its student and session counts equal the covering copy's counts.
   3. a device-store copy is coverage only when this boot actually read the store.
   4. a copy that belongs to another account is never touched.
   In every path the value is written to the device store, read back and compared
   byte for byte before the LocalStorage key is released.

   These checks run the shipped file, not a copy of its logic. */
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const reclaim=read('js/features/storage-reclaim.js');

// Rule 1 as a source invariant: after comments are stripped, the module contains no
// save() call of any spelling.
const code=reclaim.replace(/\/\*[\s\S]*?\*\//g,'').split('\n').filter(l=>!/^\s*\/\//.test(l)).join('\n');
assert(!/\bsave\s*\(/.test(code),'rule 1: the reclaim module must contain zero save() calls');
assert(!/g\.save\b|root\.save\b/.test(code),'rule 1: the reclaim module must not reach the app save()');
assert(reclaim.includes('LEGACY_ARCHIVE_PREFIX'),'the copy is archived in the device store, not deleted');
assert(!/localStorage\.removeItem\(c\.key\);\s*removed\+\+/.test(reclaim.replace(/\s+/g,' ')),'a copy is never released without an archive write and read-back');

// Minimal device store: get and put over one map, transactions completing on the
// next tick, which is how the module's openDb/idbPut/idbGet expect to be called.
function fakeIdb(map){
  const fire=fn=>{const r={};process.nextTick(()=>{const v=fn();if(v!==undefined)r.result=v;if(r.onsuccess)r.onsuccess();});return r;};
  const store=()=>({
    get:key=>fire(()=>({val:map[key]})),
    put:row=>{map[row.key]=row.val;return fire(()=>({}));}
  });
  const tx=()=>{const t={objectStore:()=>store(),oncomplete:null,onerror:null,onabort:null};process.nextTick(()=>{if(t.oncomplete)t.oncomplete();});return t;};
  const db={objectStoreNames:{contains:()=>true},transaction:tx};
  return {open:()=>fire(()=>db)};
}
function sandbox(rows,{roster={students:2,sessions:3},deviceStore=null,idb=null}={}){
  const store=new Map(Object.entries(rows));
  const localStorage={
    get length(){return store.size;},
    key:i=>[...store.keys()][i]??null,
    getItem:k=>store.has(k)?store.get(k):null,
    setItem:(k,v)=>store.set(k,String(v)),
    removeItem:k=>store.delete(k)
  };
  const students=Array.from({length:roster.students},(_,i)=>({id:'st'+i,name:'طالب '+(i+1)}));
  const sessions=Array.from({length:roster.sessions},(_,i)=>({id:'s'+i,studentId:'st0',sessionDate:'2026-01-0'+(i+1),status:'حضر'}));
  const saved=[];
  const sb={console,Date,JSON,Map,Set,Promise,Number,String,Array,Object,RegExp,Math,localStorage,
    setTimeout:(fn)=>{process.nextTick(fn);return 0;},
    indexedDB:idb||undefined,
    save:()=>{saved.push(1);throw new Error('rule 1: the reclaim must never call save()');},
    ImamApp:{State:{students,sessions,settings:{accountOwner:{userId:'u1'}}}}};
  if(deviceStore)sb.ImamApp.DeviceStore=deviceStore;
  sb.globalThis=sb;
  vm.createContext(sb);
  vm.runInContext(reclaim,sb);
  return {tool:sb.ImamApp.StorageReclaim,store,saved,students,sessions};
}
const copy=(students,sessions,userId='u1')=>JSON.stringify({format:2,userId,stamp:1,snapshot:{
  students:Array.from({length:students},(_,i)=>({id:'st'+i,name:'طالب '+(i+1)})),
  sessions:Array.from({length:sessions},(_,i)=>({id:'s'+i,studentId:'st0',sessionDate:'2026-01-0'+(i+1),status:'حضر'})),
  tasks:[],settings:{}}});
const legacyKey='wlq:offline-safety-snapshot.v1';
const archiveKey='legacy-safety-archive:'+legacyKey;
const orphan=JSON.stringify({userId:'u1',savedAt:'2026-12-01T00:00:00.000Z',snapshot:{
  students:[{id:'st0',name:'طالب 1'}],sessions:[{id:'s0',studentId:'st0',sessionDate:'2026-01-01',status:'حضر'}],tasks:[],settings:{}}});

(async()=>{
  // A. Automatic path, good copy whose counts equal the loaded roster: the copy is
  //    moved into the device store, verified byte for byte, and only then released.
  {
    const dbMap={};
    const {tool,store,saved,students,sessions}=sandbox({
      'wlq.account.u1.snapshot.v2':copy(2,3), [legacyKey]:orphan},{idb:fakeIdb(dbMap)});
    const before=store.get('wlq.account.u1.snapshot.v2');
    const res=await tool.run({force:true});
    assert.equal(store.has(legacyKey),false,'A: the covered old copy is released from LocalStorage');
    assert.equal(dbMap[archiveKey],orphan,'A: the device store holds the value byte for byte');
    assert.equal(store.get('wlq.account.u1.snapshot.v2'),before,'A: the covering copy is untouched');
    assert.equal(students.length,2,'A: the loaded roster keeps every student');
    assert.equal(sessions.length,3,'A: the loaded roster keeps every session');
    assert.equal(saved.length,0,'A: save() is never called');
    assert.equal(res.legacyRemoved,1,'A: one copy reported moved');
    assert(res.freedChars>0,'A: the freed amount is reported for the panel');
  }

  // B. THE INCIDENT SHAPE: covering copy present, loaded roster empty. Nothing moves.
  {
    const dbMap={};
    const {tool,store,saved}=sandbox({
      'wlq.account.u1.snapshot.v2':copy(2,3), [legacyKey]:orphan},{roster:{students:0,sessions:0},idb:fakeIdb(dbMap)});
    const before=[...store.keys()].sort().join('|');
    const res=await tool.run({force:true});
    assert.equal([...store.keys()].sort().join('|'),before,'B: no key may be released with an empty roster');
    assert.equal(res.legacyRemoved||0,0,'B: nothing may be reported as moved');
    assert.equal(Object.keys(dbMap).length,0,'B: nothing is written to the device store either');
    assert.equal(saved.length,0,'B: save() is never called');
    const direct=await tool.retireLegacySafetyCopies(null);
    assert.equal(direct.reason,'EMPTY_ROSTER','B: the guard says the roster is empty');
  }

  // C. No covering copy at all: nothing moves.
  {
    const {tool,store,saved}=sandbox({[legacyKey]:orphan},{idb:fakeIdb({})});
    const before=[...store.keys()].sort().join('|');
    const res=await tool.run({force:true});
    assert.equal([...store.keys()].sort().join('|'),before,'C: nothing moves without a current copy');
    assert.equal(res.legacyRemoved||0,0,'C: nothing reported moved');
    assert.equal(saved.length,0,'C: save() is never called');
    const direct=await tool.retireLegacySafetyCopies(null);
    assert.equal(direct.reason,'NO_CURRENT_COPY','C: the guard says there is no current copy');
  }

  // D. IDB-only shape. Rule 3: the device store may only serve as coverage when the
  //    boot actually read it. Unread store -> no coverage -> nothing moves.
  {
    const acctMarker={'wlq.account.u1.savedAt':'1'};
    const idbMap={'acct:u1:students':JSON.stringify([{id:'st0'},{id:'st1'}]),
      'acct:u1:sessions':JSON.stringify([{id:'s0'},{id:'s1'},{id:'s2'}])};
    const unread=sandbox({...acctMarker,[legacyKey]:orphan},{deviceStore:{read:false,reason:'IDB_OPEN_TIMEOUT'},idb:fakeIdb({...idbMap})});
    const before=[...unread.store.keys()].sort().join('|');
    const resUnread=await unread.tool.run({force:true});
    assert.equal([...unread.store.keys()].sort().join('|'),before,'D: an unread device store moves nothing');
    assert.equal(resUnread.legacyRemoved||0,0,'D: nothing reported moved');
    assert.equal(unread.saved.length,0,'D: save() is never called');
    const directUnread=await unread.tool.retireLegacySafetyCopies(null);
    assert.equal(directUnread.reason,'NO_CURRENT_COPY','D: an unread device store is not coverage');

    // Read at boot and matching the loaded roster: coverage is real, so it moves.
    const readMap={...idbMap};
    const read=sandbox({...acctMarker,[legacyKey]:orphan},{deviceStore:{read:true,reason:'OK'},idb:fakeIdb(readMap)});
    const resRead=await read.tool.run({force:true});
    assert.equal(read.store.has(legacyKey),false,'D: a store that was read can cover the copy');
    assert.equal(readMap[archiveKey],orphan,'D: the moved value is in the device store');
    assert.equal(resRead.legacyRemoved,1,'D: one copy moved from the read store');
    assert.equal(read.saved.length,0,'D: save() is never called');

    // A readable store whose counts disagree with the roster is not coverage.
    const mismatch=sandbox({...acctMarker,[legacyKey]:orphan},{deviceStore:{read:true,reason:'OK'},idb:fakeIdb({
      'acct:u1:students':JSON.stringify([{id:'st0'}]),'acct:u1:sessions':JSON.stringify([{id:'s0'}])})});
    const resMismatch=await mismatch.tool.run({force:true});
    assert.equal(mismatch.store.has(legacyKey),true,'D: a store that disagrees with the roster covers nothing');
    assert.equal(resMismatch.legacyRemoved||0,0,'D: nothing reported moved');
  }

  // E. Rule 4: a copy that names a different account is never touched.
  {
    const other=JSON.stringify({userId:'u2',snapshot:{students:[{id:'st0'}],sessions:[{id:'s0'}]}});
    const {tool,store,saved}=sandbox({'wlq.account.u1.snapshot.v2':copy(2,3),[legacyKey]:other},{idb:fakeIdb({})});
    const res=await tool.run({force:true});
    assert.equal(store.has(legacyKey),true,'E: another account\'s copy stays');
    assert.equal(res.legacyRemoved||0,0,'E: nothing reported moved');
    assert.equal(saved.length,0,'E: save() is never called');
    const direct=await tool.retireLegacySafetyCopies(null);
    assert.equal(direct.reason,'COPY_NOT_COVERED','E: the guard explains the copy was kept');
  }

  // F. Rule 2 exactness: a covering copy whose counts differ from the loaded roster
  //    blocks the move even when the old copy would fit inside it.
  {
    const {tool,store,saved}=sandbox({'wlq.account.u1.snapshot.v2':copy(2,2),[legacyKey]:orphan},{roster:{students:2,sessions:3},idb:fakeIdb({})});
    const res=await tool.run({force:true});
    assert.equal(store.has(legacyKey),true,'F: a copy that does not match the roster moves nothing');
    assert.equal(res.legacyRemoved||0,0,'F: nothing reported moved');
    assert.equal(saved.length,0,'F: save() is never called');
    const direct=await tool.retireLegacySafetyCopies(null);
    assert.equal(direct.reason,'ROSTER_MISMATCH','F: the guard says the counts do not match');
  }

  // G. A copy holding a student the loaded roster does not have stays where it is.
  {
    const extra=JSON.stringify({snapshot:{students:[{id:'st0'},{id:'gone-student'}],sessions:[{id:'s0'}]}});
    const {tool,store}=sandbox({'wlq.account.u1.snapshot.v2':copy(2,3),[legacyKey]:extra},{idb:fakeIdb({})});
    const res=await tool.run({force:true});
    assert.equal(store.has(legacyKey),true,'G: a copy holding unseen data stays');
    assert.equal(res.legacyRemoved||0,0,'G: nothing reported moved');
  }

  // H. The live safety key is never a candidate, whatever the shape.
  {
    const {tool,store}=sandbox({'wlq.account.u1.snapshot.v2':copy(2,3),'wlq.offline.last-good.v1':orphan},{idb:fakeIdb({})});
    await tool.run({force:true});
    assert.equal(store.has('wlq.offline.last-good.v1'),true,'H: the live safety copy stays');
  }

  // J. The manual path: old copy present, loaded roster empty (the state the guard
  //    cannot judge), the teacher presses the move button. The value is written to
  //    the device store, verified, and only then released; nothing else changes.
  {
    const dbMap={};
    const {tool,store,saved}=sandbox({'wlq.account.u1.snapshot.v2':copy(2,3),[legacyKey]:orphan},{roster:{students:0,sessions:0},idb:fakeIdb(dbMap)});
    const others=[...store.keys()].filter(k=>k!==legacyKey).sort().join('|');
    const copies=tool.legacyCopies();
    assert.equal(copies.length,1,'J: the panel can see the old copy');
    assert.equal(copies[0].key,legacyKey,'J: it names the old copy');
    const res=await tool.moveLegacyCopies();
    assert.equal(res.moved,1,'J: the old copy is moved');
    assert.equal(res.reason,'LEGACY_SAFETY_MOVED','J: the panel is told it was moved');
    assert.equal(store.has(legacyKey),false,'J: the LocalStorage key is released');
    assert.equal(dbMap[archiveKey],orphan,'J: the value is readable from the device store, byte for byte');
    assert.equal([...store.keys()].sort().join('|'),others,'J: no other key is touched');
    assert.equal(saved.length,0,'J: save() is never called');
    assert(res.freedChars>0,'J: the freed amount is reported');
    assert.equal(tool.legacyCopies().length,0,'J: the panel no longer offers the button');
  }

  // J2. If the device store cannot be opened, the copy stays exactly where it is.
  {
    const {tool,store,saved}=sandbox({'wlq.account.u1.snapshot.v2':copy(2,3),[legacyKey]:orphan},{roster:{students:0,sessions:0}});
    const before=[...store.keys()].sort().join('|');
    const res=await tool.moveLegacyCopies();
    assert.equal(res.moved,0,'J2: nothing moves without a device store');
    assert.equal(res.reason,'NO_DEVICE_STORE','J2: the panel is told why');
    assert.equal([...store.keys()].sort().join('|'),before,'J2: every key stays');
    assert.equal(saved.length,0,'J2: save() is never called');
  }

  // J3. If the read-back does not match, the copy stays exactly where it is.
  {
    const fire=fn=>{const r={};process.nextTick(()=>{const v=fn();if(v!==undefined)r.result=v;if(r.onsuccess)r.onsuccess();});return r;};
    const shadow={};
    const corrupt=(()=>{
      const store=()=>({get:()=>fire(()=>({val:'tampered'})),put:row=>{shadow[row.key]=row.val;return fire(()=>({}));}});
      const tx=()=>{const t={objectStore:()=>store(),oncomplete:null};process.nextTick(()=>{if(t.oncomplete)t.oncomplete();});return t;};
      const db={objectStoreNames:{contains:()=>true},transaction:tx};
      return {open:()=>fire(()=>db)};
    })();
    const {tool,store}=sandbox({'wlq.account.u1.snapshot.v2':copy(2,3),[legacyKey]:orphan},{roster:{students:0,sessions:0},idb:corrupt});
    const before=[...store.keys()].sort().join('|');
    const res=await tool.moveLegacyCopies();
    assert.equal(res.moved,0,'J3: a failed read-back moves nothing');
    assert.equal([...store.keys()].sort().join('|'),before,'J3: the copy stays where it was');
  }

  // I. The panel wiring: a button in the storage card, shown only while an old copy
  //    exists, worded as a move, that reports the space it freed.
  const ui=read('js/features/storage-governor.js'), html=read('index.html');
  assert(html.includes('id="imamStorageLegacyMove"'),'I: the storage card has the move button');
  assert(/id="imamStorageLegacyMove"[^>]*hidden/.test(html),'I: the button starts hidden');
  assert(ui.includes('imamStorageLegacyMove')&&ui.includes('moveLegacyCopies'),'I: the button calls the move');
  assert(ui.includes('legacyCopies'),'I: the button only appears while an old copy exists');
  assert(ui.includes('legacyReason')&&ui.includes('freedChars'),'I: the panel explains what happened and how much was freed');
  assert(ui.includes('IndexedDB')&&ui.includes('نسخة السحابة')&&ui.includes('التصدير'),'I: the confirmation says where the data is held');
  assert(!/حذف نسخة الأمان/.test(ui)&&!/حذف نسخة الأمان/.test(html),'I: the move is never worded as a delete');
  assert(read('app.js').includes('DeviceStore'),'I: the app publishes the boot device-store status');

  // K. The panel script must carry the same cache token as the reclaim script: a
  //    changed file behind an unchanged ?v= is served from the browser's HTTP cache.
  {
    const sw=read('sw.js');
    const tok=(src,file)=>{const m=src.match(new RegExp(file+'\\?v=([^"\']+)'));return m?m[1]:'';};
    assert(tok(html,'storage-governor\\.js')&&tok(html,'storage-governor\\.js')===tok(html,'storage-reclaim\\.js'),'K: index.html serves the panel and the reclaim under one cache token');
    assert(tok(sw,'storage-governor\\.js')&&tok(sw,'storage-governor\\.js')===tok(sw,'storage-reclaim\\.js'),'K: sw.js precaches the panel and the reclaim under one cache token');
  }

  console.log('PASS legacy safety copy: moved into the device store and verified, never destroyed; the reclaim never writes');
})().catch(e=>{console.error('FAIL legacy safety copy:',e.message);process.exit(1);});
