/* فحص: ربط صفوف التسوية بـ student id لا بالترتيب ولا بالاسم. */
/* إثبات أن الربط بالـ id: نبعثر ترتيب صفوف الأجر ونحط أسماء غلط، والاسم لازم ييجي من State بالـ id. */
const fs=require('fs'),vm=require('vm');
const mod=fs.readFileSync('js/features/finance-reconciliation.js','utf8');
const students=[{id:'s1',name:'عبد الرحمن محمود'},{id:'s4',name:'نور الهدى'},{id:'s6',name:'مريم عبد الله'}];
const earnings={month:'2026-12',rows:[
  {id:'s6',name:'اسم غلط تمامًا',lessons:3,rate:8000,earned:24000,trialLessons:2,trialEarned:16000,missingRate:false},
  {id:'s1',name:'اسم غلط ٢',lessons:16,rate:10000,earned:160000,trialLessons:0,trialEarned:0,missingRate:false},
  {id:'s4',name:'اسم غلط ٣',lessons:3,rate:12000,earned:36000,trialLessons:0,trialEarned:0,missingRate:false}],
  net:220000,trialTotal:16000,bonuses:0,deductions:0};
const fin={s1:{dueCents:160000,paidCents:160000,balanceCents:0,prepaidCents:0,rateCents:10000},
           s4:{dueCents:36000,paidCents:36000,balanceCents:0,prepaidCents:0,rateCents:12000},
           s6:{dueCents:40000,paidCents:40000,balanceCents:0,prepaidCents:40000,rateCents:8000}};
const node={innerHTML:'',hidden:true};
const sandbox={console,document:{getElementById:id=>(id==='frBody'||id==='financeReconciliationDialog'?node:null),createElement:()=>({id:'',className:'',dir:'',hidden:true,innerHTML:'',addEventListener(){},append(){}}),body:{append(){},classList:{add(){},remove(){}}}},Date,Number,String,Math,JSON,setTimeout,clearTimeout};
sandbox.globalThis=sandbox;
sandbox.ImamApp={State:{students},TeacherEarnings:{statement:()=>earnings},StudentFinance:{statement:(id)=>fin[id]||null}};
vm.createContext(sandbox);
new vm.Script(mod,{filename:'finance-reconciliation.js'}).runInContext(sandbox);
const data=sandbox.ImamApp.FinanceReconciliation.rows('2026-12');
for(const r of data.rows)console.log(r.id,'|',r.name,'| lessons',r.lessons,'| pay',r.teacherPay,'| billed',r.billed,'| prepaid',r.prepaid,'| trial',r.trialLessons);
const byId=Object.fromEntries(data.rows.map(r=>[r.id,r]));
const ok = byId.s6.name==='مريم عبد الله' && byId.s6.trialLessons===2 && byId.s6.teacherPay===24000
        && byId.s4.name==='نور الهدى' && byId.s4.trialLessons===0 && byId.s4.teacherPay===36000
        && byId.s1.teacherPay===160000 && data.checks.ok===true;
console.log('ID_LINKING_OK=',ok,'checks=',JSON.stringify(data.checks),'totals=',JSON.stringify(data.totals));
