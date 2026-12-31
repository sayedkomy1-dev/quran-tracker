import { Fragment, useEffect, useMemo, useRef, useState } from 'react';

/* ---------------- icons ---------------- */
const P: Record<string, string[]> = {
  pen: ['M4 20l4.2-1L19 8.2a2 2 0 0 0 0-2.8l-1.4-1.4a2 2 0 0 0-2.8 0L4 14.8 3 20z', 'M14.5 5.5l4 4'],
  eraser: ['M8 20h12', 'M4.5 15.5l7-7a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8l-4 4H8z'],
  shapes: ['M3 3h8.5v8.5H3z', 'M16.5 12a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z'],
  laser: ['M12 8.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z', 'M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3'],
  ruler: ['M3 13.5l8.5-8.5 7 7L10 20.5z', 'M7 9.5l1.8 1.8M10 6.5l1.8 1.8'],
  text: ['M5 6h14M12 6v13M9 19h6'],
  ayah: ['M4 5.5A2 2 0 0 1 6 3.5h11.5v17H6a2 2 0 0 0-2 2z', 'M4 18.5a2 2 0 0 1 2-2h11.5', 'M8.5 8h5'],
  tafsir: ['M12 6.2C9.8 4.4 6.6 4 4 5v13c2.6-1 5.8-.6 8 1.2 2.2-1.8 5.4-2.2 8-1.2V5c-2.6-1-5.8-.6-8 1.2z', 'M12 6.2v13'],
  hadith: ['M9 7H6.5A2.5 2.5 0 0 0 4 9.5V11h5zM9 11c0 3.2-1.4 4.9-4 6', 'M19 7h-2.5A2.5 2.5 0 0 0 14 9.5V11h5zM19 11c0 3.2-1.4 4.9-4 6'],
  dua: ['M12 3.4l1.7 4.7 4.7 1.7-4.7 1.7L12 16.2l-1.7-4.7L5.6 9.8l4.7-1.7z', 'M18 16.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z'],
  asma: ['M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z'],
  link: ['M10 13.8a4 4 0 0 0 5.7 0l2.6-2.6a4 4 0 0 0-5.7-5.7L11.4 6.7', 'M14 10.2a4 4 0 0 0-5.7 0l-2.6 2.6a4 4 0 0 0 5.7 5.7l1.2-1.2'],
  bg: ['M3 4h18v16H3z', 'M8.5 9.5a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2z', 'M4 17.5l4.8-4.4 4 3.6 2.6-2.4L20 18'],
  clock: ['M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z', 'M12 7.5V12l3 1.8'],
  shuffle: ['M17 4l3 3-3 3M17 14l3 3-3 3', 'M20 7h-3.6c-2.2 0-3.4 1.2-4.6 3.1L9.6 14c-1.2 1.9-2.4 3-4.6 3H4', 'M20 17h-3.6c-1.4 0-2.4-.5-3.3-1.4', 'M4 7h1c1.5 0 2.5.6 3.3 1.6'],
  share: ['M12 3.5v10.5M8.5 7L12 3.5 15.5 7', 'M5.5 12.5v6a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-6'],
  check: ['M4.5 12.5l5 5 10-11'],
  more: ['M5 12h.01M12 12h.01M19 12h.01'],
  copy: ['M8.5 8.5h11v11h-11z', 'M15.5 5.5H6.5a2 2 0 0 0-2 2v9'],
  zoom: ['M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z', 'M16 16l4 4M8.5 11h5M11 8.5v5'],
  pin: ['M9 3.5h6l-1 5 3.5 3.5H6.5L10 8.5z', 'M12 12v8.5'],
  chev: ['M6 9.5l6 6 6-6'],
  plus: ['M12 5.5v13M5.5 12h13'],
  pause: ['M9 5.5v13M15 5.5v13'],
  star: ['M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z'],
  bulb: ['M12 3.2a6 6 0 0 0-3.4 11v2.3h6.8V14.2A6 6 0 0 0 12 3.2z', 'M9.8 19.6h4.4M10.6 21.8h2.8'],
  board: ['M3 4h18v13H3z', 'M8 21l4-4 4 4'],
  users: ['M9 5.3a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z', 'M3.5 19.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5', 'M16 5.8a3.2 3.2 0 0 1 0 5.9M17.5 14.9c2 .6 3.3 2.3 3.3 4.6'],
  close: ['M6 6l12 12M18 6L6 18'],
  play: ['M8.5 5.2l10 6.8-10 6.8z'],
  reset: ['M4.6 12a7.4 7.4 0 1 1 2.2 5.3', 'M4.6 17.6v-5.6H10'],
  trash: ['M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13'],
};
function Icon({ n, s = 20 }: { n: keyof typeof P | string; s?: number }) {
  const d = P[n as string] || P.pen;
  return (
    <svg className="ic" viewBox="0 0 24 24" style={{ width: s, height: s }}>
      {d.map((x, i) => <path key={i} d={x} />)}
    </svg>
  );
}

/* ---------------- data ---------------- */
const RECITERS = [
  { key: 'husary', name: 'الحصري', dir: 'Husary_128kbps' },
  { key: 'muallim', name: 'الحصري (معلم)', dir: 'Husary_Muallim_128kbps' },
  { key: 'minshawy', name: 'المنشاوي', dir: 'Minshawy_Murattal_128kbps' },
  { key: 'alafasy', name: 'العفاسي', dir: 'Alafasy_128kbps' },
  { key: 'maher', name: 'المعيقلي', dir: 'MaherAlMuaiqly128kbps' },
];
const TAFSIRS = [
  { key: 'muyassar', name: 'الميسر', slug: 'ar-tafsir-muyassar' },
  { key: 'montakhab', name: 'المنتخب', slug: 'ar-tafsir-montakhab' },
  { key: 'jalalayn', name: 'الجلالين', slug: 'ar-tafsir-al-jalalayn' },
  { key: 'ibnkathir', name: 'ابن كثير', slug: 'ar-tafsir-ibn-kathir' },
  { key: 'saadi', name: 'السعدي', slug: 'ar-tafsir-as-saadi' },
  { key: 'razi', name: 'الرازي', slug: 'tafsir-al-razi' },
];
const HADITHS = [
  { t: '«خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ»', s: 'البخاري' },
  { t: '«اقْرَءُوا الْقُرْآنَ فَإِنَّهُ يَأْتِي يَوْمَ الْقِيَامَةِ شَفِيعًا لِأَصْحَابِهِ»', s: 'مسلم' },
  { t: '«مَنْ قَرَأَ حَرْفًا مِنْ كِتَابِ اللهِ فَلَهُ بِهِ حَسَنَةٌ»', s: 'الترمذي' },
  { t: '«الْمَاهِرُ بِالْقُرْآنِ مَعَ السَّفَرَةِ الْكِرَامِ الْبَرَرَةِ»', s: 'مسلم' },
];
const DUAS = [
  'رَبِّ زِدْنِي عِلْمًا',
  'اللَّهُمَّ اجْعَلِ الْقُرْآنَ رَبِيعَ قَلْبِي وَنُورَ صَدْرِي',
  'اللَّهُمَّ ارْحَمْنِي بِالْقُرْآنِ وَاجْعَلْهُ لِي إِمَامًا وَنُورًا وَهُدًى وَرَحْمَةً',
];
const ASMA = ['الرَّحْمَنُ', 'الرَّحِيمُ', 'الْعَزِيزُ', 'الْغَفُورُ', 'الْقَدِيرُ', 'السَّمِيعُ', 'الْبَصِيرُ', 'الْحَكِيمُ'];
const STUDENTS = ['أحمد محمود', 'يوسف علي', 'عبد الرحمن سيد', 'مصطفى حسن', 'خالد إبراهيم', 'عمر فاروق', 'زياد طارق'];

const arNum = (n: number) => String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);
// keep an ayah range in ascending order when it sits inside RTL text
const RNG = (a: number, b: number) => `\u200E${arNum(a)}\u200E–\u200E${arNum(b)}\u200E`;
// two numbers that are a score, not a range: keep them in reading order too
const PAIR = (a: number, b: number) => `\u200E${arNum(a)}\u200E - \u200E${arNum(b)}\u200E`;
const shuffle = <T,>(a: T[]) => a.map((x) => [Math.random(), x] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
type Q = { q: string; opts: string[]; ans: string };
const pad3 = (n: number) => String(n).padStart(3, '0');
const PAGES = 604;
const fmtTime = (s: number) =>
  `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

type Chapter = { id: number; name_arabic: string; verses_count: number };
type Verse = { key: string; text: string };
type Stroke = { tool: string; color: string; size: number; pts: { x: number; y: number }[]; fade?: boolean };
type TextCard = { id: string; kind: 'hadith' | 'dua' | 'asma' | 'note' | 'similar'; title: string; body: string };

/* ---------------- stage 4: mutashabihat (similar verses) ---------------- */
type CorpusVerse = { key: string; s: number; a: number; raw: string[]; words: string[] };
type SimHit = { key: string; s: number; a: number; raw: string[]; words: string[]; hi: [number, number]; run: number; matchAyah: number; phrase: string };

let CORPUS: CorpusVerse[] | null = null;
let TRI: Map<string, number[]> | null = null;
let BI2: Map<string, number[]> | null = null;

const normWord = (w: string) =>
  w
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u08D3-\u08FF\uFEFF]/g, '')
    .replace(/[\u0671\u0622\u0623\u0625]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647')
    .replace(/\u0624/g, '\u0648')
    .replace(/\u0626/g, '\u064A')
    .replace(/\u0621/g, '')
    .replace(/[^\u0621-\u064A]/g, '');

const normVerse = (t: string) => {
  const raw = t.trim().split(/\s+/).filter(Boolean);
  return { raw, words: raw.map(normWord) };
};

const triKey = (w: string[], k: number) => w[k] + ' ' + w[k + 1] + ' ' + w[k + 2];

function buildIndex(list: CorpusVerse[]) {
  const tri = new Map<string, number[]>();
  const bi = new Map<string, number[]>();
  const push = (m: Map<string, number[]>, g: string, i: number) => {
    const arr = m.get(g);
    if (arr) { if (arr[arr.length - 1] !== i) arr.push(i); } else m.set(g, [i]);
  };
  list.forEach((v, i) => {
    for (let k = 0; k + 3 <= v.words.length; k++) push(tri, triKey(v.words, k), i);
    for (let k = 0; k + 2 <= v.words.length; k++) push(bi, v.words[k] + ' ' + v.words[k + 1], i);
  });
  return { tri, bi };
}

async function loadCorpus(onProgress: (done: number, total: number) => void) {
  if (CORPUS && TRI) return;
  const total = 30;
  const jobs: number[] = Array.from({ length: total }, (_x, i) => i + 1);
  const out: CorpusVerse[] = [];
  let done = 0;
  const worker = async () => {
    while (jobs.length) {
      const j = jobs.shift();
      if (!j) break;
      try {
        const r = await fetch(`https://api.quran.com/api/v4/quran/verses/uthmani?juz_number=${j}`);
        const d = await r.json();
        (d.verses || []).forEach((v: any) => {
          const key = String(v.verse_key || '');
          const [s, a] = key.split(':').map(Number);
          if (!s || !a) return;
          const { raw, words } = normVerse(String(v.text_uthmani || ''));
          out.push({ key, s, a, raw, words });
        });
      } catch { /* skip a failed juz */ }
      done += 1;
      onProgress(done, total);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  out.sort((x, y) => x.s - y.s || x.a - y.a);
  CORPUS = out;
  const idx = buildIndex(out);
  TRI = idx.tri;
  BI2 = idx.bi;
}

