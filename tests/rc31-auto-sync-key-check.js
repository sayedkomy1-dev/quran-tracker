'use strict';
// RC31 — automatic cloud sync key. A teacher must reach the cloud with no
// passphrase to type: the account's key is created server-side on first boot and
// every device of that account reads the same key back.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const src=fs.readFileSync(path.join(root,'v8.js'),'utf8');
const core=fs.readFileSync(path.join(root,'sync-core.js'),'utf8');
const sql=fs.readFileSync(path.join(root,'sql/RC31_auto_sync_key.sql'),'utf8');

// ── static contract ─────────────────────────────────────────────────────────
assert.ok(src.includes('function rc30AutoProvisionSyncKey()'),'auto sync-key provisioning must exist');
assert.ok(src.includes("callAccountSyncRpc('app_sync_key_bootstrap_v1'"),'provisioning must use the bootstrap RPC');
assert.ok(src.includes('const wake=()=>{scheduleAutoBackup();if(settings.sync?.auto)scheduleCloudPush();rc30AutoProvisionSyncKey()'),'sync wake must provision the key on every wake');
assert.ok(src.includes("passphrase:(document.getElementById('syncPassphrase')?.value||settings.sync?.passphrase||'')"),'an empty passphrase field must not wipe the provisioned key');
assert.match(sql,/create table if not exists public\.app_teacher_sync_keys/i);
assert.match(sql,/alter table public\.app_teacher_sync_keys enable row level security/i);
assert.match(sql,/revoke all on table public\.app_teacher_sync_keys from public, anon, authenticated/i);
assert.match(sql,/ACTIVE_TEACHER_REQUIRED/);
assert.match(sql,/pg_advisory_xact_lock/i,'two devices must not mint two keys');
assert.match(sql,/grant execute on function public\.app_sync_key_bootstrap_v1\(\) to authenticated/i);
assert.match(sql,/revoke all on function public\.app_sync_key_bootstrap_v1\(\) from public, anon/i);
const executableSql=sql.replace(/--.*$/gm,'');
assert(!/\b(?:truncate|drop)\s+table\b/i.test(executableSql),'migration must not drop or truncate tables');
assert(!/\bdelete\s+from\b/i.test(executableSql),'migration must not delete rows');
assert(!/\balter\s+table\s+(?!public\.app_teacher_sync_keys)/i.test(executableSql),'migration must not alter existing tables');

// ── behaviour ───────────────────────────────────────────────────────────────
const logic=src.slice(src.indexOf('function mergeCloudPayload('),src.indexOf('// ──────────────────────────────────────\n// Import extension',src.indexOf('function mergeCloudPayload(')));
const clone=x=>JSON.parse(JSON.stringify(x));

function server(){
  return {keys:new Map(),rows:new Map(),backups:new Map(),bootstrapCalls:0,
    users:new Map([['teacher-a','active'],['teacher-b','active'],['teacher-c','active'],['pending-t','pending']])};
}

function world(srv,uid,local=[],opts={}){
  let online=true;
  const timers=[];
  const w={
    console:{warn(){},log(){}},Date,Intl,JSON,Set,Map,Number,String,Array,Object,Promise,Error,RegExp,
    crypto:{subtle:{}},APP_VERSION:'11.12.1-beta.30',SCHEMA_VERSION:12,
    storageScopeUserId:uid,students:clone(local),sessions:[],tasks:[],
    settings:{sync:{mode:'account',passphrase:opts.passphrase||'',auto:!!opts.auto,deviceId:'device-'+uid,serverRevision:0},security:{},syncTombstones:{students:{},sessions:{},tasks:{}}},
    V8:{syncing:false,keyProvisioning:false},curPage:'home',
    navigator:{get onLine(){return online;}},
    document:{visibilityState:'visible',addEventListener(){}},
    addEventListener(){},setInterval:()=>1,setTimeout:f=>{timers.push(f);return timers.length;},clearTimeout(){},
    WeLiveQuranAuth:{getAccess:()=>({user_id:uid,role:'teacher',status:'active'}),isActive:()=>srv.users.get(uid)==='active',getAccessToken:async()=>'token'},
    syncConfigValid:()=>!!w.WeLiveQuranAuth.isActive()&&String(w.settings.sync?.passphrase||'').length>=8,
    v8Now:()=>new Date().toISOString(),renderSyncStatus(){},renderHome(){},renderSt(){},renderV8Settings(){},v8Toast(){},migrateV8Data(){},
    __IMAM_BASE__:{save:()=>true},createAutoBackup:async()=>{},scheduleAutoBackup(){},
    decryptSyncPayload:async p=>clone(p),encryptSyncPayload:async p=>clone(p),
    cloudPayload:()=>({ownerUserId:uid,students:clone(w.students),sessions:clone(w.sessions),tasks:clone(w.tasks),settings:{...clone(w.settings),sync:undefined,security:undefined,syncTombstones:undefined},tombstones:clone(w.settings.syncTombstones)}),
    callAccountSyncRpc:async(name,args={})=>{
      const actor=uid;
      if(name==='app_sync_key_bootstrap_v1'){
        srv.bootstrapCalls++;
        if(srv.users.get(actor)!=='active')throw Error('ACTIVE_TEACHER_REQUIRED');
        if(!srv.keys.has(actor))srv.keys.set(actor,'k'+String(actor).padEnd(8,'x')+'0123456789abcdef0123456789abcdef');
        return srv.keys.get(actor);
      }
      if(name==='account_sync_revision_v1')return srv.rows.get(actor)?.revision||0;
      if(name==='account_sync_pull_v2')return srv.rows.has(actor)?[clone(srv.rows.get(actor))]:[];
      if(name==='account_sync_push_v2'){
        const rev=srv.rows.get(actor)?.revision||0;
        if(rev!==args.p_expected_revision)throw Error('SYNC_REVISION_CONFLICT');
        srv.rows.set(actor,{revision:rev+1,payload:clone(args.p_payload)});return {ok:true,revision:rev+1};
      }
      if(name==='app_teacher_backup_save_v1'){
        assert.equal(args.p_payload.accountUserId,actor,'backup payload must be owned by the caller');
        assert.equal(args.p_revision,srv.rows.get(actor).revision,'backup revision must match the stored row');
        srv.backups.set(actor,clone(args.p_payload));return {ok:true,saved_at:new Date().toISOString()};
      }
      throw Error(name);
    }
  };
  w.globalThis=w;vm.createContext(w);vm.runInContext(core,w);vm.runInContext(logic,w);
  return {w,timers,offline:()=>{online=false;},online:()=>{online=true;}};
}

