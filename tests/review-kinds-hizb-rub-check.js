'use strict';
/* RC31 — مراجعة الأحزاب والأرباع: بطاقتان مضافتان + بناء صوت متعدد السور بلا آية ناقصة أو مكررة. */
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');

// ---------- static surface ----------
const html=read('index.html');
for(const kind of ['juz','hizb','rub']){
  assert(html.includes(`data-audio-kind="${kind}"`),`missing ${kind} voice button`);
  assert(html.includes(`shareAssignmentAudio('${kind}')`),`missing ${kind} share handler`);
}
assert(html.includes('مراجعة الأحزاب'),'hizb card missing');
assert(html.includes('مراجعة الأرباع'),'rub card missing');
assert(html.includes('id="hizb-j"')&&html.includes('id="hizb-h"'),'hizb pickers missing');
assert(html.includes('id="rub-j"')&&html.includes('id="rub-q"'),'rub pickers missing');
assert(html.includes('review-kinds-hizb-rub.js?v=audio-quick-portals-rc1'),'new module not loaded');
assert(html.includes('review-kinds-2026-12.css?v=audio-quick-portals-rc1'),'new stylesheet not loaded');
// every existing text button keeps its original label, handler and order
for(const [label,handler] of [["📖 النص","ia27OpenReviewListText('juz')"],["📖 النص","ia27OpenReviewListText('surah')"],["📖 النص","ia27OpenAssignmentText('rec')"],["📖 النص","ia27OpenAssignmentText('far')"]]){
  assert(html.includes(`quran-text-btn" onclick="${handler}">${label}</button>`),`existing text button changed: ${handler}`);
}
const sw=read('sw.js');
assert(sw.includes("review-kinds-hizb-rub.js?v=audio-quick-portals-rc1"),'new module not precached');
assert.strictEqual((sw.match(/review-kinds-hizb-rub\.js\?v=audio-quick-portals-rc1/g)||[]).length,3,'new module must be in all three shell lists');
const share=read('js/features/assignment-audio-share.js');
for(const kind of ['juz','hizb','rub'])assert(new RegExp(`${kind}:\\{heading:`).test(share),`missing ${kind} kind metadata`);
const exportJs=read('js/features/quran-audio-export.js');
assert(exportJs.includes('function normalizeSegments('),'segment mode missing');
assert(exportJs.includes('input?.segments'),'no segment input path');
assert(share.includes('segments:section.segments'),'no segment build call');

// ---------- segment geometry ----------
const appSrc=read('app.js');
const table=appSrc.match(/const S=\[[\s\S]*?\n\];/);
assert(table,'surah table not found');
const S=new Function('return '+table[0].replace(/^const S=/,'').replace(/;$/,''))();
assert.strictEqual(S.length,114,'surah table must hold 114 surahs');

global.S=S;
global.document={addEventListener(){}};
const structure=require(path.join(root,'js/features/quran-structure.js'));
global.ImamApp={QuranStructure:structure};
const {segments}=require(path.join(root,'js/features/revision-quran-text.js'));
const RUB_STARTS=structure.RUB_STARTS;
assert.strictEqual(RUB_STARTS.length,240,'240 rub starts expected');

function expectedEnd(rubIndex){ // 1-based
  if(rubIndex<240){
    const [s,a]=RUB_STARTS[rubIndex].split(':').map(Number);
    if(a>1)return {surah:s,ayah:a-1};
    return {surah:s-1,ayah:Number(S[s-2].a)};
  }
  return {surah:114,ayah:Number(S[113].a)};
}
function ayahCount(segs){return segs.reduce((n,r)=>n+(r.to-r.from+1),0);}
function assertContiguous(segs,label){
  assert(segs.length>0,`${label}: no segments`);
  for(let i=1;i<segs.length;i++){
    const prev=segs[i-1],cur=segs[i];
    assert(cur.chapter===prev.chapter||cur.chapter===prev.chapter+1,`${label}: out-of-order segment ${cur.chapter} after ${prev.chapter}`);
    if(cur.chapter===prev.chapter)assert.strictEqual(cur.from,prev.to+1,`${label}: gap/overlap inside surah ${cur.chapter}`);
    else{assert.strictEqual(prev.to,Number(S[prev.chapter-1].a),`${label}: previous surah not complete`);assert.strictEqual(cur.from,1,`${label}: next surah must start at ayah 1`);}
  }
}

let crossing=0;
for(let rub=1;rub<=240;rub++){
  const segs=segments(1,rub);
  // segments() is keyed by (juz,quarter); map the global rub index onto them
  const juz=Math.floor((rub-1)/8)+1,quarter=((rub-1)%8)+1;
  const list=segments(juz,quarter);
  assert(list.length>0,`rub ${rub}: empty`);
  assertContiguous(list,`rub ${rub}`);
  const [startSurah,startAyah]=RUB_STARTS[rub-1].split(':').map(Number);
  assert.strictEqual(list[0].chapter,startSurah,`rub ${rub}: wrong start surah`);
  assert.strictEqual(list[0].from,startAyah,`rub ${rub}: wrong start ayah`);
  const end=expectedEnd(rub),last=list[list.length-1];
  assert.strictEqual(last.chapter,end.surah,`rub ${rub}: wrong end surah`);
  assert.strictEqual(last.to,end.ayah,`rub ${rub}: wrong end ayah`);
  if(list.length>1)crossing++;
}
assert(crossing>=40,`expected many rub boundaries to cross a surah, saw ${crossing}`);