function bestRun(a: string[], b: string[]) {
  let len = 0;
  let bi = 0;
  let prev = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const cur = new Array(b.length + 1).fill(0);
    for (let j = 1; j <= b.length; j++) {
      if (a[i - 1] && a[i - 1] === b[j - 1]) {
        cur[j] = prev[j - 1] + 1;
        if (cur[j] > len) { len = cur[j]; bi = j - cur[j]; }
      }
    }
    prev = cur;
  }
  return { len, bi };
}

function findSimilar(board: { s: number; a: number; words: string[] }[], limit = 8): SimHit[] {
  if (!CORPUS || !TRI || !BI2) return [];
  const pool: SimHit[] = [];
  board.forEach((bv) => {
    if (bv.words.length < 2) return;
    const cand = new Set<number>();
    for (let k = 0; k + 3 <= bv.words.length; k++) {
      const list = TRI!.get(triKey(bv.words, k));
      if (list) for (const i of list) cand.add(i);
    }
    for (let k = 0; k + 2 <= bv.words.length; k++) {
      const list = BI2!.get(bv.words[k] + ' ' + bv.words[k + 1]);
      if (list && list.length <= 16) for (const i of list) cand.add(i);
    }
    cand.forEach((i) => {
      const cv = CORPUS![i];
      if (cv.s === bv.s && cv.a === bv.a) return;
      const r = bestRun(bv.words, cv.words);
      if (r.len < 2) return;
      pool.push({
        key: cv.key, s: cv.s, a: cv.a, raw: cv.raw, words: cv.words,
        hi: [r.bi, r.len], run: r.len, matchAyah: bv.a,
        phrase: cv.words.slice(r.bi, r.bi + r.len).join(' '),
      });
    });
  });
  const bestByVerse = new Map<string, SimHit>();
  pool.forEach((h) => {
    const cur = bestByVerse.get(h.key);
    if (!cur || h.run > cur.run) bestByVerse.set(h.key, h);
  });
  const ranked = [...bestByVerse.values()].sort((x, y) => y.run - x.run || x.s - y.s || x.a - y.a);
  const perPhrase = new Map<string, number>();
  const out: SimHit[] = [];
  for (const h of ranked) {
    const n = perPhrase.get(h.phrase) || 0;
    if (n >= 3) continue;
    perPhrase.set(h.phrase, n + 1);
    out.push(h);
    if (out.length >= limit) break;
  }
  return out;
}

const THEMES = [
  { key: 'cream', name: 'كريمي' },
  { key: 'green', name: 'أخضر' },
  { key: 'blue', name: 'أزرق' },
  { key: 'night', name: 'ليلي' },
];
const PAPERS = [
  { key: 'plain', name: 'سادة' },
  { key: 'lined', name: 'مسطّر' },
  { key: 'grid', name: 'مربعات' },
  { key: 'mushaf', name: 'مصحف' },
];
const PEN_COLORS = ['#0e4d3c', '#14231d', '#b8912f', '#c0392b', '#1f6fb2', '#7d3ca8'];

