'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const health=fs.readFileSync('js/core/boot-health.js','utf8');
let stored={};const listeners={};let navType='reload';
const storage={getItem:key=>stored[key]??null,setItem:(k,v)=>{stored[k]=v;},removeItem:k=>{delete stored[k];}};
const doc={wasDiscarded:true,visibilityState:'visible',addEventListener:(k,fn)=>{(listeners[k]??=[]).push(fn);}};
const sw={addEventListener:(k,fn)=>{(listeners[k]??=[]).push(fn);}};
const fake={localStorage:storage,document:doc,navigator:{serviceWorker:sw},performance:{getEntriesByType:()=>[{type:navType}]},addEventListener:(k,fn)=>{(listeners[k]??=[]).push(fn);},Date,JSON};fake.globalThis=fake;
vm.runInNewContext(health,fake);
assert(fake.ImamBootHealth,'diagnostic API exists');
const ev=fake.ImamBootHealth.report().events;
assert(ev.some(e=>e.event==='start'&&e.detail==='reload'));
assert(ev.some(e=>e.event==='discarded'));
(listeners.controllerchange||[]).forEach(fn=>fn());
for(let i=0;i<55;i++)fake.ImamBootHealth.log('app-ready');
assert(fake.ImamBootHealth.report().events.length===40,'bounded diagnostic storage');
fake.ImamBootHealth.log('unknown-event','private');
assert(!JSON.stringify(fake.ImamBootHealth.report()).includes('private'));
fake.ImamBootHealth.clear();assert.equal(fake.ImamBootHealth.report().events.length,0);
const app=fs.readFileSync('app.js','utf8'),index=fs.readFileSync('index.html','utf8'),swSrc=fs.readFileSync('sw.js','utf8');
assert(app.includes('if(!userApprovedSWUpdate||reloadingForSW)return;'),'no automatic controller-change reload');
assert(app.includes('60*60*1000'),'resume worker checks throttled');
assert(app.includes("ImamBootHealth?.log('sw-reload-approved')"));
assert(index.includes('showRestartDiagnostics()')&&index.includes('pwaRestartDiagnostics'));
assert(index.indexOf('boot-health.js')<index.indexOf('offline-bootstrap.js'));
assert(swSrc.includes("'./js/core/boot-health.js?v=11.12.1-beta.45'"));
// The shell must be able to reach a waiting worker without a tap, and a release
// that is live on the server must be noticed even when the browser would keep
// the old copy in its HTTP cache.
assert(swSrc.includes('fetchCriticalShellWithRetries')&&swSrc.includes('attempt<=3'),'critical shell install retries before failing');
assert(!swSrc.includes('for(const url of CRITICAL_FRESH_SHELL)await cacheVerifiedCurrentShell(cache,url);'),'install no longer aborts the whole release on one slow fetch');
assert(app.includes('autoActivateAtBoot'),'a waiting worker is activated at boot without a tap');
assert(app.includes("sessionStorage.getItem('wlq:sw-auto-reload')"),'the automatic reload is rate limited');
assert(app.includes('probePublishedVersion')&&app.includes("./VERSION?cb=")&&app.includes("cache:'no-store'"),'the version check bypasses the HTTP cache');
assert(app.includes("ImamBootHealth?.log('sw-version-drift')"),'version drift is recorded in the boot diagnostics');
console.log('pwa-automatic-restart-check: PASS');