// a hizb = four consecutive rubs, joined and proven complete
function hizbSegments(juz,localHizb){
  const first=(juz-1)*8+(localHizb===1?1:5);
  const out=[];
  for(let i=0;i<4;i++){
    const rub=first+i,j=Math.floor((rub-1)/8)+1,q=((rub-1)%8)+1;
    for(const r of segments(j,q)){
      const prev=out[out.length-1];
      if(prev&&prev.chapter===r.chapter&&prev.to+1===r.from)prev.to=r.to;
      else out.push({...r});
    }
  }
  return out;
}
const h1=hizbSegments(1,1);
assertContiguous(h1,'juz 1 hizb 1');
assert.strictEqual(h1[0].chapter,1);assert.strictEqual(h1[0].from,1);
assert.strictEqual(h1[h1.length-1].chapter,2);assert.strictEqual(h1[h1.length-1].to,74);
assert.strictEqual(h1.length,2,'juz 1 hizb 1 must span two surahs');
assert.strictEqual(ayahCount(h1),7+74,'juz 1 hizb 1 ayah count');

const h2=hizbSegments(1,2);
assertContiguous(h2,'juz 1 hizb 2');
assert.strictEqual(h2[0].chapter,2);assert.strictEqual(h2[0].from,75);
assert.strictEqual(h2[h2.length-1].to,141);
assert.strictEqual(ayahCount(h2),141-75+1,'juz 1 hizb 2 ayah count');

// every hizb across the whole mushaf is contiguous and starts where its first rub starts
for(let juz=1;juz<=30;juz++){
  for(const localHizb of [1,2]){
    const segs=hizbSegments(juz,localHizb);
    assertContiguous(segs,`juz ${juz} hizb ${localHizb}`);
    const firstRub=(juz-1)*8+(localHizb===1?1:5);
    const [s,a]=RUB_STARTS[firstRub-1].split(':').map(Number);
    assert.strictEqual(segs[0].chapter,s,`juz ${juz} hizb ${localHizb}: start surah`);
    assert.strictEqual(segs[0].from,a,`juz ${juz} hizb ${localHizb}: start ayah`);
  }
}
// a whole juz must equal 8 rubs with no hole
const juz1=[];
for(let q=1;q<=8;q++)for(const r of segments(1,q)){
  const prev=juz1[juz1.length-1];
  if(prev&&prev.chapter===r.chapter&&prev.to+1===r.from)prev.to=r.to;
  else juz1.push({...r});
}
assertContiguous(juz1,'juz 1');
assert.strictEqual(juz1[0].from,1);assert.strictEqual(juz1[juz1.length-1].to,141);
console.log(`review-kinds-hizb-rub: ok — 240 rub' contiguous, ${crossing} cross a surah boundary, hizb 1 = 1:1–2:74 (${ayahCount(h1)} ayahs), hizb 2 = 2:75–2:141 (${ayahCount(h2)} ayahs)`);

// ---------- segment build path (real code, fake audio library) ----------
const vm=require('vm');
const requests=[];
const ctx={console,Blob,File:class extends Blob{constructor(parts,name,opts){super(parts,opts||{});this.name=String(name||'f');}},
  Uint8Array,setTimeout,clearTimeout,
  ImamOfflineAudio:{
    SURAHS:S.map(x=>[0,Number(x.a)]),
    key(){return 'k';},
    async verse(reciter,chapter,ayah){requests.push(`${chapter}:${ayah}`);const buf=new Uint8Array([1,1,255,chapter%256,ayah%256]);return {arrayBuffer:async()=>buf.buffer.slice(0)};},
    audioPayload(raw){return raw;},
    isMp3(raw){return raw&&raw.length>0;},
    message(e){return String(e&&e.message||e);}
  }};
ctx.globalThis=ctx;vm.createContext(ctx);
vm.runInContext(read('js/features/quran-audio-export.js'),ctx);
(async()=>{
  // a rub' that crosses a surah boundary: 2:140-142 then 3:1-3 is a stand-in for the real geometry,
  // and the order/duplication rules must hold exactly.
  const f=await ctx.ImamQuranAudioExport.buildFile({segments:[{chapter:2,from:140,to:142},{chapter:3,from:1,to:3}],title:'الربع الثالث من الجزء الأول',reciter:'mishary'});
  assert.deepStrictEqual(requests,['1:1','2:140','2:141','2:142','1:1','3:1','3:2','3:3'],'segment order, one Basmala at the start and one at the new surah, nothing missing or repeated');
  assert(/^تكليف-الربع الثالث من الجزء الأول-6-آية-/.test(f.name),'segment file name must describe the passage: '+f.name);
  requests.length=0;
  const single=await ctx.ImamQuranAudioExport.buildFile({chapter:2,from:34,to:36,reciter:'mishary',surah:'البقرة'});
  assert.deepStrictEqual(requests,['1:1','2:34','2:35','2:36'],'single-surah path unchanged');
  assert(/^تكليف-البقرة-34-36-/.test(single.name),'single-surah file name unchanged: '+single.name);
  // At-Tawbah never takes a Basmala, even as a later segment
  requests.length=0;
  await ctx.ImamQuranAudioExport.buildFile({segments:[{chapter:8,from:1,to:1},{chapter:9,from:1,to:2}],title:'اختبار',reciter:'mishary'});
  assert.deepStrictEqual(requests,['1:1','8:1','9:1','9:2'],'At-Tawbah segment must not receive a Basmala');
  console.log('review-kinds-hizb-rub: segment build path ok');
})().catch(e=>{console.error(e);process.exit(1);});
