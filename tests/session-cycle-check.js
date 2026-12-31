'use strict';
/* دورة الحصة: مراقب فقط، مراحل من بيانات الحصة، تقرير بلا بيانات شخصية، عزل حساب��ت. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const src=read('js/features/session-cycle.js');

function sandbox(userId='u-1'){
  const store=new Map();
  const doc={
    _els:new Map(),
    getElementById(id){return this._els.get(id)||null;},
    createElement(tag){return {tagName:tag,id:'',className:'',innerHTML:'',hidden:false,children:[],
      querySelector(){return null;},appendChild(c){this.children.push(c);},addEventListener(){}};}
  };
  const brief={tagName:'DIV',id:'integratedTeacherBrief',innerHTML:'',children:[],
    appendChild(c){this.children.push(c);if(c.id)doc._els.set(c.id,c);}};
  doc._els.set('integratedTeacherBrief',brief);
  const g={console,Date,Number,String,Math,JSON,Array,Object,localStorage:{
    getItem:k=>store.has(k)?store.get(k):null, setItem:(k,v)=>store.set(k,String(v))},
    document:doc,
    WeLiveQuranAuth:{getAccess:()=>({user_id:userId,role:'teacher',status:'active'})},
    saveSession(){return null;},
    saveAndSendWA(){return null;}
  };
  g.globalThis=g;
  const ctx=vm.createContext(g);
  // سجل لفّ الدوال بنفس آلية runtime
  vm.runInContext(`(function(){const root=globalThis.ImamApp||(globalThis.ImamApp={});const reg=new Map();
    root.Legacy={override(n,impl,s){const prev=globalThis[n];reg.set(n,{n,impl,prev});globalThis[n]=impl;return impl;},
      get(n){return reg.get(n)||null;},list(){return [...reg.values()];}};})();`,ctx);
  // الحفظ الأصلي بيرجّع كائن الحصة
  const saved={id:'ses-1',studentId:'st-1',sessionDate:'2026-12-31',status:'حضر',
    new:{surah:'الفاتحة',from:1,to:7},rec:{surah:'البقرة',from:1,to:5},far:null,
    juz:{chips:['جزء ١'],grade:'ممتاز'},notes:'تركيز على المدود',prevGrades:{new:'جيد'},
    summary:'حفظ: الفاتحة(1-7) · مراجعة قريبة: البقرة(1-5)'};
  vm.runInContext('globalThis.__saved='+JSON.stringify(saved)+';globalThis.saveSession=function(){return globalThis.__saved;};',ctx);
  vm.runInContext(src,ctx);
  return {ctx,g,store,saved,brief};
}

// 1) المراقب مايغيّرش نتيجة الحفظ ولا الوسائط
{
  const {ctx,g}=sandbox();
  const out=vm.runInContext('saveSession({a:1})',ctx);
  assert.equal(out.id,'ses-1','saveSession must keep returning the saved session');
  assert.equal(typeof g.saveSession,'function');
  const recs=vm.runInContext('ImamApp.SessionCycle.list()',ctx);
  assert.equal(recs.length,1,'one record after one save');
  assert.equal(recs[0].id,'ses-1');
}

// 2) المراحل من بيانات الحصة
{
  const {ctx}=sandbox();
  vm.runInContext('saveSession({})',ctx);
  const st=vm.runInContext('ImamApp.SessionCycle.list()[0].stages',ctx);
  const map=Object.fromEntries(st.map(s=>[s.id,s.done]));
  assert.deepEqual(Object.keys(map),['prep','recite','correct','reinforce','report']);
  assert.equal(map.prep,true,'notes present => prep done');
  assert.equal(map.recite,true,'new section => recite done');
  assert.equal(map.correct,true,'grade present => correct done');
  assert.equal(map.reinforce,true,'rec section => reinforce done');
  assert.equal(map.report,true,'summary present => report done');
}

// 3) التقرير: أرقام عربية-هندية، ومفيش بيانات شخصية
{
  const {ctx}=sandbox();
  vm.runInContext('saveSession({})',ctx);
  const txt=vm.runInContext('ImamApp.SessionCycle.reportOf("ses-1")',ctx);
  assert(txt.includes('الفاتحة'),'report keeps the real content');
  assert(txt.includes('تم في الحصة'),'report lists completed stages');
  assert(!/[0-9]/.test(txt),'report must not contain latin digits');
  assert(!/@|\+?\d{7,}/.test(txt),'report must not contain contact data');
  assert(!/ولي الأمر|رقم|هاتف/.test(txt),'report must not reference guardian contact fields');
  assert(!/\(\s*[٠-٩]+\s*-/.test(txt),'ranges must not be written as (١-٧) — bidi flips them');
  assert(txt.includes('من ١ إلى ٧')&&txt.includes('من ١ إلى ٥'),'ranges must read as words: من ١ إلى ٧');
  assert(!txt.includes('·'),'no middle-dot separator in the guardian report');
}

// 4) عزل الحسابات
{
  const a=sandbox('u-1'); vm.runInContext('saveSession({})',a.ctx);
  const b=sandbox('u-2');
  const keys=vm.runInContext('ImamApp.SessionCycle.key()',b.ctx);
  assert.equal(keys,'imam:cycle:v1:u-2');
  const listB=vm.runInContext('ImamApp.SessionCycle.list()',b.ctx);
  assert.equal(listB.length,0,'second account must not see the first account records');
  const listA=vm.runInContext('ImamApp.SessionCycle.list()',a.ctx);
  assert.equal(listA.length,1);
}

// 5) من غير Legacy الموديول مايكسرش حاجة
{
  const g={console,localStorage:{getItem:()=>null,setItem:()=>{}},document:{getElementById:()=>null}};
  g.globalThis=g; const ctx=vm.createContext(g);
  vm.runInContext(src,ctx);
  assert.equal(g.ImamApp&&g.ImamApp.SessionCycle,undefined,'module stays inert without the runtime');
}

// 6) الحفظ المرفوض (null) مايتسجلش
{
  const {ctx,g}=sandbox();
  vm.runInContext('globalThis.saveSession=function(){return null;};',ctx);
  vm.runInContext('saveSession({})',ctx);
  assert.equal(vm.runInContext('ImamApp.SessionCycle.list()',ctx).length,0,'refused save must not be recorded');
}

// 7) مستخدم مش محفظ: مفيش كارت ومفيش تسجيل
{
  const g={console,Date,Number,String,Math,JSON,Array,Object,
    localStorage:{_s:new Map(),getItem(k){return this._s.get(k)??null;},setItem(k,v){this._s.set(k,String(v));}},
    document:{getElementById:()=>null},
    WeLiveQuranAuth:{getAccess:()=>({user_id:'g-1',role:'guardian',status:'active'})},
    saveSession(){return {id:'ses-9',studentId:'st-1',sessionDate:'2026-12-31',status:'حضر',summary:'x'};}};
  g.globalThis=g; const ctx=vm.createContext(g);
  vm.runInContext(`(function(){const root=globalThis.ImamApp||(globalThis.ImamApp={});const reg=new Map();
    root.Legacy={override(n,impl){const prev=globalThis[n];reg.set(n,{n,impl,prev});globalThis[n]=impl;return impl;},get(n){return reg.get(n)||null;}};})();`,ctx);
  vm.runInContext(src,ctx);
  vm.runInContext('saveSession({})',ctx);
  assert.equal(vm.runInContext('ImamApp.SessionCycle.list()',ctx).length,0,'non-teacher must not be recorded');
  assert.equal(vm.runInContext('ImamApp.SessionCycle.key()',ctx),null,'non-teacher has no storage key');
}

console.log('PASS session cycle: observer keeps save semantics, stages from real data, arabic-only report without personal data, per-account isolation, inert without runtime');
