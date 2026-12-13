'use strict';
/* gp-refresh1 — بوابة ولي الأمر: شاشة دخول حديثة + الحسابات والدفع المقدم.
   Guardrails: لا تغيير في قاعدة البيانات، الكشف يبقى v:1، والحساب يُقرأ للعرض فقط. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
function assert(ok,msg){if(!ok)throw new Error(msg);}

const loginHtml=read('guardian-login.html');
const portalHtml=read('guardian-portal.html');
const panel=read('js/features/guardian-finance-panel.js');
const motion=read('js/features/portal-motion.js');
const entryJs=read('js/features/guardian-entry-verse.js');
const entryData=read('data/guardian-entry-verses.js');
const entryCss=read('css/platform/guardian-entry.css');
const finance=read('js/features/student-finance.js');
const view=read('js/features/guardian-portal-view.js');
const indexHtml=read('index.html');
const sw=read('sw.js');
const sql=read('sql/guardian-finance-statements.sql');

// 1) Syntax
[panel,motion,entryJs,finance,view].forEach((src,i)=>new vm.Script(src,{filename:`gp-refresh1-${i}.js`}));

// 2) صفحة الدخول: شاشة واحدة — آية الساعة، ثم دخول ولي الأمر، ثم التحفيظ الحر كسطر مستقل
assert(loginHtml.includes('guardianLoginForm')&&loginHtml.includes('guardianPhone')&&loginHtml.includes('guardianPin'),'guardian login form must stay on the public page');
assert(!loginHtml.includes('auth.js')&&!loginHtml.includes('sync-core.js'),'guardian login page must not bootstrap teacher auth/sync');
assert(loginHtml.includes('href="maqraa.html"'),'free practice link must point to the independent maqraa app');
assert(loginHtml.includes('css/platform/guardian-entry.css?v=gp-entry1'),'entry stylesheet missing from the login page');
['gpVerseText','gpVerseRef','gpVerseHadith','gpVerseSource','gpVerseTimer'].forEach(id=>assert(loginHtml.includes(id),'verse-of-the-hour card missing '+id));
assert(loginHtml.includes('آية الساعة')&&loginHtml.includes('لا تحرم نفسك من أجر القرآن')&&loginHtml.includes('التحفيظ الحر — بدون حساب ولا رقم هاتف'),'entry wording must match the approved screen');
assert(loginHtml.includes('نسيت رمز الدخول؟')&&loginHtml.includes('href="index.html"'),'forgot-PIN and teacher/admin links must sit at the foot');
assert(loginHtml.indexOf('gpVerseText')<loginHtml.indexOf('guardianLoginForm')&&loginHtml.indexOf('guardianLoginForm')<loginHtml.indexOf('gp-gold-cta'),'order must be: verse card, then guardian login, then the gold button');
assert(entryCss.includes('grid-template-columns:1fr 1fr'),'wide screens must use the two-column layout from the design');
assert(entryCss.includes('UthmanicHafsRemote')&&entryCss.includes('uthmanic_hafs.otf'),'the ayah must use the app\'s own Hafs font');

// 2b) آية الساعة: نصوص المصحف كما هي، والأحاديث بمراجعها الصحيحة، والتدوير كل ساعة
const vctx={console,window:{},setInterval:()=>0,setTimeout:()=>0,Date,Number,String,document:{readyState:'complete',getElementById:()=>null,addEventListener:()=>{}}};
vctx.globalThis=vctx;vm.createContext(vctx);
new vm.Script(entryData,{filename:'guardian-entry-verses.js'}).runInContext(vctx);
const verses=vctx.window.WLQ_ENTRY_VERSES||vctx.WLQ_ENTRY_VERSES;
assert(Array.isArray(verses)&&verses.length>=8,'verse rotation needs at least eight entries');
verses.forEach((v,i)=>{
  assert(v&&typeof v.text==='string'&&v.text.length>5,`verse ${i} text missing`);
  assert(typeof v.surah==='string'&&v.surah.length>2&&Number.isInteger(v.ayah)&&v.ayah>0,`verse ${i} reference missing`);
  assert(typeof v.hadith==='string'&&v.hadith.length>5,`verse ${i} hadith missing`);
  assert(['صحيح مسلم','صحيح البخاري'].includes(v.source)&&Number.isInteger(v.number),`verse ${i} hadith source must be a real collection with a number`);
  assert(!v.text.includes('…')&&!v.text.includes('...'),`verse ${i} must not be truncated`);
});
assert(verses[0].surah==='عبس'&&verses[0].ayah===11,'the approved first screen shows عبس ١١');
assert(verses.some(v=>v.source==='صحيح مسلم'&&v.number===817),'the hadith of the approved screen is صحيح مسلم ٨١٧');
assert(!verses.some(v=>v.surah==='عيسى'),'no invented surah names');
assert(entryJs.includes('3600000')&&entryJs.includes('تتجدد بعد'),'hourly rotation and its countdown are required');

// 3) القشرة العامة: جدول الحروف للقطة المنشورة، وبلا طبقة دخول ثانية
assert(indexHtml.includes('data/quran-letters.js?v=gp-dashboard1')&&indexHtml.includes('js/features/quran-letters.js?v=gp-dashboard1'),'teacher shell must load the letter table used by the published snapshot');
assert(!indexHtml.includes('public-entry'),'teacher shell must not gain a second public entry layer');
assert(!entryJs.includes('service_role')&&!entryJs.includes('SERVICE_KEY'),'no privileged key may reach a public page');

// 4) البوابة: لوحة الحسابات والبانر والحركة
assert(portalHtml.includes('js/features/guardian-finance-panel.js?v=gp-refresh1')&&portalHtml.includes('js/features/portal-motion.js?v=gp-refresh1'),'portal must load the finance panel and motion layer');
assert(portalHtml.includes('css/platform/portal-motion.css?v=gp-refresh1'),'portal motion stylesheet missing');
assert(portalHtml.includes('id="portalFinanceBody"'),'finance body container missing');
assert(view.includes('ImamGuardianFinance')&&view.includes('guardian_finance_session_read'),'portal must render finance from the published statement only');
assert(motion.includes('financeNotice')&&motion.includes('prefers-reduced-motion'),'banner must exist and motion must respect reduced-motion');

// 5) الدفع المقدم: يبقى داخل دفعات الشهر نفسه، بلا أي تغيير في قاعدة البيانات
assert(finance.includes('function addPrepayment')&&finance.includes('prepaid:true'),'prepayment writer missing');
assert(finance.includes('paidAt:dateOK(p.paidAt)?p.paidAt'),'real payment date must survive sanitisation');
assert(finance.includes('prepaidCents')&&finance.includes('monthHistory')&&finance.includes('netDueCents'),'statement must publish prepaid credit, history and net due');
assert(/v:1,month,studentName/.test(finance),'published statement must stay on schema v1');
assert(sql.includes("p_statement->>'v'<>'1'"),'backend still accepts only v1 statements — this release must not need a SQL change');

// 6) لا يُنشر أي رقم مالي في اللقطة العامة
assert(view.includes('hideFinance();')||view.includes('hideFinance()'),'finance must stay hidden outside an authenticated guardian session');

// 7) ميزانية حجم الكشف (الخادم يرفض فوق 45000 بايت)
const months=['2026-07','2026-08','2026-09','2026-10','2026-11','2026-12'];
const sample={v:1,month:'2026-12',studentName:'محمد السيد',academy:'أكاديمية الإمام لتحفيظ القرآن الكريم',billingMode:'eight',makeupCount:1,extraCount:0,earned:false,teacher:'الشيخ سيد الكومي',closed:false,generatedAt:new Date().toISOString(),attendance:7,absence:1,billedSessions:7,plannedSessions:8,rateCents:20000,openingCents:0,discountCents:0,additionCents:0,dueCents:140000,paidCents:100000,balanceCents:40000,prepaidCents:60000,netDueCents:0,
  prepayments:[{date:'2026-12-05',amountCents:60000,method:'تحويل بنكي',voided:false,note:'دفعة يناير مقدمًا',targetMonth:'2027-01'}],
  history:months.map(m=>({month:m,dueCents:160000,paidCents:160000,balanceCents:0,closed:true})),
  payments:Array.from({length:40},(_,i)=>({date:'2026-12-02',paidAt:'2026-12-02',amountCents:50000,method:'إنستاباي',voided:false,prepaid:false,note:`إيصال رقم ${i+1}`}))};
assert(Buffer.byteLength(JSON.stringify(sample),'utf8')<45000,'statement must stay under the 45000-byte publish limit');

// 8) سلوك العرض: الرصيد المقدم يغطي المتبقي، والنصوص تُهرَّب
const node={innerHTML:'',hidden:true};
const sandbox={console,document:{getElementById:id=>(id==='portalFinanceBody'?node:null)},Date,Number,String,Math,JSON,toLocaleString:undefined};
sandbox.globalThis=sandbox;
vm.createContext(sandbox);
new vm.Script(panel,{filename:'guardian-finance-panel.js'}).runInContext(sandbox);
assert(typeof sandbox.ImamGuardianFinance?.render==='function','panel must expose render()');
const ok=sandbox.ImamGuardianFinance.render(sample,'2026-12-12 10:20',node);
assert(ok===true,'render must succeed on a valid v1 statement');
assert(node.innerHTML.includes('لا حاجة للدفع الآن'),'prepaid credit covering the remainder must say no payment is needed now');
assert(node.innerHTML.includes('الدفع المقدم'),'prepaid block must be visible');
assert(node.innerHTML.includes('ديسمبر ٢٠٢٦'),'Arabic month label missing');
assert(!node.innerHTML.includes('undefined')&&!node.innerHTML.includes('NaN'),'panel must not print undefined/NaN');

const legacy={...sample};delete legacy.prepaidCents;delete legacy.prepayments;delete legacy.history;delete legacy.netDueCents;
const node2={innerHTML:'',hidden:true};
assert(sandbox.ImamGuardianFinance.render(legacy,'2026-12-12 10:20',node2)===true,'older published statements must still render');
assert(node2.innerHTML.includes('١٬٤٠٠'),'legacy statement must still show the due amount');

const hostile={...sample,studentName:'<img src=x onerror=alert(1)>'};
const node3={innerHTML:'',hidden:true};
sandbox.ImamGuardianFinance.render(hostile,'x',node3);
assert(!node3.innerHTML.includes('<img src=x'),'statement fields must be escaped before rendering');

// 9) الكاش: إصدار جديد يضمن وصول الملفات الجديدة
assert(sw.includes("'-guardian-entry1' + '-guest-chooser1' + '-install-app1' + '-apk4' + '-hifz1'"),'service-worker cache generation must be bumped');
['./css/platform/guardian-entry.css?v=gp-entry1','./data/guardian-entry-verses.js?v=gp-entry1','./js/features/guardian-entry-verse.js?v=gp-entry1','./css/platform/portal-motion.css?v=gp-refresh1','./js/features/guardian-finance-panel.js?v=gp-refresh1','./js/features/portal-motion.js?v=gp-refresh1'].forEach(asset=>{
  assert(sw.includes(`'${asset}'`),`missing from offline shell: ${asset}`);
});


// 10) gp-dashboard1 — لوحة ولي الأمر بعد الدخول
const dash=read('js/features/guardian-dashboard.js');
const dashCss=read('guardian-dashboard.css');
const lettersMod=read('js/features/quran-letters.js');
const lettersData=read('data/quran-letters.js');
const share=read('js/features/guardian-portal-share.js');
new vm.Script(dash,{filename:'guardian-dashboard.js'});
new vm.Script(lettersMod,{filename:'quran-letters.js'});
assert(portalHtml.includes('id="portalDashboard"')&&portalHtml.includes('guardian-dashboard.js?v=gp-dashboard1'),'portal must host the guardian dashboard');
assert(portalHtml.includes('guardian-dashboard.css?v=gp-dashboard1'),'dashboard stylesheet missing');
assert(view.includes('ImamGuardianDashboard')&&view.includes('currentVisibility'),'portal must render the dashboard and honour visibility');
assert(view.includes("currentVisibility.finance===false"),'finance must be hidden when the teacher closes it');
assert(share.includes('hasanat')&&share.includes('assignmentDetail')&&share.includes('report,visibility:vis'),'snapshot must publish hasanat, assignment detail, report and visibility');
assert(share.includes('v1010VisFinance')&&share.includes('v1010SetGuardianVisibility'),'teacher visibility controls missing');
assert(dash.includes('بنك حسناتك اليوم')&&dash.includes('إجمالي الحسنات'),'hasanat counter wording must match the request');
assert(dash.includes('data-gpd-listen')&&dash.includes('data-gpd-memorize'),'each amount needs استمع and احفظ controls');
assert(dash.includes("practiceMode:mode")&&dash.includes("'listen'")&&dash.includes("'tutor'"),'listen/memorize must open only that portion in the right mode');
assert(dash.includes('data-gpd-student'),'one tile per son is required');
assert(dash.includes('سجل الأخطاء')&&dash.includes('ما أُتقن وما بقي'),'mistake log and mastered/remaining missing');
assert(lettersData.includes('WLQ_QURAN_LETTERS')&&lettersMod.includes('hasanatOf'),'letter table or calculator missing');

// 11) الحسنات: الحرف بعشر حسنات، والأرقام من النص لا من التخمين
const lctx={console,window:{}};lctx.globalThis=lctx;vm.createContext(lctx);
new vm.Script(lettersData,{filename:'quran-letters.js'}).runInContext(lctx);
lctx.WLQ_QURAN_LETTERS=lctx.window.WLQ_QURAN_LETTERS;
new vm.Script(lettersMod,{filename:'quran-letters-mod.js'}).runInContext(lctx);
const QL=lctx.ImamQuranLetters;
assert(QL.ready===true,'letter table must load');
assert(QL.lettersInRange(1,1,7)===139,'الفاتحة must count 139 letters (19 basmala + 120)');
assert(QL.hasanatOf(139)===1390,'each letter must be ten hasanat');
assert(QL.lettersInRange('البقرة',1,1)===22,'surah name lookup must work');
assert(QL.lettersInRange('سورة الإخلاص',1,4)===66,'normalised surah names must resolve');
assert(QL.lettersInRange(1,1,7)!==null&&QL.lettersInSections([])===null,'no fake numbers when there is nothing to count');

// 11b) الأجزاء: من الجدول المعياري داخل التطبيق، لا من التخمين
assert(QL.juzStarts.length===30&&QL.juzStarts[1][0]===2&&QL.juzStarts[1][1]===142,'juz boundaries must come from the app rub table');
assert(QL.juzNumberFromChip('جزء ألم')===1&&QL.juzNumberFromChip('جزء ٣')===3&&QL.juzNumberFromChip('سورة الفلق')===0,'juz chip mapping');
const juz1=QL.lettersInJuz(1);
assert(Number.isInteger(juz1)&&juz1>2000,'juz 1 must have a real letter count');
assert(QL.lettersInJuz(30)>0,'juz 30 must have a real letter count');
assert(QL.lettersInJuz(31)===null,'no invented juz');

// 11c) النسب: المنجز + الباقي = ١٠٠ دائمًا
const shareSrc=read('js/features/guardian-portal-share.js');
assert(shareSrc.includes('const remainingPercent=Math.round((100-masteredPercent)*10)/10'),'remaining percent must be derived from the mastered percent');
for(const ayat of [0,1,48,100,3118,6000,6236]){
  const p1=Math.round(ayat/6236*1000)/10;
  const p2=Math.round((100-p1)*10)/10;
  assert(Math.abs(p1+p2-100)<1e-9,`percentages must sum to 100 for ${ayat} ayat`);
}
assert(!read('js/features/guardian-dashboard.js').includes('توجيهات الشيخ'),'session notes must not be labelled as the sheikh guidance field');
assert(read('js/features/guardian-dashboard.js').includes('ملاحظات المحفظ من الحصة'),'notes must carry their real label');

// 12) عرض اللوحة: البلاطات، الأزرار، واختفاء ما أغلقه المحفظ
const host={innerHTML:'',hidden:true,querySelectorAll:()=>[]};
const dctx={console,document:{getElementById:()=>null},Date,Number,String,Math,JSON,Array,Object};
dctx.globalThis=dctx;vm.createContext(dctx);
new vm.Script(dash,{filename:'guardian-dashboard.js'}).runInContext(dctx);
const demo={student:{name:'محمد السيد',guardian:'السيد محمد'},academy:{name:'أكاديمية الإمام'},
  hasanat:{today:{date:'2026-12-12',letters:378,hasanat:3780},total:{letters:123456,hasanat:1234560}},
  assignmentDetail:{date:'2026-12-11',new:{surah:'البقرة',from:6,to:12,label:'سورة البقرة 6–12',letters:300,hasanat:3000},near:{surah:'الفاتحة',from:1,to:7,label:'سورة الفاتحة 1–7',letters:139,hasanat:1390},far:null,juz:['جزء ١'],juzLetters:null,juzHasanat:null},
  report:{lastLesson:{date:'11 ديسمبر 2026',items:[{label:'الحفظ الجديد',text:'البقرة 6–12'}],attendance:'حضر'},notes:'ثبّت الآيات',mistakes:[{label:'سورة البقرة · آية 8',type:'مد',resolved:false}],mastered:{ayat:48,percent:0.8,letters:123456},remaining:{ayat:6188,percent:99.2},series:[{date:'2026-12-09',score:91},{date:'2026-12-11',score:88}]},
  visibility:{finance:true,mistakes:true,notes:true,charts:true}};
assert(dctx.ImamGuardianDashboard.render(host,{data:demo,students:[{student_ref:'a',snapshot:demo}],activeIndex:0})===true,'dashboard must render');
assert(host.innerHTML.includes('٣٬٧٨٠'),'today hasanat must be formatted');
assert(host.innerHTML.includes('١٬٢٣٤٬٥٦٠'),'total hasanat must be formatted');
assert(host.innerHTML.includes('استمع')&&host.innerHTML.includes('احفظ'),'listen/memorize buttons missing from render');
assert(host.innerHTML.includes('سجل الأخطاء')&&host.innerHTML.includes('ثبّت الآيات'),'report sections missing');
const hiddenHost={innerHTML:'',hidden:true,querySelectorAll:()=>[]};
const hiddenDemo={...demo,visibility:{finance:false,mistakes:false,notes:false,charts:false}};
dctx.ImamGuardianDashboard.render(hiddenHost,{data:hiddenDemo,students:[],activeIndex:0});
assert(!hiddenHost.innerHTML.includes('ثبّت الآيات')&&!hiddenHost.innerHTML.includes('سجل الأخطاء'),'closed sections must not render');
assert(!hiddenHost.innerHTML.includes('gpd-charts'),'charts must disappear when the teacher closes them');

// 13) القشرة: الأصول الجديدة
['./js/features/guardian-dashboard.js?v=gp-dashboard1','./guardian-dashboard.css?v=gp-dashboard1','./js/features/quran-letters.js?v=gp-dashboard1','./data/quran-letters.js?v=gp-dashboard1'].forEach(a=>assert(sw.includes(`'${a}'`),`missing from offline shell: ${a}`));
assert(sw.includes("'-guardian-entry1' + '-guest-chooser1' + '-install-app1' + '-apk4' + '-hifz1'"),'cache generation must be bumped for the dashboard');
assert(dashCss.includes('.gpd-bank')&&dashCss.includes('.gpd-amount'),'dashboard styles incomplete');

console.log('PASS gp-entry1: single screen — verse of the hour, guardian login, gold free-practice button, foot links, Hafs font');
console.log('PASS gp-refresh1: guardian/student door first, free practice kept separate, prepayment credit, legacy statements, escaped output, no SQL change');
console.log('PASS gp-dashboard1: welcome, real hasanat from letters × 10, one tile per son, per-amount listen/memorize, report with mistakes and mastery, teacher visibility honoured');
