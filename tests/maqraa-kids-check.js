'use strict';
/* وضع الأطفال: نص أكبر، الزرّان الكبيران كما هما، وخيارات مختصرة، على ثيم kids الموجود. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};
const html=read('maqraa.html'),src=read('js/features/maqraa-kids-mode.js'),css=read('css/platform/maqraa-kids.css'),sw=read('sw.js');

ok(/maqraa-kids-mode\.js\?v=kids2/.test(html)&&/maqraa-kids\.css\?v=kids2/.test(html),'الملفان مربوطان بالصفحة');
ok(/id="gcKidsToggle"/.test(html),'مفتاح وضع الأطفال في خيارات');
ok(/dataset\.portalTheme='kids'|dataset\.portalTheme=t|setTheme\('kids'\)/.test(src),'يستخدم ثيم kids الموجود');
ok(/data-adv/.test(html),'الخيارات المتقدّمة معلَّمة');
ok(/\[data-adv\]\{display:none/.test(css.replace(/\s/g,'')),'تُخفى في وضع الأطفال');
ok(/data-kids="1"/.test(css),'التنسيق مشروط بالوضع');
ok(/tahfeez-ayah\{font-size:1\.32em/.test(css.replace(/\s/g,'')),'النص يكبر');
ok(/gc-actions button/.test(css),'الزرّان يبقيان كبيرين');
// three cards unchanged
ok((html.match(/class="gc-choice"/g)||[]).length===3,'البطاقات الثلاث لم تُمسّ');
ok((html.match(/id="gcPickSheikh"|id="gcPickSurah"|id="gcPickAyah"/g)||[]).length===3,'اختيارات الشيخ والسورة والآية كما هي');
ok(sw.includes("'./js/features/maqraa-kids-mode.js?v=kids2'")&&sw.includes("'./css/platform/maqraa-kids.css?v=kids2'"),'داخل قشرة العامل');
ok(sw.includes("'-aq1' + '-kids1' + '-kids2' + '-share1' + '-share2' + '-khatma1' + '-khatma2' + '-rem1';"),'جيل الكاش تغيّر');

// behaviour
const els={};
const el=id=>els[id]||(els[id]={id,dataset:{},textContent:'',hidden:false,setAttribute(k,v){(this._a=this._a||{})[k]=v;},addEventListener(ev,fn){(this._l=this._l||{})[ev]=fn;},classList:{toggle(){},add(){},remove(){},contains(){return false;}}});
const root={dataset:{maqraa:'1',portalTheme:'dark'}};
const store={};
const sandbox={console,JSON,Object,String,Array,Number,Math,Date,
  localStorage:{getItem:k=>(k in store?store[k]:null),setItem:(k,v)=>{store[k]=v;},removeItem:k=>{delete store[k];}},
  document:{readyState:'complete',getElementById:el,addEventListener(){},documentElement:root,querySelectorAll:()=>[]}};
sandbox.globalThis=sandbox;vm.createContext(sandbox);vm.runInContext(src,sandbox);
const K=sandbox.ImamKidsMode;
ok(!K.isOn()&&root.dataset.portalTheme==='dark','البداية: الوضع مطفأ والثيم كما هو');
K.set(true);
ok(K.isOn()&&root.dataset.portalTheme==='kids'&&root.dataset.gcFont==='xl','التشغيل: ثيم kids ونص أكبر');
ok(root.dataset.kids==='1','الصفحة تعرف أنها في وضع الأطفال');
K.set(false);
ok(!K.isOn()&&root.dataset.portalTheme==='dark','الإطفاء يعيد الثيم السابق');
console.log(fails?`maqraa-kids: ${fails} فشل`:'PASS maqraa-kids: وضع أطفال بثيم واحد ونص أكبر');
process.exit(fails?1:0);
