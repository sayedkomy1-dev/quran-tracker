/* MQR — قارئ القرآن داخل المقرأة على هيئة قارئ «قرآن تريكر».
   مستقل تمامًا: لا يلمس صفحات المقرأة الحالية ولا يستخدم أي بيانات حساب. */
(function (g) {
  'use strict';
  var CFG_KEY = 'mqr:cfg:v1';
  var CFG = { mode: 'range', speed: 1, ayahRepeat: 1, rangeRepeat: 1, pause: 8, reciter: 'Husary_128kbps', theme: 'cream' };
  try { var saved = JSON.parse(localStorage.getItem(CFG_KEY) || 'null'); if (saved) CFG = Object.assign(CFG, saved); } catch (_) {}

  var S = { surah: 1, from: 1, to: 1, ayahs: [], el: null, audio: null, playing: false, stopFlag: false, selected: 1, timer: null };

  var SURAH_NAMES = null;
  function name(ch) {
    if (SURAH_NAMES) return SURAH_NAMES[ch - 1];
    return 'سورة ' + ch;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function saveCfg() { try { localStorage.setItem(CFG_KEY, JSON.stringify(CFG)); } catch (_) {} }
  function status(t) { var el = document.getElementById('mqrStatus'); if (el) el.textContent = t || ''; }

  /* الوضعان: كريمي (نهاري) وليلي — نفس فكرة قارئ المصحف في التريكر (mushaf:reader-theme) */
  function applyTheme(t) {
    CFG.theme = t === 'night' ? 'night' : 'cream';
    var box = document.querySelector('.mqr-box');
    if (box) box.dataset.theme = CFG.theme;
    var b = document.getElementById('mqrTheme');
    if (b) {
      b.textContent = CFG.theme === 'night' ? 'نهاري' : 'ليلي';
      b.setAttribute('aria-label', CFG.theme === 'night' ? 'الوضع النهاري' : 'الوضع الليلي');
      b.title = CFG.theme === 'night' ? 'الوضع النهاري' : 'الوضع الليلي';
    }
    saveCfg();
  }

  /* القارئ: نفس كتالوج EveryAyah المستخدم في التريكر، والافتراضي من اختيار المقرأة نفسها */
  var RECITERS = [['Alafasy_128kbps', 'الشيخ مشاري راشد العفاسي — مرتّل'],
                  ['Husary_128kbps', 'الشيخ محمود خليل الحصري — مرتّل']];
  function reciterList() {
    var reg = g.ImamQuranReciters;
    if (reg && Array.isArray(reg.list) && reg.list.length) {
      return reg.list.map(function (r) { return [r.folder, r.label]; });
    }
    return RECITERS;
  }
  function reciterLabel(folder) {
    var l = reciterList(), i;
    for (i = 0; i < l.length; i++) if (l[i][0] === folder) return l[i][1];
    return folder || '';
  }
  /* يقرأ اختيار المقرأة (#tahfeezReciter) ويتبنّاه كلما تغيّر */
  function syncReciterFromMaqraa() {
    var sel = document.getElementById('tahfeezReciter');
    var cur = sel && sel.value ? String(sel.value) : '';
    if (!cur || cur === CFG.seededFrom) return;
    CFG.reciter = cur; CFG.seededFrom = cur; saveCfg();
    var box = document.getElementById('mqrReciter');
    if (box) box.value = cur;
  }

  async function loadSurahNames() {
    if (SURAH_NAMES) return;
    try {
      var r = await fetch('https://api.quran.com/api/v4/chapters?language=ar');
      var d = await r.json();
      SURAH_NAMES = (d.chapters || []).map(function (c) { return c.name_arabic; });
    } catch (_) { SURAH_NAMES = []; }
  }

  async function fetchAyahs(ch) {
    /* QPC Hafs is the sole displayed Quran text. Never silently switch editions. */
    try {
      var r = await fetch('https://api.quran.com/api/v4/quran/verses/qpc_hafs?chapter_number=' + ch);
      if (!r.ok) return [];
      var d = await r.json();
      if (!Array.isArray(d.verses)) return [];
      var seen = Object.create(null), out = [];
      for (var i = 0; i < d.verses.length; i++) {
        var v = d.verses[i], ay = verseNumber(v, ch);
        if (!ay || seen[ay] || typeof v.text_qpc_hafs !== 'string' || !v.text_qpc_hafs.trim()) return [];
        seen[ay] = true;
        out.push({ ayah: ay, text: v.text_qpc_hafs.trim() });
      }
      return out;
    } catch (_) { return []; }
  }

  function verseNumber(v, ch) {
    var key = v && typeof v.verse_key === 'string' && /^(\d+):([1-9]\d*)$/.exec(v.verse_key);
    return key && Number(key[1]) === ch && Number.isSafeInteger(Number(key[2])) ? Number(key[2]) : 0;
  }

  var TAJWEED_RULES = [
    'ham_wasl', 'slnt', 'laam_shamsiyah', 'madda_normal', 'madda_permissible',
    'madda_obligatory', 'madda_necessary', 'ghunnah', 'idgham_ghunnah',
    'idgham_wo_ghunnah', 'idgham_shafawi', 'idgham_mutajanisayn',
    'idgham_mutaqaribayn', 'qalaqah', 'ikhafa', 'ikhafa_shafawi', 'iqlab'
  ];

  // Strict allow-list parser. Remote markup is NEVER inserted into the document.
  // Only plain text, one known tajweed class, and a final span.end are accepted.
  function parseTajweed(raw, ayah) {
    if (typeof raw !== 'string' || !raw || /&/.test(raw)) return null;
    var tokens = raw.match(/<[^<>]*>|[^<>]+/g) || [];
    if (tokens.join('') !== raw) return null;
    var text = '', ranges = [], active = null, endText = '', ended = false;
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i], m;
      if (t.charAt(0) !== '<') {
        if (ended) { if (t.trim()) return null; }
        else if (active && active.rule === 'end') endText += t;
        else text += t;
        continue;
      }
      if (ended) return null;
      if ((m = /^<tajweed\s+class\s*=\s*(?:"([a-z_]+)"|'([a-z_]+)'|([a-z_]+))\s*>$/.exec(t))) {
        var rule = m[1] || m[2] || m[3];
        if (active || TAJWEED_RULES.indexOf(rule) < 0) return null;
        active = { rule: rule, start: text.length };
      } else if (/^<span\s+class\s*=\s*(?:"end"|'end'|end)\s*>$/.test(t)) {
        if (active) return null;
        active = { rule: 'end' };
      } else if (t === '</tajweed>') {
        if (!active || active.rule === 'end' || active.start === text.length) return null;
        ranges.push({ rule: active.rule, start: active.start, end: text.length });
        active = null;
      } else if (t === '</span>') {
        if (!active || active.rule !== 'end') return null;
        var digits = /^\s*۝?\s*([0-9٠-٩۰-۹]+)\s*$/.exec(endText);
        if (!digits || Number(digits[1].replace(/[٠-٩۰-۹]/g, function (c) {
          return String(c.charCodeAt(0) - (c <= '٩' ? 0x660 : 0x6f0));
        })) !== ayah) return null;
        ended = true; active = null;
      } else return null;
    }
    return active ? null : { text: text, ranges: ranges };
  }

  // Comparison-only QPC ↔ verse-level Uthmani encoding equivalences.
  // The original QPC code units are never changed. Each canonical grapheme
  // remembers the precise source parts and original target display boundaries.
  var TAJWEED_MARK_EQUIV = { 'ۡ': 'ْ', 'ٗ': 'ً', 'ٖ': 'ٍ', 'ٞ': 'ٌ' };
  // Three observed spelling encodings of the long alif on hamza; this is NOT
  // a general fatha↔madda rule. The differing hamza must itself be unannotated.
  var TAJWEED_HAMZA_WORDS = {
    'وَبِٱلْأَخِرَةِ': 'وَبِٱلْأٓخِرَةِ',
    'ٱلْأَخِرِ': 'ٱلْأٓخِرِ',
    'لِأَبَآئِهِمْۚ': 'لِأٓبَآئِهِمْۚ'
  };
  function isPauseMark(c) { return /^[\u06d6-\u06dc]$/u.test(c); }
  function markKey(c) { return TAJWEED_MARK_EQUIV[c] || c; }
  function graphemeKey(g) {
    return (g.base + g.marks.map(function (m) { return m.key; }).join('')).normalize('NFC');
  }
  function hasMark(g, mark) {
    return !!g && g.marks.some(function (m) { return m.key === mark; });
  }
  function isWordEnd(gs, i) { return i === gs.length - 1 || gs[i + 1].base === ' '; }
  function graphemes(text, source) {
    var body = text.replace(/\s*۝?\s*[0-9٠-٩۰-۹]+\s*$/, '').trimEnd();
    var out = [], pos = 0;
    for (var c of body) {
      var start = pos; pos += c.length;
      var prev = out[out.length - 1], next = body.charAt(pos);
      if (c === '\u200c' && isPauseMark(next) && prev && prev.base !== ' ') {
        // The verse-level join control occurs before an actual pause sign.
        prev.end = pos; continue;
      }
      if (c === '\u0640' && next === '\u0670' && prev && prev.base !== ' ') {
        // Decorative tatweel carrying a dagger alif belongs to the previous letter.
        prev.parts.push({ start: start, end: pos }); prev.end = pos; continue;
      }
      var legacyAlif = source && c === '\u0672' && prev && prev.base !== ' ' && (hasMark(prev, 'َ') || prev.base === 'و');
      if (/\p{M}/u.test(c) || legacyAlif) {
        if (!prev || prev.base === ' ') return null;
        var m = { key: legacyAlif ? 'ٰ' : markKey(c), start: start, end: pos };
        prev.marks.push(m);
        // A pause sign alone must not assign a tajweed rule to a letter.
        if (!isPauseMark(c)) prev.parts.push(m);
        prev.end = pos;
      } else {
        out.push({ base: /\s/u.test(c) ? ' ' : c, marks: [], start: start, end: pos,
          parts: [{ start: start, end: pos }] });
      }
    }
    return out;
  }

  function hits(g, r) {
    return g.parts.some(function (p) { return p.end > r.start && p.start < r.end; });
  }
  function wordBounds(gs, i) {
    var a = i, b = i + 1;
    while (a > 0 && gs[a - 1].base !== ' ') a--;
    while (b < gs.length && gs[b].base !== ' ') b++;
    return [a, b];
  }
  function matchGraphemes(source, target, ranges) {
    if (!source || !target || source.length !== target.length) return false;
    // Older verse text sometimes places the fathatan on a final written alif.
    // Move only the SOURCE MARK's provenance to the preceding consonant when
    // that exact mark is on the preceding target grapheme, never a base letter.
    source.forEach(function (g, i) {
      if (i < 1 || g.base !== 'ا' || target[i].base !== 'ا' || !isWordEnd(source, i)) return;
      var p = source[i - 1], q = target[i - 1];
      if (p.base === ' ' || !hasMark(g, 'ً') || hasMark(target[i], 'ً') ||
          !hasMark(q, 'ً') || hasMark(p, 'ً') || p.marks.some(function (m) { return /[ٌٍَُِْ]/u.test(m.key); })) return;
      var marks = g.marks.filter(function (m) { return m.key === 'ً'; });
      if (marks.length !== 1) return;
      var mark = marks[0];
      g.marks = g.marks.filter(function (m) { return m !== mark; });
      g.parts = g.parts.filter(function (m) { return m !== mark; });
      p.marks.push(mark); p.parts.push(mark);
    });
    // Dotless final ya in the verse encoding represents dotted ya ONLY after
    // kasra and at the end of that word. Never equate waw with ya or alif maqsura.
    source.forEach(function (g, i) {
      if (g.base === 'ى' && target[i].base === 'ي' && i > 0 &&
          isWordEnd(source, i) && hasMark(source[i - 1], 'ِ') && !hasMark(g, 'ٰ')) g.base = 'ي';
    });
    for (var i = 0; i < source.length; i++) {
      var a = source[i], b = target[i];
      if (graphemeKey(a) === graphemeKey(b)) continue;
      // These specific word spellings have the same base letters, but encode
      // the long hamza differently. No annotation is ever projected onto it.
      if (a.base === 'أ' && b.base === 'أ' && graphemeKey(a) === 'أَ' &&
          graphemeKey(b) === 'أٓ' && !ranges.some(function (r) { return hits(a, r); })) {
        var bounds = wordBounds(source, i);
        var srcWord = source.slice(bounds[0], bounds[1]).map(graphemeKey).join('');
        var dstWord = target.slice(bounds[0], bounds[1]).map(graphemeKey).join('');
        if (TAJWEED_HAMZA_WORDS[srcWord] === dstWord) continue;
      }
      return false;
    }
    return true;
  }
  function projectTajweed(qpc, raw, ayah) {
    var clean = parseTajweed(raw, ayah);
    if (!clean) return [];
    var source = graphemes(clean.text, true), target = graphemes(qpc, false);
    if (!matchGraphemes(source, target, clean.ranges)) return [];
    var rules = new Array(source.length);
    clean.ranges.forEach(function (r) {
      source.forEach(function (g, i) {
        if (g.base === ' ' || !hits(g, r)) return;
        rules[i] = rules[i] && rules[i] !== r.rule ? 'conflict' : r.rule;
      });
    });
    var ranges = [];
    rules.forEach(function (rule, i) {
      if (rule === 'conflict') return;
      var g = target[i], last = ranges[ranges.length - 1];
      if (last && last.rule === rule && last.end === g.start) last.end = g.end;
      else ranges.push({ rule: rule, start: g.start, end: g.end });
    });
    return ranges;
  }

  function highlightRegistry() {
    return g.CSS && g.CSS.highlights && typeof g.Highlight === 'function' ? g.CSS.highlights : null;
  }
  function clearTajweed() {
    var registry = highlightRegistry();
    if (registry) TAJWEED_RULES.forEach(function (rule) { registry.delete('mqr-' + rule); });
  }
  async function loadTajweed(ch, req) {
    var registry = highlightRegistry();
    if (!registry) return; // Older browsers get the unchanged plain QPC text.
    try {
      var r = await fetch('https://api.quran.com/api/v4/quran/verses/uthmani_tajweed?chapter_number=' + ch);
      if (!r.ok) return;
      var d = await r.json();
      if (req !== S.reqId || !Array.isArray(d.verses)) return;
      var data = Object.create(null);
      d.verses.forEach(function (v) {
        var ay = verseNumber(v, ch);
        if (!ay) return;
        // Duplicate keys are ambiguous. Reject the annotation for that verse.
        data[ay] = Object.prototype.hasOwnProperty.call(data, ay) ? null : v.text_uthmani_tajweed;
      });
      var box = document.getElementById('mqrText'), groups = Object.create(null);
      S.ayahs.forEach(function (a) {
        var el = box.querySelector('.mqr-ayah[data-ayah="' + a.ayah + '"]');
        var node = el && el.firstChild;
        if (!node || node.nodeType !== 3 || el.childNodes.length !== 1 || node.nodeValue !== a.text) return;
        projectTajweed(a.text, data[a.ayah], a.ayah).forEach(function (r) {
          // CSS Custom Highlight ranges paint text without splitting Arabic shaping nodes.
          var range = document.createRange();
          range.setStart(node, r.start); range.setEnd(node, r.end);
          if (!groups[r.rule]) groups[r.rule] = new g.Highlight();
          groups[r.rule].add(range);
        });
      });
      clearTajweed();
      Object.keys(groups).forEach(function (rule) { registry.set('mqr-' + rule, groups[rule]); });
    } catch (_) {
      if (req === S.reqId) clearTajweed();
    }
  }

  function stripTrailingNumber(t) {
    // نزيل رقم الآية المرسوم في نهاية النص لأننا نعرضه في دائرة.
    return t.replace(/\s*[\u0660-\u0669\u06F0-\u06F9]+\s*$/, '').trim();
  }

  function render() {
    var box = document.getElementById('mqrText');
    var out = [];
    var showOpening = S.from === 1 && S.surah !== 1 && S.surah !== 9;
    if (showOpening) {
      out.push('<div class="mqr-ayah-wrap"><div class="mqr-open"><p class="b1">أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ</p><p class="b2">بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ</p><small>تُقرأ الاستعاذة ثم البسملة قبل هذا المقطع.</small></div></div>');
    }
    var html = S.ayahs.map(function (a) {
      /* رقم واحد فقط: رقم الآية المرسوم داخل النص العثماني (كما في صفحة المصحف).
         لا نضيف شارة رقمية ثانية. */
      var ayahHtml = esc(a.text);
      return '<span class="mqr-ayah' + (a.ayah === S.selected ? ' selected' : '') + '" data-ayah="' + a.ayah + '">' + ayahHtml + '</span> ';
    }).join('');
    out.push(html);
    box.innerHTML = out.join('');
    var title = document.getElementById('mqrTitle');
    if (title) title.textContent = '📖 سورة ' + name(S.surah) + ' — الآيات ' + S.from + ' إلى ' + S.to;
    var content = document.getElementById('mqrBody');
    if (content) content.scrollTop = 0;
    bindAyahTaps();
  }

  function bindAyahTaps() {
    var box = document.getElementById('mqrText');
    if (!box || box.dataset.bound) return;
    box.dataset.bound = '1';
    /* على الهاتف قد يكون هدف الـclick هو حاوية النص لا الآية نفسها (فراغ بين السطور)،
       فنحدّد الآية من نقطة اللمس: العنصر، ثم موضع المؤشر النصي، ثم أقرب آية هندسيًا. */
    function ayahFromPoint(x, y) {
      if (x == null || y == null || (x === 0 && y === 0)) return null;
      var el = document.elementFromPoint(x, y);
      var a = el && el.closest ? el.closest('.mqr-ayah') : null;
      if (a) return a;
      var node = null;
      try {
        if (document.caretRangeFromPoint) { var r = document.caretRangeFromPoint(x, y); if (r) node = r.startContainer; }
        else if (document.caretPositionFromPoint) { var pp = document.caretPositionFromPoint(x, y); if (pp) node = pp.offsetNode; }
      } catch (_) {}
      if (node) {
        var e2 = node.nodeType === 3 ? node.parentElement : node;
        a = e2 && e2.closest ? e2.closest('.mqr-ayah') : null;
        if (a) return a;
      }
      var best = null, bd = Infinity;
      box.querySelectorAll('.mqr-ayah').forEach(function (sp) {
        var r2 = sp.getBoundingClientRect();
        var dx = x < r2.left ? r2.left - x : (x > r2.right ? x - r2.right : 0);
        var dy = y < r2.top ? r2.top - y : (y > r2.bottom ? y - r2.bottom : 0);
        var d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = sp; }
      });
      return best;
    }
    function ayahFor(e) {
      var a = e.target && e.target.closest ? e.target.closest('.mqr-ayah') : null;
      if (a) return a;
      return ayahFromPoint(e.clientX, e.clientY);
    }
    var lpTimer = null, lpFired = false, lpAyah = 0;
    function clearLp() { if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; } }
    box.addEventListener('pointerdown', function (e) {
      var a = ayahFor(e); if (!a) return;
      lpAyah = Number(a.dataset.ayah); lpFired = false; clearLp();
      lpTimer = setTimeout(function () {
        lpFired = true; clearLp();
        try { if (navigator.vibrate) navigator.vibrate(12); } catch (_) {}
        openTafsir(S.surah, lpAyah);
      }, 480);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { box.addEventListener(ev, clearLp); });
    box.addEventListener('contextmenu', function (e) { if (e.target.closest('.mqr-ayah')) e.preventDefault(); });
    box.addEventListener('click', function (e) {
      var a = ayahFor(e); if (!a) return;
      if (lpFired) { lpFired = false; return; }   /* الضغطة المطولة فتحت التفسير */
      var ay = Number(a.dataset.ayah);
      S.selected = ay;
      box.querySelectorAll('.mqr-ayah').forEach(function (x) { x.classList.toggle('selected', Number(x.dataset.ayah) === S.selected); });
      /* الضغطة العادية: تبدأ من هذه الآية وتكمل إلى آخر المقدار بإعدادات التكرار المحفوظة */
      play({ from: ay });
    });
  }

  /* ── التفسير: خمس نسخ من spa5k/tafsir_api (ملفات JSON ثابتة على jsDelivr،
     مصدرها QUL/Tarteel، تُقرأ آية بآية عند الطلب ولا تُخزَّن في المستودع) ── */
  var TAFSIR_EDITIONS = [
    { key: 'muyassar',  label: 'الميسر',   slug: 'ar-tafsir-muyassar',    src: 'التفسير الميسر — مجمع الملك فهد (QUL #38)' },
    { key: 'montakhab', label: 'المنتخب',  kind: 'quranpedia',            src: 'المنتخب في تفسير القرآن الكريم — المجلس الأعلى للشئون الإسلامية، مصر (quranpedia.net #10)' },
    { key: 'jalalayn',  label: 'الجلالين', slug: 'ar-tafsir-al-jalalayn', src: 'تفسير الجلالين — المحلي والسيوطي (QUL #523)' },
    { key: 'razi',      label: 'الرازي',   slug: 'tafsir-al-razi',        src: 'مفاتيح الغيب — فخر الدين الرازي (QUL #488)' },
    { key: 'ibnkathir', label: 'ابن كثير', slug: 'ar-tafsir-ibn-kathir',  src: 'تفسير ابن كثير (QUL #22)' },
    { key: 'saadi',     label: 'السعدي',   slug: 'ar-tafsir-as-saadi',    src: 'تيسير الكريم الرحمن — السعدي (QUL #308)' }
  ];
  var TAFSIR_KEY = 'mqr:tafsir:edition';
  function tafsirEdition() {
    var k = null;
    try { k = localStorage.getItem(TAFSIR_KEY); } catch (_) {}
    return TAFSIR_EDITIONS.find(function (e) { return e.key === k; }) || TAFSIR_EDITIONS[0];
  }
  function tafsirUrl(ed, s, a) {
    if (ed.kind === 'quranpedia') {
      return 'https://api.quranpedia.net/v1/ayah/' + s + '/' + a + '/book/10';
    }
    return 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@v1.2.3/tafsir/' + ed.slug + '/' + s + '/' + a + '.json';
  }
  /* كل مصدر يرجّع شكلًا مختلفًا: spa5k {text}، والموسوعة القرآنية {content:[{text}]} */
  function tafsirText(ed, d) {
    if (!d) return '';
    if (ed.kind === 'quranpedia') {
      var c = d.content || [];
      return c.map(function (x) { return (x && x.text) || ''; }).filter(Boolean).join('\n\n');
    }
    return d.text || d.tafsir || '';
  }
  var TAF = { surah: 1, ayah: 1, req: 0 };
  async function loadTafsir(ed) {
    var body = document.getElementById('mqrTafsirBody');
    var src = document.getElementById('mqrTafsirSrc');
    if (!body) return;
    var req = TAF.req = (TAF.req || 0) + 1;
    body.textContent = 'جارٍ تحميل التفسير…';
    if (src) src.textContent = ed.src;
    try {
      var r = await fetch(tafsirUrl(ed, TAF.surah, TAF.ayah), { cache: 'force-cache' });
      if (!r.ok) throw new Error(String(r.status));
      var d = await r.json();
      if (req !== TAF.req) return;
      var txt = tafsirText(ed, d);
      body.textContent = txt || 'لا يوجد نص لهذه الآية في هذه النسخة.';
    } catch (e) {
      if (req !== TAF.req) return;
      body.textContent = 'تعذر تحميل التفسير الآن. جرّب نسخة أخرى.';
    }
  }
  function openTafsir(surah, ayah) {
    if (!S.el) build();
    TAF.surah = Number(surah) || 1; TAF.ayah = Number(ayah) || 1;
    var mo = document.getElementById('mqrTafsirMo');
    if (!mo) return;
    var title = document.getElementById('mqrTafsirTitle');
    if (title) title.textContent = 'تفسير الآية ' + TAF.ayah + ' — ' + name(TAF.surah);
    var box = mo.querySelector('.mqr-tbox');
    if (box) box.dataset.theme = CFG.theme === 'night' ? 'night' : 'cream';
    mo.classList.add('open'); mo.setAttribute('aria-hidden', 'false');
    renderTafsirChips();
    loadTafsir(tafsirEdition());
  }
  function renderTafsirChips() {
    var wrap = document.getElementById('mqrTafsirEditions');
    if (!wrap) return;
    var cur = tafsirEdition().key;
    wrap.innerHTML = TAFSIR_EDITIONS.map(function (e) {
      return '<button type="button" class="mqr-tchip' + (e.key === cur ? ' on' : '') + '" data-ed="' + e.key + '">' + esc(e.label) + '</button>';
    }).join('');
    wrap.querySelectorAll('.mqr-tchip').forEach(function (b) {
      b.onclick = function () {
        var ed = TAFSIR_EDITIONS.find(function (x) { return x.key === b.dataset.ed; });
        if (!ed) return;
        try { localStorage.setItem(TAFSIR_KEY, ed.key); } catch (_) {}
        wrap.querySelectorAll('.mqr-tchip').forEach(function (x) { x.classList.toggle('on', x === b); });
        loadTafsir(ed);
      };
    });
  }

  function everyAyahURL(ch, ay) {
    return 'https://everyayah.com/data/' + encodeURIComponent(CFG.reciter) + '/' + String(ch).padStart(3, '0') + String(ay).padStart(3, '0') + '.mp3';
  }

  function markPlaying(ayah, on) {
    var el = document.querySelector('.mqr-ayah[data-ayah="' + ayah + '"]');
    if (el) el.classList.toggle('playing', !!on);
  }

  function stopPlayback() {
    S.stopFlag = true;
    S.playing = false;
    S.paused = false;
    S.onEnded = null;
    setPlaybackState('paused');
    clearTimeout(S.timer);
    if (S.audio) { try { S.audio.pause(); S.audio.currentTime = 0; } catch (_) {} }
    document.querySelectorAll('.mqr-ayah.playing').forEach(function (x) { x.classList.remove('playing'); });
    status('');
  }

  function playOnce(src) {
    return new Promise(function (resolve) {
      var a = S.audio;
      var done = false;
      function finish(ok) { if (done) return; done = true; resolve(ok); }
      S.onEnded = function () { finish(true); };
      a.src = src;
      a.playbackRate = Number(CFG.speed) || 1;
      try { a.load(); } catch (_) {}
      a.play().then(function () { setPlaybackState('playing'); }).catch(function () { finish(false); });
    });
  }

  function wait(ms) { return new Promise(function (r) { S.timer = setTimeout(r, ms); }); }

  /* شاشة القفل: عنوان السورة والآية والقارئ + أزرار التشغيل والإيقاف والتالي */
  function initMediaSession() {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', function () { play(); });
      navigator.mediaSession.setActionHandler('pause', function () { stopPlayback(); });
      navigator.mediaSession.setActionHandler('stop', function () { stopPlayback(); });
      navigator.mediaSession.setActionHandler('nexttrack', function () { playNext(); });
      navigator.mediaSession.setActionHandler('previoustrack', function () { playPrev(); });
      navigator.mediaSession.setActionHandler('seekbackward', function () { if (S.audio) S.audio.currentTime = Math.max(0, S.audio.currentTime - 10); });
      navigator.mediaSession.setActionHandler('seekforward', function () { if (S.audio) { var d = S.audio.duration; S.audio.currentTime = isFinite(d) ? Math.min(d, S.audio.currentTime + 10) : S.audio.currentTime + 10; } });
    } catch (_) {}
  }
  function setMediaMeta(ayah) {
    if (!('mediaSession' in navigator) || !window.MediaMetadata) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: 'سورة ' + name(S.surah) + ' — الآية ' + ayah,
        artist: reciterLabel(CFG.reciter),
        album: 'المقرأة الحرة — أكاديمية الإمام',
        artwork: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }
        ]
      });
      navigator.mediaSession.playbackState = 'playing';
    } catch (_) {}
  }
  function setPlaybackState(state) {
    if (!('mediaSession' in navigator)) return;
    try { navigator.mediaSession.playbackState = state; } catch (_) {}
  }
  /* التنقل من شاشة القفل: الآية التالية/السابقة داخل النطاق */
  function playNext() {
    if (!S.ayahs.length) return;
    var i = S.ayahs.findIndex(function (a) { return a.ayah === S.selected; });
    var next = S.ayahs[Math.min(S.ayahs.length - 1, Math.max(0, i + 1))];
    if (!next) return;
    S.selected = next.ayah;
    CFG.mode = 'ayah';
    var m = document.getElementById('mqrMode'); if (m) m.value = 'ayah';
    play();
  }
  function playPrev() {
    if (!S.ayahs.length) return;
    var i = S.ayahs.findIndex(function (a) { return a.ayah === S.selected; });
    var prev = S.ayahs[Math.max(0, i - 1)];
    if (!prev) return;
    S.selected = prev.ayah;
    CFG.mode = 'ayah';
    var m = document.getElementById('mqrMode'); if (m) m.value = 'ayah';
    play();
  }

  async function play(opts) {
    opts = opts || {};
    if (!S.ayahs.length) return;
    /* لا يبدأ التشغيل أبدًا بقارئ قديم: نتبنّى اختيار المقرأة الحالي أولًا */
    syncReciterFromMaqraa();
    if (CFG.reciter && reciterList().every(function (r) { return r[0] !== CFG.reciter; })) {
      var card = document.getElementById('tahfeezReciter');
      if (card && card.value) { CFG.reciter = String(card.value); CFG.seededFrom = CFG.reciter; saveCfg(); }
    }
    stopPlayback(); S.stopFlag = false; S.playing = true; S.paused = false;
    var startAt = Number(opts.from || S.from) || S.from;
    var list = (CFG.mode === 'ayah' && !opts.from)
      ? S.ayahs.filter(function (a) { return a.ayah === S.selected; })
      : S.ayahs.filter(function (a) { return a.ayah >= startAt; });
    for (var pass = 0; pass < Math.max(1, Number(CFG.rangeRepeat) || 1); pass++) {
      for (var i = 0; i < list.length; i++) {
        if (S.stopFlag) return;
        var a = list[i];
        S.selected = a.ayah;
        document.querySelectorAll('.mqr-ayah').forEach(function (x) { x.classList.toggle('selected', Number(x.dataset.ayah) === a.ayah); });
        markPlaying(a.ayah, true);
        status('يتلو: ' + name(S.surah) + ' — آية ' + a.ayah + ' · ' + reciterLabel(CFG.reciter));
        setMediaMeta(a.ayah);
        var reps = Math.max(1, Number(CFG.ayahRepeat) || 1) + ((opts.repeatFirst && pass === 0 && i === 0) ? 1 : 0);
        for (var rep = 0; rep < reps; rep++) {
          if (S.stopFlag) return;
          var ok = await playOnce(everyAyahURL(S.surah, a.ayah));
          if (!ok) { status('تعذر تشغيل الصوت لهذه الآية.'); markPlaying(a.ayah, false); return; }
          if (S.stopFlag) return;
          var pauseMs = Math.max(0, Number(CFG.pause) || 0) * 1000;
          if (pauseMs) await wait(pauseMs);
        }
        markPlaying(a.ayah, false);
      }
    }
    status('انتهى النص.');
    S.playing = false;
  }

  /* ── صفحة/صفحات المصحف ──
     نطاق قد يمتد على أكثر من صفحة (الممتحنة 1–13 = 549 و550 و551)، فنعرض كل صفحات النطاق
     لا صفحة واحدة. أرقام الصفحات من خريطة مجمع الملك فهد نفسها المستخدمة في التريكر
     (assets/kfgqpc/ayah-page-map.json) وبالاحتياطي من واجهة quran.com. */
  var PAGE_MAP = null, CDN_ROOT = 'https://cdn.quran.ws/svg/pages/v1.1.1/hafs-kfqc';
  /* خريطة الآية→الصفحة من بيانات مجمع الملك فهد: نسخة داخل أصول المقرأة (24KB)،
     ثم مسار التريكر كاحتياط، ثم واجهة quran.com. لا تُقرأ أي بيانات طلاب. */
  var PAGE_MAP_URLS = ['assets/maqraa/ayah-page-map.json', 'assets/kfgqpc/ayah-page-map.json'];
  async function loadPageMap() {
    if (PAGE_MAP) return PAGE_MAP;
    for (var i = 0; i < PAGE_MAP_URLS.length; i++) {
      try {
        var r = await fetch(PAGE_MAP_URLS[i], { cache: 'force-cache' });
        if (!r.ok) continue;
        var d = await r.json();
        if (d && Array.isArray(d.surahs) && d.surahs.length === 114) { PAGE_MAP = d.surahs; PAGE_MAP.src = PAGE_MAP_URLS[i]; break; }
      } catch (_) {}
    }
    return PAGE_MAP;
  }
  function pagesFromMap(map) {
    var arr = map[S.surah - 1];
    if (!arr || !arr.length) return null;
    var slice = arr.slice(S.from - 1, S.to).filter(function (n) { return Number(n) > 0; });
    if (!slice.length) return null;
    return [Math.min.apply(null, slice), Math.max.apply(null, slice)];
  }
  async function pageForAyah(ayah) {
    try {
      var r = await fetch('https://api.quran.com/api/v4/verses/by_key/' + S.surah + ':' + ayah + '?fields=page_number');
      var d = await r.json();
      var p = Number((d.verse && d.verse.page_number) || d.page_number || 0);
      return p >= 1 && p <= 604 ? p : 0;
    } catch (_) { return 0; }
  }
  async function pageRange() {
    var map = await loadPageMap();
    var r = map ? pagesFromMap(map) : null;
    if (r) return r;
    var a = await pageForAyah(S.from), b = await pageForAyah(S.to);
    if (a && b) return [Math.min(a, b), Math.max(a, b)];
    if (a) return [a, a];
    return null;
  }
  function pad3(n) { return String(n).padStart(3, '0'); }
  async function openMushaf() {
    var pane = document.getElementById('mqrMushaf');
    pane.classList.add('on');
    var want = S.surah + ':' + S.from + '-' + S.to;
    if (pane.dataset.loaded === want) return;
    pane.dataset.loaded = want;
    pane.innerHTML = '<div class="note">جارٍ تحديد صفحات المصحف…</div>';
    var r = await pageRange();
    if (!r) {
      pane.innerHTML = '<div class="note">تعذر تحديد صفحة هذا الموضع الآن. النص متاح في التبويب الآخر.</div>';
      pane.dataset.loaded = '';
      return;
    }
    var lo = r[0], hi = r[1], out = [];
    out.push('<div class="mqr-pages"><span>صفحة المصحف' + (hi > lo ? ' — ' + (hi - lo + 1) + ' صفحات' : ' ' + lo) + '</span><div class="mqr-pagechips">');
    for (var p = lo; p <= hi; p++) out.push('<button type="button" class="mqr-chip" data-page="' + p + '">' + p + '</button>');
    out.push('</div></div>');
    for (var q = lo; q <= hi; q++) {
      out.push('<figure class="mqr-page" id="mqrPage' + q + '"><figcaption>صفحة ' + q + ' من 604</figcaption>' +
        '<img loading="lazy" alt="صفحة المصحف ' + q + '" src="' + CDN_ROOT + '/' + pad3(q) + '.svg"></figure>');
    }
    out.push('<div class="note">الرسم العثماني (حفص) — مصحف المدينة، نفس صفحات التريكر.</div>');
    pane.innerHTML = out.join('');
    pane.querySelectorAll('.mqr-chip').forEach(function (b) {
      b.onclick = function () {
        var t = document.getElementById('mqrPage' + b.dataset.page);
        if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
    });
  }

  function setTab(which) {
    var text = document.getElementById('mqrText');
    var mush = document.getElementById('mqrMushaf');
    document.querySelectorAll('.mqr-tab').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === which); });
    if (which === 'mushaf') { text.style.display = 'none'; openMushaf(); }
    else { text.style.display = ''; mush.classList.remove('on'); }
  }

  function build() {
    var mo = document.createElement('div');
    mo.className = 'mqr-mo'; mo.id = 'mqrMo';
    mo.innerHTML = [
      '<div class="mqr-box" role="dialog" aria-modal="true" aria-label="قارئ القرآن">',
      '  <div class="mqr-head"><button class="mqr-x" id="mqrClose" aria-label="إغلاق">✕</button><div class="mqr-title" id="mqrTitle">📖 النص القرآني</div><button class="mqr-x mqr-theme" id="mqrTheme" aria-label="الوضع الليلي">ليلي</button></div>',
      '  <div class="mqr-body" id="mqrBody">',
      '    <div class="mqr-tabs"><button class="mqr-tab on" data-tab="text">النص</button><button class="mqr-tab" data-tab="mushaf">صفحة المصحف</button></div>',
      '    <div class="mqr-text" id="mqrText"></div>',
      '    <div class="mqr-mushaf" id="mqrMushaf"></div>',
      '    <div class="mqr-settings"><h4>إعدادات التلاوة والتلقين</h4><div class="mqr-grid">',
      '      <div class="mqr-fld wide"><label>القارئ</label><select id="mqrReciter"></select></div>',
      '      <div class="mqr-fld"><label>طريقة التشغيل</label><select id="mqrMode"><option value="range">النص كاملًا</option><option value="ayah">آية محددة</option></select></div>',
      '      <div class="mqr-fld"><label>سرعة التلاوة</label><select id="mqrSpeed"><option value="0.75">0.75×</option><option value="0.85">0.85×</option><option value="1">1×</option><option value="1.25">1.25×</option></select></div>',
      '      <div class="mqr-fld"><label>تكرار كل آية</label><input id="mqrAyahRepeat" type="number" min="1" max="50" step="1"></div>',
      '      <div class="mqr-fld"><label>تكرار النص كاملًا</label><input id="mqrRangeRepeat" type="number" min="1" max="20" step="1"></div>',
      '      <div class="mqr-fld wide"><label>فاصل التلقين <span>بالثواني</span></label><input id="mqrPause" type="number" min="0" max="60" step="0.5"></div>',
      '    </div></div>',
      '  </div>',
      '  <div class="mqr-status" id="mqrStatus"></div>',
      '  <div class="mqr-player">',
      '    <div class="mqr-seekrow"><span class="mqr-time" id="mqrCur">0:00</span>',
      '      <input type="range" class="mqr-seek" id="mqrSeek" min="0" max="1000" value="0" step="1" aria-label="موضع التلاوة">',
      '      <span class="mqr-time" id="mqrDur">—</span></div>',
      '    <div class="mqr-transport">',
      '      <button type="button" class="mqr-tb" id="mqrBack10" aria-label="عشر ثوانٍ للخلف">−10</button>',
      '      <button type="button" class="mqr-tb play" id="mqrPlay" aria-label="تشغيل أو إيقاف مؤقت">▶</button>',
      '      <button type="button" class="mqr-tb" id="mqrStop" aria-label="إيقاف">■</button>',
      '      <button type="button" class="mqr-tb" id="mqrFwd10" aria-label="عشر ثوانٍ للأمام">+10</button>',
      '      <button type="button" class="mqr-tb speed" id="mqrSpeedBtn" aria-label="سرعة التلاوة">1×</button>',
      '    </div>',
      '    <div class="mqr-quick">',
      '      <button type="button" class="mqr-qb" id="mqrRepeatThen">أعد الآية ثم أكمل</button>',
      '      <button type="button" class="mqr-qb" id="mqrFromStart">من أول المقدار</button>',
      '    </div>',
      '    <div class="mqr-volrow"><span>الصوت</span><input type="range" class="mqr-vol" id="mqrVol" min="0" max="1" step="0.05" value="1" aria-label="مستوى الصوت"></div>',
      '  </div>',
      '</div>'
    ].join('');
    document.body.appendChild(mo);
    /* لوحة التفسير — بنفس فئة اللوحات، لكن بكلاساتها الخاصة حتى لا تتعارض مع أزرار القارئ */
    var tf = document.createElement('div');
    tf.className = 'mqr-tmo'; tf.id = 'mqrTafsirMo'; tf.setAttribute('aria-hidden', 'true');
    tf.innerHTML = [
      '<div class="mqr-tbox" role="dialog" aria-modal="true" aria-label="تفسير الآية" data-theme="cream">',
      '  <div class="mqr-thead"><button type="button" class="mqr-tx" id="mqrTafsirClose" aria-label="إغلاق">✕</button>',
      '    <div class="mqr-ttl" id="mqrTafsirTitle">التفسير</div>',
      '    <button type="button" class="mqr-tx mqr-tx-t" id="mqrTafsirTheme" aria-label="الوضع الليلي">ليلي</button></div>',
      '  <div class="mqr-tbody"><div class="mqr-tchips" id="mqrTafsirEditions"></div>',
      '    <div class="mqr-ttext" id="mqrTafsirBody">…</div>',
      '    <div class="mqr-tnote" id="mqrTafsirSrc"></div></div>',
      '  <div class="mqr-tfoot"><button type="button" class="mqr-tbtn" id="mqrTafsirDone">إغلاق</button></div>',
      '</div>'
    ].join('');
    document.body.appendChild(tf);
    var tfClose = function () { tf.classList.remove('open'); tf.setAttribute('aria-hidden', 'true'); };
    document.getElementById('mqrTafsirClose').onclick = tfClose;
    document.getElementById('mqrTafsirDone').onclick = tfClose;
    tf.addEventListener('click', function (e) { if (e.target === tf) tfClose(); });
    document.getElementById('mqrTafsirTheme').onclick = function () {
      var b = tf.querySelector('.mqr-tbox');
      var n = b.dataset.theme === 'night' ? 'cream' : 'night';
      b.dataset.theme = n;
      this.textContent = n === 'night' ? 'نهاري' : 'ليلي';
    };
    /* عنصر وسائط واحد دائم في الصفحة: يبقى مملوكًا للمتصفح فيكمل التشغيل
       والتكرار مع الشاشة المغلقة أو التطبيق في الخلفية. لا مؤقتات للانتقال. */
    S.audio = document.getElementById('mqrAudio');
    if (!S.audio) {
      S.audio = document.createElement('audio');
      S.audio.id = 'mqrAudio';
      S.audio.preload = 'auto';
      S.audio.setAttribute('playsinline', '');
      S.audio.style.display = 'none';
      document.body.appendChild(S.audio);
    }
    S.audio.addEventListener('ended', function () { if (S.onEnded) { var f = S.onEnded; S.onEnded = null; f(); } });
    S.audio.addEventListener('error', function () { if (S.onEnded) { var f = S.onEnded; S.onEnded = null; f(); } });
    initMediaSession();

    document.getElementById('mqrTheme').onclick = function () { applyTheme(CFG.theme === 'night' ? 'cream' : 'night'); };
    applyTheme(CFG.theme);
    document.getElementById('mqrClose').onclick = function () { stopPlayback(); mo.classList.remove('open'); };
    mo.addEventListener('click', function (e) { if (e.target === mo) { stopPlayback(); mo.classList.remove('open'); } });
    document.querySelectorAll('.mqr-tab').forEach(function (b) { b.onclick = function () { setTab(b.dataset.tab); }; });
    /* ── المشغّل: كل شيء على عنصر الصوت نفسه، والشريط يعكس زمنه الحقيقي ── */
    var seek = document.getElementById('mqrSeek');
    var playBtn = document.getElementById('mqrPlay');
    function fmtTime(t) {
      t = Math.max(0, Math.round(Number(t) || 0));
      return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
    }
    function paintSeek() {
      var a = S.audio, d = a ? a.duration : NaN, cur = a ? a.currentTime : 0;
      var cEl = document.getElementById('mqrCur'), dEl = document.getElementById('mqrDur');
      if (cEl) cEl.textContent = fmtTime(cur);
      if (dEl) dEl.textContent = (isFinite(d) && d > 0) ? fmtTime(d) : '—';
      if (seek && document.activeElement !== seek) seek.value = (isFinite(d) && d > 0) ? String(Math.round(cur / d * 1000)) : '0';
      if ('mediaSession' in navigator && 'setPositionState' in navigator.mediaSession && isFinite(d) && d > 0) {
        try { navigator.mediaSession.setPositionState({ duration: d, position: Math.min(cur, d), playbackRate: Number(CFG.speed) || 1 }); } catch (_) {}
      }
    }
    if (S.audio) {
      ['timeupdate', 'loadedmetadata', 'durationchange', 'play', 'pause', 'ended'].forEach(function (ev) {
        S.audio.addEventListener(ev, function () {
          paintSeek();
          if (playBtn) playBtn.textContent = (!S.audio.paused && S.audio.src) ? '⏸' : '▶';
        });
      });
    }
    if (seek) {
      ['touchstart', 'touchmove', 'pointerdown'].forEach(function (ev) {
        seek.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true });
      });
    }
    if (seek) seek.oninput = function () {
      var d = S.audio ? S.audio.duration : NaN;
      if (isFinite(d) && d > 0) S.audio.currentTime = d * (Number(seek.value) / 1000);
    };
    document.getElementById('mqrBack10').onclick = function () { if (S.audio) S.audio.currentTime = Math.max(0, S.audio.currentTime - 10); };
    document.getElementById('mqrFwd10').onclick = function () {
      if (!S.audio) return;
      var d = S.audio.duration;
      S.audio.currentTime = isFinite(d) ? Math.min(d, S.audio.currentTime + 10) : S.audio.currentTime + 10;
    };
    var speedBtn = document.getElementById('mqrSpeedBtn');
    function paintSpeed() {
      if (speedBtn) speedBtn.textContent = (Number(CFG.speed) || 1) + '×';
      var sel = document.getElementById('mqrSpeed'); if (sel) sel.value = String(CFG.speed);
    }
    if (speedBtn) speedBtn.onclick = function () {
      var seq = [0.75, 0.85, 1, 1.25];
      var i = seq.indexOf(Number(CFG.speed));
      CFG.speed = seq[(i + 1) % seq.length];
      saveCfg();
      if (S.audio) S.audio.playbackRate = CFG.speed;
      paintSpeed();
    };
    paintSpeed();
    var vol = document.getElementById('mqrVol');
    if (vol) {
      var v0 = (typeof CFG.volume === 'number') ? CFG.volume : 1;
      vol.value = String(v0);
      if (S.audio) S.audio.volume = v0;
      vol.oninput = function () { CFG.volume = Number(vol.value); saveCfg(); if (S.audio) S.audio.volume = CFG.volume; };
    }
    document.getElementById('mqrRepeatThen').onclick = function () { play({ from: S.selected, repeatFirst: true }); };
    document.getElementById('mqrFromStart').onclick = function () { play({ from: S.from }); };
    if (playBtn) playBtn.onclick = function () {
      /* إيقاف مؤقت ثم استئناف من نفس الموضع؛ بعد «إيقاف» يبدأ السلسلة من الآية المختارة */
      if (S.audio && S.audio.src && !S.audio.paused) { try { S.audio.pause(); } catch (_) {} S.paused = true; setPlaybackState('paused'); return; }
      if (S.audio && S.audio.src && S.audio.paused && S.paused) { S.paused = false; S.audio.play().catch(function () {}); setPlaybackState('playing'); return; }
      play({ from: S.selected });
    };
    document.getElementById('mqrStop').onclick = function () { stopPlayback(); paintSeek(); };
    paintSeek();
    var bind = function (id, key, num) {
      var el = document.getElementById(id);
      el.value = String(CFG[key]);
      el.onchange = function () { CFG[key] = num ? Number(el.value) : el.value; saveCfg(); if (key === 'speed' && S.audio) S.audio.playbackRate = Number(CFG.speed) || 1; };
    };
    var rsel = document.getElementById('mqrReciter');
    rsel.innerHTML = reciterList().map(function (r) {
      return '<option value="' + esc(r[0]) + '">' + esc(r[1]) + '</option>';
    }).join('');
    if (CFG.reciter && reciterList().every(function (r) { return r[0] !== CFG.reciter; })) {
      var extra = document.createElement('option');
      extra.value = CFG.reciter; extra.textContent = CFG.reciter;
      rsel.appendChild(extra);
    }
    if (CFG.reciter) rsel.value = CFG.reciter;
    if (!rsel.value && rsel.options.length) { CFG.reciter = rsel.options[0].value; saveCfg(); }
    rsel.onchange = function () { CFG.reciter = rsel.value; saveCfg(); };
    bind('mqrMode', 'mode', false); bind('mqrSpeed', 'speed', true);
    bind('mqrAyahRepeat', 'ayahRepeat', true); bind('mqrRangeRepeat', 'rangeRepeat', true); bind('mqrPause', 'pause', true);
    S.el = mo;
  }

  async function open(opts) {
    opts = opts || {};
    if (!S.el) build();
    syncReciterFromMaqraa();
    /* حارس طلب: لو فُتح نطاق آخر قبل وصول النص، لا نرسم النتيجة القديمة فوق الجديدة */
    var req = S.reqId = (S.reqId || 0) + 1;
    S.surah = Number(opts.surah || 1);
    S.from = Number(opts.from || 1);
    S.to = Number(opts.to || S.from);
    S.selected = S.from;
    S.el.classList.add('open');
    clearTajweed();
    document.getElementById('mqrText').innerHTML = '<div style="text-align:center;color:#7d7a68;font-size:13px">جارٍ تحميل النص…</div>';
    await loadSurahNames();
    if (req !== S.reqId) return;
    var all = await fetchAyahs(S.surah);
    if (req !== S.reqId) return;
    S.ayahs = all.filter(function (a) { return a.ayah >= S.from && a.ayah <= S.to; });
    if (!S.ayahs.length) { document.getElementById('mqrText').textContent = 'تعذر تحميل النص الآن.'; return; }
    var mush = document.getElementById('mqrMushaf'); mush.classList.remove('on'); delete mush.dataset.loaded;
    setTab('text');
    render();
    loadTajweed(S.surah, req); // Optional paint only; never delays the Quran text.
  }

  g.MaqraaQuranReader = { open: open, openTafsir: openTafsir, _state: S, _cfg: CFG };
})(window);
