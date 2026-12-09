'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const main=read('index.html');
const css=read('css/platform/components.css');
const publicCSS=read('css/platform/public-experience.css');
const studentCSS=read('css/platform/student-display.css');
const worker=read('sw.js');
const app=read('app.js');
const appVersion=read('VERSION').trim();
const version='11.12.1-beta.27';
const releaseVersion='11.12.1-beta.49';
assert.equal(appVersion,releaseVersion);
// Both root scrolling elements are guarded; no touch-action:none or JS touchmove cancellation.
for(const [name,source] of Object.entries({main,css,publicCSS,studentCSS})){
  assert(/html\s*,\s*body\s*\{\s*overscroll-behavior-y\s*:\s*none\s*;?\s*\}/.test(source),`${name}: root scrolling overscroll guard missing`);
}
assert(!/touch-action\s*:\s*none/.test(css),'normal touch scrolling must continue');
assert(!/addEventListener\s*\(\s*['"]touchmove/.test(css),'must not install touchmove suppression');
const cssToken=f=>f==='css/platform/components.css'?'beta48-banner':version;
for(const file of ['css/platform/components.css','css/platform/public-experience.css','css/platform/student-display.css']){
  assert(worker.includes(`./${file}?v=${cssToken(file)}`),`SW must cache fresh ${file}`);
}
assert(worker.includes(`quran-pwa-v${releaseVersion}`),'SW cache namespace must change for the new release');
assert(main.includes(`css/platform/components.css?v=beta48-banner`),'current CSS link must be refreshed');

assert(worker.includes("'-rc30-2-update-detection-voice-share'"),'worker cache must change for this update');
assert(main.includes('app.js?v=beta48-banner'),'HTML must fetch the update-aware app runtime');
assert(main.includes('js/features/assignment-audio-share.js?v=rc30-2-voice-link-share'),'HTML must fetch the restored voice-share flow');
assert(app.includes('const watchInstallingWorker=worker=>'),'late app startup must attach to an already-installing worker');
assert(app.includes('if(reg.installing)watchInstallingWorker(reg.installing);'),'already-installing update must not be missed');
assert(app.includes("reg.addEventListener('updatefound'"),'future updatefound events must be observed');
assert(app.includes('if(reg.waiting)announceWaiting(reg.waiting);'),'a waiting worker must display the update banner');
assert(app.includes("window.addEventListener('pageshow',checkForUpdate)")&&app.includes("window.addEventListener('online',checkForUpdate)"),'resume and reconnect must recheck for updates');

console.log('pwa-pull-refresh-check: PASS');
