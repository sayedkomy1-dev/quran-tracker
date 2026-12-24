const fs=require('fs');
function assert(ok,m){if(!ok)throw new Error(m);}
const share=fs.readFileSync('js/features/guardian-portal-share.js','utf8');
const view=fs.readFileSync('js/features/guardian-portal-view.js','utf8');
const portal=fs.readFileSync('guardian-portal.html','utf8');
const css=fs.readFileSync('guardian-portal.css','utf8');
const sw=fs.readFileSync('sw.js','utf8');

assert(share.includes('tajweed:(()=>{'),'snapshot must carry a tajweed block');
assert(/tajweed:\(\(\)=>\{[\s\S]{0,600}?best:Number\(r\.best\)\|\|0/.test(share),'tajweed block must be numbers only');
assert(!/tajweed[\s\S]{0,200}?student\.name/.test(share),'tajweed block must not leak student identity');
assert(view.includes('renderTajweed')&&view.includes("fetch('data/tajweed/curriculum.json'"),'portal must render tajweed and resolve titles from the static curriculum');
assert(portal.includes('id="portalTajweedCard"')&&portal.includes('id="portalTajweed"'),'portal must ship the tajweed card');
assert(portal.includes("guardianGoTo('portalTajweedCard')"),'portal nav must link the tajweed card');
assert(css.includes('.portal-tw-level'),'portal css must style the tajweed card');
assert(sw.includes("'./data/tajweed/curriculum.json'"),'curriculum must stay precached for the portal');
assert(!view.includes('localStorage.removeItem'),'portal must never clear stored state');
console.log('tajweed-portal-check: PASS (snapshot block, portal card, titles from static curriculum)');
