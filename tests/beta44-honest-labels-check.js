'use strict';
// beta.44: labels must report the truth. The save chip follows the lesson that is
// on screen, the sync caption follows the real push state, and the safe-clean
// button compares the running worker with this page instead of a frozen stage.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const app=read('app.js'),v8=read('v8.js'),rc8=read('js/features/rc8-premium-workspace.js'),
      rc11=read('js/features/rc11-teacher-flow.js'),gov=read('js/features/storage-governor.js'),
      css8=read('css/platform/rc8-premium-workspace.css'),css11=read('css/platform/rc11-teacher-flow.css');

// 1. the save chip follows the lesson, not the last save anywhere
assert(app.includes('globalThis.ImamSessionDirty'),'app exposes the dirty state');
assert(app.includes('function markSessionDirty()'),'dirty is marked');
assert(/clearDraft\(\);if\(typeof clearSessionDirty==='function'\)clearSessionDirty\(\);/.test(app),'a successful save clears the dirty state');
assert(/applyDraft\(d\);if\(typeof markSessionDirty==='function'\)markSessionDirty\(\);return true;/.test(app),'a restored draft is not presented as saved');
assert((app.match(/if\(typeof clearSessionDirty==='function'\)clearSessionDirty\(\);const restored=restoreDraft\(existing\);/g)||[]).length===3,'every session load resets the dirty state before restoring a draft');
assert(rc8.includes("مسودة غير محفوظة — الحصة لم تُحفظ بعد"),'chip shows an unsaved draft');
assert(rc8.includes("ImamSessionDirty"),'chip reads the dirty state');
assert(css8.includes('[data-level=pending]'),'unsaved draft has its own colour');

// 2. the sync caption reports the real push state
assert(!rc8.includes('المزامنة منفصلة'),'the fixed caption is gone');
assert(rc8.includes('ImamSyncInfo'),'caption reads real sync info');
assert(rc8.includes('تغييرات بانتظار الرفع'),'pending push is shown');
assert(rc8.includes('المزامنة التلقائية غير مفعّلة'),'auto sync off is shown honestly');
assert(v8.includes('globalThis.ImamSyncInfo='),'v8 exposes sync info');

// behaviour: the exposed sync info reflects settings and pending pushes
const m=v8.match(/^globalThis\.ImamSyncInfo=.*$/m);
assert(m,'sync info snippet found');
function syncInfo(settings,pending,valid){const ctx={settings,V8:{rc30Pending:pending},syncConfigValid:()=>valid};ctx.globalThis=ctx;vm.createContext(ctx);vm.runInContext(m[0],ctx);return ctx.ImamSyncInfo();}
let info=syncInfo({sync:{auto:true,lastPush:'2026-12-09T05:36:17.000Z',serverRevision:10142}},false,true);
assert.equal(info.auto,true);assert.equal(info.pending,false);assert.equal(info.revision,10142);
info=syncInfo({sync:{auto:true}},true,true);assert.equal(info.pending,true);
info=syncInfo({sync:{auto:false}},false,false);assert.equal(info.auto,false);assert.equal(info.valid,false);

// 3. a failed save keeps the work in front of him with a way out
assert(rc11.includes("إعادة المحاولة")&&rc11.includes('ia31-actions'),'failed save offers retry');
assert(rc11.includes("تصدير JSON")&&rc11.includes('exportData'),'failed save offers an export');
assert(css11.includes('.ia31-actions'),'retry row is styled');

// 4. the safe clean button compares the running release, not a frozen stage literal
assert(!gov.includes('5.7-storage-audio-portal-rc13'),'frozen stage literal removed');
assert(gov.includes('application-version'),'compares with the page release');
assert(gov.includes('workerVersion!==pageVersion'),'refuses a worker from another release');
assert(gov.includes("!cacheName.startsWith(APP_CACHE_PREFIX)"),'refuses a non app cache');
assert(gov.includes('أعد فتح التطبيق'),'message tells him what to do');

// the clean path still refuses an older worker and still runs the worker clean
const govM=gov.match(/async function cleanSafeCaches\(\)\{[\s\S]*?\n  \}/);
assert(govM,'cleanSafeCaches found');
async function runClean(worker,pageVersion,sent){const ctx={APP_CACHE_PREFIX:'quran-pwa-',g:{document:{querySelector:()=>({content:pageVersion})}},
  readActiveWorkerVersion:async()=>worker,sendWorker:async t=>{sent.push(t);return{ok:true,deletedOldCaches:1};}};ctx.globalThis=ctx;vm.createContext(ctx);
  vm.runInContext(govM[0]+';this._clean=cleanSafeCaches;',ctx);return ctx._clean();}
(async()=>{
  const sent=[];
  const same=await runClean({version:'11.12.1-beta.49',cache:'quran-pwa-v11.12.1-beta.49-x'},'11.12.1-beta.49',sent);
  assert.equal(same.ok,true);assert.deepEqual(sent,['IMAM_STORAGE_SAFE_CLEAN']);
  await assert.rejects(()=>runClean({version:'11.12.1-beta.42',cache:'quran-pwa-v11.12.1-beta.42-x'},'11.12.1-beta.49',[]),/SERVICE_WORKER_VERSION_MISMATCH/);
  await assert.rejects(()=>runClean({version:'',cache:'quran-pwa-v11.12.1-beta.49-x'},'11.12.1-beta.49',[]),/SERVICE_WORKER_VERSION_MISMATCH/);
  await assert.rejects(()=>runClean({version:'11.12.1-beta.49',cache:'other-cache'},'11.12.1-beta.49',[]),/SERVICE_WORKER_VERSION_MISMATCH/);
  console.log('beta44 honest labels: ok');
})();
