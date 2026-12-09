'use strict';
/* Imam Academy v11.2.0 Stage 4 — assignment audio export/share utility.
   Builds one MP3 from EveryAyah verse-by-verse files without transcoding. */
(function quranAudioExport(g){
  const RECITERS=Object.freeze(Object.fromEntries((g.ImamQuranReciters?.list||[]).map(x=>[x.id,{folder:x.folder,label:x.label}]).concat(g.ImamQuranReciters?.list?.length?[]:[
    ['mishary',{folder:'Alafasy_128kbps',label:'الشيخ مشاري راشد العفاسي'}],['husary',{folder:'Husary_128kbps',label:'الشيخ محمود خليل الحصري — مرتل'}],['husaryTeacher',{folder:'Husary_Muallim_128kbps',label:'الشيخ محمود خليل الحصري — معلم'}],['minshawy',{folder:'Minshawy_Murattal_128kbps',label:'الشيخ محمد صديق المنشاوي — مرتل'}],['minshawyTeacher',{folder:'Minshawy_Teacher_128kbps',label:'الشيخ محمد صديق المنشاوي — معلم'}],['muaiqly',{folder:'MaherAlMuaiqly128kbps',label:'الشيخ ماهر المعيقلي'}]
 ])));
  const MAX_AYAHS=286,MAX_BYTES=48*1024*1024;
  function audioUrl(folder,chapter,ayah){return `https://everyayah.com/data/${encodeURIComponent(folder)}/${String(chapter).padStart(3,'0')}${String(ayah).padStart(3,'0')}.mp3`;}
  function safeName(v){return String(v||'تكليف').replace(/[\\/:*?"<>|]/g,'-').replace(/\s+/g,' ').trim().slice(0,80);}
  // A passage is either one surah range or several surah ranges joined in order
  // (a hizb or a rub' can cross a surah boundary). Segment order is preserved exactly.
  function normalizeSegments(input){
    const list=Array.isArray(input?.segments)?input.segments:[];
    const out=[];
    if(list.length){
      for(const seg of list){
        const chapter=Number(seg?.chapter),from=Number(seg?.from),to=Number(seg?.to);
        if(!Number.isInteger(chapter)||chapter<1||chapter>114)return null;
        if(!Number.isInteger(from)||!Number.isInteger(to)||from<1||to<from)return null;
        out.push({chapter,from,to});
      }
      return out.length?out:null;
    }
    const chapter=Number(input?.chapter),from=Number(input?.from),to=Number(input?.to);
    if(!Number.isInteger(chapter)||chapter<1||chapter>114)return null;
    if(!Number.isInteger(from)||!Number.isInteger(to)||from<1||to<from)return null;
    return [{chapter,from,to}];
  }
  async function buildFile(input,onProgress){
    const lib=g.ImamOfflineAudio;if(!lib)throw new Error('AUDIO_STORAGE_UNAVAILABLE');
    const reciter=RECITERS[input?.reciter]?input.reciter:'mishary';
    const segments=normalizeSegments(input);if(!segments)throw new Error('AUDIO_INVALID_VERSE');
    let count=0;for(const seg of segments)count+=seg.to-seg.from+1;
    if(count>MAX_AYAHS)throw new Error('AUDIO_RANGE_TOO_LARGE');
    if(segments.length===1){try{lib.key(reciter,segments[0].chapter,segments[0].from);lib.key(reciter,segments[0].chapter,segments[0].to);}catch(_){}}
    const rec=RECITERS[reciter],parts=[];let total=0,done=0;
    // Every selected passage begins with the Basmala except At-Tawbah.
    // Al-Fatihah 1:1 is the Basmala itself, so it is not duplicated when the range starts there.
    // A later segment that opens a new surah also carries that surah's Basmala.
    const chapter=segments[0].chapter,from=segments[0].from;
    const needsBasmala=chapter!==9&&!(chapter===1&&from===1);
    const basmalaAt=new Set();
    if(needsBasmala)basmalaAt.add(0);
    segments.forEach((seg,i)=>{if(i>0&&seg.from===1&&seg.chapter!==9)basmalaAt.add(i);});
    const steps=count+basmalaAt.size;
    for(let i=0;i<segments.length;i++){
      const seg=segments[i];
      if(basmalaAt.has(i)){
        onProgress?.({done,total:steps,phase:'basmala'});
        const opening=await lib.verse(reciter,1,1),raw=new Uint8Array(await opening.arrayBuffer()),clean=lib.audioPayload(raw);
        if(!lib.isMp3(raw)||!clean.length)throw new Error('EMPTY_BASMALA_AUDIO');
        total+=clean.byteLength;if(total>MAX_BYTES)throw new Error('AUDIO_FILE_TOO_LARGE');parts.push(clean);done++;
      }
      for(let ayah=seg.from;ayah<=seg.to;ayah++){
        onProgress?.({done,total:steps,ayah,phase:'fetch'});
        const source=await lib.verse(reciter,seg.chapter,ayah);const raw=new Uint8Array(await source.arrayBuffer()),clean=lib.audioPayload(raw);if(!lib.isMp3(raw)||!clean.length)throw new Error('EMPTY_AUDIO');
        total+=clean.byteLength;if(total>MAX_BYTES)throw new Error('AUDIO_FILE_TOO_LARGE');parts.push(clean);done++;
      }
    }
    onProgress?.({done,total:steps,phase:'ready'});
    const blob=new Blob(parts,{type:'audio/mpeg'}),label=safeName(rec.label.replace(/^الشيخ\s+/,''));
    const single=segments.length===1;
    const surah=safeName(input?.surah||`سورة-${segments[0].chapter}`);
    const fileName=single
      ?`تكليف-${surah}-${segments[0].from}-${segments[0].to}-${label}.mp3`
      :`تكليف-${safeName(input?.title||surah)}-${count}-آية-${label}.mp3`;
    return new File([blob],fileName,{type:'audio/mpeg',lastModified:Date.now()});
  }
  async function shareFile(file,{title='صوت التكليف',text='ملف صوتي للتكليف'}={}){
    if(!(file instanceof File)||file.type!=='audio/mpeg'||!file.size)throw new Error('AUDIO_EXPORT_INVALID_FILE');
    if(!g.ImamTemporaryMedia)throw new Error('MEDIA_SHARE_UNAVAILABLE');return g.ImamTemporaryMedia.share([file],{title,text});
  }
  // Concatenation adds no intentional pause, but original MP3 recordings may
  // include their own encoder padding or trailing silence; true gapless output
  // requires decoding and re-encoding, not supported by this offline utility.
  g.ImamQuranAudioExport={RECITERS,audioUrl,buildFile,shareFile};
})(globalThis);