export default function App() {
  /* ---- lesson meta ---- */
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [surah, setSurah] = useState(67);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(2);
  const [verses, setVerses] = useState<Verse[]>([]);
  const [loading, setLoading] = useState(false);
  const [reciter, setReciter] = useState(RECITERS[0].key);
  const [tafsirKey, setTafsirKey] = useState('muyassar');
  const [tafsirText, setTafsirText] = useState('');
  const [tafsirLoading, setTafsirLoading] = useState(false);
  const [fontSize, setFontSize] = useState(31);
  const [pinned, setPinned] = useState(false);
  const [playing, setPlaying] = useState<number | null>(null);
  const [wordIdx, setWordIdx] = useState(-1);
  const [tapped, setTapped] = useState('');

  /* ---- ui ---- */
  const [tool, setTool] = useState('pen');
  const [color, setColor] = useState(PEN_COLORS[0]);
  const [size, setSize] = useState(3);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [theme, setTheme] = useState('cream');
  const [paper, setPaper] = useState('plain');
  const [pop, setPop] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const [note, setNote] = useState('أحمد أتقن الآية 1 و2.\nنبدأ من 3 مع تثبيت المدود.');
  const [cards, setCards] = useState<TextCard[]>([]);
  const [hadith, setHadith] = useState(HADITHS[0]);
  const [focusMode, setFocusMode] = useState(false);
  const [stars, setStars] = useState(4);
  const [teams, setTeams] = useState({ a: 3, b: 2 });
  const [timer, setTimer] = useState(0);
  const [running, setRunning] = useState(true);
  const [student, setStudent] = useState('');
  const [sheetOpen, setSheetOpen] = useState(true);
  const [ayahPos, setAyahPos] = useState({ right: 120, top: 96 });
  const [drag, setDrag] = useState<any>(null);
  const [cardSel, setCardSel] = useState(true);
  const [hideLevel, setHideLevel] = useState(0);
  const [revealed, setRevealed] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState<{ id: string; word: string; key: string; n: number }[]>([]);
  const [expOpen, setExpOpen] = useState(false);
  const [expImg, setExpImg] = useState('');
  const [expCopied, setExpCopied] = useState('');
  const [repeat, setRepeat] = useState(1);
  const [ft, setFt] = useState(false);
  const [ftPos, setFtPos] = useState({ x: 0.42, y: 0.7 });
  const ftDrag = useRef<{ dx: number; dy: number; rect: DOMRect } | null>(null);
  const [pageNo, setPageNo] = useState<number | null>(null);
  const [pagePick, setPagePick] = useState<number | null>(null);
  type BoardPage = { page: number; w: number; x: number; y: number; full: boolean; prev?: { w: number; x: number; y: number } };
  const [pageObj, setPageObj] = useState<BoardPage | null>(null);
  const [pgDir, setPgDir] = useState<1 | -1>(1);
  const [pgKey, setPgKey] = useState(0);
  const pgDrag = useRef<{ dx: number; dy: number; rect: DOMRect } | null>(null);
  const pgSwipe = useRef<{ x: number; y: number; done: boolean } | null>(null);
  const [insAyat, setInsAyat] = useState<{ id: string; s: number; a: number; b: number; parts: { n: number; t: string }[]; taf: string; tafKey: string; reciter: string }[]>([]);
  const [insPlaying, setInsPlaying] = useState<string | null>(null);
  const [launch, setLaunch] = useState<{ student?: string; back?: string }>({});
  const pageCache = useRef<Record<string, number>>({});
  const [drill, setDrill] = useState<{ ids: string[]; open: string[] } | null>(null);
  const [q, setQ] = useState<Q | null>(null);
  const [qState, setQState] = useState<'idle' | 'ok' | 'bad'>('idle');
  const [qPick, setQPick] = useState('');
  const [show, setShow] = useState(false);
  const [mini, setMini] = useState(60);
  const [miniRun, setMiniRun] = useState(false);
  const [simOpen, setSimOpen] = useState(false);
  const [simItems, setSimItems] = useState<SimHit[]>([]);
  const [simLoad, setSimLoad] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [simProg, setSimProg] = useState({ done: 0, total: 30 });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const winRef = useRef<HTMLDivElement | null>(null);
  const leftcolRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [sheetH, setSheetH] = useState(300);
  const drawRef = useRef<HTMLDivElement | null>(null);
  const current = useRef<Stroke | null>(null);
  const gesture = useRef<{ x: number; y: number; t: number; dx: number; dy: number; onPage: boolean } | null>(null);
  const [, force] = useState(0);

  useEffect(() => {
    document.documentElement.setAttribute('dir', 'rtl');
    const fit = () => {
      const r = winRef.current?.getBoundingClientRect();
      const top = r?.top ?? 0;
      const avail = window.innerHeight - top;
      document.documentElement.style.setProperty('--avail', `${Math.max(480, Math.round(avail))}px`);
    };
    fit();
    window.addEventListener('resize', fit);
    const t1 = window.setTimeout(fit, 400);
    const t2 = window.setTimeout(fit, 1500);
    document.documentElement.setAttribute('lang', 'ar');
    return () => { window.removeEventListener('resize', fit); clearTimeout(t1); clearTimeout(t2); };
  }, []);

  /* ---- opens from inside a student lesson: ?student=&surah=&from=&to=&back= ---- */
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      const st = (q.get('student') || '').trim();
      const su = Number(q.get('surah') || 0);
      const f = Number(q.get('from') || 0);
      const t = Number(q.get('to') || 0);
      const back = (q.get('back') || '').trim();
      if (st || back) setLaunch({ student: st || undefined, back: back || undefined });
      if (st) setStudent(st);
      if (su >= 1 && su <= 114) {
        setSurah(su);
        if (f >= 1) setFrom(f);
        if (t >= 1) setTo(Math.max(f || 1, t));
      }
    } catch { /* no launch context */ }
  }, []);

  const say = (m: string) => { setToast(m); window.setTimeout(() => setToast(''), 2600); };

  /* ---- timer ---- */
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => setTimer((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [running]);

  /* ---- student window mini timer ---- */
  useEffect(() => {
    if (!miniRun) return;
    const t = window.setInterval(() => setMini((m) => Math.max(0, m - 1)), 1000);
    return () => window.clearInterval(t);
  }, [miniRun]);
  useEffect(() => {
    if (mini === 0 && miniRun) { setMiniRun(false); say('انتهى الوقت'); }
  }, [mini, miniRun]);

  /* ---- chapters ---- */
  useEffect(() => {
    fetch('https://api.quran.com/api/v4/chapters?language=ar')
      .then((r) => r.json())
      .then((d) => setChapters((d.chapters || []).map((c: any) => ({ id: c.id, name_arabic: c.name_arabic, verses_count: c.verses_count }))))
      .catch(() => setChapters([]));
  }, []);

  /* ---- verses ---- */
  useEffect(() => {
    let dead = false;
    setLoading(true);
    fetch(`https://api.quran.com/api/v4/quran/verses/uthmani?chapter_number=${surah}`)
      .then((r) => r.json())
      .then((d) => {
        if (dead) return;
        const all: Verse[] = (d.verses || []).map((v: any) => ({ key: v.verse_key, text: v.text_uthmani }));
        setVerses(all.slice(from - 1, to));
      })
      .catch(() => !dead && setVerses([]))
      .finally(() => !dead && setLoading(false));
    return () => { dead = true; };
  }, [surah, from, to]);

  /* ---- tafsir ---- */
  useEffect(() => {
    let dead = false;
    setTafsirLoading(true);
    setTafsirText('');
    const t = TAFSIRS.find((x) => x.key === tafsirKey) || TAFSIRS[0];
    const url = `https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@v1.2.3/tafsir/${t.slug}/${surah}/${from}.json`;
    fetch(url)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('no'))))
      .then((d) => { if (!dead) setTafsirText(String(d.text || d.tafsir || '').trim()); })
      .catch(() => {
        if (dead) return;
        fetch(`https://api.quranpedia.net/v1/tafsir/${t.slug}/${surah}/${from}`)
          .then((r) => (r.ok ? r.json() : Promise.reject(new Error('no'))))
          .then((d: any) => !dead && setTafsirText(String(d?.data?.text || d?.text || '').trim()))
          .catch(() => !dead && setTafsirText('التفسير مش متاح دلوقتي.'));
      })
      .finally(() => !dead && setTafsirLoading(false));
    return () => { dead = true; };
  }, [surah, from, tafsirKey]);

  /* ---- audio ---- */
  const stopAudio = () => {
    audioRef.current?.pause();
    audioRef.current = null;
    setPlaying(null);
    setInsPlaying(null);
    setWordIdx(-1);
  };

  const repLeft = useRef(0);
  const playAyah = async (i: number, chain = false) => {
    if (!chain) {
      if (playing === i) { stopAudio(); return; }
      stopAudio();
      repLeft.current = Math.max(0, repeat - 1);
    }
    const v = verses[i];
    if (!v) return;
    const [s, a] = v.key.split(':').map(Number);
    const dir = (RECITERS.find((r) => r.key === reciter) || RECITERS[0]).dir;
    try {
      const res = await fetch(`https://everyayah.com/data/${dir}/${pad3(s)}${pad3(a)}.mp3`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audioRef.current = audio;
      setPlaying(i);
      const words = v.text.split(/\s+/).length;
      audio.ontimeupdate = () => {
        const p = audio.duration ? audio.currentTime / audio.duration : 0;
        setWordIdx(Math.min(words - 1, Math.floor(p * words)));
      };
      audio.onended = () => {
        setWordIdx(-1);
        if (repLeft.current > 0) { repLeft.current -= 1; playAyah(i, true); return; }
        repLeft.current = Math.max(0, repeat - 1);
        if (i + 1 < verses.length) playAyah(i + 1, true);
        else setPlaying(null);
      };
      await audio.play();
    } catch {
      setPlaying(null);
      say('التلاوة مش راضية تحمّل، جرّب قارئ تاني.');
    }
  };
  useEffect(() => () => stopAudio(), []);

  /* ---- stage 11: pin the passage on the board with its tafsir and recitation ---- */
  const insertAyahCard = () => {
    if (!verses.length) return;
    setInsAyat((prev) => [
      ...prev,
      {
        id: `a${Date.now()}`,
        s: surah,
        a: from,
        b: to,
        parts: verses.map((v) => ({ n: Number(v.key.split(':')[1]), t: v.text })),
        taf: tafsirLoading ? '' : tafsirText,
        tafKey: tafsirKey,
        reciter,
      },
    ]);
    setPop(null);
    const phone = typeof window !== 'undefined' && window.matchMedia('(max-width:860px)').matches;
    if (phone) setSheetOpen(false);
    say(`الآية اتثبتت على اللوحة · ${surahName} ${RNG(from, to)}`);
  };

  const playIns = async (x: { id: string; s: number; a: number; reciter: string }) => {
    if (insPlaying === x.id) { stopAudio(); return; }
    stopAudio();
    const dir = (RECITERS.find((r) => r.key === x.reciter) || RECITERS[0]).dir;
    try {
      const res = await fetch(`https://everyayah.com/data/${dir}/${pad3(x.s)}${pad3(x.a)}.mp3`);
      const blob = await res.blob();
      const au = new Audio(URL.createObjectURL(blob));
      audioRef.current = au;
      setInsPlaying(x.id);
      au.onended = () => setInsPlaying(null);
      await au.play();
    } catch {
      setInsPlaying(null);
      say('التلاوة مش راضية تحمّل، جرّب قارئ تاني.');
    }
  };

  /* ---- drawing ---- */
  const isDrawTool = ['pen', 'eraser', 'laser', 'ruler', 'rect', 'circle', 'arrow', 'text'].includes(tool);

  const pos = (e: React.PointerEvent) => {
    const r = drawRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };

  const pgRect = () => boardRef.current?.querySelector('.pageobj')?.getBoundingClientRect() || null;

  const down = (e: React.PointerEvent) => {
    if (!isDrawTool || !drawRef.current) return;
    const p = pos(e);
    const pr = pgRect();
    gesture.current = {
      x: e.clientX,
      y: e.clientY,
      t: Date.now(),
      dx: 0,
      dy: 0,
      onPage: !!pr && e.clientX >= pr.left && e.clientX <= pr.right && e.clientY >= pr.top && e.clientY <= pr.bottom,
    };
    if (tool === 'eraser') {
      setStrokes((prev) => prev.filter((s) => !s.pts.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 0.02)));
      return;
    }
    if (tool === 'text') {
      const t = window.prompt('اكتب النص');
      if (t) setStrokes((prev) => [...prev, { tool: 'text', color, size, pts: [p, { ...p, x: p.x, y: p.y }], fade: false } as any]);
      return;
    }
    current.current = { tool, color, size, pts: [p] };
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setStrokes((prev) => [...prev, current.current!]);
  };
  const move = (e: React.PointerEvent) => {
    if (!current.current) return;
    const p = pos(e);
    const s = current.current;
    const g = gesture.current;
    if (g) { g.dx = e.clientX - g.x; g.dy = e.clientY - g.y; }
    if (['pen', 'laser'].includes(s.tool)) s.pts.push(p);
    else s.pts = [s.pts[0], p];
    force((n) => n + 1);
  };
  const up = () => {
    const s = current.current;
    const g = gesture.current;
    current.current = null;
    gesture.current = null;
    if (s?.tool === 'laser') {
      window.setTimeout(() => setStrokes((prev) => prev.filter((x) => x !== s)), 1400);
    }
    /* a quick, flat swipe that starts on the mushaf page turns it instead of drawing */
    if (s && g && g.onPage && (s.tool === 'pen' || s.tool === 'laser')) {
      const dt = Date.now() - g.t;
      if (Math.abs(g.dx) >= 60 && Math.abs(g.dy) <= 18 && dt <= 600) {
        setStrokes((prev) => prev.filter((x) => x !== s));
        turnPage(g.dx > 0 ? 1 : -1);
      }
    }
  };

  const path = (s: Stroke) => {
    if (!s.pts.length) return '';
    const d = s.pts.map((p, i) => `${i ? 'L' : 'M'}${(p.x * 100).toFixed(2)} ${(p.y * 100).toFixed(2)}`).join(' ');
    return d;
  };

  /* ---- card drag ---- */
  const onHeadDown = (e: React.PointerEvent) => {
    if (pinned) return;
    setDrag({ startX: e.clientX, startY: e.clientY, right: ayahPos.right, top: ayahPos.top } as any);
  };
  useEffect(() => {
    if (!drag) return;
    const mv = (e: PointerEvent) => {
      const b = boardRef.current?.getBoundingClientRect();
      const w = b?.width ?? 1200;
      const right = Math.max(8, Math.min(w - 320, drag.right - (e.clientX - drag.startX)));
      const top = Math.max(8, Math.min((b?.height ?? 700) - 200, drag.top + (e.clientY - drag.startY)));
      setAyahPos({ right, top });
    };
    const upFn = () => setDrag(null);
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', upFn);
    return () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', upFn); };
  }, [drag]);

  /* ---- helpers ---- */
  const surahName = useMemo(
    () => chapters.find((c) => c.id === surah)?.name_arabic || 'الملك',
    [chapters, surah],
  );
  const span = Math.max(1, to - from + 1);
  const progress = Math.max(1, span - 1);

  const insertHadith = (h = hadith) => {
    setHadith(h);
    setCards((prev) => [
      ...prev.filter((c) => c.id !== 'hadith-main'),
      { id: 'hadith-main', kind: 'hadith', title: `حديث · ${h.s}`, body: h.t },
    ]);
    setPop(null);
    say('الحديث أُدرج في اللوحة');
  };
  const insertText = (kind: TextCard['kind'], title: string, body: string) => {
    setCards((prev) => [...prev, { id: `c${Date.now()}`, kind, title, body }]);
    setPop(null);
    say('أُدرج في اللوحة');
  };

  const railItems = [
    { k: 'pen', n: 'قلم' }, { k: 'eraser', n: 'ممحاة' }, { k: 'shapes', n: 'أشكال' },
    { k: 'laser', n: 'ليزر' }, { k: 'ruler', n: 'مسطرة' }, { k: 'text', n: 'نص' },
    { k: 'div' },
    { k: 'ayah', n: 'آية', gold: true }, { k: 'tafsir', n: 'تفسير', gold: true }, { k: 'hadith', n: 'حديث', gold: true },
    { k: 'dua', n: 'دعاء', gold: true }, { k: 'asma', n: 'أسماء الله', gold: true }, { k: 'link', n: 'متشابهات', gold: true },
    { k: 'bg', n: 'خلفية' },
  ];

  const onRail = (k: string) => {
    if (['pen', 'eraser', 'laser', 'ruler', 'text'].includes(k)) { setTool(k); setPop(null); return; }
    if (k === 'shapes') { setPop(pop === 'shapes' ? null : 'shapes'); return; }
    if (k === 'ayah') { setPop('ayah'); return; }
    if (k === 'tafsir') { setPop('tafsir'); return; }
    if (k === 'hadith') { setPop('hadith'); return; }
    if (k === 'dua') { setPop('dua'); return; }
    if (k === 'asma') { setPop('asma'); return; }
    if (k === 'bg') { setPop(pop === 'bg' ? null : 'bg'); return; }
    if (k === 'link') { runSim(); return; }
  };

  const wordStart = useMemo(() => {
    const map: Record<string, number> = {};
    let n = 0;
    verses.forEach((v) => { map[v.key] = n; n += v.text.split(/\s+/).length; });
    return { map, total: n };
  }, [verses]);
  const hiddenFrom = hideLevel ? Math.max(0, wordStart.total - Math.round((wordStart.total * hideLevel) / 100)) : Infinity;

  const logMistake = (key: string, word: string, id: string) => {
    if (!word.trim()) return;
    if (typeof window !== 'undefined' && window.matchMedia('(max-width:860px)').matches) setSheetOpen(false);
    setMistakes((m) =>
      m.some((x) => x.id === id)
        ? m.map((x) => (x.id === id ? { ...x, n: x.n + 1 } : x))
        : [...m, { id, word, key, n: 1 }],
    );
  };

  const ayahText = (v: Verse, i: number) => {
    const words = v.text.split(/\s+/);
    const base = wordStart.map[v.key] ?? 0;
    return (
      <>
        {words.map((w, wi) => {
          const id = `${v.key}:${wi}`;
          const blank = !!drill && drill.ids.includes(id) && !drill.open.includes(id);
          const hidden = blank || (base + wi >= hiddenFrom && !revealed.includes(id));
          const isErr = mistakes.some((x) => x.id === id);
          return (
            <Fragment key={wi}>
            <span
              className={`w ${playing === i && wordIdx === wi ? 'hl' : ''} ${hidden ? 'hid' : ''} ${isErr ? 'err' : ''}`}
              onClick={() => {
                if (blank) { setDrill((d) => (d ? { ...d, open: [...d.open, id] } : d)); return; }
                if (hidden) { setRevealed((r) => [...r, id]); logMistake(v.key, w, id); return; }
                setTapped(w.replace(/[^\u0621-\u064A]/g, ''));
              }}
            >{w}</span>{' '}
            </Fragment>
          );
        })}
        <span className="num">{arNum(Number(v.key.split(':')[1]))}</span>
      </>
    );
  };

  /* ---- stage 3: complete-the-ayah drill + quick question ---- */
  const startDrill = (step: number | 'rnd') => {
    const ids: string[] = [];
    verses.forEach((v) => {
      const words = v.text.split(/\s+/).filter(Boolean);
      const base = wordStart.map[v.key] ?? 0;
      words.forEach((_w, wi) => {
        const gi = base + wi;
        const take = step === 'rnd' ? Math.random() < 0.3 : gi % step === step - 1;
        if (take) ids.push(`${v.key}:${wi}`);
      });
    });
    if (!ids.length) { say('الآيات قصيرة، جرّب مستوى تاني'); return; }
    setHideLevel(0);
    setRevealed([]);
    setDrill({ ids, open: [] });
    setAyahPos((p) => ({ ...p, top: Math.max(8, p.top - 22) }));
    setPop(null);
    say(`أكمل الآية · ${arNum(ids.length)} فراغ`);
  };

  const makeQ = (): Q | null => {
    if (!verses.length) return null;
    const v = verses[Math.floor(Math.random() * verses.length)];
    const words = v.text.split(/\s+/).filter(Boolean);
    const ayahNo = arNum(Number(v.key.split(':')[1]));
    const t = Math.floor(Math.random() * 3);
    if (t === 0 && words.length >= 3) {
      const i = 1 + Math.floor(Math.random() * (words.length - 1));
      const ans = words[i];
      const pool = Array.from(new Set(words.filter((w, k) => k !== i && w !== ans)));
      const opts = shuffle([ans, ...shuffle(pool).slice(0, 2)]);
      const before = words.slice(Math.max(0, i - 2), i).join(' ');
      return { q: `أكمل: «${before} …» — ما الكلمة التالية؟`, opts, ans };
    }
    if (t === 1) {
      const n = words.length;
      const nums = Array.from(new Set([n, n + 1, Math.max(1, n - 1)])).slice(0, 3);
      return { q: `كم عدد كلمات الآية ${ayahNo}؟`, opts: shuffle(nums.map((x) => arNum(x))), ans: arNum(n) };
    }
    const ans = words[words.length - 1];
    const pool = Array.from(new Set(words.slice(0, -1)));
    return { q: `بأي كلمة تنتهي الآية ${ayahNo}؟`, opts: shuffle([ans, ...shuffle(pool).slice(0, 2)]), ans };
  };

  const askQ = () => {
    setQ(makeQ());
    setQState('idle');
    setQPick('');
    setAyahPos((p) => ({ ...p, top: Math.max(8, p.top - 22) }));
    setPop(null);
  };

  const answerQ = (o: string) => {
    if (!q || qState === 'ok') return;
    if (o === q.ans) { setQState('ok'); say('أحسنت، إجابة صحيحة'); }
    else { setQState('bad'); setQPick(o); say('مش صح، جرّب تاني'); }
  };

  const openStudent = () => {
    const s = STUDENTS[Math.floor(Math.random() * STUDENTS.length)];
    setStudent(s);
    setMini(60);
    setMiniRun(false);
    setShow(true);
  };

  /* ---- stage 4: mutashabihat ---- */
  const simBoard = useMemo(
    () =>
      verses.map((v) => {
        const [s, a] = v.key.split(':').map(Number);
        return { s, a, words: normVerse(v.text).words };
      }),
    [verses],
  );

  const runSim = () => {
    if (typeof window !== 'undefined' && window.matchMedia('(max-width:860px)').matches) setSheetOpen(false);
    setSimOpen(true);
    setPop(null);
    if (TRI) { setSimLoad('ready'); setSimItems(findSimilar(simBoard)); return; }
    setSimLoad('loading');
    loadCorpus((done, total) => setSimProg({ done, total }))
      .then(() => { setSimLoad('ready'); setSimItems(findSimilar(simBoard)); })
      .catch(() => setSimLoad('error'));
  };

  useEffect(() => {
    if (simOpen && TRI) setSimItems(findSimilar(simBoard));
  }, [simBoard, simOpen]);

  const pageSrc = (p: number) => `https://cdn.jsdelivr.net/gh/SakinaDevGroup/mushaf-madani-cdn/light/p${p}.png`;
  useEffect(() => {
    if (pop !== 'ayah') return;
    const key = `${surah}:${from}`;
    const hit = pageCache.current[key];
    if (hit) { setPageNo(hit); setPagePick(hit); return; }
    let dead = false;
    setPageNo(null);
    fetch(`https://api.quran.com/api/v4/verses/by_key/${surah}:${from}`)
      .then((r) => r.json())
      .then((j) => { const p = j && j.verse ? j.verse.page_number : null; if (!dead && p) { pageCache.current[key] = p; setPageNo(p); setPagePick(p); } })
      .catch(() => {});
    return () => { dead = true; };
  }, [pop, surah, from]);

  const themeAttr = theme;

  /* ---------------- shared bits ---------------- */
  const PopAyah = (
    <div className="pop rail-pop wide" onClick={(e) => e.stopPropagation()}>
      <h5>إدراج آية</h5>
      <div className="row" style={{ marginBottom: 8 }}>
        <button className="opt" onClick={() => setPop('surah')}>{surahName}</button>
        <button className="opt" onClick={() => setPop('range')}>الآيات {RNG(from, to)}</button>
      </div>
      <div className="row">
        {RECITERS.map((r) => (
          <button key={r.key} className={`opt ${reciter === r.key ? 'on' : ''}`} onClick={() => setReciter(r.key)}>{r.name}</button>
        ))}
      </div>
      <div className="pgh">
        <div className="pgh-k">صفحة المصحف</div>
        {(pagePick ?? pageNo) ? (
          <div className="pgh-row">
            <img className="pgh-img" src={pageSrc(pagePick ?? pageNo!)} alt={`صفحة ${pagePick ?? pageNo}`} />
            <div className="pgh-info">
              <div className="pgh-n">
                <span>صفحة {arNum(pagePick ?? pageNo!)} من {arNum(PAGES)}</span>
                <button className="pgstep" title="الصفحة السابقة" onClick={() => setPagePick(Math.max(1, (pagePick ?? pageNo!) - 1))}>›</button>
                <button className="pgstep" title="الصفحة التالية" onClick={() => setPagePick(Math.min(PAGES, (pagePick ?? pageNo!) + 1))}>‹</button>
              </div>
              <div className="pgh-s">تتحط على اللوحة كصورة، والقلم بيرسم فوقها، وتتقلّب بالسحب.</div>
              <button className="opt on" onClick={() => insertPage()}>
                {pageObj ? (pageObj.page === (pagePick ?? pageNo) ? 'الصفحة على اللوحة' : 'اقلب للصفحة دي') : 'أدرج الصفحة'}
              </button>
            </div>
          </div>
        ) : (
          <div className="pgh-s">بجيب رقم الصفحة…</div>
        )}
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
        <button className="btn" style={{ flex: 1, justifyContent: 'center' }} onClick={insertAyahCard}>
          <Icon n="ayah" s={15} /> إدراج الآية على اللوحة
        </button>
        <button className="ibtn" onClick={() => setPop(null)}><Icon n="close" s={15} /></button>
      </div>
    </div>
  );

  const PopSurah = (
    <div className="pop topbar-pop" onClick={(e) => e.stopPropagation()}>
      <h5>اختَر السورة</h5>
      <div className="list">
        {(chapters.length ? chapters : [{ id: 67, name_arabic: 'الملك', verses_count: 30 }]).map((c) => (
          <button key={c.id} className={c.id === surah ? 'on' : ''} onClick={() => { setSurah(c.id); setFrom(1); setTo(Math.min(2, c.verses_count)); setPop(null); }}>
            {c.name_arabic} · {arNum(c.verses_count)} آية
          </button>
        ))}
      </div>
    </div>
  );

  const PopRange = (
    <div className="pop topbar-pop" onClick={(e) => e.stopPropagation()}>
      <h5>مدى الآيات</h5>
      <div style={{ display: 'flex', gap: 8 }}>
        <label style={{ flex: 1, fontSize: 11, color: '#7d8a83' }}>من
          <input type="number" min={1} value={from} onChange={(e) => { const v = Math.max(1, +e.target.value || 1); setFrom(v); setTo((t) => Math.max(v, t)); }} />
        </label>
        <label style={{ flex: 1, fontSize: 11, color: '#7d8a83' }}>إلى
          <input type="number" min={1} value={to} onChange={(e) => setTo(Math.max(from, +e.target.value || from))} />
        </label>
      </div>
      <button className="btn" style={{ width: '100%', justifyContent: 'center' }} onClick={() => setPop(null)}>تطبيق</button>
    </div>
  );

  const PopBg = (
    <div className="pop rail-pop" onClick={(e) => e.stopPropagation()}>
      <h5>خلفية اللوحة</h5>
      <div className="swatch" style={{ marginBottom: 12 }}>
        {THEMES.map((t) => (
          <button key={t.key} data-t={t.key} title={t.name} className={theme === t.key ? 'on' : ''} onClick={() => setTheme(t.key)} />
        ))}
      </div>
      <h5>ورق اللوحة</h5>
      <div className="papers" style={{ marginBottom: 12 }}>
        {PAPERS.map((p) => (
          <button key={p.key} data-p={p.key} title={p.name} className={paper === p.key ? 'on' : ''} onClick={() => setPaper(p.key)}>
            <span className="pv" />
            <span className="lb">{p.name}</span>
          </button>
        ))}
      </div>
      <h5>لون القلم</h5>
      <div className="pens">
        {PEN_COLORS.map((c) => (
          <button key={c} style={{ background: c }} className={color === c ? 'on' : ''} onClick={() => setColor(c)} />
        ))}
      </div>
      <h5>سماكة القلم</h5>
      <div className="sizes">
        {[2, 3, 5, 8].map((s) => (
          <button key={s} className={size === s ? 'on' : ''} onClick={() => setSize(s)}>
            <i style={{ width: s + 4, height: s + 4 }} />
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
        <button className="opt" onClick={() => { setStrokes([]); say('اللوحة اتمسحت'); }}>مسح الرسم</button>
        <button className="opt" onClick={() => setPop(null)}>تم</button>
      </div>
    </div>
  );

  const PopShapes = (
    <div className="pop rail-pop" onClick={(e) => e.stopPropagation()}>
      <h5>الشكل</h5>
      <div className="row">
        {[['rect', 'مستطيل'], ['circle', 'دائرة'], ['arrow', 'سهم']].map(([k, n]) => (
          <button key={k} className={`opt ${tool === k ? 'on' : ''}`} onClick={() => { setTool(k); setPop(null); }}>{n}</button>
        ))}
      </div>
    </div>
  );

  const PopTafsir = (
    <div className="pop rail-pop" onClick={(e) => e.stopPropagation()}>
      <h5>التفسير</h5>
      <div className="row">
        {TAFSIRS.map((t) => (
          <button key={t.key} className={`opt ${tafsirKey === t.key ? 'on' : ''}`} onClick={() => { setTafsirKey(t.key); setPop(null); }}>{t.name}</button>
        ))}
      </div>
    </div>
  );

  const PopHadith = (
    <div className="pop rail-pop" onClick={(e) => e.stopPropagation()}>
      <h5>أحاديث في فضل القرآن</h5>
      <div className="list">
        {HADITHS.map((h, i) => (
          <button key={i} onClick={() => insertHadith(h)}>
            {h.t} <span style={{ color: '#7d8a83', fontSize: 11 }}>· {h.s}</span>
          </button>
        ))}
      </div>
    </div>
  );

  const PopDua = (
    <div className="pop rail-pop" onClick={(e) => e.stopPropagation()}>
      <h5>أدعية</h5>
      <div className="list">
        {DUAS.map((d, i) => (
          <button key={i} onClick={() => insertText('dua', 'دعاء', d)}>{d}</button>
        ))}
      </div>
    </div>
  );

  const PopAsma = (
    <div className="pop rail-pop" onClick={(e) => e.stopPropagation()}>
      <h5>أسماء الله الحسنى</h5>
      <div className="row">
        {ASMA.map((a) => (
          <button key={a} className="opt" onClick={() => insertText('asma', 'أسماء الله', a)}>{a}</button>
        ))}
      </div>
    </div>
  );

  const popFor = (k: string) => {
    if (k === 'ayah') return PopAyah;
    if (k === 'tafsir') return PopTafsir;
    if (k === 'hadith') return PopHadith;
    if (k === 'dua') return PopDua;
    if (k === 'asma') return PopAsma;
    if (k === 'bg') return PopBg;
    if (k === 'shapes') return PopShapes;
    if (k === 'surah') return PopSurah;
    if (k === 'range') return PopRange;
    return null;
  };

  const svgStrokes = (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none">
      {strokes.map((s, i) => {
        const stroke = {
          fill: 'none',
          stroke: s.tool === 'laser' ? '#c0392b' : s.color,
          strokeWidth: s.size / 6,
          strokeLinecap: 'round' as const,
          strokeLinejoin: 'round' as const,
          opacity: s.tool === 'laser' ? 0.75 : 1,
          vectorEffect: 'non-scaling-stroke' as const,
        };
        if (s.tool === 'rect') {
          const a = s.pts[0], b = s.pts[s.pts.length - 1];
          return <rect key={i} x={Math.min(a.x, b.x) * 100} y={Math.min(a.y, b.y) * 100}
            width={Math.abs(b.x - a.x) * 100} height={Math.abs(b.y - a.y) * 100} {...stroke} />;
        }
        if (s.tool === 'circle') {
          const a = s.pts[0], b = s.pts[s.pts.length - 1];
          const cx = (a.x + b.x) / 2 * 100, cy = (a.y + b.y) / 2 * 100;
          const rx = Math.abs(b.x - a.x) * 50, ry = Math.abs(b.y - a.y) * 50;
          return <ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} {...stroke} />;
        }
        if (s.tool === 'arrow') {
          const a = s.pts[0], b = s.pts[s.pts.length - 1];
          return <line key={i} x1={a.x * 100} y1={a.y * 100} x2={b.x * 100} y2={b.y * 100} {...stroke}
            markerEnd="url(#ah)" />;
        }
        return <path key={i} d={path(s)} {...stroke} />;
      })}
      <defs>
        <marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill="#0e4d3c" />
        </marker>
      </defs>
    </svg>
  );

  const ayahCardBody = (
    <div className="ayah-card">
      <div className="ayah-head" onPointerDown={onHeadDown} style={{ cursor: pinned ? 'default' : 'grab' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="ttl">{surahName} · الآي{span > 2 ? 'ات' : 'تان'} {RNG(from, to)}</span>
          <span className="sub">مصحف المدينة</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button className={`chip ${hideLevel ? 'gold' : ''}`} style={{ border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); setPop(pop === 'tashmi' ? null : 'tashmi'); }}>
            تسميع{hideLevel ? <> · <span dir="ltr">{arNum(hideLevel)}٪</span></> : ''} <Icon n="chev" s={12} />
          </button>
          <button className={`chip ${drill || q ? 'gold' : ''}`} style={{ border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); setPop(pop === 'drill' ? null : 'drill'); }}>
            تدريب <Icon n="chev" s={12} />
          </button>
          <span className="chip green">حفص عن عاصم <Icon n="chev" s={12} /></span>
        </div>
      </div>
      <div className="ayah-text" style={{ fontSize, lineHeight: 2.05 }}>
        {loading ? 'جارٍ التحميل…' : verses.length ? verses.map((v, i) => <span key={v.key}>{ayahText(v, i)} </span>) : 'تعذّر تحميل الآيات.'}
      </div>
      {drill && (
        <div className="drillbar">
          <span className="lbl">أكمل الآية · <b>{arNum(drill.open.length)}</b> من {arNum(drill.ids.length)}</span>
          <button className="opt" onClick={() => setDrill((d) => (d ? { ...d, open: d.ids } : d))}>اكشف الكل</button>
          <button className="opt" onClick={() => setDrill((d) => (d ? { ...d, open: [] } : d))}>من جديد</button>
          <button className="ibtn" style={{ width: 24, height: 24, border: 'none' }} onClick={() => setDrill(null)}><Icon n="close" s={13} /></button>
        </div>
      )}
      {q && (
        <div className={`qbar ${qState}`}>
          <span className="lbl">{q.q}</span>
          <div className="qopts">
            {q.opts.map((o) => (
              <button key={o}
                className={`opt ${qState === 'ok' && o === q.ans ? 'correct' : ''} ${qState === 'bad' && o === qPick ? 'wrong' : ''}`}
                onClick={() => answerQ(o)}>{o}</button>
            ))}
          </div>
          {qState === 'ok' && <button className="opt on" onClick={askQ}>سؤال آخر</button>}
          <button className="ibtn" style={{ width: 24, height: 24, border: 'none' }} onClick={() => setQ(null)}><Icon n="close" s={13} /></button>
        </div>
      )}
      <div className="ayah-foot">
        <button className="play" onClick={() => playAyah(0)}>
          {playing === 0 ? <svg viewBox="0 0 24 24" style={{ width: 15, height: 15, fill: '#fff' }}><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>
            : <svg viewBox="0 0 24 24" style={{ width: 15, height: 15, fill: '#fff' }}><path d="M8 5l12 7-12 7z" /></svg>}
        </button>
        <div className="wave">
          {Array.from({ length: 30 }).map((_, i) => (
            <i key={i} className={playing !== null && i < Math.min(30, Math.round((wordIdx + 1) / Math.max(1, verses[0]?.text.split(/\s+/).length || 1) * 30)) ? 'on' : ''}
              style={{ height: 6 + ((i * 7) % 14) }} />
          ))}
        </div>
        <button className="chip" style={{ background: '#f3eee0' }} onClick={() => setPop('reciter')}>
          {(RECITERS.find((r) => r.key === reciter) || RECITERS[0]).name} <Icon n="chev" s={12} />
        </button>
        <button className="chip" style={{ background: '#f3eee0' }} onClick={() => setPop('tafsir')}>
          {(TAFSIRS.find((t) => t.key === tafsirKey) || TAFSIRS[0]).name} <Icon n="chev" s={12} />
        </button>
      </div>
      {pop === 'reciter' && (
        <div className="pop" style={{ position: 'absolute', bottom: 56, left: 12 }} onClick={(e) => e.stopPropagation()}>
          <h5>القارئ</h5>
          <div className="row">
            {RECITERS.map((r) => (
              <button key={r.key} className={`opt ${reciter === r.key ? 'on' : ''}`} onClick={() => { setReciter(r.key); setPop(null); }}>{r.name}</button>
            ))}
          </div>
        </div>
      )}
      {pop === 'tashmi' && (
        <div className="pop" style={{ position: 'absolute', top: 46, left: 12, zIndex: 40 }} onClick={(e) => e.stopPropagation()}>
          <h5>وضع التسميع</h5>
          <div className="row">
            {[25, 50, 75, 100].map((l) => (
              <button key={l} className={`opt ${hideLevel === l ? 'on' : ''}`}
                onClick={() => { setHideLevel(l); setRevealed([]); say(l === 100 ? 'الآيات اتخفت — اضغط أي كلمة عشان تظهر' : `اتخفى ${arNum(l)}٪ من آخر الآيات`); }}>
                {l === 100 ? 'الكل' : <span dir="ltr">{arNum(l)}٪</span>}
              </button>
            ))}
          </div>
          <h5 style={{ marginTop: 10 }}>تكرار التلاوة</h5>
          <div className="row">
            {[1, 2, 3, 5].map((n) => (
              <button key={n} className={`opt ${repeat === n ? 'on' : ''}`} onClick={() => setRepeat(n)}>×{arNum(n)}</button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
            <button className="opt" onClick={() => { setHideLevel(0); setRevealed([]); setPop(null); }}>إظهار الكل</button>
            <button className="opt" onClick={() => setRevealed([])}>إعادة الإخفاء</button>
            <button className="opt" onClick={() => setPop(null)}>تم</button>
          </div>
        </div>
      )}
      {pop === 'drill' && (
        <div className="pop" style={{ position: 'absolute', top: 46, left: 12, zIndex: 41 }} onClick={(e) => e.stopPropagation()}>
          <h5>أكمل الآية</h5>
          <div className="row">
            <button className="opt" onClick={() => startDrill(3)}>كل ٣ كلمات</button>
            <button className="opt" onClick={() => startDrill(4)}>كل ٤ كلمات</button>
            <button className="opt" onClick={() => startDrill('rnd')}>عشوائي</button>
          </div>
          <h5 style={{ marginTop: 10 }}>سؤال سريع</h5>
          <div className="row">
            <button className="opt" onClick={askQ}>اسأل سؤالًا</button>
          </div>
          {drill && (
            <button className="opt" style={{ width: '100%', marginTop: 10 }} onClick={() => { setDrill(null); setPop(null); }}>إيقاف التدريب</button>
          )}
          <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
            <button className="opt" style={{ flex: 1 }} onClick={() => setPop(null)}>تم</button>
          </div>
        </div>
      )}
    </div>
  );

  useEffect(() => {
    const el = sheetRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setSheetH(Math.round(el.getBoundingClientRect().height) || 300));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!simOpen) return;
    leftcolRef.current?.scrollTo({ top: 0 });
    const pb = document.querySelector('.pboard');
    if (pb) pb.scrollTop = 0;
  }, [simOpen]);

  const selTools = (
    <div className="seltools">
      <button className="hi" onClick={() => { setTafsirKey('muyassar'); say('التفسير مربوط بالآية المحددة'); }}><Icon n="tafsir" s={15} /> تفسير</button>
      <button onClick={() => playAyah(0)}><Icon n="ayah" s={15} /> تشغيل</button>
      <button onClick={() => setFontSize((f) => Math.min(44, f + 3))}><Icon n="zoom" s={15} /> تكبير</button>
      <button onClick={() => { setPinned((p) => !p); say(pinned ? 'البطاقة اتحررت' : 'البطاقة اتثبتت'); }}><Icon n="pin" s={15} /> تثبيت</button>
      <button onClick={() => { navigator.clipboard?.writeText(verses.map((v) => v.text).join(' ')); say('الآيات اتنسخت'); }}><Icon n="copy" s={15} /> نسخ</button>
    </div>
  );

  const noteBox = (
    <div className="note-wrap">
      <div className="note">
        <h6><Icon n="pen" s={13} /> ملاحظة الحصة</h6>
        <p contentEditable suppressContentEditableWarning onBlur={(e) => setNote(e.currentTarget.innerText)}>{note}</p>
      </div>
    </div>
  );

  const simLabel = (h: SimHit) =>
    `${chapters.find((c) => c.id === h.s)?.name_arabic || h.s} ${arNum(h.a)}`;

  const simRows = (
    <>
        {simLoad === 'loading' && (
          <div className="sim-note">بجهّز فهرس المصحف… {arNum(simProg.done)} من {arNum(simProg.total)}</div>
        )}
        {simLoad === 'error' && <div className="sim-note">تعذّر تحميل نص المصحف. جرّب تاني.</div>}
        {simLoad === 'ready' && !simItems.length && (
          <div className="sim-note">مفيش تشابه واضح مع الآيات اللي على اللوحة.</div>
        )}
        {simItems.map((h) => (
          <div className="sim-row" key={h.key}>
            <div className="sim-top">
              <b>{simLabel(h)}</b>
              <span className="sim-tag">تشبه الآية {arNum(h.matchAyah)}</span>
            </div>
            <div className="sim-text">
              {h.raw.map((w, i) => (
                <Fragment key={i}>
                  <span className={i >= h.hi[0] && i < h.hi[0] + h.hi[1] ? 'same' : ''}>{w}</span>{' '}
                </Fragment>
              ))}
            </div>
            <button className="sim-ins" onClick={() => insertText('similar', `متشابه · ${simLabel(h)}`, h.raw.join(' '))}>
              أدرج
            </button>
          </div>
        ))}
    </>
  );

  const simCard = simOpen ? (
    <div className="ayah-card sim-card">
      <div className="ayah-head">
        <span className="ttl">المتشابهات</span>
        <span className="sub">{surahName} {RNG(from, to)}</span>
        <button className="ibtn" style={{ width: 24, height: 24, border: 'none' }} onClick={() => setSimOpen(false)}>
          <Icon n="close" s={13} />
        </button>
      </div>
      <div className="sim-body">{simRows}</div>
    </div>
  ) : null;

  const simSheet = simOpen ? (
    <div className="simsheet phone-only">
      <div className="grab" />
      <div className="simsheet-head">
        <b>المتشابهات</b>
        <span className={toast ? 'says' : ''}>{toast || `${surahName} ${RNG(from, to)}`}</span>
        <button className="ibtn" onClick={() => setSimOpen(false)}><Icon n="close" s={15} /></button>
      </div>
      <div className="sim-sheet-body">{simRows}</div>
    </div>
  ) : null;

  const expDate = new Date().toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
  const expText = [
    `تسميع — سورة ${surahName} (الآيات ${RNG(from, to)})`,
    ...(student ? [`الطالب: ${student}`] : []),
    `التاريخ: ${expDate}`,
    `عدد الأخطاء: ${arNum(mistakes.length)}`,
    '',
    ...mistakes.map((m, i) => `${arNum(i + 1)}. ${m.word} — ${surahName} ${arNum(Number(m.key.split(':')[1]))}${m.n > 1 ? ` (تكرر ${arNum(m.n)} مرات)` : ''}`),
    '',
    'ملاحظة: الكلمات اللي تحتها خط في التسميع، راجعها مع الطالب قبل الحصة الجاية.',
  ].filter((l) => l !== '' || true).join('\n');

  const copyExp = async () => {
    try {
      await navigator.clipboard.writeText(expText);
      setExpCopied('تم نسخ النص ✓');
    } catch {
      const ta = document.querySelector('.exp-txt') as HTMLTextAreaElement | null;
      let ok = false;
      if (ta) { ta.focus(); ta.select(); try { ok = document.execCommand('copy'); } catch { ok = false; } }
      setExpCopied(ok ? 'تم نسخ النص ✓' : 'حدّد النص وانسخه يدوياً');
    }
    window.setTimeout(() => setExpCopied(''), 3000);
  };

  useEffect(() => {
    if (!expOpen || !mistakes.length) { setExpImg(''); return; }
    const W = 760, rowH = 46, bandH = 104;
    const rowsTop = 12 + bandH + 4;
    const H = rowsTop + mistakes.length * rowH + 58;
    const c = document.createElement('canvas');
    const dpr = 2;
    c.width = W * dpr; c.height = H * dpr;
    const x = c.getContext('2d');
    if (!x) return;
    x.scale(dpr, dpr);
    const F = (w: number, sz: number) => `${w} ${sz}px "Noto Naskh Arabic","Amiri",serif`;
    x.fillStyle = '#fbf7ea'; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#cdb06a'; x.lineWidth = 3; x.strokeRect(12, 12, W - 24, H - 24);
    x.fillStyle = '#1f3d33'; x.fillRect(12, 12, W - 24, bandH);
    x.direction = 'rtl'; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
    x.fillStyle = '#f4e6c3'; x.font = F(600, 31);
    x.fillText('دفتر الأخطاء', W - 44, 64);
    x.fillStyle = '#d9c89a'; x.font = F(400, 17);
    const sub = `سورة ${surahName} · الآيات ${RNG(from, to)}${student ? ' · ' + student : ''}`;
    x.fillText(sub, W - 44, 92);
    x.fillStyle = '#1f3d33'; x.font = F(600, 19); x.textAlign = 'left';
    x.fillText(`${arNum(mistakes.length)} كلمة`, 44, 64);
    mistakes.forEach((m, i) => {
      const top = rowsTop + i * rowH;
      const base = top + 29;
      x.strokeStyle = '#e8dfc8'; x.lineWidth = 1;
      x.beginPath(); x.moveTo(40, top + rowH); x.lineTo(W - 40, top + rowH); x.stroke();
      x.direction = 'rtl'; x.textAlign = 'right';
      x.fillStyle = '#2b2a24'; x.font = F(600, 24);
      const word = m.word.length > 24 ? m.word.slice(0, 23) + '…' : m.word;
      x.fillText(word, W - 52, base);
      const ww = x.measureText(word).width;
      x.fillStyle = '#8a7f5f'; x.font = F(400, 16);
      const ref = `${surahName} ${arNum(Number(m.key.split(':')[1]))}`;
      x.fillText(ref, W - 52 - ww - 14, base);
      if (m.n > 1) {
        const rw = x.measureText(ref).width;
        x.fillStyle = '#b4453a'; x.font = F(600, 16);
        x.fillText(`×${arNum(m.n)}`, W - 52 - ww - 14 - rw - 12, base);
      }
    });
    x.textAlign = 'center'; x.fillStyle = '#8a7f5f'; x.font = F(400, 15);
    x.fillText(`${expDate} · سبورة الإمام الذكية`, W / 2, H - 30);
    setExpImg(c.toDataURL('image/png'));
  }, [expOpen, mistakes, surahName, from, to, student]);

  const mistakeCard = mistakes.length ? (
    <div className="ayah-card err-card">
      <div className="ayah-head">
        <span className="ttl">دفتر الأخطاء</span>
        <span className="chip" style={{ fontSize: 10.5 }}>{arNum(mistakes.length)} كلمة</span>
        <button className="err-clear" onClick={() => setExpOpen(true)}>تصدير</button>
        <button className="err-clear" onClick={() => setMistakes([])}>مسح</button>
      </div>
      <div className="err-body">
        {mistakes.map((m) => (
          <div className="err-row" key={m.id}>
            <span className="err-w">{m.word}</span>
            <span className="err-ref">{surahName} {arNum(Number(m.key.split(':')[1]))}</span>
            {m.n > 1 && <span className="err-n" dir="ltr">×{arNum(m.n)}</span>}
            <button className="err-x" onClick={() => setMistakes((p) => p.filter((x) => x.id !== m.id))}><Icon n="close" s={11} /></button>
          </div>
        ))}
      </div>
    </div>
  ) : null;

  const cardsList = (
    <>
      {cards.map((c) => (
        <div key={c.id} className="ayah-card">
          <div className="ayah-head">
            <span className="ttl">{c.title}</span>
            <button className="ibtn" style={{ width: 24, height: 24, border: 'none' }} onClick={() => setCards((prev) => prev.filter((x) => x.id !== c.id))}>
              <Icon n="close" s={13} />
            </button>
          </div>
          <div style={{ padding: '14px 16px 16px', fontFamily: "'Noto Naskh Arabic',serif", fontSize: 15.5, lineHeight: 1.9 }}>{c.body}</div>
        </div>
      ))}
    </>
  );

  const insCards = (
    <>
      {insAyat.map((x) => {
        const nm = chapters.find((c) => c.id === x.s)?.name_arabic || String(x.s);
        return (
          <div className="ayah-card" key={x.id}>
            <div className="ayah-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="ttl">آية · {nm} {x.b > x.a ? RNG(x.a, x.b) : arNum(x.a)}</span>
                <span className="sub">مثبتة على اللوحة</span>
              </div>
              <button className="ibtn" style={{ width: 24, height: 24, border: 'none' }} onClick={() => setInsAyat((prev) => prev.filter((y) => y.id !== x.id))}>
                <Icon n="close" s={13} />
              </button>
            </div>
            <div className="ins-ayah">
              {x.parts.map((p) => (
                <span key={p.n}>{p.t} <span className="num">{arNum(p.n)}</span>{' '}</span>
              ))}
            </div>
            <div className="ins-taf">
              <b>{(TAFSIRS.find((t) => t.key === x.tafKey) || TAFSIRS[0]).name} · {nm} {arNum(x.a)}</b>
              {x.taf || 'التفسير مش متاح دلوقتي.'}
            </div>
            <div className="ayah-foot">
              <button className="play" onClick={() => playIns(x)} aria-label="تشغيل التلاوة">
                {insPlaying === x.id
                  ? <svg viewBox="0 0 24 24" style={{ width: 15, height: 15, fill: '#fff' }}><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>
                  : <svg viewBox="0 0 24 24" style={{ width: 15, height: 15, fill: '#fff' }}><path d="M8 5l12 7-12 7z" /></svg>}
              </button>
              <span className="chip" style={{ background: '#f3eee0' }}>
                {(RECITERS.find((r) => r.key === x.reciter) || RECITERS[0]).name}
              </span>
            </div>
          </div>
        );
      })}
    </>
  );

  const cardsColumn = (
    <>
      <div>
        <div className="lesson-ttl">تسميع سورة {surahName}</div>
        <div className="lesson-sub">الحصة اليوم · 9:30 م · 45 دقيقة</div>
        <svg width="128" height="10" className="lesson-rule"><path d="M2 6c30-4 66-4 124-2" stroke="#c9a227" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity=".55" /></svg>
      </div>

      {simCard}
      {mistakeCard}

      {insCards}

      <div className="ayah-card" style={{ transform: 'rotate(1.1deg)' }}>
        <div className="ayah-head" style={{ paddingTop: 15 }}>
          <span className="ttl">حديث · {hadith.s}</span>
          <span className="chip gold" style={{ fontSize: 10.5 }}>أُدرج في اللوحة</span>
        </div>
        <div style={{ padding: '12px 18px 13px', fontFamily: "'Noto Naskh Arabic',serif", fontSize: 17, lineHeight: 1.7, textAlign: 'right' }}>
          {hadith.t}
        </div>
      </div>

      <div className="ayah-card" style={{ borderColor: '#dcd3bb' }}>
        <div className="ayah-head" style={{ background: '#fbf7ec' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="ttl">التفسير · {(TAFSIRS.find((t) => t.key === tafsirKey) || TAFSIRS[0]).name}</span>
            <span className="sub">{surahName} {arNum(from)}</span>
          </div>
          <span className="chip gold" style={{ fontSize: 10.5 }}>تابع الآية المحددة</span>
        </div>
        <div className="taf-body">
          {tafsirLoading ? 'جارٍ تحميل التفسير…' : tafsirText || 'التفسير مش متاح دلوقتي.'}
        </div>
        <div style={{ padding: '12px 16px 14px', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {TAFSIRS.filter((t) => ['jalalayn', 'ibnkathir', 'saadi'].includes(t.key)).map((t) => (
            <button key={t.key} className="chip" onClick={() => setTafsirKey(t.key)}>{t.name}</button>
          ))}
          <button className="chip" style={{ background: '#eef3ef', color: '#3d6b58' }} onClick={() => setPop('tafsir')}>+{arNum(Math.max(0, TAFSIRS.length - 3))}</button>
        </div>
      </div>

      {cardsList}
    </>
  );

  const ftDown = (e: any) => {
    const host = (e.currentTarget as HTMLElement).closest('.win') as HTMLElement | null;
    if (!host) return;
    const r = host.getBoundingClientRect();
    ftDrag.current = { dx: e.clientX - (r.left + ftPos.x * r.width), dy: e.clientY - (r.top + ftPos.y * r.height), rect: r };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const ftMove = (e: any) => {
    const d = ftDrag.current;
    if (!d) return;
    const x = (e.clientX - d.dx - d.rect.left) / d.rect.width;
    const y = (e.clientY - d.dy - d.rect.top) / d.rect.height;
    setFtPos({ x: Math.min(0.8, Math.max(0.02, x)), y: Math.min(0.84, Math.max(0.02, y)) });
  };
  const ftUp = () => { ftDrag.current = null; };
  const toggleFt = () => {
    const next = !ft;
    setFt(next);
    if (next && typeof window !== 'undefined' && window.matchMedia('(max-width:860px)').matches) setSheetOpen(false);
  };

  /* ---------- stage 10: one mushaf page on the board that turns by swiping ---------- */
  const pgRegion = () => {
    const b = boardRef.current;
    const bh = b?.clientHeight || 700;
    const bx = b?.getBoundingClientRect();
    const ay = b?.querySelector('.ayahwrap')?.getBoundingClientRect();
    const x0 = 16;
    const x1 = bx && ay ? Math.round(ay.left - bx.left - 14) : 559;
    const y0 = bx && ay ? Math.round(Math.max(12, ay.top - bx.top)) : 92;
    return { x0, x1, bh, y0 };
  };
  const placePage = (pg: number): BoardPage => {
    const r = pgRegion();
    const w = Math.max(150, Math.min(273, Math.max(120, r.x1 - r.x0)));
    const y = Math.max(12, Math.min(r.y0, r.bh - Math.round(w * 2) - 12));
    return { page: pg, w, x: Math.round(r.x1 - w), y, full: false };
  };
  const turnPage = (d: 1 | -1) => {
    const p = pageObj;
    if (!p) return;
    const next = Math.min(PAGES, Math.max(1, p.page + d));
    if (next === p.page) { say(d > 0 ? 'دي آخر صفحة في المصحف' : 'دي أول صفحة في المصحف'); return; }
    setPageObj({ ...p, page: next });
    setPgDir(d);
    setPgKey((k) => k + 1);
  };
  const insertPage = () => {
    const pg = pagePick ?? pageNo;
    if (!pg) return;
    if (pageObj) {
      if (pageObj.page === pg) { setPop(null); say('الصفحة دي على اللوحة'); return; }
      const d: 1 | -1 = pg > pageObj.page ? 1 : -1;
      setPageObj({ ...pageObj, page: pg });
      setPgDir(d);
      setPgKey((k) => k + 1);
      setPop(null);
      say(`اتقلب لصفحة ${arNum(pg)}`);
      return;
    }
    setPageObj(placePage(pg));
    setPgDir(1);
    setPgKey((k) => k + 1);
    setPop(null);
    const phone = typeof window !== 'undefined' && window.matchMedia('(max-width:860px)').matches;
    if (phone) setSheetOpen(false);
    say(phone
      ? 'صفحة المصحف نزلت في اللوحة — اسحبها يمين أو شمال لتقليبها'
      : 'صفحة المصحف على اللوحة — اسحبها لتقليبها، واقفلها ترجع الكروت');
  };
  const pgClose = () => setPageObj(null);
  const pgDown = (e: any) => {
    const p = pageObj;
    if (!p) return;
    const host = (e.currentTarget as HTMLElement).closest('.board') as HTMLElement | null;
    if (!host) return;
    const r = host.getBoundingClientRect();
    pgDrag.current = { dx: e.clientX - (r.left + p.x), dy: e.clientY - (r.top + p.y), rect: r };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const pgMove = (e: any) => {
    const d = pgDrag.current;
    const p = pageObj;
    if (!d || !p) return;
    const x = Math.max(-p.w + 60, Math.min(d.rect.width - 60, e.clientX - d.dx - d.rect.left));
    const y = Math.max(-40, Math.min(d.rect.height - 80, e.clientY - d.dy - d.rect.top));
    setPageObj({ ...p, x, y });
  };
  const pgUp = () => { pgDrag.current = null; };
  const pgZoom = (f: number) => {
    const p = pageObj;
    if (!p) return;
    const maxW = (boardRef.current?.clientWidth || 900) - 30;
    setPageObj({ ...p, w: Math.max(160, Math.min(maxW, Math.round(p.w * f))) });
  };
  const pgFull = () => {
    const p = pageObj;
    if (!p) return;
    const b = boardRef.current;
    const bw = b?.clientWidth || 1000;
    const bh = b?.clientHeight || 700;
    if (p.full) {
      const pr = p.prev || { w: 273, x: 60, y: 70 };
      setPageObj({ ...p, w: pr.w, x: pr.x, y: pr.y, full: false, prev: undefined });
    } else {
      const w = Math.round(Math.min(bw - 30, (bh - 40) / 2));
      setPageObj({ ...p, prev: { w: p.w, x: p.x, y: p.y }, full: true, w, x: Math.round((bw - w) / 2), y: 12 });
    }
  };
  const pgSwipeDown = (e: React.PointerEvent) => { pgSwipe.current = { x: e.clientX, y: e.clientY, done: false }; };
  /* the page turns the moment the gesture is clearly a flat sideways swipe,
     so a browser that cancels the pointer mid-gesture cannot swallow it */
  const pgSwipeMove = (e: React.PointerEvent) => {
    const s = pgSwipe.current;
    if (!s || s.done) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) >= 55 && Math.abs(dy) <= 26 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      s.done = true;
      turnPage(dx > 0 ? 1 : -1);
    }
  };
  const pgSwipeUp = () => { pgSwipe.current = null; };

  /* the next and previous page load in the background, so a turn never shows a blank */
  useEffect(() => {
    if (!pageObj) return;
    [pageObj.page - 1, pageObj.page + 1].forEach((n) => {
      if (n >= 1 && n <= PAGES) { const im = new Image(); im.src = pageSrc(n); }
    });
  }, [pageObj?.page]);

  /* arrow keys turn the page too, the same way the swipe does */
  useEffect(() => {
    if (!pageObj) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA)$/.test(t.tagName)) return;
      if (e.key === 'ArrowLeft') turnPage(1);
      else if (e.key === 'ArrowRight') turnPage(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pageObj]);

  const ftimer = (
    <div className="ftimer" style={{ left: `${ftPos.x * 100}%`, top: `${ftPos.y * 100}%` }}>
      <div className="fth" onPointerDown={ftDown} onPointerMove={ftMove} onPointerUp={ftUp} onPointerCancel={ftUp}>
        <Icon n="clock" s={15} />
        <b dir="ltr">{fmtTime(timer)}</b>
      </div>
      <button className="fib" onClick={() => setRunning((r) => !r)} aria-label="تشغيل"><Icon n={running ? 'pause' : 'play'} s={14} /></button>
      <button className="fib" onClick={() => { setTimer(0); setRunning(false); }} aria-label="تصفير"><Icon n="reset" s={14} /></button>
      <button className="fib" onClick={() => setFt(false)} aria-label="إخفاء"><Icon n="close" s={13} /></button>
    </div>
  );

  const dock = (
    <div className="dock">
      <div className="ditem">
        <Icon n="clock" s={18} />
        <div className="col"><span className="k">مؤقت الحصة</span><span className="v">{fmtTime(timer)}</span></div>
        <button className="ibtn" style={{ width: 26, height: 26, border: 'none' }} onClick={() => setRunning((r) => !r)}>
          <Icon n={running ? 'pause' : 'play'} s={15} />
        </button>
        <button className={`ibtn ${ft ? 'on' : ''}`} style={{ width: 26, height: 26, border: 'none' }} title="مؤقت عائم" onClick={toggleFt}>
          <Icon n="pin" s={15} />
        </button>
      </div>
      <div className="dsep" />
      <div className="ditem">
        <Icon n="users" s={18} />
        <div className="col"><span className="k">الفريقان</span>
          <div className="score">
            <span className="sbox a"><b onClick={() => setTeams((t) => ({ ...t, a: t.a + 1 }))}>أ {arNum(teams.a)}</b></span>
            <span className="sbox b"><b onClick={() => setTeams((t) => ({ ...t, b: t.b + 1 }))}>ب {arNum(teams.b)}</b></span>
          </div>
        </div>
      </div>
      <div className="dsep" />
      <button className="dbtn" onClick={openStudent}>
        <Icon n="shuffle" s={16} /> اختيار طالب
      </button>
      <div className="dsep" />
      <div className="ditem">
        <div className="col"><span className="k">تقدم الدرس</span><span className="v">{arNum(progress)} <small>من {arNum(span)} آيات</small></span></div>
        <div className="bar"><i style={{ width: `${(progress / span) * 100}%` }} /></div>
      </div>
      <div className="dsep" />
      <div className="ditem">
        <div className="col"><span className="k">تقييم اليوم</span>
          <div className="stars">
            {[1, 2, 3, 4, 5].map((i) => (
              <button key={i} onClick={() => setStars(i)}>
                <svg viewBox="0 0 24 24" className={i <= stars ? '' : 'off'}><path d={P.star[0]} /></svg>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="dsep" />
      <button className="ditem" style={{ background: 'none' }} onClick={() => setFocusMode((f) => !f)}>
        <Icon n="bulb" s={18} />
        <div className="col"><span className="k">إضاءة تركيز</span><span className="v">{focusMode ? 'مُشغّلة' : 'مطفية'}</span></div>
        <div className={`tgl ${focusMode ? 'on' : ''}`} />
      </button>
      <div style={{ flex: '1 1 auto' }} />
      <button className="btn" style={{ padding: '11px 16px', fontSize: 12.5 }} onClick={() => say('الحفظ في ملف الطالب بيشتغل لما السبورة تتستضيف على الدومين.')}>
        <Icon n="board" s={16} /> حفظ في ملف الطالب
      </button>
    </div>
  );

  return (
    <div className="win" ref={winRef} style={{ ['--sheetH' as any]: `${sheetH}px` }}>
      {/* ============ desktop ============ */}
      <div className="topbar desktop-only">
        <div className="brand">
          <div className="mark">س</div>
          <div>
            <div className="nm">سبورة الدرس</div>
            <div className="cr">أكاديمية الإمام · حصة {launch.student || 'أحمد محمود'}</div>
          </div>
          <div className="vr" />
          <button className="chip" onClick={() => setPop(pop === 'surah' ? null : 'surah')}>
            <Icon n="ayah" s={14} /> سورة {surahName}
          </button>
          <button className="chip gold" onClick={() => setPop(pop === 'range' ? null : 'range')}>
            الآيات {RNG(from, to)}
          </button>
        </div>
        <div className="topacts">
          {launch.back && (
            <button className="chip" onClick={() => { try { window.location.href = launch.back!; } catch { /* ignore */ } }}>
              <Icon n="chev" s={13} /> رجوع للحصة
            </button>
          )}
          <div className="save"><Icon n="check" s={15} /> محفوظة تلقائيًا</div>
          <button className="btn" onClick={() => { navigator.clipboard?.writeText('https://files.instinct.com/3b1l38cfl0s9'); say('لينك اللوحة اتنسخ'); }}>
            <Icon n="share" s={16} /> مشاركة اللوحة
          </button>
          <button className="ibtn" onClick={() => setPop(pop === 'more' ? null : 'more')}><Icon n="more" s={17} /></button>
        </div>
      </div>

      <div className="main desktop-only">
        <div className="rail">
          {railItems.map((it, i) => it.k === 'div' ? <div className="rdiv" key={i} /> : (
            <button key={it.k} className={`tool ${(it as any).gold ? 'gold' : ''} ${tool === it.k || pop === it.k ? 'on' : ''}`} onClick={() => onRail(it.k)}>
              <Icon n={it.k} s={19} /><span>{it.n}</span>
            </button>
          ))}
        </div>

        <div className={`board ${focusMode ? 'focus' : ''} ${pageObj ? 'pageon' : ''}`} data-t={themeAttr} data-p={paper} ref={boardRef}>
          <div className="dots" />

          {pageObj && (
            <div className="pageobj" style={{ left: pageObj.x, top: pageObj.y, width: pageObj.w, zIndex: 0 }}>
              <img
                key={`${pageObj.page}-${pgKey}`}
                className={`pgimg ${pgDir > 0 ? 'tin-next' : 'tin-prev'}`}
                src={pageSrc(pageObj.page)}
                alt={`صفحة ${pageObj.page}`}
                draggable={false}
                onPointerDown={pgSwipeDown}
                onPointerMove={pgSwipeMove}
                onPointerUp={pgSwipeUp}
                onPointerCancel={() => { pgSwipe.current = null; }}
              />
            </div>
          )}

          <div className="drawlayer" ref={drawRef} style={{ pointerEvents: isDrawTool ? 'auto' : 'none', cursor: isDrawTool ? 'crosshair' : 'default' }}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up}>
            {svgStrokes}
          </div>

          <div className="leftcol" ref={leftcolRef}>{cardsColumn}</div>

          <div className="ayahwrap" style={{ right: ayahPos.right, top: ayahPos.top }}>
            {cardSel && selTools}
            <div style={{ position: 'relative' }}>
              {cardSel && <div className="sel"><b /><b /><b /><b /></div>}
              {ayahCardBody}
            </div>
          </div>

          {noteBox}
          {pageObj && (
            <div className={`pageh ${pageObj.w < 240 ? 'mini' : ''}`} style={{ left: pageObj.x + 6, top: pageObj.y + 6, zIndex: pageObj.full ? 12 : 9 }}>
              <div className="grab" onPointerDown={pgDown} onPointerMove={pgMove} onPointerUp={pgUp} onPointerCancel={pgUp}>
                <button className="tarrow" onPointerDown={(e) => e.stopPropagation()} onClick={() => turnPage(1)} title="الصفحة التالية">‹</button>
                <span>صفحة {arNum(pageObj.page)}</span>
                <button className="tarrow" onPointerDown={(e) => e.stopPropagation()} onClick={() => turnPage(-1)} title="الصفحة السابقة">›</button>
              </div>
              <button onClick={() => pgZoom(1.15)} title="أكبر">+</button>
              <button onClick={() => pgZoom(0.87)} title="أصغر">−</button>
              <button className={pageObj.full ? 'on' : ''} onClick={pgFull} title="صفحة كاملة"><Icon n="board" s={13} /></button>
              <button onClick={pgClose} title="إغلاق"><Icon n="close" s={12} /></button>
            </div>
          )}
          {dock}
        </div>
      </div>

      {/* ============ phone ============ */}
      <div className="phead phone-only">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div className="mark">س</div>
          <div>
            <div className="ttl">سبورة الدرس</div>
            <div className="sub">{launch.student || 'أحمد محمود'} · سورة {surahName}</div>
          </div>
        </div>
        <div className="acts">
          {launch.back && (
            <button className="chip" style={{ fontFamily: 'inherit' }} onClick={() => { try { window.location.href = launch.back!; } catch { /* ignore */ } }}>
              <Icon n="chev" s={12} /> الحصة
            </button>
          )}
          <button className="ibtn" onClick={() => setPop(pop === 'more' ? null : 'more')}><Icon n="more" s={17} /></button>
          <button className="ibtn" onClick={() => say('لينك اللوحة اتنسخ')}><Icon n="share" s={17} /></button>
        </div>
      </div>

      <div className="pstrip phone-only">
        <button className="chip" onClick={() => setRunning((r) => !r)}><Icon n="clock" s={13} /> {fmtTime(timer)}</button>
        <span className="chip green">فريق أ {arNum(teams.a)}</span>
        <span className="chip gold">فريق ب {arNum(teams.b)}</span>
        <span className="chip"><Icon n="check" s={13} /> محفوظة</span>
      </div>

      <div className="pboard phone-only" data-t={themeAttr} data-p={paper}>
        <div className="dots" />
        <div className="pstack" style={{ position: 'relative', zIndex: 2 }}>
          <div style={{ position: 'relative' }}>
            {ayahCardBody}
          </div>
          {pageObj && (
            <div className="pagecard">
              <div className="pch">
                <span><Icon n="ayah" s={13} /> صفحة {arNum(pageObj.page)} من {arNum(PAGES)}</span>
                <span className="pgturn">
                  <button className="ibtn" onPointerDown={(e) => e.stopPropagation()} onClick={() => turnPage(1)} title="الصفحة التالية">‹</button>
                  <button className="ibtn" onPointerDown={(e) => e.stopPropagation()} onClick={() => turnPage(-1)} title="الصفحة السابقة">›</button>
                  <button className="ibtn" onClick={pgClose} title="إغلاق"><Icon n="close" s={13} /></button>
                </span>
              </div>
              <img
                key={`${pageObj.page}-${pgKey}`}
                className={`pgimg ${pgDir > 0 ? 'tin-next' : 'tin-prev'}`}
                src={pageSrc(pageObj.page)}
                alt={`صفحة ${pageObj.page}`}
                draggable={false}
                onPointerDown={pgSwipeDown}
                onPointerMove={pgSwipeMove}
                onPointerUp={pgSwipeUp}
                onPointerCancel={() => { pgSwipe.current = null; }}
              />
            </div>
          )}
          {insCards}
          {mistakeCard}
          {cardsList}
          <div className="note-wrap">
            <div className="note">
              <h6><Icon n="pen" s={13} /> ملاحظة الحصة</h6>
              <p contentEditable suppressContentEditableWarning onBlur={(e) => setNote(e.currentTarget.innerText)}>{note}</p>
            </div>
          </div>
        </div>
      </div>

      {simSheet}

      <div className={`sheet phone-only ${sheetOpen ? '' : 'closed'}`} ref={sheetRef}>
          <div className="grab" onClick={() => setSheetOpen((o) => !o)} />
          <div className="hd" onClick={() => setSheetOpen((o) => !o)} style={{ cursor: 'pointer' }}><b>أدوات الدرس</b><span className={toast ? 'says' : ''}>{toast || (sheetOpen ? 'اسحب لأسفل للإخفاء' : 'اسحب لأعلى للمزيد')}</span></div>
          <div className="ins">
            <button className="i on" onClick={() => setPop('ayah')}><Icon n="ayah" s={16} />آية</button>
            <button className="i" onClick={() => setPop('tafsir')}><Icon n="tafsir" s={16} />تفسير</button>
            <button className="i" onClick={() => setPop('hadith')}><Icon n="hadith" s={16} />حديث</button>
            <button className="i" onClick={() => setPop('dua')}><Icon n="dua" s={16} />دعاء</button>
            <button className="i" onClick={runSim}><Icon n="link" s={16} />متشابهات</button>
            <button className="i" onClick={() => setPop(pop === 'bg' ? null : 'bg')}><Icon n="bg" s={16} />خلفية</button>
          </div>
          <div className="grid">
            <button className={`gcard ${ft ? 'on' : ''}`} onClick={toggleFt}>
              <Icon n="pin" s={17} /><div><div className="k">مؤقت عائم</div><div className="v">{ft ? `مثبّت · ${fmtTime(timer)}` : fmtTime(timer)}</div></div>
            </button>
            <div className="gcard"><Icon n="users" s={17} /><div><div className="k">الفريقان</div><div className="v">{PAIR(teams.a, teams.b)}</div></div></div>
            <button className="gcard" onClick={() => setFocusMode((f) => !f)}><Icon n="bulb" s={17} /><div><div className="k">إضاءة تركيز</div><div className="v">{focusMode ? 'مُشغّلة' : 'مطفية'}</div></div></button>
            <button className="gcard" onClick={openStudent}>
              <Icon n="shuffle" s={17} /><div><div className="k">طالب عشوائي</div><div className="v">{student ? student.split(' ')[0] : 'اختيار'}</div></div>
            </button>
          </div>
          <div className="pbar">
            <button className={`t ${tool === 'pen' ? 'on' : ''}`} onClick={() => setTool('pen')}><Icon n="pen" s={19} />قلم</button>
            <button className={`t ${tool === 'eraser' ? 'on' : ''}`} onClick={() => setTool('eraser')}><Icon n="eraser" s={19} />ممحاة</button>
            <button className="t" onClick={() => setPop('shapes')}><Icon n="shapes" s={19} />أشكال</button>
            <button className="t" onClick={() => say('الحفظ في ملف الطالب بيشتغل لما السبورة تتستضيف.')}><Icon n="board" s={19} />حفظ اللوحة</button>
            <button className="t" onClick={() => setPop('bg')}><Icon n="more" s={19} />المزيد</button>
          </div>
        </div>

      {ft && ftimer}
      {pop && popFor(pop)}
      {show && (
        <div className="pwin" onClick={() => setShow(false)}>
          <div className="pwin-card" onClick={(e) => e.stopPropagation()}>
            <div className="pwin-head">
              <div className="who">{student || 'طالب'}</div>
              <div className="meta">{surahName} · الآيات {RNG(from, to)} · {to - from + 1 > 2 ? 'دور التلاوة' : 'دور التسميع'}</div>
              <button className="ibtn" onClick={() => setShow(false)}><Icon n="close" s={16} /></button>
            </div>
            <div className="pwin-text">
              {verses.length ? verses.map((v, i) => <span key={v.key}>{ayahText(v, i)} </span>) : 'جارٍ التحميل…'}
            </div>
            <div className="pwin-foot">
              <div className={`mini ${mini === 0 ? 'done' : ''}`}>
                <Icon n="clock" s={15} />
                <b dir="ltr">{arNum(Math.floor(mini / 60))}:{arNum(String(mini % 60).padStart(2, '0'))}</b>
                <button className="ibtn" onClick={() => { if (mini === 0) { setMini(60); setMiniRun(true); return; } setMiniRun((r) => !r); }}>
                  {miniRun ? 'إيقاف' : mini === 0 ? 'من جديد' : 'تشغيل'}
                </button>
              </div>
              <div className="presets">
                {[60, 120, 180].map((s) => (
                  <button key={s} className={`opt ${mini === s ? 'on' : ''}`} onClick={() => { setMini(s); setMiniRun(false); }}>{arNum(s / 60)} د</button>
                ))}
              </div>
              <div style={{ flex: '1 1 auto' }} />
              <button className="opt" onClick={() => setStudent(STUDENTS[Math.floor(Math.random() * STUDENTS.length)])}>طالب آخر</button>
            </div>
          </div>
        </div>
      )}
      {expOpen && (
        <div className="expwrap" onClick={() => setExpOpen(false)}>
          <div className="exp" onClick={(e) => e.stopPropagation()}>
            <div className="exp-head">
              <span className="ttl">تصدير دفتر الأخطاء</span>
              <button className="ibtn" style={{ width: 26, height: 26 }} onClick={() => setExpOpen(false)}><Icon n="close" s={14} /></button>
            </div>
            <div className="exp-body">
              <div className="exp-col">
                <div className="k">نص جاهز لولي الأمر</div>
                <textarea className="exp-txt" readOnly dir="rtl" value={expText} onFocus={(e) => e.currentTarget.select()} />
                <div className="exp-acts">
                  <button className="opt on" onClick={copyExp}>نسخ النص</button>
                  {expCopied && <span className="exp-note">{expCopied}</span>}
                </div>
              </div>
              <div className="exp-col">
                <div className="k">صورة الدفتر</div>
                {expImg ? <img className="exp-img" src={expImg} alt="دفتر الأخطاء" /> : <div className="exp-ph">جارٍ تجهيز الصورة…</div>}
                <div className="exp-acts">
                  <a className="opt on" href={expImg || '#'} download={`دفتر-الأخطاء-${surahName}.png`}>تنزيل الصورة</a>
                </div>
                <div className="exp-hint">على الموبايل: اضغط على الصورة مطوّلاً ثم «حفظ في الصور».</div>
              </div>
            </div>
          </div>
        </div>
      )}
      {toast && <div className={`toast ${simOpen ? 'simup' : ''}`}>{toast}</div>}
    </div>
  );
}
