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
  let timer=0,request=0,controller=null,loadingChapter=0;
  function cancel(){request++;controller?.abort();controller=null;loadingChapter=0;state.busy=false;}

  function readPref(){try{const d=JSON.parse(g.localStorage.getItem(KEY)||'null');return !!(d&&d.on);}catch(_){return false;}}
  function writePref(on){try{g.localStorage.setItem(KEY,JSON.stringify({on:!!on}));}catch(_){}}
  function validAyahs(ch,ayahs){
    const count=g.ImamGuardianTahfeez?.ayahCount?.(ch);
    if(!Number.isInteger(count)||!Array.isArray(ayahs)||ayahs.length!==count)return false;
    return ayahs.every((a,i)=>a.ayah===i+1&&typeof a.text==='string'&&a.text.trim());
  }
  function cached(ch){try{const raw=g.localStorage.getItem(CACHE+ch);if(!raw)return null;const d=JSON.parse(raw);return d?.v===2&&d.chapter===ch&&d.edition===TAFSIR.id&&validAyahs(ch,d.ayahs)?d.ayahs:null;}catch(_){return null;}}
  function store(ch,ayahs){try{g.localStorage.setItem(CACHE+ch,JSON.stringify({v:2,chapter:ch,edition:TAFSIR.id,ayahs}));}catch(_){}}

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
    d.textContent='تعذّر تحميل التفسير الآن. تحقّق من الاتصال. ';
    const retry=doc.createElement('button');retry.type='button';retry.textContent='إعادة المحاولة';retry.addEventListener('click',()=>{state.failed=false;render();});d.appendChild(retry);
    el.appendChild(d);
  }
  function render(){
    clearBoxes();
    if(!state.on||!readerOpen()){cancel();return;}
    const el=$('tahfeezText');if(!el)return;
    const ch=currentChapter();
    // The control may change before the actual Quran text is replaced.
    if(loadingChapter&&loadingChapter!==ch)cancel();
    if(g.ImamGuardianTahfeez?.getState?.()?.textChapter!==ch)return;
    const map=state.map&&state.chapter===ch?state.map:null;
    if(!map){if(state.failed&&state.chapter===ch){showFail();return;}load(ch);return;}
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
    if(state.busy&&loadingChapter===ch)return;
    cancel();
    const have=cached(ch);
    if(have){state.chapter=ch;state.map=new Map(have.map(x=>[x.ayah,x.text]));state.failed=false;render();return;}
    if(g.navigator?.onLine===false){state.chapter=ch;state.map=null;state.failed=true;showFail();return;}
    state.busy=true;loadingChapter=ch;
    const my=request,c=controller=new AbortController();let timeoutId;
    try{
      const loadRemote=(async()=>{
        const res=await fetch(TAFSIR.surah(ch),{cache:'no-store',signal:c.signal});
        if(!res.ok)throw Error('HTTP '+res.status);
        const data=(await res.json())?.data;
        if(Number(data?.number)!==ch||data?.edition?.identifier!==TAFSIR.id||!Array.isArray(data?.ayahs))throw Error('WRONG_SOURCE');
        const ayahs=data.ayahs.map(a=>({ayah:Number(a.numberInSurah),text:typeof a.text==='string'?a.text.trim():''}));
        if(!validAyahs(ch,ayahs))throw Error('INCOMPLETE');
        return ayahs;
      })();
      const timeout=new Promise((_,reject)=>{timeoutId=g.setTimeout(()=>{reject(Error('TIMEOUT'));c.abort();},15000);});
      const ayahs=await Promise.race([loadRemote,timeout]);
      if(my!==request||!state.on||!readerOpen()||currentChapter()!==ch)return;
      store(ch,ayahs);state.chapter=ch;state.map=new Map(ayahs.map(a=>[a.ayah,a.text]));state.failed=false;
    }catch(_){
      if(my!==request||!state.on||!readerOpen()||currentChapter()!==ch)return;
      state.chapter=ch;state.map=null;state.failed=true;
    }finally{g.clearTimeout(timeoutId);if(my===request){state.busy=false;loadingChapter=0;controller=null;}}
    if(my===request)render();
  }
  function schedule(){
    g.clearTimeout(timer);
    timer=g.setTimeout(()=>{if(state.on)render();},160);
  }
  function toggle(){
    state.on=!state.on;writePref(state.on);paintToggle();
    if(!state.on){cancel();clearBoxes();return;}
    state.failed=false;
    render();
  }
  function bind(){
    if(doc.documentElement.dataset.maqraa!=='1')return;
    state.on=readPref();paintToggle();
    $('gcTafsirToggle')?.addEventListener('click',toggle);
    $('tahfeezSurah')?.addEventListener('change',()=>{cancel();state.map=null;state.failed=false;schedule();});
    const text=$('tahfeezText');
    if(text&&g.MutationObserver){
      new g.MutationObserver(records=>{
        // Our own result insertions/removals are not Quran-text changes.
        if(records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>!n.classList?.contains('tafsir-box')&&!n.classList?.contains('tafsir-fail'))))schedule();
      }).observe(text,{childList:true});
    }
    const reader=$('guardianTahfeez');
    if(reader&&g.MutationObserver){
      new g.MutationObserver(()=>schedule()).observe(reader,{attributes:true,attributeFilter:['hidden']});
    }
    g.addEventListener('wlq:memorised-changed',schedule);
    g.addEventListener('online',()=>{state.failed=false;schedule();});
    if(state.on)schedule();
  }
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
  g.ImamMaqraaTafsir={source:TAFSIR.id,label:TAFSIR.label,isOn:()=>state.on,toggle,render};
})(globalThis);
