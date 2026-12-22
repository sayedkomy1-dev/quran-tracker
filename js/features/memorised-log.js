'use strict';
/* سجل المحفوظ: كل ما ماركه المستخدم «حفظته» على هذا الجهاز.
   لا حساب ولا شبكة: القائمة في localStorage، والعدّاد يُحسب منها لا يُخزَّن. */
(function memorisedLog(g){
  const KEY='wlq:guest:memorised:v1';
  let draft=null;            // آخر قائمة فشل حفظها على الجهاز — بتعرض للمستخدم كـ«مش متحفظة»
  function clean(raw){
    const out=[];
    (Array.isArray(raw?.ayahs)?raw.ayahs:[]).forEach(x=>{
      const chapter=Number(x?.chapter),ayah=Number(x?.ayah);
      if(!Number.isInteger(chapter)||!Number.isInteger(ayah))return;
      if(chapter<1||chapter>114||ayah<1)return;
      out.push({chapter,ayah,at:Number(x?.at)||0});
    });
    return out;
  }
  function read(){
    let raw=null;
    try{raw=JSON.parse(g.localStorage.getItem(KEY)||'null');}catch(_){raw=null;}
    const stored=clean(raw);
    const ayahs=draft?draft.slice():stored;
    return{v:1,ayahs,updatedAt:Number(raw?.updatedAt)||0,dirty:!!draft};
  }
  function write(list){
    const ayahs=clean({ayahs:list});
    let ok=true,reason='';
    try{
      g.localStorage.setItem(KEY,JSON.stringify({v:1,ayahs,updatedAt:Date.now()}));
    }catch(e){
      ok=false;reason=(e&&(e.name||e.message))||'storage';
    }
    draft=ok?null:ayahs;
    try{
      g.dispatchEvent(new CustomEvent(ok?'wlq:memorised-changed':'wlq:memorised-failed',
        {detail:{count:ayahs.length,ok,reason,dirty:!ok}}));
    }catch(_){}
    return {ok,count:ayahs.length,reason,dirty:!ok};
  }
  function isDirty(){return !!draft;}
  function flush(){
    if(!draft)return {ok:true,count:read().ayahs.length};
    return write(draft);
  }
  function has(chapter,ayah){
    const c=Number(chapter),a=Number(ayah);
    return read().ayahs.some(x=>x.chapter===c&&x.ayah===a);
  }
  function add(chapter,ayah){
    const c=Number(chapter),a=Number(ayah);
    if(!Number.isInteger(c)||!Number.isInteger(a)||c<1||c>114||a<1)return false;
    const list=read().ayahs;
    if(list.some(x=>x.chapter===c&&x.ayah===a))return false;
    list.push({chapter:c,ayah:a,at:Date.now()});
    list.sort((x,y)=>x.chapter-y.chapter||x.ayah-y.ayah);
    return write(list).ok;
  }
  function remove(chapter,ayah){
    const c=Number(chapter),a=Number(ayah);
    const list=read().ayahs.filter(x=>!(x.chapter===c&&x.ayah===a));
    write(list);return list.length;
  }
  function ayahCount(){return read().ayahs.length;}
  function surahCount(){return new Set(read().ayahs.map(x=>x.chapter)).size;}
  function ayahsOf(chapter){
    const c=Number(chapter);
    return read().ayahs.filter(x=>x.chapter===c).map(x=>x.ayah).sort((a,b)=>a-b);
  }
  function clear(){write([]);}
  g.MaqraaMemorised={read,has,add,remove,ayahCount,surahCount,ayahsOf,clear,isDirty,flush,key:KEY};
})(globalThis);
