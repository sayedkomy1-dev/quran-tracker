'use strict';
/* المخارج — الصوت والتدريب: تحقق من الروابط وأسماء السور وإبراز الحرف. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'..','js','features','makharij-audio.js'),'utf8');
const sandbox={
  console,
  document:{readyState:'complete',documentElement:{},head:{appendChild(){}},getElementById(){return null;},querySelectorAll(){return[];},createElement(){return{style:{},appendChild(){},addEventListener(){}};},addEventListener(){}},
  fetch:()=>Promise.reject(new Error('no network in test')),
  MutationObserver:null,Audio:function(){this.play=()=>Promise.resolve();},
};
sandbox.globalThis=sandbox;sandbox.window=sandbox;
vm.createContext(sandbox);vm.runInContext(src,sandbox);
const M=sandbox.ImamMakharijAudio;
let fails=0;
function ok(name,cond,extra){if(cond){console.log('ok   '+name);}else{fails++;console.log('FAIL '+name+(extra?'  '+JSON.stringify(extra):''));}}

ok('١١٤ سورة',M.NAMES.length===114,M.NAMES.length);
ok('أول سورة الفاتحة',M.NAMES[0]==='الفاتحة',M.NAMES[0]);
ok('سورة ٨٢ الانفطار',M.NAMES[81]==='الانفطار',M.NAMES[81]);
ok('رابط الفاتحة ٥',
  M.audioUrl(1,5)==='https://everyayah.com/data/Alafasy_128kbps/001005.mp3',M.audioUrl(1,5));
ok('رابط الحصري ٢:٢٥٥',
  M.audioUrl(2,255,'Husary_128kbps')==='https://everyayah.com/data/Husary_128kbps/002255.mp3',M.audioUrl(2,255,'Husary_128kbps'));
ok('اسم الآية بالعربية',M.ayahLabel(1,5)==='الفاتحة، الآية ٥',M.ayahLabel(1,5));
ok('اسم آية ١١٤',M.ayahLabel(114,6)==='الناس، الآية ٦',M.ayahLabel(114,6));
const hl=M.highlight('﴿السَّمَاءِ﴾','ء');
ok('إبراز الحرف',hl.indexOf('<mark class="mak-hl">')>=0,hl);
ok('إبراز حرف متكرر',(M.highlight('بِسْمِ اللَّهِ','ب').match(/<mark/g)||[]).length>=1,M.highlight('بِسْمِ اللَّهِ','ب'));
ok('لا ينكسر مع حرف خاص',typeof M.highlight('a+b','+')==='string',M.highlight('a+b','+'));
ok('ينظّف الوسم',M.highlight('<b>ب</b>','ب').indexOf('&lt;b&gt;')===0,M.highlight('<b>ب</b>','ب'));
ok('decorate بلا بيانات لا ينكسر',M.decorate({querySelectorAll:()=>[]})===0);
ok('الإصدار mak1',M.version==='mak1',M.version);
process.exit(fails?1:0);
