'use strict';
/* beta.36 — the legacy-copy retire, rebuilt behind four invariants after the
   2026-12-08 incident (a copy was retired on a boot that could not see the
   roster, and the empty state that followed was saved over the good one).

   1. the reclaim module never calls save(); freeing space is never a reason to write.
   2. a copy goes only when the loaded, rendered roster is non-empty AND its student
      and session counts equal the covering copy's counts.
   3. a device-store copy is coverage only when this boot actually read the store.
   4. a copy that belongs to another account is never touched.

   These checks run the shipped file, not a copy of its logic. */
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const reclaim=read('js/features/storage-reclaim.js');

// Rule 1 as a source invariant: after comments are stripped, the module contains no
// save() call of any spelling.
const code=reclaim.replace(/\/\*[\s\S]*?\*\//g,'').split('\n').filter(l=>!/^\s*\/\//.test(l)).join('\n');
assert(!/\bsave\s*\(/.test(code),'rule 1: the reclaim module must contain zero save() calls');
assert(!/g\.save\b|root\.save\b/.test(code),'rule 1: the reclaim module must not reach the app save()');
assert(!/LEGACY_RETIRE_DISABLED/.test(reclaim),'the stopgap flag is gone: the retire is guarded, not disabled');

function fakeIdb(map){
  const get=key=>{
    const req={};
    process.nextTick(()=>{req.result={val:map[key]};if(req.onsuccess)req.onsuccess();});
    return req;
  };
  const db={objectStoreNames:{contains:()=>true},transaction:()=>({objectStore:()=>({get})})};
  return {open:()=>{const req={};process.nextTick(()=>{req.result=db;if(req.onsuccess)req.onsuccess();});return req;}};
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
const orphan=JSON.stringify({userId:'u1',savedAt:'2026-12-01T00:00:00.000Z',snapshot:{
  students:[{id:'st0',name:'طالب 1'}],sessions:[{id:'s0',studentId:'st0',sessionDate:'2026-01-01',status:'حضر'}],tasks:[],settings:{}}});

(async()=>{
  // A. Orphan + a good copy whose counts equal the loaded roster: the orphan goes,
  //    the roster and the covering copy are untouched, save() is never called.
  {
    const {tool,store,saved,students,sessions}=sandbox({
      'wlq.account.u1.snapshot.v2':copy(2,3), [legacyKey]:orphan});
    const before=store.get('wlq.account.u1.snapshot.v2');
    const res=await tool.run({force:true});
    assert.equal(store.has(legacyKey),false,'A: the covered old copy is retired');
    assert.equal(store.get('wlq.account.u1.snapshot.v2'),before,'A: the covering copy is untouched');
    assert.equal(students.length,2,'A: the loaded roster keeps every student');
    assert.equal(sessions.length,3,'A: the loaded roster keeps every session');
    assert.equal(saved.length,0,'A: save() is never called');
    assert.equal(res.legacyRemoved,1,'A: one copy reported removed');
    assert(res.freedChars>0,'A: the freed amount is reported for the panel');
  }

  // B. THE INCIDENT SHAPE: orphan + covering copy, but the app fell back to an empty
  //    loaded roster. Nothing may be deleted, whatever the copy says about itself.
  {
    const {tool,store,saved}=sandbox({
      'wlq.account.u1.snapshot.v2':copy(2,3), [legacyKey]:orphan},{roster:{students:0,sessions:0}});
    const before=[...store.keys()].sort().join('|');
    const res=await tool.run({force:true});
    assert.equal([...store.keys()].sort().join('|'),before,'B: no key may be removed with an empty roster');
    assert.equal(res.legacyRemoved||0,0,'B: nothing may be reported as removed');
    assert.equal(saved.length,0,'B: save() is never called');
    const direct=await tool.retireLegacySafetyCopies(null);
    assert.equal(direct.reason,'EMPTY_ROSTER','B: the retire says the roster is empty');
  }

  // C. Orphan with no covering copy at all: nothing deleted.
  {
    const {tool,store,saved}=sandbox({[legacyKey]:orphan});
    const before=[...store.keys()].sort().join('|');
    const res=await tool.run({force:true});
    assert.equal([...store.keys()].sort().join('|'),before,'C: nothing is removed without a current copy');
    assert.equal(res.legacyRemoved||0,0,'C: nothing reported removed');
    assert.equal(saved.length,0,'C: save() is never called');
    const direct=await tool.retireLegacySafetyCopies(null);
    assert.equal(direct.reason,'NO_CURRENT_COPY','C: the retire says there is no current copy');
  }

  // D. IDB-only shape. Rule 3: the device store may only serve as coverage when the
  //    boot actually read it. Unread store -> no coverage -> nothing deleted.
  {
    const idbMap={'acct:u1:students':JSON.stringify([{id:'st0'},{id:'st1'}]),
      'acct:u1:sessions':JSON.stringify([{id:'s0'},{id:'s1'},{id:'s2'}])};
    const acctMarker={'wlq.account.u1.savedAt':'1'};
    const unread=sandbox({...acctMarker,[legacyKey]:orphan},{deviceStore:{read:false,reason:'IDB_OPEN_TIMEOUT'},idb:fakeIdb(idbMap)});
    const before=[...unread.store.keys()].sort().join('|');
    const resUnread=await unread.tool.run({force:true});
    assert.equal([...unread.store.keys()].sort().join('|'),before,'D: an unread device store deletes nothing');
    assert.equal(resUnread.legacyRemoved||0,0,'D: nothing reported removed');
    assert.equal(unread.saved.length,0,'D: save() is never called');
    const directUnread=await unread.tool.retireLegacySafetyCopies(null);
    assert.equal(directUnread.reason,'NO_CURRENT_COPY','D: an unread device store is not coverage');

    // The same device, read at boot and matching the loaded roster: coverage is real,
    // so the covered orphan goes. This is the only shape that may free the space.
    const read=sandbox({...acctMarker,[legacyKey]:orphan},{deviceStore:{read:true,reason:'OK'},idb:fakeIdb(idbMap)});
    const resRead=await read.tool.run({force:true});
    assert.equal(read.store.has(legacyKey),false,'D: a store that was read can cover the copy');
    assert.equal(resRead.legacyRemoved,1,'D: one copy retired from the read store');
    assert.equal(read.saved.length,0,'D: save() is never called');

    // A readable store whose counts do not match the loaded roster is not coverage.
    const mismatch=sandbox({...acctMarker,[legacyKey]:orphan},{deviceStore:{read:true,reason:'OK'},idb:fakeIdb({
      'acct:u1:students':JSON.stringify([{id:'st0'}]),'acct:u1:sessions':JSON.stringify([{id:'s0'}])})});
    const resMismatch=await mismatch.tool.run({force:true});
    assert.equal(mismatch.store.has(legacyKey),true,'D: a store that disagrees with the roster covers nothing');
    assert.equal(resMismatch.legacyRemoved||0,0,'D: nothing reported removed');
  }

  // E. Rule 4: a copy that names a different account is never touched, even when its
  //    counts are smaller than the loaded roster.
  {
    const other=JSON.stringify({userId:'u2',snapshot:{students:[{id:'st0'}],sessions:[{id:'s0'}]}});
    const {tool,store,saved}=sandbox({'wlq.account.u1.snapshot.v2':copy(2,3),[legacyKey]:other});
    const res=await tool.run({force:true});
    assert.equal(store.has(legacyKey),true,'E: another account\'s copy stays');
    assert.equal(res.legacyRemoved||0,0,'E: nothing reported removed');
    assert.equal(saved.length,0,'E: save() is never called');
    const direct=await tool.retireLegacySafetyCopies(null);
    assert.equal(direct.reason,'COPY_NOT_COVERED','E: the retire explains the copy was kept');
  }

  // F. Rule 2 exactness: a covering copy whose counts differ from the loaded roster
  //    (partial boot) blocks the retire even when the orphan would fit inside it.
  {
    const {tool,store,saved}=sandbox({'wlq.account.u1.snapshot.v2':copy(2,2),[legacyKey]:orphan},{roster:{students:2,sessions:3}});
    const res=await tool.run({force:true});
    assert.equal(store.has(legacyKey),true,'F: a copy that does not match the roster deletes nothing');
    assert.equal(res.legacyRemoved||0,0,'F: nothing reported removed');
    assert.equal(saved.length,0,'F: save() is never called');
    const direct=await tool.retireLegacySafetyCopies(null);
    assert.equal(direct.reason,'ROSTER_MISMATCH','F: the retire says the counts do not match');
  }

  // G. An orphan holding a student the loaded roster does not have is data this build
  //    cannot see: it stays, even with a matching copy and a full roster.
  {
    const extra=JSON.stringify({snapshot:{students:[{id:'st0'},{id:'gone-student'}],sessions:[{id:'s0'}]}});
    const {tool,store}=sandbox({'wlq.account.u1.snapshot.v2':copy(2,3),[legacyKey]:extra});
    const res=await tool.run({force:true});
    assert.equal(store.has(legacyKey),true,'G: a copy holding unseen data stays');
    assert.equal(res.legacyRemoved||0,0,'G: nothing reported removed');
  }

  // H. The live safety key is never a candidate, whatever the shape.
  {
    const {tool,store}=sandbox({'wlq.account.u1.snapshot.v2':copy(2,3),'wlq.offline.last-good.v1':orphan});
    await tool.run({force:true});
    assert.equal(store.has('wlq.offline.last-good.v1'),true,'H: the live safety copy stays');
  }

  // J. The manual override: orphan present, loaded roster empty (the state the guard
  //    cannot judge), the teacher presses the button. The old copy goes, nothing else
  //    is touched, and save() is never called.
  {
    const {tool,store,saved}=sandbox({'wlq.account.u1.snapshot.v2':copy(2,3),[legacyKey]:orphan},{roster:{students:0,sessions:0}});
    const others=[...store.keys()].filter(k=>k!==legacyKey).sort().join('|');
    const copies=tool.legacyCopies();
    assert.equal(copies.length,1,'J: the panel can see the old copy');
    assert.equal(copies[0].key,legacyKey,'J: it names the old copy');
    const res=tool.removeLegacyCopies();
    assert.equal(res.removed,1,'J: the old copy is removed');
    assert.equal(store.has(legacyKey),false,'J: the key is gone');
    assert.equal([...store.keys()].sort().join('|'),others,'J: no other key is touched');
    assert.equal(saved.length,0,'J: save() is never called');
    assert(res.freedChars>0,'J: the freed amount is reported');
    assert.equal(tool.legacyCopies().length,0,'J: the panel no longer offers the button');
  }

  // I. The panel can say how much was freed and why a copy was kept.
  const ui=read('js/features/storage-governor.js');
  assert(ui.includes('legacyKept')&&ui.includes('legacyReason'),'I: the panel explains a kept copy');
  assert(ui.includes('freedChars')&&ui.includes('تحرير'),'I: the panel states how much was freed');
  assert(read('app.js').includes('DeviceStore'),'I: the app publishes the boot device-store status');
  // The manual override is wired end to end: a button in the storage card, shown
  // only while an old copy exists, that calls the removal and reports the freed space.
  const html=read('index.html');
  assert(html.includes('id="imamStorageLegacyRemove"'),'I: the storage card has the manual override button');
  assert(/id="imamStorageLegacyRemove"[^>]*hidden/.test(html),'I: the button starts hidden');
  assert(ui.includes('imamStorageLegacyRemove')&&ui.includes('removeLegacyCopies'),'I: the button calls the removal');
  assert(ui.includes('legacyCopies'),'I: the button only appears while an old copy exists');
  assert(ui.includes('IndexedDB')&&ui.includes('نسخة السحابة')&&ui.includes('التصدير'),'I: the confirmation names where the data is held');

  console.log('PASS legacy safety retire: four invariants hold in every device shape, and the reclaim never writes');
})().catch(e=>{console.error('FAIL legacy safety retire:',e.message);process.exit(1);});
