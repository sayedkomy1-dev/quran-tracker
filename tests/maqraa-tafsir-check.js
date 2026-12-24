'use strict';
/* التفسير الميسر في المقرأة: مصدر واحد محدد، وعند التعذر لا نص مخمَّن، والملفان مربوطان. */
const fs=require('fs'),path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};
const html=read('maqraa.html'),src=read('js/features/maqraa-tafsir.js'),sw=read('sw.js');
read('css/platform/maqraa-tafsir.css');
ok(/maqraa-tafsir\.js\?v=tafsir-ux4/.test(html)&&/maqraa-tafsir\.css\?v=tafsir1/.test(html),'الملفان مربوطان بالصفحة');
ok(sw.includes("'./js/features/maqraa-tafsir.js?v=tafsir1'")&&sw.includes("'./css/platform/maqraa-tafsir.css?v=tafsir1'"),'داخل قشرة العامل');
ok((src.match(/ar\.muyassar/g)||[]).length===1,'مصدر التفسير معرّف في مكان واحد');
ok(/localStorage/.test(src)&&/CACHE/.test(src),'التفسير يُحفظ للعمل دون اتصال');
ok(!/results\s*=\s*\[\s*\{/.test(src),'لا نتائج ملفّقة عند الفشل');
ok(/'-tafsir1'/.test(sw),'جيل الكاش يحمل tafsir1');


const vm=require('node:vm'),assert=require('node:assert/strict');
(async()=>{
  const els={},requests=[],observers=[],stored=new Map(),timers=new Map();let timer=0;
  const nodes=[];
  const node=()=>({className:'',dataset:{},hidden:false,children:[],textContent:'',events:{},setAttribute(){},addEventListener(k,f){this.events[k]=f;},appendChild(n){this.children.push(n);if(n.className.startsWith('tafsir-'))nodes.push(n);},querySelector(){return null;},querySelectorAll(){return []},remove(){const i=nodes.indexOf(this);if(i>=0)nodes.splice(i,1);}});
  const el=id=>els[id]??=node();
  const chapter={textChapter:1};
  el('tahfeezSurah').value='1';el('guardianTahfeez').hidden=false;
  const ay=node();ay.dataset.ayah='1';ay.insertAdjacentElement=(_,b)=>nodes.push(b);
  el('tahfeezText').querySelectorAll=()=>[ay];
  const sandbox={console,AbortController,navigator:{onLine:true},
    document:{readyState:'complete',getElementById:el,createElement:node,documentElement:{dataset:{maqraa:'1'}},querySelectorAll:()=>[...nodes]},
    localStorage:{getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v)},
    ImamGuardianTahfeez:{getState:()=>chapter,ayahCount:()=>1},
    fetch:(url,opts)=>new Promise((resolve,reject)=>requests.push({url,opts,reply:data=>resolve({ok:true,json:async()=>data}),reject})),
    setTimeout(fn){timers.set(++timer,fn);return timer;},clearTimeout(id){timers.delete(id);},addEventListener(){},
    MutationObserver:class{constructor(fn){this.fn=fn;observers.push(this);}observe(){}}
  };
  sandbox.globalThis=sandbox;vm.runInNewContext(src,sandbox);
  const flush=()=>new Promise(r=>setImmediate(r));
  const result=(n,txt='تفسير')=>({data:{number:n,edition:{identifier:'ar.muyassar'},ayahs:[{numberInSurah:1,text:txt}]}});
  const api=sandbox.ImamMaqraaTafsir;
  api.toggle();assert.equal(requests.length,1);
  el('tahfeezSurah').value='2';api.render();assert.equal(nodes.length,0);assert.ok(requests[0].opts.signal.aborted);
  chapter.textChapter=2;api.render();assert.equal(requests.length,2);
  requests[0].reply(result(1,'قديم'));requests[1].reply(result(2,'صحيح'));await flush();
  assert.equal(nodes.length,1);assert.equal(nodes[0].children[1].textContent,'صحيح');
  const before=timers.size;
  observers[0].fn([{addedNodes:[{classList:{contains:c=>c==='tafsir-box'}}],removedNodes:[]}]);assert.equal(timers.size,before,'own inserts must not schedule another render');
  el('tahfeezSurah').value='3';chapter.textChapter=3;api.render();requests[2].reply(result(2,'سورة خاطئة'));await flush();assert.equal(nodes[0].className,'tafsir-fail');assert.ok(!stored.has('wlq:tafsir-cache:v1:3'));
  api.render();assert.equal(requests.length,3,'failure must not trigger an automatic retry loop');
  api.toggle();assert.equal(nodes.length,0);
  console.log('PASS maqraa-tafsir: chapter mismatch, cancellation, source check, mutation loop, failure guard');
  if(fails)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
