'use strict';
/* RC31 — بطاقتا مراجعة الأحزاب ومراجعة الأرباع.
   Additive: تقرأ نفس بنية المراجعة القائمة (QuranStructure + RecitationCarry) ولا تغيّر أي زر قائم. */
(function(g){
  const $=id=>g.document?.getElementById?.(id)||null;
  const juzNames=()=>(typeof JZ!=='undefined'&&Array.isArray(JZ))?JZ:[];
  const carry=()=>g.ImamApp?.RecitationCarry;
  const ord=['الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن'];
  function fillJuz(sel){
    if(!sel||sel.dataset.rkReady==='1')return;
    const names=juzNames();if(!names.length)return;
    const doc=g.document,frag=doc.createDocumentFragment();
    names.forEach((name,i)=>{const o=doc.createElement('option');o.value=String(i+1);o.textContent=name;frag.appendChild(o);});
    sel.replaceChildren(frag);sel.dataset.rkReady='1';
  }
  function fillHizb(){
    const sel=$('hizb-h');if(!sel||sel.dataset.rkReady==='1')return;
    const doc=g.document,frag=doc.createDocumentFragment();
    [[1,'الحزب الأول'],[2,'الحزب الثاني']].forEach(([v,t])=>{const o=doc.createElement('option');o.value=String(v);o.textContent=t;frag.appendChild(o);});
    sel.replaceChildren(frag);sel.dataset.rkReady='1';
  }
  function fillRub(){
    const sel=$('rub-q');if(!sel||sel.dataset.rkReady==='1')return;
    const doc=g.document,frag=doc.createDocumentFragment();
    ord.forEach((t,i)=>{const o=doc.createElement('option');o.value=String(i+1);o.textContent=`الربع ${t} ${i+1}/8`;frag.appendChild(o);});
    sel.replaceChildren(frag);sel.dataset.rkReady='1';
  }
  function selection(kind){
    const names=juzNames();
    if(kind==='hizb'){
      const juz=Number($('hizb-j')?.value||0),hizb=Number($('hizb-h')?.value||0);
      if(!juz||!hizb)return null;
      return {juz,hizb,quarters:hizb===1?[1,2,3,4]:[5,6,7,8],label:`الحزب ${hizb===1?'الأول':'الثاني'} من ${names[juz-1]||''}`};
    }
    const juz=Number($('rub-j')?.value||0),quarter=Number($('rub-q')?.value||0);
    if(!juz||!quarter)return null;
    return {juz,quarter,quarters:[quarter],label:`الربع ${ord[quarter-1]||quarter} (${quarter}/8) من ${names[juz-1]||''}`};
  }
  function add(kind){
    const pick=selection(kind);
    if(!pick){g.toast?.('اختر الجزء ثم الحزب أو الربع أولًا','info');return;}
    const chip=carry()?.quarterChip,names=juzNames(),juzName=names[pick.juz-1];
    if(typeof juzChips==='undefined'||!Array.isArray(juzChips)||!juzName){g.toast?.('تعذر الوصول إلى قائمة المراجعة','error');return;}
    let added=0;
    for(const q of pick.quarters){
      const text=typeof chip==='function'?chip(juzName,q):'';
      if(text&&!juzChips.includes(text)){juzChips.push(text);added++;}
    }
    // The review list only reaches the saved session when the الأجزاء section is on,
    // so adding from here switches that section on without opening its panel.
    try{if(typeof secOn!=='undefined'&&secOn&&!secOn.juz){secOn.juz=true;if(typeof updateTogs==='function')updateTogs();}}catch(_){}
    try{if(typeof renderJuzChips==='function')renderJuzChips();}catch(_){}
    try{g.scheduleDraftSave?.();}catch(_){}
    if(!added){g.toast?.('هذا المقدار مضاف بالفعل إلى قائمة المراجعة','info');return;}
    g.toast?.(`تمت إضافة ${pick.label} إلى قائمة المراجعة`,'success');
  }
  function openText(kind){
    const pick=selection(kind);
    if(!pick){g.toast?.('اختر الجزء ثم الحزب أو الربع أولًا','info');return;}
    if(kind==='hizb'&&typeof g.openQuarterSpan==='function')return g.openQuarterSpan(pick.juz,pick.quarters[0],pick.quarters[3]);
    if(kind==='rub'&&typeof g.v1181OpenQuarterText==='function')return g.v1181OpenQuarterText(pick.juz,pick.quarters[0]);
    g.toast?.('تعذر فتح النص الآن','error');
  }
  function init(){fillJuz($('hizb-j'));fillHizb();fillJuz($('rub-j'));fillRub();}
  g.reviewKindAdd=add;
  g.reviewKindOpenText=openText;
  g.ImamReviewKinds={add,openText,selection};
  init();
  if(g.document?.readyState==='loading')g.document.addEventListener('DOMContentLoaded',init,{once:true});
  g.addEventListener?.('load',init);
})(globalThis);
