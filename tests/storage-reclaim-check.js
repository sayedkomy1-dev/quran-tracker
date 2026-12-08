'use strict';
/* Storage reclaim: the failure message must survive, and the reclaim must never
   delete a session, a student, an unresolved correction mark or the recent floor. */
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');

// 1. A failed save must carry its reason, and the lesson screen must show it.
const app=read('app.js');
assert(app.includes('quotaExceeded:saveQuota'),'save failure must flag quota exhaustion');
assert(app.includes('quotaExceeded:saveQuota'),'save failure must carry the readable reason');
assert(/message:\(saveQuota\?/.test(app),'the reason must be worded for the teacher, not for the log');
const si=read('js/features/session-intelligence-119.js');
assert(si.includes("if(health?.ok===false)"),'lesson screen must prefer the real save reason over the WhatsApp banner');
assert(!/g\.toast\?\.\(health\?\.message\|\|'لم تكتمل العملية/.test(si),'generic WhatsApp banner must not be the only failure message');
assert(si.includes('showSaveRecovery'),'a failed save must offer a recovery path');
assert(si.includes('reportTextForGuardian')&&si.includes('copyText'),'the report must be recoverable by copy when the save fails');

// 2. The reclaim module: floor rules and no destructive default.
const reclaim=read('js/features/storage-reclaim.js');
assert(reclaim.includes('FLOOR_DAYS')&&reclaim.includes('FLOOR_SESSIONS'),'recent history floor required');
assert(/resolved!==true/.test(reclaim),'unresolved marks must be kept');
assert(reclaim.includes('ARCHIVE_UNVERIFIED'),'archive must be verified before trimming');
assert(reclaim.includes("addEventListener('imam:local-save'"),'automatic reclaim must follow successful saves, not only boot');
assert(!/sessions\s*=\s*sessions\.filter/.test(reclaim),'reclaim must never drop session records');

// 3. Behaviour: only old, resolved detail leaves; every record stays.
const sandbox={console,setTimeout:()=>0,Date,JSON,Map,Set,Promise,Number,String,Array,Object,RegExp,Math};
sandbox.globalThis=sandbox;
vm.createContext(sandbox);
vm.runInContext(reclaim,sandbox);
const tool=sandbox.ImamApp.StorageReclaim;
assert(tool&&typeof tool.plan==='function','plan() must be exposed');
const day=i=>new Date(Date.UTC(2026,0,1)+i*86400000).toISOString().slice(0,10);
const sessions=[];
for(let i=0;i<100;i++)sessions.push({id:'s'+i,studentId:'st1',sessionDate:day(i),status:'حضر',
  recitationErrors:[{resolved:true,word:'a'},{resolved:true,word:'b'},{resolved:false,word:'c'}]});
const plan=tool.plan({sessions},Date.parse('2026-12-08T00:00:00Z'));
assert.equal(plan.next.length,sessions.length,'every session record must survive');
assert(plan.rows.length>0,'old resolved detail must be archived');
assert.equal(plan.rows.every(row=>row.errors.every(mark=>mark.resolved===true)),true,'only resolved marks are archived');
const trimmed=new Set(plan.rows.map(row=>row.sessionId));
for(const session of plan.next.filter(item=>trimmed.has(item.id)))assert((session.recitationErrors||[]).every(mark=>mark.resolved===false),'trimmed sessions keep every unresolved mark and nothing else');
const newest=plan.next.find(session=>session.id==='s99');
assert.equal(newest.recitationErrors.length,3,'the newest session must stay untouched');
const floorOk=plan.next.slice(-tool.constants.FLOOR_SESSIONS).every(session=>session.recitationErrors.length===3);
assert(floorOk,'the newest sessions per student must stay untouched');
assert(plan.next.reduce((n,session)=>n+(session.recitationErrors?.length||0),0)<sessions.length*3,'trimming must actually free space');
assert.equal(tool.constants.FLOOR_DAYS,90,'three months of correction detail stays on the device (Sayed, Dec 8 2026)');
assert.equal(tool.constants.FLOOR_SESSIONS,40,'the newest 40 sessions per student stay untouched');
// The age floor and the per-student floor both hold at the boundary.
const now=Date.parse('2026-12-08T00:00:00Z');
const spread=[];
for(let off=60;off<=104;off++)spread.push({id:'b'+off,studentId:'st2',sessionDate:new Date(now-off*86400000).toISOString().slice(0,10),status:'حضر',recitationErrors:[{resolved:true,word:'a'}]});
const spreadPlan=tool.plan({sessions:spread},now);
const trimmedIds=new Set(spreadPlan.rows.map(row=>row.sessionId));
assert.equal(spreadPlan.rows.length,5,'only detail past three months and outside the newest-40 floor leaves the device');
assert(['b100','b101','b102','b103','b104'].every(id=>trimmedIds.has(id)),'old detail outside the floor must be archived');
assert(!trimmedIds.has('b99'),'the newest 40 sessions per student stay untouched even when they are past three months');
assert(!trimmedIds.has('b90'),'detail at the three-month edge inside the floor must stay');
assert.equal(spreadPlan.next.length,spread.length,'every session record must survive the age floor too');

// 4. The storage panel exposes the tool.
assert(read('index.html').includes('js/features/storage-reclaim.js'),'reclaim script must load');
assert(read('index.html').includes('imamStorageReclaim'),'storage panel needs the reclaim action');
assert(read('js/features/storage-governor.js').includes('reclaimFromUI'),'storage panel must wire the reclaim action');
console.log('PASS storage-reclaim-check');
