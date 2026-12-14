'use strict';
/* مواضع الإمامة: تحقق من قراءة تصدير القائمة كما هي، ومن التجميع والتشغيل. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'..','js','features','imam-positions.js'),'utf8');
const raw=JSON.parse(fs.readFileSync(path.join(__dirname,'..','data','imam-positions.json'),'utf8'));
const sandbox={console,document:{readyState:'complete',head:{appendChild(){}},documentElement:{},getElementById(){return null;},querySelector(){return null;},querySelectorAll(){return[];},createElement(){return{style:{},appendChild(){}};},addEventListener(){}},fetch:()=>Promise.reject(new Error('no net')),Audio:function(){this.play=()=>Promise.resolve();}};
sandbox.globalThis=sandbox;sandbox.window=sandbox;
vm.createContext(sandbox);vm.runInContext(src,sandbox);
const P=sandbox.ImamPositions;
let fails=0;
function ok(n,c,e){if(c)console.log('ok   '+n);else{fails++;console.log('FAIL '+n+(e!==undefined?'  '+JSON.stringify(e):''));}}

const n=P.normalize(raw);
ok('٣٤٧ موضعًا',n.rows.length===347,n.rows.length);
ok('٢٠٣٣ آية',n.rows.reduce((s,r)=>s+r.ayat,0)===2033,n.rows.reduce((s,r)=>s+r.ayat,0));
ok('١١٤ سورة',Object.keys(n.surahNames).length===114,Object.keys(n.surahNames).length);
ok('ثمانية مواضيع',n.themes.length===8,n.themes);
const th=Object.fromEntries(n.themes.map(t=>[t.name,t.count]));
ok('أعداد المواضيع كما في تصديره',
  th['عام']===133&&th['سيرة']===70&&th['أحكام']===40&&th['عقيدة']===35&&th['آخرة']===26&&th['أخلاق']===23&&th['دعوة']===15&&th['موعظة']===5,th);
ok('العنوان حرفي كما خزّنه',n.rows[0].title==='الفاتحة (1-7)',n.rows[0].title);
ok('عنوان يحمل المدى لا يُنزع',n.rows.find(r=>r.title==='مثل المنافقين (17-20)')!==undefined);
ok('كل موضع ينتهي بعد بدايته',n.rows.every(r=>r.to>=r.from));
ok('الآيات محسوبة صحيحة',n.rows.every(r=>r.ayat===r.to-r.from+1));
ok('لا يخترع ملاحظات أو أجزاء',n.rows.every(r=>r.note===undefined&&r.juz===undefined));
ok('الجزء ٢ يبدأ عند ٢:١٤٢',P.juzOf(2,142)===2,P.juzOf(2,142));
ok('الجزء ١ قبلها',P.juzOf(2,141)===1,P.juzOf(2,141));
ok('الجزء ٣٠ عند ٧٨:١',P.juzOf(78,1)===30,P.juzOf(78,1));
ok('رابط الآية من everyayah',P.audioUrl(2,255)==='https://everyayah.com/data/Alafasy_128kbps/002255.mp3',P.audioUrl(2,255));
ok('نص المدى بالعربية',P.rangeText({from:1,to:7,ayat:7})==='من الآية ١ إلى ٧ · ٧ آيات',P.rangeText({from:1,to:7,ayat:7}));
ok('آية واحدة بلا تكرار',P.rangeText({from:195,to:195,ayat:1})==='الآية ١٩٥ · آية واحدة',P.rangeText({from:195,to:195,ayat:1}));
ok('اسم السورة من بياناته',n.surahNames['114']==='الناس',n.surahNames['114']);
ok('صيغة أخرى للتصدير تُقرأ',P.normalize({positions:[{id:'x',title:'ت',surah:3,from:1,to:5,theme:'أحكام'}]}).rows.length===1);
const V=P.validateRange;
ok('نطاق صحيح يُقبل',V(2,255,255)==='',V(2,255,255));
ok('النهاية قبل البداية تُرفض',V(2,10,5)!=='' && V(2,10,5).includes('قبل'),V(2,10,5));
ok('آية فوق طول السورة تُرفض',V(114,1,7)!=='' && V(114,1,7).includes('٦ آيات'),V(114,1,7));
ok('البقرة ٢٨٦ تُقبل و٢٨٧ تُرفض',V(2,1,286)==='' && V(2,1,287)!=='');
ok('الفاتحة ٧ تُقبل و٨ تُرفض',V(1,1,7)==='' && V(1,1,8)!=='');
ok('حقل فارغ يُرفض',V(2,0,5)!=='' && V(2,5,0)!=='');
ok('الإصدار ip10',P.version==='ip10',P.version);
process.exit(fails?1:0);
