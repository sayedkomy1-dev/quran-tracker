'use strict';
/* beta.35 stopgap. After the 2026-12-08 incident the legacy-copy retire is
   switched off: freeing space must never be a reason to delete a copy we cannot
   prove is redundant. These checks pin that nothing is removed in any of the
   shapes a device can present, including the one that fired that night. */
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
  const sb={console,Date,JSON,Map,Set,Promise,Number,String,Array,Object,RegExp,Math,localStorage,setTimeout:()=>0,
    save:()=>{throw new Error('the reclaim must never call save()');}};
  sb.globalThis=sb;
  vm.createContext(sb);
  vm.runInContext(reclaim,sb);
  return {tool:sb.ImamApp.StorageReclaim,store};
}
const snapshot=(students,sessions)=>JSON.stringify({format:2,userId:'u1',stamp:1,snapshot:{students:Array.from({length:students},(_,i)=>({id:'st'+i})),sessions:Array.from({length:sessions},(_,i)=>({id:'s'+i,studentId:'st0',sessionDate:'2026-01-01',status:'حضر'})),tasks:[],settings:{}}});
const orphan=JSON.stringify({snapshot:{students:[{id:'st0'}],sessions:[{id:'s0'}],tasks:[],settings:{}}});

(async()=>{
  // 1. The stopgap is actually in the shipped source.
  assert(reclaim.includes('LEGACY_RETIRE_DISABLED'),'the retire must be disabled in this release');
  assert(!/g\.save\(\)/.test(reclaim),'the reclaim must never call save()');

  const shapes={
    'covered copy':{'wlq.account.u1.snapshot.v2':snapshot(2,3),'wlq:offline-safety-snapshot.v1':orphan},
    'larger copy':{'wlq.account.u1.snapshot.v2':snapshot(2,3),'wlq:offline-safety-snapshot.v1':JSON.stringify({snapshot:{students:[{id:'x'}],sessions:[{id:'a'},{id:'b'},{id:'c'},{id:'d'}],tasks:[],settings:{}}})},
    'no current copy':{'wlq:offline-safety-snapshot.v1':orphan},
    'empty account key next to a real one':{'wlq.account..snapshot.v2':JSON.stringify({format:2,userId:'',stamp:2,snapshot:{students:[],sessions:[],tasks:[],settings:{}}}),'wlq.account.u1.snapshot.v2':snapshot(2,3),'wlq:offline-safety-snapshot.v1':orphan},
    'unparseable value':{'wlq.account.u1.snapshot.v2':snapshot(1,1),'wlq:offline-safety-snapshot.v1':'not json'}
  };
  for(const [name,rows] of Object.entries(shapes)){
    const {tool,store}=sandboxWith(rows);
    const before=[...store.keys()].sort().join('|');
    const res=await tool.run({force:true});
    const after=[...store.keys()].sort().join('|');
    assert.equal(after,before,`no key may be removed (${name})`);
    assert.equal(res.legacyRemoved||0,0,`nothing may be reported as removed (${name})`);
    const direct=await tool.retireLegacySafetyCopies(null);
    assert.equal(direct.reason,'DISABLED',`the retire must say it is disabled (${name})`);
    assert.equal(direct.removed,0,`direct call must remove nothing (${name})`);
  }

  // 2. The live safety key is still never touched, whatever the shape.
  {
    const {tool,store}=sandboxWith({'wlq.account.u1.snapshot.v2':snapshot(1,1),'wlq.offline.last-good.v1':orphan});
    await tool.run({force:true});
    assert.equal(store.has('wlq.offline.last-good.v1'),true,'the live safety copy stays');
  }

  // 3. The panel keeps a way to explain a kept copy.
  const ui=read('js/features/storage-governor.js');
  assert(ui.includes('legacyKept'),'the storage panel must be able to explain a kept copy');

  console.log('PASS legacy safety retire is disabled: nothing is deleted in any device shape, and the reclaim never writes');
})().catch(e=>{console.error('FAIL legacy safety stopgap:',e.message);process.exit(1);});
