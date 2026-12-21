'use strict';
// Run from the repository root: node tests/maqraa-tajweed-check.js
// Exercise the actual public reader with synthetic API responses and DOM/Range
// doubles. No external requests, production storage, or line-layout claims.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const js = read('maqraa-quran-reader.js');
const css = read('maqraa-quran-reader.css');
const pkg = JSON.parse(read('package.json'));
assert.ok(pkg.scripts.test.split(' && ').includes('node tests/maqraa-tajweed-check.js'));
new vm.Script(js);

const qpc = (n, text, ch=1) => ({verse_key: ch+':'+n, text_qpc_hafs:text});
const taj = (n, text, ch=1) => ({verse_key: ch+':'+n, text_uthmani_tajweed:text});
const validQpc = qpc(1,'بِسۡمِ ٱلصِّرَٰطَ ١');
const validTaj = taj(1,'بِسْمِ <tajweed class=ham_wasl>ٱ</tajweed>ل<tajweed class="laam_shamsiyah">صِّ</tajweed>رَٰطَ <span class=end>١</span>');
const simple = n => qpc(n,'نَصٌّ '+String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]));
const decode = html => html.replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"})[m]);
const tick = () => new Promise(setImmediate);
const deferred = () => {let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};};
const response = verses => ({ok:true,json:async()=>({verses})});
function el() {
  return {dataset:{},style:{},textContent:'',classList:{add(){},remove(){},toggle(){}},addEventListener(){}};
}
function harness({fetchQpc, fetchTaj, highlights=true}={}) {
  const box=el(), nodes={mqrText:box,mqrMushaf:el(),mqrTitle:el(),mqrBody:el()};
  const registry=new Map([['unrelated',new Set()]]), requests=[];
  let output='', spans=[];
  Object.defineProperty(box,'innerHTML',{
    get:()=>output,
    set(value){
      output=value;spans=[];
      for(const match of value.matchAll(/<span class="mqr-ayah(?: selected)?" data-ayah="(\d+)">([\s\S]*?)<\/span>/g)){
        // Anything but escaped plain text inside an ayah changes its shaping node.
        assert.ok(!/[<>]/.test(match[2]),'ayah contains nested markup: '+match[2]);
        const node={nodeType:3,nodeValue:decode(match[2])};
        spans.push({ayah:Number(match[1]),firstChild:node,childNodes:[node],textContent:node.nodeValue});
      }
    }
  });
  box.querySelector=sel=>{const m=/data-ayah="(\d+)"/.exec(sel);return m?spans.find(s=>s.ayah===Number(m[1])):null;};
  const document={
    getElementById:id=>nodes[id]||null,querySelectorAll:()=>[],
    createRange:()=>({
      setStart(node,start){this.node=node;this.start=start;},
      setEnd(node,end){assert.equal(node,this.node);this.end=end;assert.ok(this.start>=0&&end<=node.nodeValue.length&&end>this.start);}
    })
  };
  const context={document,localStorage:{getItem:()=>null,setItem(){}},
    fetch:async url=>{
      requests.push(url);
      if(url.includes('/chapters?'))return {ok:true,json:async()=>({chapters:[{name_arabic:'الفاتحة'},{name_arabic:'البقرة'}]})};
      const ch=Number(new URL(url).searchParams.get('chapter_number'));
      if(url.includes('/verses/qpc_hafs?'))return fetchQpc?fetchQpc(ch):response([validQpc]);
      if(url.includes('/verses/uthmani_tajweed?'))return fetchTaj?fetchTaj(ch):response([validTaj]);
      throw new Error('Unexpected alternate-source request: '+url);
    }
  };
  if(highlights){context.CSS={highlights:registry};context.Highlight=Set;}
  context.window=context;
  vm.runInNewContext(js,context);
  // Use the real open/render path but avoid constructing the unrelated audio UI.
  const reader=context.MaqraaQuranReader;reader._state.el=el();
  return {reader,box,registry,requests,get spans(){return spans;},get output(){return output;},
    colors:()=>[...registry.entries()].filter(([k])=>k.startsWith('mqr-'))};
}
async function open(h,ch=1,from=1,to=1){await h.reader.open({surah:ch,from,to});await tick();}
function exactQpc(h,expected){
  assert.deepEqual(h.spans.map(s=>s.textContent),expected.map(v=>v.text_qpc_hafs));
  assert.deepEqual(h.spans.map(s=>s.ayah),expected.map(v=>Number(v.verse_key.split(':')[1])));
  assert.ok(h.spans.every(s=>s.childNodes.length===1&&s.firstChild.nodeType===3));
  assert.ok(!/<tajweed\b|<span class=["']?end\b/i.test(h.output));
}
function painted(h,rule){return [...(h.registry.get('mqr-'+rule)||[])].map(r=>r.node.nodeValue.slice(r.start,r.end));}
async function normalizationChecks() {
  // Exact painted slices, not merely increased coverage. These are focused
  // encoding fixtures; keep the QPC text and its combining marks untouched.
  const cases=[
    ['مَٰلِكِ ١','مَ<tajweed class=madda_normal>ـٰ</tajweed>لِكِ <span class=end>١</span>',{madda_normal:['مَٰ']}],
    ['صِرَٰطَ ١','صِر<tajweed class=madda_normal>َٲ</tajweed>طَ <span class=end>١</span>',{madda_normal:['رَٰ']}],
    ['فِيٓ ١','ف<tajweed class=madda_obligatory>ِىٓ</tajweed> <span class=end>١</span>',{madda_obligatory:['فِيٓ']}],
    ['عَمَلٗا فَ ١','عَمَل<tajweed class=ikhafa>اً ف</tajweed>َ <span class=end>١</span>',{ikhafa:['لٗا','فَ']}],
    ['هُدٗى لِّ ١','هُ<tajweed class=idgham_wo_ghunnah>دًى ل</tajweed>ِّ <span class=end>١</span>',{idgham_wo_ghunnah:['دٗى','لِّ']}],
    ['عِلۡمٖ وَ ١','عِلْ<tajweed class=idgham_ghunnah>مٍ و</tajweed>َ <span class=end>١</span>',{idgham_ghunnah:['مٖ','وَ']}],
    ['مَرَضٞ ١','مَرَ<tajweed class=ikhafa>ضٌ</tajweed> <span class=end>١</span>',{ikhafa:['ضٞ']}],
    ['رَيۡبَۛ ١','رَ<tajweed class=slnt>يْ</tajweed>بَ‌ۛ <span class=end>١</span>',{slnt:['يۡ']}],
    ['ٱلۡأٓخِرِ ١','<tajweed class=ham_wasl>ٱ</tajweed>لْأَخِرِ <span class=end>١</span>',{ham_wasl:['ٱ']}],
    ['ٱلصَّلَوٰةَ ١','<tajweed class=ham_wasl>ٱ</tajweed>لصَّلَ<tajweed class=slnt>و</tajweed><tajweed class=madda_normal>ٲ</tajweed>ةَ <span class=end>١</span>',{ham_wasl:['ٱ']}],
    // Reject actual changes of vowels or base letters, including waw vs ya.
    ['فِوٓ ١','ف<tajweed class=madda_obligatory>ِىٓ</tajweed> <span class=end>١</span>',{}],
    ['عَلَيٰ ١','عَلَ<tajweed class=madda_normal>ىٰ</tajweed> <span class=end>١</span>',{}],
    ['مَرَضٞ ١','مَرَ<tajweed class=ikhafa>ضً</tajweed> <span class=end>١</span>',{}],
    ['أٓكَلَ ١','<tajweed class=madda_normal>أَ</tajweed>كَلَ <span class=end>١</span>',{}],
    ['ٱلۡأٓخِرِ ١','ٱلْ<tajweed class=madda_normal>أَ</tajweed>خِرِ <span class=end>١</span>',{}],
    ['عَمَرٗا فَ ١','عَمَل<tajweed class=ikhafa>اً ف</tajweed>َ <span class=end>١</span>',{}],
    ['رَيۡبَۛ ١','رَ<tajweed class=slnt>يْ</tajweed>‌بَۛ <span class=end>١</span>',{}]
  ];
  for(const [text,raw,expected] of cases){
    const v=qpc(1,text), h=harness({fetchQpc:()=>response([v]),fetchTaj:()=>response([taj(1,raw)])});
    await open(h);exactQpc(h,[v]);
    const got=Object.fromEntries(h.colors().map(([k])=>[k.slice(4),painted(h,k.slice(4))]));
    assert.deepEqual(got,expected,'exact ranges for '+text);
  }
  console.log('PASS '+cases.length+' normalization targets: exact slices, terminal ya, moved tanween, silent/madd conflict, unknown letters and vowels fail closed.');
}

// Optional repeat of the six-surah audit without bundling third-party data.
// Input: { "1":[{"key":"1:1","qpc":"...","taj":"..."}], ... } using the
// first min(10, verseCount) entries of these pinned source blobs:
// benotsman-youssuf/quranJson qpc-hafs.json f0f9b05e96e1740058adb027c93d1968c03e7657
// llm-lab-org/QuranicBenchmarking data/phonology/quran_tajweed_annotated.json
// d26e2fe65738e262d5969a30dee6ccb9097a6b6f (verse-level Quran.com archive).
// Run: node tests/maqraa-tajweed-check.js --samples /path/to/samples.json
async function sampleAudit(file) {
  const crypto=require('node:crypto'), samples=JSON.parse(fs.readFileSync(file,'utf8'));
  const hash=o=>crypto.createHash('sha256').update(JSON.stringify(o)).digest('hex');
  assert.equal(hash(samples),'1da0c0d3c16d86eb9cd65558c8cabc074019bbf7f9d95a8ab5596ed5bb240bb5','exact 51 paired input verses');
  const expected={1:[1,32],2:[8,79],18:[0,77],36:[20,51],55:[24,35],112:[11,11]};
  const rows=[];
  for(const [ch,vs] of Object.entries(samples)){
    const q=vs.map(v=>({verse_key:v.key,text_qpc_hafs:v.qpc}));
    const t=vs.map(v=>({verse_key:v.key,text_uthmani_tajweed:v.taj}));
    const h=harness({fetchQpc:()=>response(q),fetchTaj:()=>response(t)});
    await open(h,Number(ch),1,vs.length);exactQpc(h,q);
    let n=0;
    for(const [rule,ranges] of h.colors())for(const r of ranges){
      const span=h.spans.find(s=>s.firstChild===r.node);
      assert.ok(span,'range belongs to the original QPC node');
      rows.push([ch+':'+span.ayah,rule.slice(4),r.start,r.end]);n++;
    }
    assert.equal(n,expected[ch][1],'coverage '+ch);
    console.log('SURAH '+ch+': '+expected[ch][0]+' -> '+n+' ranges ('+vs.length+' ayahs)');
  }
  rows.sort((a,b)=>{
    const [x,y]=a[0].split(':').map(Number),[z,w]=b[0].split(':').map(Number);
    return x-z||y-w||a[2]-b[2]||a[3]-b[3]||a[1].localeCompare(b[1]);
  });
  assert.equal(hash(rows),'2c42922a04d384b87fce36b46b9211b805b2996f71364bb5b4400ed78d8349ae','all 285 rule identities AND exact QPC code-unit boundaries');
  console.log('PASS 285 exact ranges across the pinned 51-ayah sample, not counts alone.');
}
function contrastChecks(){
  const rules=['ham_wasl','slnt','laam_shamsiyah','madda_normal','madda_permissible','madda_obligatory','madda_necessary','ghunnah','idgham_ghunnah','idgham_wo_ghunnah','idgham_shafawi','idgham_mutajanisayn','idgham_mutaqaribayn','qalaqah','ikhafa','ikhafa_shafawi','iqlab'];
  const luminance=rgb=>rgb.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((v,x,i)=>v+x*[.2126,.7152,.0722][i],0);
  const rgb=h=>h.match(/[\da-f]{2}/gi).map(x=>parseInt(x,16));
  const mix=(bg,fg,alpha)=>bg.map((c,i)=>c*(1-alpha)+fg[i]*alpha);
  const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
  for(const night of [false,true]){
    const mode=night?'night':'day', colors=new Map();
    for(const m of css.matchAll(/([^{}]*::highlight\(mqr-[a-z_]+\)[^{}]*)\{color:(#[0-9a-f]{6})\}/gi)){
      if(m[1].includes('data-theme="night"')!==night)continue;
      for(const id of m[1].matchAll(/::highlight\(mqr-([a-z_]+)\)/g))colors.set(id[1],rgb(m[2]));
    }
    assert.deepEqual([...colors.keys()].sort(),rules.slice().sort());
    const prefix=night?'.mqr-box[data-theme="night"] ':'';
    const declaration=selector=>{
      const start=css.indexOf(selector+'{');
      assert.ok(start>=0,selector);
      return css.slice(start,css.indexOf('}',start));
    };
    const bg=rgb(/background:(#[0-9a-f]{6})/i.exec(declaration(prefix+'.mqr-text'))[1]);
    const blended=selector=>{
      const rgba=/background:rgba\((\d+),(\d+),(\d+),([.\d]+)\)/.exec(declaration(prefix+selector));
      assert.ok(rgba,selector);
      return mix(bg,rgba.slice(1,4).map(Number),Number(rgba[4]));
    };
    const selected=blended('.mqr-ayah.selected');
    const playing=blended('.mqr-ayah.playing');
    let plainMin=Infinity, min=Infinity;
    colors.forEach((color,rule)=>{
      plainMin=Math.min(plainMin,contrast(color,bg));
      for(const background of [bg,selected,playing]){
        const ratio=contrast(color,background);
        assert.ok(ratio>=4.5,mode+' '+rule+' contrast '+ratio.toFixed(2));
        min=Math.min(min,ratio);
      }
    });
    console.log('PASS '+mode+' contrast: '+plainMin.toFixed(2)+':1 plain, '+min.toFixed(2)+':1 minimum including selected/playing; '+colors.size+' rules.');
  }
}
async function run(){
  const seven=[validQpc,...Array.from({length:6},(_,i)=>simple(i+2))];
  const waiting=deferred();
  const h=harness({fetchQpc:()=>response(seven),fetchTaj:()=>waiting.promise});
  await open(h,1,1,7);
  exactQpc(h,seven); // Seven ayahs, including the QPC verse numbers, before annotations arrive.
  assert.ok(h.spans.every((s,i)=>s.textContent.endsWith('٠١٢٣٤٥٦٧٨٩'[i+1])));
  assert.equal(h.colors().length,0);
  assert.ok(h.requests.findIndex(u=>u.includes('/verses/qpc_hafs?'))<h.requests.findIndex(u=>u.includes('/verses/uthmani_tajweed?')));
  const before=h.output, firstNode=h.spans[0].firstChild;
  waiting.resolve(response([validTaj]));await tick();
  exactQpc(h,seven);
  assert.equal(h.output,before,'painting must not rewrite DOM');
  assert.equal(h.spans[0].firstChild,firstNode,'painting must not split or replace the text node');
  assert.deepEqual(painted(h,'ham_wasl'),['ٱ']);
  assert.deepEqual(painted(h,'laam_shamsiyah'),['صِّ'],'complete grapheme, not a detached diacritic');
  assert.ok(h.registry.has('unrelated'),'other page highlights must survive');

  // Reject every unauthorized tag/attribute/class, markup mismatch, wrong verse
  // number, or different base letters; the original escaped QPC always remains.
  const invalid=[
    validTaj.text_uthmani_tajweed+'<img src=x onerror=alert(1)>',
    '<tajweed class=ham_wasl onclick=alert(1)>بِ</tajweed>سْمِ ٱلصِّرَٰطَ <span class=end>١</span>',
    '<tajweed class="not_a_rule">بِ</tajweed>سْمِ ٱلصِّرَٰطَ <span class=end>١</span>',
    '<tajweed class="ham_wasl evil">بِ</tajweed>سْمِ ٱلصِّرَٰطَ <span class=end>١</span>',
    '<span class=end style="color:red">١</span>',
    '<b>بِسْمِ</b> ٱلصِّرَٰطَ <span class=end>١</span>',
    '<tajweed class=ham_wasl>بِسْمِ</span> ٱلصِّرَٰطَ',
    '<tajweed class=ham_wasl><tajweed class=slnt>بِ</tajweed></tajweed>سْمِ ٱلصِّرَٰطَ',
    '&lt;script&gt;alert(1)&lt;/script&gt;',
    '<tajweed class=ham_wasl>بِ</tajweed>سْمِ ٱلصِّرَٰطَ <span class=end>٢</span>',
    '<tajweed class=ham_wasl>بِ</tajweed>سْمِ ٱلضِّرَٰطَ <span class=end>١</span>',
    '<tajweed class=ham_wasl>بُ</tajweed>سْمِ ٱلصِّرَٰطَ <span class=end>١</span>'
  ];
  for(const raw of invalid){
    const bad=harness({fetchTaj:()=>response([taj(1,raw)])});await open(bad);
    exactQpc(bad,[validQpc]);assert.equal(bad.colors().length,0,raw);
  }
  for(const verses of [[validTaj,validTaj],[taj(1,validTaj.text_uthmani_tajweed,2)]]){
    const bad=harness({fetchTaj:()=>response(verses)});await open(bad);exactQpc(bad,[validQpc]);assert.equal(bad.colors().length,0);
  }
  const injected=qpc(1,'بِسۡمِ <img src=x onerror=alert(1)> ١');
  const safe=harness({fetchQpc:()=>response([injected])});await open(safe);exactQpc(safe,[injected]);
  assert.ok(safe.output.includes('&lt;img'));assert.ok(!safe.output.includes('<img'));assert.equal(safe.colors().length,0);
  for(const h of [harness({highlights:false}),harness({fetchTaj:()=>{throw new Error('offline');}})]){
    await open(h);exactQpc(h,[validQpc]);assert.equal(h.colors().length,0);
    if(!h.reader._state.ayahs.length)assert.fail('plain QPC must survive');
  }
  const unsupported=harness({highlights:false});await open(unsupported);
  assert.ok(!unsupported.requests.some(u=>u.includes('/verses/uthmani_tajweed?')));
  for(const failure of [()=>({ok:false}),()=>response([{verse_key:'1:1',text_uthmani:'different edition'}]),()=>response([qpc(1,'wrong chapter',2)])]){
    const bad=harness({fetchQpc:failure});await open(bad);
    assert.equal(bad.reader._state.ayahs.length,0);
    assert.equal(bad.box.textContent,'تعذر تحميل النص الآن.');
    assert.ok(!bad.requests.some(u=>u.includes('/verses/uthmani_tajweed?')||u.includes('/verses/uthmani?')||u.includes('alquran.cloud')));
  }
  const later=deferred(), second=qpc(1,'نَصٌّ ١',2);
  const raced=harness({
    fetchQpc:ch=>response([ch===1?validQpc:second]),
    fetchTaj:ch=>ch===1?later.promise:response([])
  });
  await open(raced);await open(raced,2);
  later.resolve(response([validTaj]));await tick();
  exactQpc(raced,[second]);assert.equal(raced.colors().length,0,'stale annotation must not paint the new verse');
  console.log('PASS actual reader behavior: QPC-first and only, 7 numbered ayahs, same text nodes, grapheme ranges, allow-list rejection, escaped text, no-color fallbacks and stale requests.');
  await normalizationChecks();
  contrastChecks();
  const arg=process.argv.indexOf('--samples');
  if(arg>=0){assert.ok(process.argv[arg+1],'--samples requires a JSON path');await sampleAudit(process.argv[arg+1]);}
}
run().catch(err=>{console.error(err);process.exitCode=1;});
