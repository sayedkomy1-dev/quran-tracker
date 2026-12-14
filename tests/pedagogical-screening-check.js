'use strict';
/* الفرز التربوي: تحقق من الحساب والمسارات وحكم المحفظ. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'..','js','features','pedagogical-screening.js'),'utf8');
const sandbox={console,setInterval:()=>0,setTimeout:()=>0,document:{readyState:'complete',documentElement:{dataset:{}},addEventListener(){},getElementById(){return null;},querySelectorAll(){return[];},createElement(){return{style:{},setAttribute(){},appendChild(){},addEventListener(){}};},head:{appendChild(){}}},globalThis:null};
sandbox.globalThis=sandbox; sandbox.window=sandbox;
vm.createContext(sandbox); vm.runInContext(src,sandbox);
const S=sandbox.ImamPedagogicalScreening;
let fails=0;
function ok(name,cond,extra){ if(cond){console.log('ok   '+name);} else {fails++;console.log('FAIL '+name+(extra?'  '+JSON.stringify(extra):''));} }

const allAuditory={q1_modality:'q1_auditory',q2_pronunciation:'q2_clear',q3_attention:'q3_focused',q4_memory:'q4_solid',q5_reading:'q5_fluent',q6_confidence:'q6_confident',q7_tajweed:'q7_echo'};
let r=S.evaluate(allAuditory);
ok('audio learner, balanced, talaqqin',r.learningStyle==='سمعي'&&r.primaryChallengeKey==='balanced'&&r.suggestedTrack==='تلقين سمعي',r);

const makharij={...allAuditory,q2_pronunciation:'q2_severe'};
r=S.evaluate(makharij);
ok('severe makharij flagged with weight 4',r.flags.some(f=>f.key==='pronunciation_makharij'&&f.weight===4),r.flags);

const reading={...allAuditory,q5_reading:'q5_letters'};
r=S.evaluate(reading);
ok('weak foundation -> تأسيس قرائي',r.suggestedTrack==='تأسيس قرائي'&&r.primaryChallengeKey==='weak_reading_foundation',r);

const attention={...allAuditory,q3_attention:'q3_hyper',q4_memory:'q4_forgets'};
r=S.evaluate(attention);
ok('attention or slow -> جرعات صغيرة',r.suggestedTrack==='تحفيظ بجرعات صغيرة',r);

const visual={...allAuditory,q1_modality:'q1_visual',q7_tajweed:'q7_color'};
r=S.evaluate(visual);
ok('visual learner',r.learningStyle==='بصري',r);

const partial={q1_modality:'q1_kinesthetic'};
r=S.evaluate(partial);
ok('partial answers do not crash',!!r.suggestedTrack&&r.learningStyle==='حركي',r);

const empty=S.evaluate({});
ok('empty answers -> defaults',empty.learningStyle==='سمعي'&&empty.suggestedTrack==='تلقين سمعي'&&empty.primaryChallengeKey==='balanced',empty);

process.exit(fails?1:0);
