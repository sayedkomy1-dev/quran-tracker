'use strict';
/* مشاركة صورة: يرسم ما يراه الآن، يعرضه أولًا، ثم يشارك أو يحفظ. بلا خدمة خارجية. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};
const html=read('maqraa.html'),src=read('js/features/maqraa-share-image.js'),sw=read('sw.js');

ok(/maqraa-share-image\.js\?v=share2/.test(html),'الوحدة مربوطة بالصفحة');
ok(/zIndex='10050'/.test(src),'الورقة تعلو شاشة القارئ');
ok(/id="tahfeezShareImage"/.test(html),'زرّ المشاركة في رأس القارئ');
ok(/id="gcShareImg"/.test(html)&&/id="gcShareDo"/.test(html)&&/id="gcShareSave"/.test(html),'معاينة قبل المشاركة وزرّان');
ok(/navigator\.share|canShare/.test(src),'يشارك عبر مشاركة النظام حين تتاح');
ok(/a\.download=name/.test(src),'وإلا يحفظ الصورة');
ok(!/fetch\(|XMLHttpRequest/.test(src),'لا يرفع الصورة إلى أي خدمة');
ok(/getComputedStyle\(n\)\.fontFamily/.test(src),'يستخدم خط المصحف نفسه');
ok(/﴿/.test(src),'رقم الآية داخل ﴿﴾ كما في المصحف');
ok(/تعذّر تجهيز الصورة/.test(src),'عند التعذّر يقولها بجملة');
ok(sw.includes("'./js/features/maqraa-share-image.js?v=share2'"),'داخل قشرة العامل');
ok(sw.includes("'-kids2' + '-share1' + '-share2' + '-khatma1' + '-khatma2' + '-rem1';"),'جيل الكاش تغيّر');

// behaviour: canvas 1080x1350 and a real blob
const els={};
const el=id=>els[id]||(els[id]={id,dataset:{},textContent:'',hidden:false,src:'',style:{},setAttribute(k,v){(this._a=this._a||{})[k]=v;},removeAttribute(){},addEventListener(ev,fn){(this._l=this._l||{})[ev]=fn;},classList:{add(){},remove(){},contains(){return false;}},appendChild(){},click(){},remove(){},querySelector:()=>null,querySelectorAll:()=>[]});
const ayahNode=(a,t)=>({dataset:{ayah:String(a)},textContent:t,querySelector:()=>({textContent:t})});
const textEl={querySelectorAll:()=>[ayahNode(1,'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ'),ayahNode(2,'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ')]};
els['tahfeezText']=textEl;
els['tahfeezSurahLabel']={textContent:'سورة الفاتحة'};
let drew=0;
const ctx={measureText:t=>({width:String(t).length*20}),fillRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fillText(){drew++;},set font(v){this._f=v;},get font(){return this._f;},set fillStyle(v){},set strokeStyle(v){},set lineWidth(v){},set textAlign(v){},set textBaseline(v){},set direction(v){}};
const canvas={width:0,height:0,getContext:()=>ctx,toBlob(cb){cb({size:42000});}};
const sandbox={console,JSON,Object,String,Array,Number,Math,Date,URL:{createObjectURL:()=>'blob:x',revokeObjectURL(){}},File:function(){},Promise,
  document:{readyState:'complete',getElementById:el,addEventListener(){},documentElement:{dataset:{maqraa:'1'}},querySelectorAll:()=>[],querySelector:()=>({textContent:''}),createElement:t=>t==='canvas'?canvas:{style:{},click(){},remove(){}},body:{appendChild(){}}},
  navigator:{},setTimeout(fn){return 0;},getComputedStyle:()=>({fontFamily:'"Amiri Quran", serif'})};
sandbox.globalThis=sandbox;vm.createContext(sandbox);vm.runInContext(src,sandbox);
sandbox.ImamShareImage.build().then(({blob,data})=>{
  ok(canvas.width===1080&&canvas.height===1350,'الصورة ١٠٨٠×١٣٥٠');
  ok(blob&&blob.size>1000,'الصورة أُنتجت فعلًا');
  ok(data.ayahs.length===2&&data.surah.includes('الفاتحة'),'تأخذ السورة والآيات من القارئ');
  ok(drew>4,'رُسم النص لا مجرد إطار');
  console.log(fails?`maqraa-share: ${fails} فشل`:'PASS maqraa-share: صورة الصفحة تُرسم وتُعاين قبل المشاركة');
  process.exit(fails?1:0);
}).catch(e=>{console.error('FAIL build',e.message);process.exit(1);});
