'use strict';
// beta.46 / RC32 — a fresh device must not mint a server key over an account that
// already holds a cloud copy encrypted with a passphrase the teacher typed.
// Minting there replaces "type your passphrase" with a dead end: the new key can
// never open the existing copy.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const src=fs.readFileSync(path.join(root,'v8.js'),'utf8');
const chip=fs.readFileSync(path.join(root,'js/features/rc8-premium-workspace.js'),'utf8');
const core=fs.readFileSync(path.join(root,'sync-core.js'),'utf8');
const sql=fs.readFileSync(path.join(root,'sql/RC32_key_guard.sql'),'utf8');

// ── static contract ─────────────────────────────────────────────────────────
assert.match(sql,/create or replace function public\.app_sync_key_bootstrap_v1\(\)/i,'the guard must replace the same function, not add a parallel one');
assert.match(sql,/raise exception 'SYNC_KEY_REQUIRES_PASSPHRASE'/,'the guarded case must be a named refusal');
assert.match(sql,/from public\.account_sync s where s\.owner_user_id = v_uid/,'the guard must read the caller own cloud copy');
const sqlNoComments=sql.replace(/--.*$/gm,'');
const returnExisting=sqlNoComments.indexOf('if v_key is not null then');
const guardAt=sqlNoComments.indexOf('SYNC_KEY_REQUIRES_PASSPHRASE');
const mintAt=sqlNoComments.indexOf('gen_random_uuid()');
assert(returnExisting>-1&&guardAt>returnExisting,'an account that already has a key must get it back before the guard');
assert(mintAt>guardAt,'the guard must run before any key is generated');
assert(!/\b(?:drop|truncate)\s+table\b/i.test(sqlNoComments),'no table may be dropped or truncated');
assert(!/\bdelete\s+from\b/i.test(sqlNoComments),'no row may be deleted');
assert(!/\bupdate\s+public\./i.test(sqlNoComments),'no existing row may be rewritten');
assert(/grant execute on function public\.app_sync_key_bootstrap_v1\(\) to authenticated/i.test(sql),'authenticated keeps execute');
assert(/revoke all on function public\.app_sync_key_bootstrap_v1\(\) from public, anon/i.test(sql),'anon keeps no execute');

assert.ok(src.includes("if(/SYNC_KEY_REQUIRES_PASSPHRASE/i.test(String(e?.message||e)))"),'the client must recognise the refusal');
assert.ok(src.includes('V8.syncKeyNeedsPassphrase=true'),'the refusal must raise the passphrase-needed state');
assert.ok(src.includes("needsPassphrase:(!!V8.syncKeyNeedsPassphrase&&String(s.passphrase||'').length<8)"),'the lesson chip and settings must see the state');
assert.ok(src.includes('نسخة سحابية موجودة لهذا الحساب — اكتب كلمة التشفير'),'the sync line must say a copy exists and a passphrase is needed');
assert.ok(chip.includes("else if(sync&&sync.needsPassphrase)net.textContent='● متصل — نسخة سحابية موجودة، اكتب كلمة التشفير في الإعدادات';"),'the lesson chip must say it in the lesson too');

// ── behaviour ───────────────────────────────────────────────────────────────
const logic=src.slice(src.indexOf('function mergeCloudPayload('),src.indexOf('// ──────────────────────────────────────\n// Import extension',src.indexOf('function mergeCloudPayload(')));
const clone=x=>JSON.parse(JSON.stringify(x));
const record=id=>({id,name:id,updatedAt:'2026-01-01T00:00:00Z'});

function server(){
  return {keys:new Map(),rows:new Map(),backups:new Map(),bootstrapCalls:0,guardHits:0,
    users:new Map([['teacher-new','active'],['teacher-legacy','active'],['teacher-key','active']])};
}

function world(srv,uid,local=[],opts={}){
  let online=true;const timers=[];
  const w={
    console:{warn(){},log(){}},Date,Intl,JSON,Set,Map,Number,String,Array,Object,Promise,Error,RegExp,
    crypto:{subtle:{}},APP_VERSION:'11.12.1-beta.49',SCHEMA_VERSION:12,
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
        // mirrors sql/RC32_key_guard.sql
        if(srv.keys.has(actor))return srv.keys.get(actor);
        if(srv.rows.has(actor)&&Number(srv.rows.get(actor).revision||0)>0){srv.guardHits++;throw Error('SYNC_KEY_REQUIRES_PASSPHRASE');}
        srv.keys.set(actor,'k'+String(actor).padEnd(8,'x')+'0123456789abcdef0123456789abcdef');
        return srv.keys.get(actor);
      }
      if(name==='account_sync_revision_v1')return srv.rows.get(actor)?.revision||0;
      if(name==='account_sync_pull_v2')return srv.rows.has(actor)?[clone(srv.rows.get(actor))]:[];
      if(name==='account_sync_push_v2'){
        const rev=srv.rows.get(actor)?.revision||0;
        if(rev!==args.p_expected_revision)throw Error('SYNC_REVISION_CONFLICT');
        srv.rows.set(actor,{revision:rev+1,payload:clone(args.p_payload)});return {ok:true,revision:rev+1};
      }
      if(name==='app_teacher_backup_save_v1'){srv.backups.set(actor,clone(args.p_payload));return {ok:true,saved_at:new Date().toISOString()};}
      throw Error(name);
    }
  };
  w.globalThis=w;vm.createContext(w);vm.runInContext(core,w);vm.runInContext(logic,w);
  return {w,timers,offline:()=>{online=false;},online:()=>{online=true;}};
}

