'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto');
const path=require('node:path');
const root=path.join(__dirname,'..');
for(const p of ['sql/RC30_sync_recovery_candidate.sql','sql/RC30_1_roster_permissions.sql','tests/rc30-sync-recovery-check.js']){const hash=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');console.log(`RC30_SHA256 ${p} ${hash}`);}
const src=fs.readFileSync(path.join(root,'v8.js'),'utf8');
const core=fs.readFileSync(path.join(root,'sync-core.js'),'utf8');
const sql=fs.readFileSync(path.join(root,'sql/RC30_sync_recovery_candidate.sql'),'utf8');
const repair=fs.readFileSync(path.join(root,'sql/RC30_1_roster_permissions.sql'),'utf8');
const dashboard=fs.readFileSync(path.join(root,'js/features/supervisor-dashboard.js'),'utf8');
const hasDataSource=src.match(/function rc30HasData\(x\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(hasDataSource,'RC30 data-presence guard must exist');
const hasData=vm.runInNewContext(hasDataSource+';rc30HasData');
assert.equal(hasData({students:[],sessions:[],tasks:[],tombstones:{students:{deleted:{deletedAt:'2026-11-29T00:00:00Z'}}}}),true,'tombstone-only state is recoverable data');
assert.equal(hasData({students:[],sessions:[],tasks:[],tombstones:{students:{}}}),false,'truly empty state is not recoverable data');
const localBackupStart=src.indexOf('async function createAutoBackup('),localBackupEnd=src.indexOf('function scheduleAutoBackup()',localBackupStart);
assert.ok(localBackupStart>=0&&localBackupEnd>localBackupStart,'local auto-backup function must exist');
const localBackupBody=src.slice(localBackupStart,localBackupEnd);
assert.match(localBackupBody,/tombstones:settings\.syncTombstones/,'local backup must include deletion tombstones');
assert.match(localBackupBody,/rc30HasData\(localSnapshot\)/,'local backup must retain tombstone-only state');

assert.match(sql,/EMPTY_ROSTER_BLOCKED/);
assert(dashboard.includes('data-supervision="backups"'),'owner/supervisor backup entry missing');
assert(dashboard.includes('app_teacher_backup_list_v1')&&dashboard.includes('app_teacher_backup_download_v1'),'JSON backup list/download actions missing');
assert(dashboard.includes('data-cap="backup"'),'owner must be able to grant scoped backup permission');
assert.match(sql,/PARTIAL_ROSTER_BLOCKED/);assert.match(sql,/BACKUP_REVISION_CONFLICT/);assert.match(sql,/view_backup boolean not null default false/);
assert(src.includes('rc30AutoConfigured=true')&&src.includes('settings.sync.auto=true'),'automatic sync must be enabled once for existing accounts');
assert(src.includes('24*3600000'),'local backup cadence must be daily');
assert.match(sql,/BACKUP_ACCESS_DENIED/);assert.match(sql,/app_teacher_backup_access_log/);assert.match(sql,/enable row level security/);
assert.match(sql,/revoke all on function public\.app_teacher_roster_publish_safe_v1\(jsonb,uuid,text\[\]\) from public,anon/i);
assert.match(sql,/grant execute on function public\.app_teacher_roster_publish_safe_v1\(jsonb,uuid,text\[\]\) to authenticated/i);
assert.match(sql,/delete from public\.app_teacher_supervision_roster\s+where teacher_user_id=v_actor and student_ref=any\(v_deleted_refs\)/i);
assert.match(sql,/PARTIAL_ROSTER_BLOCKED/);assert.match(sql,/interval '90 days'/i);
assert.match(repair,/create or replace function public\.app_teacher_roster_publish_safe_v1/i);
assert.match(repair,/grant execute on function public\.app_teacher_roster_publish_safe_v1\(jsonb,uuid,text\[\]\) to authenticated/i);
assert.match(repair,/create or replace function public\.app_teacher_backup_save_v1/i);
assert.match(repair,/EMPTY_BACKUP_BLOCKED/);
const executableSql=(sql+'\n'+repair).replace(/--.*$/gm,'');
assert(!/\b(?:truncate|drop)\s+table\b/i.test(executableSql));
assert.doesNotMatch(executableSql,/\bjsonb_object_length\s*\(/i,'PostgreSQL 17 has no jsonb_object_length(jsonb); use jsonb_object_keys');
assert.match(executableSql,/select count\(\*\)::integer from jsonb_object_keys\(tombstones->'students'\)/i,'tombstone object counts must use supported PostgreSQL JSONB functions');
const logic=src.slice(src.indexOf('function mergeCloudPayload('),src.indexOf('// ──────────────────────────────────────\n// Import extension',src.indexOf('function mergeCloudPayload(')));
const clone=x=>JSON.parse(JSON.stringify(x));
const rows=new Map(),backups=new Map();
const record=id=>({id,name:id,updatedAt:'2026-01-01T00:00:00Z'});
function world(actor,local=[],options={}){
  let online=true,uid=actor,failBackup=false,failPull=false,failSave=false,clock=0;const events={},timers=[];let pushCount=0,pullCount=0,backupCount=0,revCount=0;
  const w={console:{warn(){},log(){}},Date,Intl,JSON,Set,Map,Number,String,Array,Object,Promise,Error,RegExp,crypto:{subtle:{}},APP_VERSION:'11.12.1-beta.31',SCHEMA_VERSION:12,
    storageScopeUserId:actor,students:clone(local),sessions:[],tasks:[],settings:{sync:{auto:true,passphrase:'password1',serverRevision:0},security:{},syncTombstones:{students:{},sessions:{},tasks:{}}},V8:{syncing:false},curPage:'home',
    navigator:{get onLine(){return online;}},document:{visibilityState:'visible',addEventListener:(k,f)=>events[k]=f},addEventListener:(k,f)=>events[k]=f,setInterval:()=>1,setTimeout:f=>{timers.push(f);return timers.length;},clearTimeout(){},
    WeLiveQuranAuth:{getAccess:()=>({user_id:uid,role:'teacher',status:'active'})},syncConfigValid:()=>true,v8Now:()=>new Date().toISOString(),renderSyncStatus(){},renderHome(){},renderSt(){},renderV8Settings(){},v8Toast(){},migrateV8Data(){},
    __IMAM_BASE__:{save:()=>!failSave},createAutoBackup:async()=>{backupCount++;},scheduleAutoBackup(){},
    decryptSyncPayload:async p=>clone(p),encryptSyncPayload:async p=>clone(p),
    cloudPayload:()=>({ownerUserId:actor,students:clone(w.students),sessions:clone(w.sessions),tasks:clone(w.tasks),settings:{...clone(w.settings),sync:undefined,security:undefined,syncTombstones:undefined},tombstones:clone(w.settings.syncTombstones)}),
    callAccountSyncRpc:async(name,args)=>{if(uid!==actor)throw Error('ACCOUNT_MISMATCH');if(name==='account_sync_pull_v2'){pullCount++;if(failPull)throw Error('NETWORK');return rows.has(actor)?[clone(rows.get(actor))]:[];}
      if(name==='account_sync_revision_v1'){revCount++;return rows.get(actor)?.revision||0;}
      if(name==='account_sync_push_v2'){pushCount++;const rev=rows.get(actor)?.revision||0;if(rev!==args.p_expected_revision)throw Error('SYNC_REVISION_CONFLICT');rows.set(actor,{revision:rev+1,payload:clone(args.p_payload)});return{ok:true,revision:rev+1};}
      if(name==='app_teacher_backup_save_v1'){if(failBackup)throw Error('BACKUP_FAILED');assert.equal(args.p_payload.accountUserId,actor);assert.equal(args.p_revision,rows.get(actor).revision);backups.set(actor,clone(args.p_payload));return{ok:true,saved_at:new Date().toISOString()};}throw Error(name);}
  };
  w.globalThis=w;vm.createContext(w);vm.runInContext(core,w);vm.runInContext(logic,w);
  return {w,events,timers,offline:()=>online=false,online:()=>online=true,switchAccount:()=>uid='other',failBackup:()=>failBackup=true,failPull:()=>failPull=true,failSave:()=>failSave=true,stats:()=>({pushCount,pullCount,backupCount,revCount})};
}
(async()=>{
  const a=world('teacher-a',[record('a')]);
  assert.equal(await a.w.pushCloudSync({silent:true}),true);let st=a.stats();assert.deepEqual([st.pullCount,st.pushCount,st.revCount],[1,1,0],'first sync: full pull then push');
  assert.equal(await a.w.pushCloudSync({silent:true}),true);st=a.stats();assert.deepEqual([st.pullCount,st.pushCount,st.revCount],[1,1,1],'nothing changed: only the revision check, no download, no push');
  const phone=world('teacher-a');assert.equal(await phone.w.pushCloudSync({silent:true}),true);phone.w.students.push(record('a2'));assert.equal(await phone.w.pushCloudSync({silent:true}),true);
  assert.equal(rows.get('teacher-a').revision,2,'second device pushed one new revision');
  assert.equal(await a.w.pushCloudSync({silent:true}),true);st=a.stats();assert.equal(st.pullCount,2,'remote revision changed: full pull happens');assert.equal(st.pushCount,1,'A has nothing new to push');assert(a.w.students.some(x=>x.id==='a2'),'A sees the student added on the other device');
  a.w.students.push(record('a3'));assert.equal(await a.w.pushCloudSync({silent:true}),true);st=a.stats();assert.equal(st.pullCount,2,'local edit with unchanged remote: push without downloading');assert.equal(st.pushCount,2);assert.equal(rows.get('teacher-a').payload.students.length,3);
  // race: another device pushes between the revision check and our push -> conflict -> full pull + merge, no data lost
  phone.w.students.push(record('a4'));assert.equal(await phone.w.pushCloudSync({silent:true}),true);
  a.w.students.push(record('a5'));assert.equal(await a.w.pushCloudSync({silent:true}),true);
  const ids=rows.get('teacher-a').payload.students.map(x=>x.id).sort();assert.deepEqual(ids,['a','a2','a3','a4','a5'],'concurrent edits from two devices are both kept');
  const wake=world('teacher-a');wake.w.rc30StartSync();assert.equal(typeof wake.events.visibilitychange,'function');
  console.log('PASS RC30.4: revision-first sync skips downloads when unchanged, full pull on change, no lost edits across two devices');
})().catch(e=>{console.error(e);process.exitCode=1;});
