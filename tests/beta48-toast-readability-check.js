'use strict';
// beta.48 — a teacher must be able to read the red line. Errors stay until dismissed,
// success keeps a short timer, and the dismiss control must not cover the bottom nav.
const assert=require('node:assert/strict'),fs=require('node:fs');
const app=fs.readFileSync('app.js','utf8'),css=fs.readFileSync('css/platform/components.css','utf8');
assert(/function toast\(msg,type\)\{/.test(app),'toast must stay the single notification entry point');
assert(app.includes("if(type==='error')"),'errors take the persistent branch');
assert(app.includes("close.className='toast-close'"),'an error carries its own close control');
assert(!/toastTimer=setTimeout\(\(\)=>t\.classList\.remove\('show'\),2800\)/.test(app),'the 2.8s timer must not apply to errors');
assert(app.includes("toastTimer=setTimeout(()=>t.classList.remove('show'),3000)"),'success keeps a short three second timer');
assert(css.includes('.toast.has-close{pointer-events:auto'),'a persistent toast must accept taps');
assert(/\.toast-close\{[^}]*width:44px;height:44px/.test(css),'the dismiss control needs a thumb-sized target');
assert(css.includes('.toast-close:active'),'the dismiss control needs a pressed state');
assert(css.includes('max-height:min(42vh,300px)'),'a long Arabic line must scroll inside the toast, not run under the nav');
assert(css.includes('bottom:calc(90px + env(safe-area-inset-bottom))'),'the toast keeps its clearance above the bottom nav');
console.log('PASS beta.48 toast readability: errors persist with a 44px close control, success expires in 3s, long text scrolls above the nav');
