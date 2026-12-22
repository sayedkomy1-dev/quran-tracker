'use strict';
/* مشاركة صفحة من المصحف كصورة: يرسم ما يراه الآن (السورة والآيات في المقدار)
   على صورة واحدة، ويعرضها أولًا حتى يراها قبل أن يشاركها، ثم يشاركها أو يحفظها.
   لا خدمة خارجية ولا رفع: كل شيء على الجهاز. */
(function maqraaShareImage(g){
  const doc=g.document,$=id=>doc.getElementById(id);
  const DIGITS='٠١٢٣٤٥٦٧٨٩';
  const ar=n=>String(n).replace(/\d/g,d=>DIGITS[Number(d)]);
  const W=1080,H=1350,PAD=64;
  let blob=null,name='';
  let extraBlobs=[],names=[];

  function readerText(){
    const el=$('tahfeezText');if(!el)return null;
    const nodes=[...el.querySelectorAll('.tahfeez-ayah')];
    if(!nodes.length)return null;
    const ayahs=nodes.map(n=>{
      const a=Number(n.dataset.ayah)||0;
      const span=n.querySelector('span');
      const text=(span?span.textContent:n.textContent||'').trim();
      return {ayah:a,text};
    }).filter(x=>x.text);
    if(!ayahs.length)return null;
    return {ayahs,surah:($('tahfeezSurahLabel')?.textContent||'').trim()};
  }
  function fontStack(){
    try{const n=doc.querySelector('.tahfeez-ayah');const f=n?getComputedStyle(n).fontFamily:'';if(f)return f;}catch(_){}
    return 'system-ui, "Segoe UI", Tahoma, sans-serif';
  }
  function wrap(ctx,text,maxW){
    const words=String(text).split(/\s+/).filter(Boolean);
    const lines=[];let line='';
    words.forEach(w=>{
      const t=line?line+' '+w:w;
      if(ctx.measureText(t).width>maxW&&line){lines.push(line);line=w;}else line=t;
    });
    if(line)lines.push(line);
    return lines;
  }
  /* ── القياس أولًا: كل الآيات تدخل، وإلا نقسّم ─────────────────────
     ممنوع صورة تنتهي جوّه آية. لو ما دخلتش كلها حتى بأصغر خط، تُقسَّم
     على صفحتين (أو أربع) وكل صفحة تُقاس وحدها. */
  function measure(ctx,ayahs,size,opt){
    ctx.font=`400 ${size}px ${opt.fam}`;
    const lineH=Math.round(size*2.05);
    let y=opt.bodyTop;const rows=[];let drawn=0;
    for(const a of ayahs){
      const text=`${a.text} \uFDFB${ar(a.ayah)}\uFDFC`.replace('\uFDFB','﴿').replace('\uFDFC','﴾');
      const lines=wrap(ctx,text,opt.maxW);
      if(lines.length)drawn++;
      for(const ln of lines){rows.push({ln,y});y+=lineH;}
      y+=Math.round(size*0.35);
      if(y>opt.bodyBottom)return {rows,lineH,size,drawn,fits:false};
    }
    return {rows,lineH,size,drawn,fits:y<=opt.bodyBottom};
  }
  function bestLayout(ctx,ayahs,opt){
    for(let size=44;size>=26;size-=2){
      const l=measure(ctx,ayahs,size,opt);
      if(l.fits)return l;
    }
    return null;
  }
  function halve(list){
    const mid=Math.ceil(list.length/2);
    return [list.slice(0,mid),list.slice(mid)].filter(a=>a.length);
  }
  function header(ctx,data,index,count,fam){
    ctx.fillStyle='#fffdf7';ctx.fillRect(0,0,W,H);
    ctx.strokeStyle='#cfe2d4';ctx.lineWidth=6;ctx.strokeRect(18,18,W-36,H-36);
    ctx.textAlign='center';ctx.textBaseline='top';
    ctx.fillStyle='#1d6c49';ctx.font=`700 46px ${fam}`;
    ctx.fillText(data.surah||'',W/2,PAD+6);
    ctx.fillStyle='#8a9a90';ctx.font=`700 26px ${fam}`;
    ctx.fillText(count>1?`مقرأة الإمام · صورة ${ar(index+1)} من ${ar(count)}`:'مقرأة الإمام لتحفيظ القرآن الكريم',W/2,PAD+66);
    ctx.strokeStyle='#dbe7df';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(PAD*2,PAD+112);ctx.lineTo(W-PAD*2,PAD+112);ctx.stroke();
  }
  function build(){
    const data=readerText();
    if(!data)return Promise.reject(Error('NOTHING_TO_SHARE'));
    const fam=fontStack();
    const opt={fam,maxW:W-PAD*2,bodyTop:PAD+150,bodyBottom:H-120};
    const probe=doc.createElement('canvas').getContext('2d');
    let pages=[data.ayahs];
    if(!bestLayout(probe,pages[0],opt)){
      pages=halve(data.ayahs);
      if(pages.some(p=>!bestLayout(probe,p,opt)))pages=pages.flatMap(p=>halve(p));
      if(pages.some(p=>!bestLayout(probe,p,opt)))pages=pages.flatMap(p=>halve(p));
    }
    const blobs=[];
    let drawnTotal=0;
    const make=i=>{
      const canvas=doc.createElement('canvas');
      canvas.width=W;canvas.height=H;
      const ctx=canvas.getContext('2d');
      header(ctx,data,i,pages.length,fam);
      const layout=bestLayout(ctx,pages[i],opt);
      if(!layout)return Promise.reject(Error('NO_ROOM'));
      ctx.fillStyle='#1c3326';
      ctx.font=`400 ${layout.size}px ${fam}`;
      ctx.direction='rtl';
      layout.rows.forEach(r=>ctx.fillText(r.ln,W/2,r.y));
      ctx.direction='ltr';
      ctx.fillStyle='#8a9a90';ctx.font=`700 24px ${fam}`;
      ctx.fillText('welivequran.online',W/2,H-78);
      drawnTotal+=layout.drawn;
      return new Promise((resolve,reject)=>{
        canvas.toBlob(b=>b?resolve(b):reject(Error('CANVAS_EMPTY')),'image/png');
      });
    };
    const base=`maqraa-${(data.surah||'page').replace(/\s+/g,'-')}`;
    return (async()=>{
      for(let i=0;i<pages.length;i++)blobs.push(await make(i));
      blob=blobs[0];extraBlobs=blobs.slice(1);
      names=blobs.map((_,i)=>pages.length>1?`${base}-${i+1}.png`:`${base}.png`);
      name=names[0];
      return {blob,blobs,extraBlobs,names,data,drawn:drawnTotal,pages:pages.length};
    })();
  }
  function showPreview(){
    const img=$('gcShareImg'),sheet=$('gcSheetShare');
    if(!img||!sheet)return;
    img.removeAttribute('src');
    sheet.classList.add('open');sheet.setAttribute('aria-hidden','false');
    const note=$('gcShareNote');
    if(note)note.textContent='جارٍ تجهيز الصورة…';
    build().then(({blob:b,data,drawn,pages})=>{
      img.src=URL.createObjectURL(b);
      const n=drawn||data.ayahs.length, word=n===1?'آية':(n===2?'آيتان':(n<=10?'آيات':'آية'));
      const split=pages>1?` — مقسّمة على ${ar(pages)} صور كاملة`:'';
      if(note)note.textContent=`${data.surah} · ${ar(n)} ${word}${split}`;
    }).catch(()=>{
      if(note)note.textContent='تعذّر تجهيز الصورة — افتح القارئ على آيات ظاهرة ثم أعد المحاولة.';
      img.removeAttribute('src');
    });
  }
  function closePreview(){const s=$('gcSheetShare');if(!s)return;s.classList.remove('open');s.setAttribute('aria-hidden','true');}
  async function share(){
    if(!blob){showPreview();return;}
    try{
      const all=[blob,...extraBlobs];
      const files=all.map((b,i)=>new File([b],names[i]||name,{type:'image/png'}));
      if(g.navigator?.canShare?.({files})&&g.navigator?.share){
        await g.navigator.share({files,title:'مقرأة الإمام'});
        return;
      }
      save();
    }catch(_){save();}
  }
  function save(){
    if(!blob)return;
    [blob,...extraBlobs].forEach((b,i)=>{
      const a=doc.createElement('a');
      a.href=URL.createObjectURL(b);a.download=names[i]||name;doc.body.appendChild(a);a.click();
      g.setTimeout(()=>{try{URL.revokeObjectURL(a.href);a.remove();}catch(_){}} ,1500);
    });
  }
  function bind(){
    if(doc.documentElement.dataset.maqraa!=='1')return;
    /* القارئ شاشة كاملة بطبقة ١٠٠٠٠، فالورقة تحتاج أن تعلوها وإلا فُتحت خلفه. */
    const sheet=$('gcSheetShare');
    if(sheet)sheet.style.zIndex='10050';
    $('tahfeezShareImage')?.addEventListener('click',showPreview);
    $('gcShareDo')?.addEventListener('click',share);
    $('gcShareSave')?.addEventListener('click',save);
    doc.querySelectorAll('[data-gc-share-close]').forEach(b=>b.addEventListener('click',closePreview));
  }
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
  g.ImamShareImage={preview:showPreview,share,save,build};
})(globalThis);
