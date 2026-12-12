'use strict';
/* أكاديمية الإمام — عدّاد الحسنات (gp-hasanat1)
   الأساس: «من قرأ حرفًا من كتاب الله فله به حسنة، والحسنة بعشر أمثالها»
   لذلك: الحسنات = عدد الحروف × ١٠.
   عدد الحروف يُقرأ من جدول محسوب مسبقًا (data/quran-letters.js) من نص المصحف العثماني
   بعد حذف الحركات والعلامات والمسافات. لا يُقدَّر أي رقم يدويًا: إذا لم يكن الجدول
   محمّلًا تُعاد null ولا يُعرض عدّاد. */
(function quranLetters(g){
  const DATA=g.WLQ_QURAN_LETTERS||g.window?.WLQ_QURAN_LETTERS||null;
  const MULTIPLIER=10;
  const names=Array.isArray(DATA?.n)?DATA.n:[];
  const juzStarts=Array.isArray(DATA?.j)?DATA.j:[];
  const juzNames=Array.isArray(DATA?.jn)?DATA.jn:[];
  const bySurah=DATA?.s||null;
  const totalLetters=Number(DATA?.total)||0;

  function normalizeName(value){
    return String(value||'')
      .replace(/[\u064B-\u0655\u0670\u06D6-\u06ED\u0640]/g,'')
      .replace(/سُورَةُ|سورة/g,'')
      .replace(/[\u0671أإآ]/g,'ا')
      .replace(/\s+/g,' ')
      .trim();
  }
  function surahNumber(nameOrNumber){
    if(Number.isFinite(Number(nameOrNumber))&&Number(nameOrNumber)>=1&&Number(nameOrNumber)<=114)return Number(nameOrNumber);
    const raw=normalizeName(nameOrNumber);
    if(!raw)return 0;
    const i=names.findIndex(n=>normalizeName(n)===raw);
    return i>=0?i+1:0;
  }
  function surahAyahCount(number){const rows=bySurah?.[String(number)];return Array.isArray(rows)?rows.length:0;}
  function lettersInRange(surah,from,to){
    const n=surahNumber(surah);if(!n||!bySurah)return null;
    const rows=bySurah[String(n)];if(!Array.isArray(rows)||!rows.length)return null;
    const last=rows.length;
    let a=Math.max(1,Math.min(last,Number(from)||1));
    let b=Math.max(a,Math.min(last,Number(to)||a));
    let sum=0;for(let i=a;i<=b;i++)sum+=Number(rows[i-1])||0;
    return sum;
  }
  // sections: [{surah, from, to, full}] — يقبل اسم السورة أو رقمها
  function lettersInSections(sections){
    if(!Array.isArray(sections)||!bySurah)return null;
    let sum=0,counted=0;
    for(const sec of sections){
      if(!sec||!sec.surah)continue;
      const n=surahNumber(sec.surah);if(!n)continue;
      const max=surahAyahCount(n)||1;
      const from=sec.full?1:Math.max(1,Number(sec.from)||1);
      const to=sec.full?max:Math.max(from,Number(sec.to)||from);
      const part=lettersInRange(n,from,to);
      if(part===null)continue;
      sum+=part;counted++;
    }
    return counted?sum:null;
  }
  function lettersInJuz(juzNumber){
    const n=Number(juzNumber);
    if(!bySurah||!juzStarts.length||!Number.isInteger(n)||n<1||n>30)return null;
    const start=juzStarts[n-1];
    const end=n<30?juzStarts[n]:[114,6];
    if(!start||!end)return null;
    let sum=0;
    for(let surah=start[0];surah<=end[0];surah++){
      const rows=bySurah[String(surah)];if(!Array.isArray(rows))return null;
      const from=surah===start[0]?start[1]:1;
      const lastAyat=rows.length;
      let to=lastAyat;
      if(surah===end[0])to=n<30?Math.max(from,end[1]-1):Math.min(lastAyat,end[1]);
      for(let i=Math.max(1,from);i<=Math.min(lastAyat,to);i++)sum+=Number(rows[i-1])||0;
    }
    return sum;
  }
  function juzNumberFromChip(chip){
    const raw=String(chip||'')
      .replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-0x0660))
      .replace(/[۰-۹]/g,d=>String(d.charCodeAt(0)-0x06F0))
      .replace(/^جزء\s*:?\s*/,'').replace(/^الجزء\s*/,'').trim();
    if(!raw)return 0;
    const digits=raw.match(/^(\d{1,2})$/);
    if(digits){const n=Number(digits[1]);return n>=1&&n<=30?n:0;}
    const norm=x=>normalizeName(x).replace(/^جزء\s*/,'').trim();
    const i=juzNames.findIndex(name=>norm(name)===norm(raw));
    return i>=0?i+1:0;
  }
  function hasanatOf(letters){return Number.isFinite(Number(letters))?Math.max(0,Math.round(Number(letters)))*MULTIPLIER:null;}
  function rangeLabel(sec){
    if(!sec?.surah)return '';
    const n=surahNumber(sec.surah),max=surahAyahCount(n)||0;
    if(sec.full||(max&&Number(sec.from)===1&&Number(sec.to)===max))return `سورة ${sec.surah} كاملة`;
    const from=Number(sec.from)||1,to=Math.max(from,Number(sec.to)||from);
    return `سورة ${sec.surah} ${from}–${to}`;
  }
  g.ImamQuranLetters={ready:!!bySurah,names,juzStarts,juzNames,normalizeName,lettersInJuz,juzNumberFromChip,bySurah,totalLetters,multiplier:MULTIPLIER,surahNumber,surahAyahCount,lettersInRange,lettersInSections,hasanatOf,rangeLabel};
})(globalThis);
