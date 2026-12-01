const fs=require('fs');const assert=require('assert');
const v8=fs.readFileSync('v8.js','utf8'),sw=fs.readFileSync('sw.js','utf8'),idx=fs.readFileSync('index.html','utf8'),sql=fs.readFileSync('sql/RC30_4_sync_optimization.sql','utf8');
assert(/account_sync_revision_v1/.test(v8)&&/cheap:attempt===0/.test(v8),'revision-first pull on first attempt');
assert(/V8\.revisionRpcMissing/.test(v8),'falls back to full pull if the revision function is missing');
assert(/lastSyncedFp/.test(v8)&&/needPush/.test(v8),'skips push when nothing changed');
assert(/lastActivity>300000/.test(v8)&&/visibilityState==='hidden'/.test(v8),'periodic sync pauses when hidden or idle');
assert(idx.includes('v8.js?v=rc30-4-sync-optimization')&&sw.includes("'./v8.js?v=rc30-4-sync-optimization'")&&sw.includes('-rc30-4-sync-optimization'),'cache bust');
assert(/account_sync_revision_v1/.test(sql)&&/app_account_sync_history_prune/.test(sql)&&!/phone/.test(sql.match(/!~ '\(.*?\)';/)[0])&&!/update public.app_teacher_recovery_backups/.test(sql),'sql parts');
console.log('rc30-4 sync optimization static checks passed');