(async()=>{
  // 1) Sayed's shape: a cloud copy exists, encrypted with a passphrase he typed,
  //    and this device has no key. Nothing may be minted.
  const srv=server();
  srv.rows.set('teacher-legacy',{revision:7,payload:{ownerUserId:'teacher-legacy',students:[record('l1')],sessions:[],tasks:[],settings:{},tombstones:{}}});
  const fresh=world(srv,'teacher-legacy',[]);
  const before=srv.bootstrapCalls;
  assert.equal(await fresh.w.rc30AutoProvisionSyncKey(),false,'provisioning must decline when a copy exists and no key does');
  assert.equal(srv.bootstrapCalls,before+1,'it may ask the server once, and be refused');
  assert.equal(srv.guardHits,1,'the server guard must be the thing that refuses');
  assert.equal(srv.keys.has('teacher-legacy'),false,'no server key may be created over an existing copy');
  assert.equal(fresh.w.settings.sync.passphrase,'','the device must not adopt a key it cannot use');
  assert.equal(fresh.w.settings.sync.keySource,undefined,'nothing may be marked as server-sourced');
  assert.equal(fresh.w.V8.syncKeyNeedsPassphrase,true,'the state must say a passphrase is needed');
  const info=fresh.w.ImamSyncInfo();
  assert.equal(info.needsPassphrase,true,'the chip and settings must see it');
  assert.equal(info.valid,false,'sync stays off until the teacher types his passphrase');
  assert.equal(await fresh.w.pushCloudSync({silent:true}),false,'no push may run without a key');
  assert.equal(srv.rows.get('teacher-legacy').revision,7,'the cloud copy must be untouched');

  // 2) he types the passphrase he already uses: sync works and the state clears
  fresh.w.settings.sync.passphrase='my-own-passphrase';
  assert.equal(await fresh.w.rc30AutoProvisionSyncKey(),true,'an existing passphrase is accepted and stops provisioning');
  assert.equal(fresh.w.V8.syncKeyNeedsPassphrase,false,'the passphrase-needed state must clear');
  assert.equal(srv.keys.has('teacher-legacy'),false,'still no server key for this account');
  assert.equal(await fresh.w.pullCloudSync({silent:true}),true,'the typed passphrase opens the existing copy');
  assert.equal(fresh.w.students.length,1);

  // 3) a beta.45 account (key + copy): the second device still syncs by itself
  const srv2=server();
  const phone=world(srv2,'teacher-key',[record('k1')]);
  assert.equal(await phone.w.rc30AutoProvisionSyncKey(),true);
  assert.equal(await phone.w.pushCloudSync({silent:true}),true);
  const laptop=world(srv2,'teacher-key',[]);
  assert.equal(await laptop.w.rc30AutoProvisionSyncKey(),true,'a second device of a keyed account must provision');
  assert.equal(laptop.w.settings.sync.passphrase,srv2.keys.get('teacher-key'),'it must adopt the same account key');
  assert.equal(laptop.w.V8.syncKeyNeedsPassphrase,false,'no passphrase prompt for a keyed account');
  assert.equal(laptop.w.ImamSyncInfo().needsPassphrase,false);
  assert.equal(await laptop.w.pullCloudSync({silent:true}),true,'the shared key still decrypts the copy');
  assert.equal(laptop.w.students.length,1);

  // 4) a brand-new teacher with no copy still gets a key with no typing at all
  const srv3=server();
  const newbie=world(srv3,'teacher-new',[record('n1')]);
  assert.equal(await newbie.w.rc30AutoProvisionSyncKey(),true,'no cloud copy means no reason to refuse');
  assert.equal(newbie.w.settings.sync.passphrase,srv3.keys.get('teacher-new'));
  assert.equal(newbie.w.settings.sync.keySource,'server');
  assert.equal(newbie.w.V8.syncKeyNeedsPassphrase,false);
  assert.equal(await newbie.w.pushCloudSync({silent:true}),true,'first upload still happens on its own');

  // 5) offline boot never reaches the server and never mints
  const srv4=server();
  srv4.rows.set('teacher-legacy',{revision:3,payload:{}});
  const off=world(srv4,'teacher-legacy',[]);
  off.offline();
  assert.equal(await off.w.rc30AutoProvisionSyncKey(),false);
  assert.equal(srv4.bootstrapCalls,0,'offline must not call the server');
  assert.equal(off.w.settings.sync.passphrase,'');

  console.log('PASS beta.46 simulated: a copy without a key refuses to mint and asks for the passphrase, a typed passphrase opens it, keyed accounts keep the shared-key path, new accounts still self-provision, offline mints nothing');
})().catch(e=>{console.error(e);process.exit(1);});
