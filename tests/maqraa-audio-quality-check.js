'use strict';
/* جودة الصوت: نسخة أخف للقارئين الذين تحقّقنا منهم فقط، والافتراضي كاملة،
   ولا نعطّل شيئًا حين لا توجد نسخة أخف. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};
const html=read('maqraa.html'),src=read('js/features/maqraa-audio-quality.js'),sw=read('sw.js'),tah=read('js/features/guardian-tahfeez.js'),lib=read('js/features/offline-audio-library.js');

ok(/maqraa-audio-quality\.js\?v=aq1/.test(html),'الوحدة مربوطة بالصفحة');
ok(/id="gcAudioQuality"/.test(html)&&/data-aq="light"/.test(html),'مفتاح الجودة في خيارات');
ok(/Alafasy_64kbps/.test(src)&&/Husary_64kbps/.test(src),'المجلدان الأخفّان المتحقَّق منهما فقط');
ok(!/Minshawy_Murattal_64kbps|MaherAlMuaiqly64kbps|Husary_Muallim_64kbps/.test(src),'لا نخترع مجلدات غير موجودة');
ok(/ImamAudioQuality/.test(tah)&&/folderFor/.test(tah),'القارئ يستخدم الجودة المختارة عند التشغيل');
ok(/ImamAudioQuality/.test(lib)&&/folderFor/.test(lib),'التحميل يستخدمها كذلك');
ok(/لا توجد نسخة أخف لهذا القارئ/.test(src),'يقولها بصراحة بدل التعطيل');
ok(/localStorage/.test(src),'الاختيار يبقى بين الزيارات');
ok(sw.includes("'./js/features/maqraa-audio-quality.js?v=aq1'"),'داخل قشرة العامل');
ok(sw.includes("'-bq1' + '-aq1' + '-kids1' + '-kids2' + '-share1' + '-share2' + '-khatma1' + '-khatma2' + '-rem1';"),'جيل الكاش تغيّر');

// سلوك
const els={};
const el=id=>els[id]||(els[id]={id,dataset:{},hidden:false,textContent:'',value:'',setAttribute(){},classList:{toggle(){},add(){},remove(){},contains(){return false;}},addEventListener(ev,fn){(this._l=this._l||{})[ev]=fn;},querySelectorAll:()=>[],querySelector:()=>null,closest:()=>null});
const store={};
const sandbox={console,JSON,Object,String,Array,Number,Math,Date,
  localStorage:{getItem:k=>(k in store?store[k]:null),setItem:(k,v)=>{store[k]=v;},removeItem:k=>{delete store[k];}},
  document:{readyState:'complete',getElementById:el,addEventListener(){},documentElement:{dataset:{maqraa:'1'}},querySelectorAll:()=>[]},
  dispatchEvent(){},CustomEvent:function(){},addEventListener(){}};
sandbox.globalThis=sandbox;vm.createContext(sandbox);vm.runInContext(src,sandbox);
const AQ=sandbox.ImamAudioQuality;
ok(AQ.mode()==='full','الافتراضي كاملة');
ok(AQ.folderFor('Alafasy_128kbps')==='Alafasy_128kbps','بلا اختيار لا يتغيّر شيء');
AQ.set('light');
ok(AQ.folderFor('Alafasy_128kbps')==='Alafasy_64kbps','الاختيار الأخف يغيّر مجلد العفاسي');
ok(AQ.folderFor('MaherAlMuaiqly128kbps')==='MaherAlMuaiqly128kbps','قارئ بلا نسخة أخف يبقى كما هو');
ok(AQ.hasLight('Husary_128kbps')&&!AQ.hasLight('Minshawy_Murattal_128kbps'),'hasLight صادقة');
console.log(fails?`maqraa-audio-quality: ${fails} فشل`:'PASS maqraa-audio-quality: نسخة أخف لقارئين فقط، والافتراضي كاملة');
process.exit(fails?1:0);
