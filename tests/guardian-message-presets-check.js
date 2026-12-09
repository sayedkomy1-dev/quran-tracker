const fs=require('fs');
function assert(c,m){if(!c){console.error('FAIL:',m);process.exit(1);}}
// 1. the approved content module loads and exposes what was approved
require('../js/features/guardian-message-presets.js');
const P=globalThis.GuardianMessagePresets;
assert(P&&P.version,'guardian message presets module missing');
assert(P.approvedBy==='Sayed'&&P.approvedAt,'approval provenance missing from the module');
assert(Array.isArray(P.templates)&&P.templates.length===5,'expected 5 guardian presets, got '+(P.templates&&P.templates.length));
['slow-retention','high-energy','reading-foundation','letter-swap','hesitant-child'].forEach(id=>{
  const t=P.templates.find(x=>x.id===id);assert(t,'missing guardian preset '+id);
  assert(t.whenToSend&&t.body,'preset '+id+' incomplete');
});
assert(Array.isArray(P.teacherNotes)&&P.teacherNotes.length===2,'expected 2 teacher-only notes');
P.teacherNotes.forEach(n=>assert(n.guardianSafe===false,'teacher note '+n.id+' must stay guardianSafe:false'));
// 2. a token with no value never reaches the parent as raw {{ }}
const filled=P.fill('الطالب: {{اسم_الطالب}}\nالموضع: {{موضع_الخطأ}}\nنهاية',{'{{اسم_الطالب}}':'أحمد'});
assert(filled.text.indexOf('أحمد')!==-1,'fill did not replace a supplied token');
assert(filled.missing.indexOf('{{موضع_الخطأ}}')!==-1,'fill did not report the empty token');
const trimmed=P.withoutEmptyLines(filled.text,filled.missing);
assert(trimmed.indexOf('{{')===-1,'raw placeholder survived withoutEmptyLines');
assert(trimmed.indexOf('أحمد')!==-1,'withoutEmptyLines dropped a line that had a value');
assert(trimmed.split('\n').length<filled.text.split('\n').length,'the empty token line was not dropped');
// 3. the composer path fills the two new tokens (app.js has two personalizeBroadcast definitions; the LAST one wins)
const app=fs.readFileSync('app.js','utf8');
const firstDef=app.indexOf('function personalizeBroadcast');
const lastDef=app.lastIndexOf('function personalizeBroadcast');
assert(firstDef!==lastDef,'expected the historical duplicate personalizeBroadcast to still exist');
const winning=app.slice(lastDef);
assert(winning.indexOf('{{الحفظ_الجديد_نص}}')!==-1,'the winning personalizeBroadcast does not fill {{الحفظ_الجديد_نص}}');
assert(winning.indexOf('{{موضع_الخطأ}}')!==-1,'the winning personalizeBroadcast does not fill {{موضع_الخطأ}}');
assert(winning.indexOf('fmtSection(last.new)')!==-1,'new memorisation is not read through fmtSection');
assert(app.indexOf('function errorPositionText')!==-1,'errorPositionText helper missing');
assert(winning.indexOf('filter(line=>line.indexOf(tok)===-1)')!==-1,'empty-token lines are not dropped in personalizeBroadcast');
// 4. picker wiring inside the existing composer
const html=fs.readFileSync('index.html','utf8');
['slow-retention','high-energy','reading-foundation','letter-swap','hesitant-child'].forEach(id=>assert(html.indexOf('value="preset:'+id+'"')!==-1,'dropdown missing preset '+id));
assert(html.indexOf('id="broadcastPresetWhen"')!==-1,'whenToSend slot missing above the message body');
assert(html.indexOf('js/features/guardian-message-presets.js')!==-1,'presets module is not loaded');
P.teacherNotes.forEach(n=>assert(html.indexOf('preset:'+n.id)===-1,'teacher-only note '+n.id+' exposed in the guardian dropdown'));
const gc=fs.readFileSync('js/features/guardian-communication.js','utf8');
assert(gc.indexOf('presetById')!==-1,'composer preset lookup missing');
assert(gc.indexOf('whenToSend')!==-1,'whenToSend is not wired in the composer');
assert(gc.indexOf('personalizeBroadcast(raw,st)')!==-1,'composer must keep sending through personalizeBroadcast');
const sw=fs.readFileSync('sw.js','utf8');
assert(sw.indexOf('js/features/guardian-message-presets.js')!==-1,'presets module is not precached');
assert(sw.indexOf('guardian-presets-rc1')!==-1,'cache marker for the presets release missing');
console.log('guardian message presets check: PASS');
