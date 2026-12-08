'use strict';
/* A long-lived install carries a full account copy under a safety key this
   version no longer reads. It must be retired only when the current copy covers
   everything it holds, and never when it holds more than we can see. */
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const reclaim=read('js/features/storage-reclaim.js');

function sandboxWith(rows){
  const store=new Map(Object.entries(rows));
  const localStorage={
    get length(){return store.size;},
    key:i=>[...store.keys()][i]??null,
    getItem:k=>store.has(k)?store.get(k):null,
    setItem:(k,v)=>store.set(k,String(v)),
    removeItem:k=>store.delete(k)
  };
  const sb={console,Date,JSON,Map,Set,Promise,Number,String,Array,Object,RegExp,Math,localStorage,setTimeout:()=>0};
  sb.globalThis=sb;
  vm.createContext(sb);
  vm.runInContext(reclaim,sb);
  return {tool:sb.ImamApp.StorageReclaim,store,sb};
}
const snapshot=(students,sessions)=>JSON.stringify({format:2,userId:'u1',stamp:1,snapshot:{students:Array.from({length:students},(_,i)=>({id:'st'+i})),sessions:Array.from({length:sessions},(_,i)=>({id:'s'+i,studentId:'st0',sessionDate:'2026-01-01',status:'حضر'})),tasks:[],settings:{}}});

(async()=>{
  // 1. The module exposes the retirement step.
  {
    const {tool}=sandboxWith({});
    assert.equal(typeof tool.retireLegacySafetyCopies,'function','retirement must be exposed for testing');
  }

  // 2. An old copy the current snapshot fully covers is removed.
  {
    const {tool,store}=sandboxWith({
      'wlq.account.u1.snapshot.v2':snapshot(2,3),
      'wlq:offline-safety-snapshot.v1':JSON.stringify({snapshot:{students:[{id:'st0'}],sessions:[{id:'s0'}],tasks:[],settings:{}}})
    });
    const res=await tool.run({force:true});
    assert.equal(store.has('wlq:offline-safety-snapshot.v1'),false,'covered legacy copy must be removed');
    assert.equal(res.legacyRemoved,1,'result must report the removal');
    assert(res.freedChars>0,'result must report the freed size');
    assert.equal(store.has('wlq.account.u1.snapshot.v2'),true,'the account snapshot must never be touched');
  }

  // 3. A copy holding more than the current data is kept, and nothing is deleted.
  {
    const {tool,store}=sandboxWith({
      'wlq.account.u1.snapshot.v2':snapshot(2,3),
      'wlq:offline-safety-snapshot.v1':JSON.stringify({snapshot:{students:[{id:'x'}],sessions:[{id:'a'},{id:'b'},{id:'c'},{id:'d'}],tasks:[],settings:{}}})
    });
    const res=await tool.run({force:true});
    assert.equal(store.has('wlq:offline-safety-snapshot.v1'),true,'a copy with more sessions must be kept');
    assert.equal(res.legacyRemoved||0,0,'nothing may be reported as removed');
  }

  // 4. With no current copy at all, the old one is left alone.
  {
    const {tool,store}=sandboxWith({
      'wlq:offline-safety-snapshot.v1':JSON.stringify({snapshot:{students:[{id:'x'}],sessions:[{id:'a'}],tasks:[],settings:{}}})
    });
    const res=await tool.run({force:true});
    assert.equal(store.has('wlq:offline-safety-snapshot.v1'),true,'without a current copy the old copy must stay');
    assert.equal(res.reason,'NO_ACCOUNT','the reason must say there is no account copy');
  }

  // 5. The current safety key is never treated as legacy.
  {
    const {tool,store}=sandboxWith({
      'wlq.account.u1.snapshot.v2':snapshot(1,1),
      'wlq.offline.last-good.v1':JSON.stringify({userId:'u1',snapshot:{students:[{id:'st0'}],sessions:[{id:'s0'}],tasks:[],settings:{}}})
    });
    await tool.run({force:true});
    assert.equal(store.has('wlq.offline.last-good.v1'),true,'the live safety copy is not a legacy copy');
  }

  // 6. A value that is not a snapshot at all is never deleted.
  {
    const {tool,store}=sandboxWith({
      'wlq.account.u1.snapshot.v2':snapshot(1,1),
      'wlq:offline-safety-snapshot.v1':'not json'
    });
    await tool.run({force:true});
    assert.equal(store.has('wlq:offline-safety-snapshot.v1'),true,'unparseable values are left alone');
  }

  // 8. An empty account key next to the real one must not block the cleanup.
  {
    const {tool,store}=sandboxWith({
      'wlq.account..snapshot.v2':JSON.stringify({format:2,userId:'',stamp:2,snapshot:{students:[],sessions:[],tasks:[],settings:{}}}),
      'wlq.account.u1.snapshot.v2':snapshot(2,3),
      'wlq:offline-safety-snapshot.v1':JSON.stringify({snapshot:{students:[{id:'st0'}],sessions:[{id:'s0'}],tasks:[],settings:{}}})
    });
    await tool.run({force:true});
    assert.equal(store.has('wlq:offline-safety-snapshot.v1'),false,'an empty account key must not block retirement when a fuller copy exists');
  }

  // 7. The panel explains the removal instead of claiming there was nothing to trim.
  const ui=read('js/features/storage-governor.js');
  assert(ui.includes('LEGACY_SAFETY_RETIRED'),'the storage panel must report a legacy-copy cleanup');

  console.log('PASS legacy safety copies: retired only when covered, kept otherwise, never confused with the live copy');
})().catch(e=>{console.error('FAIL legacy safety retire:',e.message);process.exit(1);});