const record=id=>({id,name:id,updatedAt:'2026-01-01T00:00:00Z'});

(async()=>{
  // 1) a teacher who has never typed a passphrase still reaches the cloud
  const srv=server();
  const phone=world(srv,'teacher-a',[record('a1'),record('a2')]);
  assert.equal(phone.w.settings.sync.passphrase,'','starts with no passphrase');
  assert.equal(await phone.w.rc30AutoProvisionSyncKey(),true,'bootstrap must succeed for an active teacher');
  assert.equal(phone.w.settings.sync.passphrase,srv.keys.get('teacher-a'),'device adopts the account key');
  assert.equal(phone.w.settings.sync.auto,true,'sync must be switched on');
  assert.equal(await phone.w.pushCloudSync({silent:true}),true,'first automatic upload must succeed');
  assert.equal(srv.rows.get('teacher-a').revision,1);
  assert.equal(srv.rows.get('teacher-a').payload.students.length,2);
  assert.equal(srv.backups.get('teacher-a').students.length,2,'recovery backup must be written on the same run');

  // 2) a second device of the same teacher reads the same key and decrypts the upload
  const laptop=world(srv,'teacher-a',[]);
  assert.equal(await laptop.w.rc30AutoProvisionSyncKey(),true);
  assert.equal(laptop.w.settings.sync.passphrase,phone.w.settings.sync.passphrase,'every device must share one account key');
  assert.equal(await laptop.w.pullCloudSync({silent:true}),true);
  assert.equal(laptop.w.students.length,2,'the second device receives the first device data');
  assert.equal(srv.keys.size,1,'one key per account');

  // 3) an existing local passphrase is never replaced
  const legacy=world(srv,'teacher-b',[record('b1')],{passphrase:'my-own-passphrase'});
  const before=srv.bootstrapCalls;
  assert.equal(await legacy.w.rc30AutoProvisionSyncKey(),true);
  assert.equal(srv.bootstrapCalls,before,'must not mint a key for an account that already has one locally');
  assert.equal(legacy.w.settings.sync.passphrase,'my-own-passphrase');
  assert.equal(srv.keys.has('teacher-b'),false);
  assert.equal(await legacy.w.pushCloudSync({silent:true}),true,'the manual passphrase keeps working unchanged');

  // 4) a teacher who is not active gets no key and cannot upload
  const pending=world(srv,'pending-t',[record('p1')]);
  assert.equal(await pending.w.rc30AutoProvisionSyncKey(),false);
  assert.equal(pending.w.settings.sync.passphrase,'');
  assert.equal(await pending.w.pushCloudSync({silent:true}),false);
  assert.equal(srv.rows.has('pending-t'),false);

  // 5) offline boot mints nothing and uploads nothing
  const offline=world(srv,'teacher-c',[record('c1')]);
  offline.offline();
  assert.equal(await offline.w.rc30AutoProvisionSyncKey(),false);
  assert.equal(srv.keys.has('teacher-c'),false);
  assert.equal(await offline.w.pushCloudSync({silent:true}),false);
  offline.online();
  assert.equal(await offline.w.rc30AutoProvisionSyncKey(),true,'reconnecting provisions the key');
  assert.equal(await offline.w.pushCloudSync({silent:true}),true);

  // 6) the normal sync wake provisions the key by itself
  const wake=world(srv,'teacher-c',[record('c1')]);
  assert.equal(wake.w.settings.sync.passphrase,'');
  wake.w.rc30StartSync();
  wake.timers[0]();
  for(let i=0;i<10;i++)await Promise.resolve();
  assert.equal(wake.w.settings.sync.passphrase,srv.keys.get('teacher-c'),'wake must adopt the account key without any user action');

  console.log('PASS RC31 simulated: key provisioned per account, second device shares it, existing passphrase untouched, pending and offline teachers blocked, sync wake self-provisions');
})().catch(e=>{console.error(e);process.exit(1);});
