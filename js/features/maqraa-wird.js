'use strict';
/* الورد اليومي في مقرأة الإمام: يختار له مقدارًا يوميًا من آيات سورة،
   ويعدّ معه ما سمعه، ويحفظ السلسلة (كم يومًا متتاليًا) على هذا الجهاز وحده.
   لا حساب ولا شبكة. التذكير عندما يكون التطبيق مغلقًا ليس هنا: يحتاج عامل الخدمة أو نسخة 1.1. */
(function maqraaWird(g){
  const doc=g.document,$=id=>doc.getElementById(id);
  const KEY='wlq:guest:wird:v1';
  const DIGITS='٠١٢٣٤٥٦٧٨٩';
  const ar=n=>String(n).replace(/\d/g,d=>DIGITS[Number(d)]);
  const pad=n=>String(n).padStart(2,'0');
  const dayKey=(d=new Date())=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const SURAS=()=>g.ImamGuardianTahfeez?.ayahCount?Array.from({length:114},(_,i)=>i+1):[];
  const surahName=n=>{const list=g.ImamGuestChooser?.surahName;try{return list?list(Number(n)):'';}catch(_){return'';}};
  const ayahCount=n=>{try{return Number(g.ImamGuardianTahfeez?.ayahCount?.(Number(n)))||7;}catch(_){return 7;}};

  function read(){
    let raw=null;try{raw=JSON.parse(g.localStorage.getItem(KEY)||'null');}catch(_){raw=null;}
    if(!raw||typeof raw!=='object'||!raw.start)return null;
    const chapter=Math.max(1,Math.min(114,Number(raw.start.chapter)||1));
    const from=Math.max(1,Number(raw.start.from)||1);
    const perDay=Math.max(1,Math.min(20,Number(raw.perDay)||3));
    const days=(raw.days&&typeof raw.days==='object')?raw.days:{};
    return{chapter,from,perDay,days};
  }
  function write(w){
    if(!w){try{g.localStorage.removeItem(KEY);}catch(_){}}
    else{try{g.localStorage.setItem(KEY,JSON.stringify({v:1,start:{chapter:w.chapter,from:w.from},perDay:w.perDay,days:w.days,updatedAt:Date.now()}));}catch(_){}}
    try{g.dispatchEvent(new CustomEvent('wlq:wird-changed'));}catch(_){}
  }
  /* المقدار اليومي: من الآية الحالية بعدد أيام مضت، حتى يختم السورة ثم يعود إلى أولها. */
  /* الورد لا يقلّ عند نهاية السورة: يكمّل من السورة التالية، ويبقى عدده perDay. */
  function portion(w){
    const perDay=Math.max(1,Number(w.perDay)||1);
    let c=Math.max(1,Math.min(114,Number(w.chapter)||1));
    let f=Math.max(1,Math.min(ayahCount(c),Number(w.from)||1));
    const parts=[];
    let left=perDay,guard=0;
    while(left>0&&guard++<200){
      const max=ayahCount(c);
      const take=Math.min(left,max-f+1);
      if(take<=0)break;
      parts.push({chapter:c,from:f,to:f+take-1});
      left-=take;f+=take;
      if(f>max){c=c>=114?1:c+1;f=1;}
    }
    const first=parts[0]||{chapter:c,from:f,to:f},last=parts[parts.length-1]||first;
    return{chapter:first.chapter,from:first.from,to:last.to,count:perDay,parts,atEnd:last.to>=ayahCount(last.chapter)};
  }
  function today(w){const d=w.days[dayKey()];return{target:w.perDay,done:Math.max(0,Number(d?.done)||0),complete:!!d?.complete};}
  function streak(w){
    let n=0;const d=new Date();
    if(!w.days[dayKey(d)]?.complete)d.setDate(d.getDate()-1);
    for(;;){const k=dayKey(d);if(!w.days[k]?.complete)break;n++;d.setDate(d.getDate()-1);if(n>400)break;}
    return n;
  }
  function missedYesterday(w){
    const today=dayKey();
    const earlier=Object.keys(w.days||{}).filter(k=>k<today);
    if(!earlier.length)return false;          // أول يوم له: لا شيء فاته بعد
    const d=new Date();d.setDate(d.getDate()-1);
    const y=w.days[dayKey(d)];
    return !(y&&y.complete);
  }
  function tick(n=1){
    const w=read();if(!w)return null;
    const k=dayKey();const row=w.days[k]||{done:0,complete:false};
    row.done=Math.min(w.perDay,Math.max(0,(Number(row.done)||0)+n));
    if(row.done>=w.perDay)row.complete=true;
    w.days[k]=row;write(w);paint();
    return row;
  }
  /* إتمام ورد اليوم: غدًا يبدأ من الآية التالية، ولو خلصت السورة ينتقل للسورة التالية من الآية ١.
     done يُسجَّل بعدد ما قُرئ فعلًا (طول الورد الفعلي). */
  function completeToday(){
    const w=read();if(!w)return;
    const p=portion(w);
    const k=dayKey();
    w.days[k]={done:p.count,complete:true};
    const last=p.parts[p.parts.length-1];
    const max=ayahCount(last.chapter);
    if(last.to>=max){w.chapter=last.chapter>=114?1:last.chapter+1;w.from=1;}
    else{w.chapter=last.chapter;w.from=last.to+1;}
    write(w);paint();
  }
  function set(chapter,from,perDay){
    const w={chapter:Math.max(1,Math.min(114,Number(chapter)||1)),from:Math.max(1,Number(from)||1),perDay:Math.max(1,Math.min(20,Number(perDay)||3)),days:read()?.days||{}};
    write(w);paint();return w;
  }
  function clear(){write(null);paint();}

  /* ── العرض ── */
  function paint(){
    const strip=$('gcWird'),w=read();
    if(strip){
      if(!w){strip.hidden=true;}
      else{
        strip.hidden=false;
        const p=portion(w),t=today(w),s=streak(w);
        const name=surahName(w.chapter)||('سورة '+ar(w.chapter));
        const line=$('gcWirdText');
        if(line)line.textContent=`سورة ${name} — الآيات ${ar(p.from)}–${ar(p.to)}`;
        const sub=$('gcWirdSub');
        if(sub)sub.textContent=t.complete?`تم ورد اليوم ✓ · ${ar(s)} ${s===1?'يوم':'أيام'} متتالية`:`${ar(t.done)} من ${ar(t.target)}${missedYesterday(w)?' · فاتك ورد أمس':''}`;
        strip.classList.toggle('done',t.complete);
        const btn=$('gcWirdTick');
        if(btn){btn.textContent=t.complete?'تم ✓':'سمعت آية ✓';btn.disabled=t.complete;}
      }
    }
    const sheet=$('gcSheetWird');
    if(sheet&&!sheet.classList.contains('open')){
      const cur=read();
      if($('gcWirdSurah')&&cur)$('gcWirdSurah').value=String(cur.chapter);
      if($('gcWirdFrom')&&cur)$('gcWirdFrom').value=String(cur.from);
      if($('gcWirdPerDay')&&cur)$('gcWirdPerDay').value=String(cur.perDay);
      const st=$('gcWirdStreak');
      if(st)st.textContent=cur?`سلسلتك: ${ar(streak(cur))} يومًا متتاليًا`:'لم تحدد وردًا بعد';
    }
  }
  function fillSurahs(){
    const sel=$('gcWirdSurah');if(!sel||sel.dataset.filled==='1')return;
    const names=[];for(let i=1;i<=114;i++)names.push(`<option value="${i}">${i}. سورة ${surahName(i)||i}</option>`);
    sel.innerHTML=names.join('');sel.dataset.filled='1';
  }
  function openSheet(){
    const s=$('gcSheetWird');if(!s)return;
    fillSurahs();const w=read();
    if(w){$('gcWirdSurah').value=String(w.chapter);$('gcWirdFrom').value=String(w.from);$('gcWirdPerDay').value=String(w.perDay);}
    s.classList.add('open');s.setAttribute('aria-hidden','false');paint();
  }
  function closeSheet(){const s=$('gcSheetWird');if(s){s.classList.remove('open');s.setAttribute('aria-hidden','true');}}
  function openWirdInReader(){
    const w=read();if(!w)return;
    const p=portion(w),name=surahName(w.chapter);
    try{g.ImamGuardianTahfeez?.openCorrectionRange?.({surah:name,from:p.from,to:p.to,startAyah:p.from,practiceMode:'listen'});}catch(_){}
    g.setTimeout(()=>{try{g.tahfeezPlayPause?.();}catch(_){}},350);
  }
  function bind(){
    if(doc.documentElement.dataset.maqraa!=='1')return;
    $('gcWirdTick')?.addEventListener('click',()=>{const r=tick(1);if(r&&r.complete)completeToday();paint();});
    $('gcWirdOpen')?.addEventListener('click',openWirdInReader);
    $('gcWirdSetup')?.addEventListener('click',openSheet);
    $('gcWirdSave')?.addEventListener('click',()=>{
      const ch=Number($('gcWirdSurah')?.value)||1,fr=Math.max(1,Number($('gcWirdFrom')?.value)||1),pd=Math.max(1,Number($('gcWirdPerDay')?.value)||3);
      set(ch,Math.min(fr,ayahCount(ch)),pd);closeSheet();paint();
    });
    $('gcWirdClear')?.addEventListener('click',()=>{clear();closeSheet();});
    doc.querySelectorAll('[data-gc-wird-close]').forEach(b=>b.addEventListener('click',closeSheet));
    g.addEventListener('wlq:wird-changed',paint);
  }
  function boot(){bind();paint();g.setInterval(paint,60000);}
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
  g.MaqraaWird={read,set,clear,tick,completeToday,streak,today,portion,paint,openSheet,key:KEY};
})(globalThis);
