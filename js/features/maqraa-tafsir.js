'use strict';
/* التفسير الميسر تحت كل آية في المقرأة الحرّة.
   المصدر واحد ومحدَّد في ثابت واحد (TAFSIR) حتى يُستبدل بغيره بلا إعادة كتابة:
   التفسير الميسر — مجمع الملك فهد، من مصحف alquran.cloud.
   عند التعذّر لا نعرض نصًّا مخمَّنًا: سطر واحد يقول السبب ولا شيء غيره. */
(function maqraaTafsir(g){
  const doc=g.document,$=id=>doc.getElementById(id);
  const TAFSIR={
    id:'ar.muyassar',
    label:'التفسير الميسر — مجمع الملك فهد',
    short:'الميسر',
    surah:ch=>`https://api.alquran.cloud/v1/surah/${Number(ch)}/${TAFSIR.id}`
  };
  const KEY='wlq:guest:tafsir:v1';
  const CACHE='wlq:tafsir-cache:v1:';
  const state={on:false,chapter:0,map:null,failed:false,busy:false};
  let timer=0;

  function readPref(){try{const d=JSON.parse(g.localStorage.getItem(KEY)||'null');return !!(d&&d.on);}catch(_){return false;}}
  function writePref(on){try{g.localStorage.setItem(KEY,JSON.stringify({on:!!on}));}catch(_){}}
  function cached(ch){try{const raw=g.localStorage.getItem(CACHE+ch);if(!raw)return null;const d=JSON.parse(raw);return d&&d.ayahs?d.ayahs:null;}catch(_){return null;}}
  function store(ch,ayahs){try{g.localStorage.setItem(CACHE+ch,JSON.stringify({v:1,ayahs}));}catch(_){}}

  function readerOpen(){const r=$('guardianTahfeez');return !!(r&&!r.hidden);}
  function currentChapter(){
    const sel=$('tahfeezSurah');const v=Number(sel?.value);
    if(Number.isInteger(v)&&v>=1&&v<=114)return v;
    return state.chapter||1;
  }
  function paintToggle(){
    const b=$('gcTafsirToggle');
    if(b)b.setAttribute('aria-checked',String(state.on));
  }
  function clearBoxes(){
    doc.querySelectorAll('.tafsir-box,.tafsir-fail').forEach(n=>n.remove());
  }
  function showFail(){
    const el=$('tahfeezText');if(!el||el.querySelector('.tafsir-fail'))return;
    const d=doc.createElement('div');
    d.className='tafsir-fail';
    d.textContent='تعذّر تحميل التفسير الآن — تحقّق من الاتصال، وإن تكرر أطفئ «التفسير تحت الآية» من خيارات.';
    el.appendChild(d);
  }
  function render(){
    clearBoxes();
    if(!state.on||!readerOpen())return;
    const el=$('tahfeezText');if(!el)return;
    const ch=currentChapter();
    const map=state.map&&state.chapter===ch?state.map:null;
    if(!map){load(ch);return;}
    el.querySelectorAll('.tahfeez-ayah').forEach(node=>{
      const a=Number(node.dataset.ayah),text=map.get(a);
      if(!text)return;
      const box=doc.createElement('div');
      box.className='tafsir-box';
      box.dataset.ayah=String(a);
      const b=doc.createElement('b');b.textContent=TAFSIR.short;
      const p=doc.createElement('span');p.textContent=text;
      box.appendChild(b);box.appendChild(p);
      node.insertAdjacentElement('afterend',box);
    });
  }
  async function load(ch){
    if(state.busy)return;
    const have=cached(ch);
    if(have){state.chapter=ch;state.map=new Map(have.map(x=>[Number(x.ayah),x.text]));state.failed=false;render();return;}
    state.busy=true;
    try{
      const res=await fetch(TAFSIR.surah(ch),{cache:'no-store'});
      if(!res.ok)throw Error('HTTP '+res.status);
      const data=await res.json();
      const ayahs=(data?.data?.ayahs||[]).map(a=>({ayah:Number(a.numberInSurah),text:String(a.text||'').trim()})).filter(a=>a.ayah>0&&a.text);
      if(!ayahs.length)throw Error('EMPTY');
      store(ch,ayahs);
      state.chapter=ch;state.map=new Map(ayahs.map(a=>[a.ayah,a.text]));state.failed=false;
    }catch(_){
      state.chapter=ch;state.map=null;state.failed=true;
    }finally{state.busy=false;}
    if(state.failed)showFail();else render();
  }
  function schedule(){
    g.clearTimeout(timer);
    timer=g.setTimeout(()=>{if(state.on)render();},160);
  }
  function toggle(){
    state.on=!state.on;writePref(state.on);paintToggle();
    if(!state.on){clearBoxes();return;}
    render();
  }
  function bind(){
    if(doc.documentElement.dataset.maqraa!=='1')return;
    state.on=readPref();paintToggle();
    $('gcTafsirToggle')?.addEventListener('click',toggle);
    $('tahfeezSurah')?.addEventListener('change',()=>{state.map=null;schedule();});
    const text=$('tahfeezText');
    if(text&&g.MutationObserver){
      new g.MutationObserver(()=>schedule()).observe(text,{childList:true});
    }
    const reader=$('guardianTahfeez');
    if(reader&&g.MutationObserver){
      new g.MutationObserver(()=>schedule()).observe(reader,{attributes:true,attributeFilter:['hidden']});
    }
    g.addEventListener('wlq:memorised-changed',schedule);
    if(state.on)schedule();
  }
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
  g.ImamMaqraaTafsir={source:TAFSIR.id,label:TAFSIR.label,isOn:()=>state.on,toggle,render};
})(globalThis);
