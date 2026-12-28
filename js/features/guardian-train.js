'use strict';
/* بوابة ولي الأمر — «درّب ابنك» (gp-train1)
   تدريب على نفس تكليف المحفظ: الآية مخفية، والكلمات تُكشف واحدة واحدة،
   وكلمة الغلط تبقى حمراء. والتسميع بالكلمة يقارن كلام الطفل بالنص المرجعي.
   لا يغيّر أي شيء في منطق المحفظ أو الجلسات: طبقة عرض + تخزين أخطاء محلي.
   محرك التجويد: عامل mushaf/assets/tajweed-worker-*.js (نموذج HisnLabs) إن وُجد.
   التعرّف الحر: Web Speech API (ar-SA) — وهو ما يكشف أن الطفل قرأ آية أخرى. */
(function guardianTrain(g){
  const doc = g.document;
  const $ = id => doc.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  const TEXT_CACHE = 'wlq:train:text:v1:';
  const MISTAKES = 'wlq:train:mistakes:v1';
  const PASS = 80;          /* نجاح ٨٠٪ */
  const CAP_MISSING = 69;   /* كلمة ناقصة أو زائدة = سقف ٦٩٪ */
  const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  const ar = v => String(v).replace(/[0-9]/g, d => AR_DIGITS[Number(d)]);
  const MARK = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF]/g;
  const NUM = /^[0-9\u0660-\u0669\u06F0-\u06F9]+$/;

  /* تجريد التشكيل وعلامات الوقف — للمقارنة فقط، لا للعرض. */
  function norm(s){
    return String(s || '')
      .replace(MARK, '')
      .replace(/[\u0671\u0622\u0623\u0625]/g, '\u0627')
      .replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647')
      .replace(/[\u0640\u200C-\u200F\u061C]/g, '')
      .replace(/[^\u0600-\u06FF\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function tokens(text){
    const out = [];
    String(text || '').split(/\s+/).filter(Boolean).forEach(t => {
      if (NUM.test(t)) return;
      if (out.length && /^[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF]+$/.test(t)) { out[out.length - 1] += ' ' + t; return; }
      out.push(t);
    });
    return out;
  }
  /* مسافة تعديل بسيطة: نقبل اختلاف حرف واحد في الكلمة الطويلة. */
  function near(a, b){
    if (a === b) return true;
    const x = norm(a), y = norm(b);
    if (!x || !y) return false;
    if (x === y) return true;
    if (Math.abs(x.length - y.length) > 2) return false;
    let i = 0, j = 0, diff = 0;
    while (i < x.length && j < y.length) {
      if (x[i] === y[j]) { i++; j++; continue; }
      if (++diff > 1) return false;
      if (x.length > y.length) i++; else if (y.length > x.length) j++; else { i++; j++; }
    }
    return diff + (x.length - i) + (y.length - j) <= 1;
  }

  const state = {
    student: null, surah: '', surahNumber: 0, from: 1, to: 1,
    verses: [], words: [], revealed: 0, marks: {}, /* index → 'ok' | 'miss' | 'extra' */
    listening: false, rec: null, transcript: '', lastScore: null, worker: null, workerReady: false
  };

  /* ── النص القرآني ─────────────────────────────────────────── */
  async function loadVerses(chapter, force) {
    if (!force) {
      try {
        const raw = localStorage.getItem(TEXT_CACHE + chapter);
        if (raw) { const rows = JSON.parse(raw); if (Array.isArray(rows) && rows.length) return rows; }
      } catch (_) {}
    }
    const urls = [
      'https://api.quran.com/api/v4/quran/verses/qpc_hafs?chapter_number=' + chapter,
      'https://api.quran.com/api/v4/quran/verses/uthmani?chapter_number=' + chapter,
      'https://api.alquran.cloud/v1/surah/' + chapter + '/quran-uthmani'
    ];
    let last = null;
    for (const url of urls) {
      try {
        const res = await fetch(url, {headers: {Accept: 'application/json'}, cache: 'no-store'});
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        let rows = [];
        if (Array.isArray(data?.data?.ayahs)) {
          rows = data.data.ayahs.map((v, i) => ({ayah: Number(v.numberInSurah || i + 1), text: v.text || ''}));
        } else {
          rows = (data.verses || []).map((v, i) => ({
            ayah: Number(String(v.verse_key || '').split(':')[1] || v.verse_number || i + 1),
            text: v.text_qpc_hafs || v.text_uthmani || v.text || ''
          }));
        }
        rows = rows.filter(r => r.ayah && r.text);
        if (rows.length) {
          try { localStorage.setItem(TEXT_CACHE + chapter, JSON.stringify(rows)); } catch (_) {}
          return rows;
        }
      } catch (e) { last = e; }
    }
    throw last || new Error('QURAN_TEXT_UNAVAILABLE');
  }

  /* ── كشكول الغلطاتي (محلي الآن؛ يظهر للولي فورًا) ──────────── */
  function readMistakes() {
    try { const v = JSON.parse(localStorage.getItem(MISTAKES) || '[]'); return Array.isArray(v) ? v : []; } catch (_) { return []; }
  }
  function addMistake(m) {
    const all = readMistakes();
    all.push(Object.assign({at: new Date().toISOString()}, m));
    try { localStorage.setItem(MISTAKES, JSON.stringify(all.slice(-500))); } catch (_) {}
    g.ImamGuardianTrain?.onMistake?.(m);
  }
  function mistakesFor(student) {
    const key = String(student || '');
    return readMistakes().filter(m => !key || String(m.student || '') === key).reverse();
  }

  /* ── محرك التجويد (HisnLabs) إن وُجد ───────────────────────── */
  function findWorkerUrl() {
    const scripts = Array.from(doc.querySelectorAll('script[src]')).map(s => s.getAttribute('src') || '');
    const hit = scripts.find(src => /mushaf\/assets\/tajweed-worker-[^/]+\.js/.test(src));
    if (hit) return hit.replace(/^\.\//, '/').replace(/^(?!\/)/, '/');
    return '/mushaf/assets/tajweed-worker-5nIgZxir.js';
  }
  function openWorker() {
    if (state.worker) return state.worker;
    try {
      state.worker = new Worker(findWorkerUrl());
      state.worker.onmessage = ev => {
        const d = ev.data || {};
        if (d.type === 'ready') { state.workerReady = true; }
        else if (d.type === 'failed') { state.workerReady = false; console.warn('[train worker]', d.message); }
        else if (d.type === 'notes' && d.id === 'train') { applyNotes(d.words || []); }
      };
      state.worker.postMessage({type: 'load', base: '/mushaf/tilawa/v1/'});
    } catch (e) { state.worker = null; state.workerReady = false; }
    return state.worker;
  }
  function applyNotes(words) {
    /* ملاحظات التجويد على مستوى الكلمة: نلوّن الكلمة ونضيف السبب. */
    const host = $('gtrWords');
    if (!host) return;
    words.forEach(w => {
      const idx = Number(w.index);
      const node = host.querySelector('[data-w="' + idx + '"]');
      if (!node || !Array.isArray(w.notes) || !w.notes.length) return;
      node.classList.add('gtr-rule');
      node.title = w.notes.map(n => (n.ar || n.en || n.rule || '')).filter(Boolean).join(' · ');
    });
  }

  /* ── العرض ─────────────────────────────────────────────────── */
  function css() {
    if ($('gtr-style')) return;
    const link = doc.createElement('link');
    link.id = 'gtr-style';
    link.rel = 'stylesheet';
    link.href = '/guardian-train.css';
    doc.head.appendChild(link);
  }
  function shell() {
    let host = $('guardianTrain');
    if (host) return host;
    host = doc.createElement('div');
    host.id = 'guardianTrain';
    host.className = 'gtr hide';
    host.setAttribute('role', 'dialog');
    host.setAttribute('aria-modal', 'true');
    host.innerHTML = `
      <div class="gtr-card">
        <header class="gtr-head">
          <div><b id="gtrTitle">درّب ابنك</b><small id="gtrSub"></small></div>
          <button type="button" class="gtr-x" id="gtrClose" aria-label="إغلاق">✕</button>
        </header>
        <div class="gtr-tools">
          <button type="button" id="gtrHide" aria-pressed="true">خبّي الآيات</button>
          <button type="button" id="gtrReveal">اكشف كلمة</button>
          <button type="button" id="gtrAll">اكشف الكل</button>
        </div>
        <div class="gtr-words" id="gtrWords" aria-live="polite"></div>
        <div class="gtr-actions">
          <button type="button" class="gtr-main" id="gtrListen">🎙️ سمّع لي</button>
          <button type="button" id="gtrStop" hidden>إيقاف</button>
        </div>
        <div class="gtr-status" id="gtrStatus"></div>
        <div class="gtr-score" id="gtrScore" hidden></div>
      </div>`;
    doc.body.appendChild(host);
    $('gtrClose').addEventListener('click', close);
    $('gtrHide').addEventListener('click', () => { state.revealed = 0; render(); });
    $('gtrReveal').addEventListener('click', () => { if (state.revealed < state.words.length) state.revealed++; render(); });
    $('gtrAll').addEventListener('click', () => { state.revealed = state.words.length; render(); });
    $('gtrListen').addEventListener('click', startListening);
    $('gtrStop').addEventListener('click', stopListening);
    return host;
  }
  function say(text, kind) {
    const el = $('gtrStatus');
    if (el) { el.textContent = text || ''; el.dataset.kind = kind || ''; }
  }
  function render() {
    const host = $('gtrWords');
    if (!host) return;
    host.innerHTML = state.words.map((w, i) => {
      const shown = i < state.revealed;
      const mark = state.marks[i] || '';
      return `<span class="gtr-w ${shown ? '' : 'gtr-hidden'} ${mark ? 'gtr-' + mark : ''}" data-w="${i}" data-ayah="${w.ayah}">${shown ? esc(w.text) : '<i></i>'}</span>`;
    }).join(' ');
    $('gtrHide').setAttribute('aria-pressed', state.revealed === 0 ? 'true' : 'false');
  }

  /* ── التسميع ───────────────────────────────────────────────── */
  function startListening() {
    const SR = g.SpeechRecognition || g.webkitSpeechRecognition;
    if (g.navigator?.onLine === false) { say('التسميع محتاج إنترنت. من غير نت استخدم «اكشف كلمة» وسمّع لولي أمرك بصوت عالٍ.', 'warn'); return; }
    if (!SR) { say('المتصفح ده مش بيدعم التسميع الصوتي. جرّب Chrome على أندرويد أو كمبيوتر. تقدر تسمّع بالضغط على «اكشف كلمة».', 'warn'); return; }
    if (state.listening) return;
    state.marks = {}; state.transcript = '';
    try {
      const rec = new SR();
      rec.lang = 'ar-SA'; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
      state.rec = rec; state.listening = true;
      $('gtrListen').hidden = true; $('gtrStop').hidden = false;
      say('سمّع الآن… اقرأ من أول آية لآخر آية في التكليف.', 'listening');
      rec.onresult = e => {
        let text = '';
        for (let i = 0; i < e.results.length; i++) text += ' ' + e.results[i][0].transcript;
        state.transcript = text.trim();
      };
      rec.onerror = e => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') say('الميكروفون مقفول. اسمح للموقع باستخدام الميكروفون ثم أعد المحاولة.', 'error');
        else if (e.error === 'no-speech') say('مسمعتش صوت. قرّب الجهاز من الطفل وجرب تاني.', 'warn');
        else say('تعذّر التسميع الآن. جرّب تاني أو استخدم «اكشف كلمة».', 'error');
      };
      rec.onend = () => { state.listening = false; $('gtrListen').hidden = false; $('gtrStop').hidden = true; if (state.transcript) score(); };
      rec.start();
    } catch (e) {
      state.listening = false;
      $('gtrListen').hidden = false; $('gtrStop').hidden = true;
      say('تعذّر بدء الميكروفون. راجع إذن الميكروفون.', 'error');
    }
  }
  function stopListening() {
    try { state.rec?.stop(); } catch (_) {}
  }

  /* مقارنة كلام الطفل بالنص المرجعي: نقبل الكلمة أو جارتها، ونحسب الناقص والزايد. */
  function score() {
    const said = tokens(state.transcript).map(norm).filter(Boolean);
    const ref = state.words.map(w => norm(w.text));
    const used = new Array(said.length).fill(false);
    let matched = 0;
    const marks = {};
    ref.forEach((word, i) => {
      let hit = -1;
      for (let j = 0; j < said.length; j++) {
        if (used[j]) continue;
        if (near(said[j], word)) { hit = j; break; }
      }
      if (hit >= 0) { used[hit] = true; matched++; marks[i] = 'ok'; }
      else { marks[i] = 'miss'; addMistake({student: state.student, surah: state.surah, surahNumber: state.surahNumber, ayah: state.words[i].ayah, word: state.words[i].text, wordIndex: state.words[i].index ?? null, ayahText: state.words[i].ayahText || '', kind: 'missing'}); }
    });
    const extra = used.filter(u => !u).length;
    let pct = ref.length ? Math.round((matched / ref.length) * 100) : 0;
    const capped = extra > 0 || matched < ref.length;
    if (capped) pct = Math.min(pct, CAP_MISSING);
    state.marks = marks;
    state.lastScore = pct;
    state.revealed = state.words.length;
    render();
    const box = $('gtrScore');
    if (box) {
      box.hidden = false;
      const pass = pct >= PASS;
      box.dataset.pass = pass ? '1' : '0';
      box.innerHTML = `<b>${ar(pct)}٪</b><span>${pass
        ? 'ما شاء الله! تسميع ناجح — كمّل كده.'
        : (capped ? 'قرّبنا: فيه كلمة ناقصة أو زيادة. اسمع الآية مرة ورجّع سمّعها.' : 'لسه محتاج تكرار. اسمع الآية ورجّع سمّعها بصوت واضح.')}</span>
        <small>${ar(matched)} من ${ar(ref.length)} كلمة${extra ? ' · ' + ar(extra) + ' كلمة زيادة' : ''}</small>`;
    }
    say('', '');
  }

  /* ── الفتح ─────────────────────────────────────────────────── */
  async function open(opts) {
    const o = opts || {};
    const surahNumber = Number(o.surahNumber || 0);
    if (!surahNumber || !o.surah) { return false; }
    css();
    const host = shell();
    state.student = o.student || null;
    state.surah = String(o.surah);
    state.surahNumber = surahNumber;
    state.from = Math.max(1, Number(o.from) || 1);
    state.to = Math.max(state.from, Number(o.to) || state.from);
    state.revealed = 0; state.marks = {}; state.lastScore = null; state.transcript = '';
    host.classList.remove('hide');
    $('gtrTitle').textContent = 'درّب ابنك';
    $('gtrSub').textContent = `سورة ${state.surah} · الآيات ${ar(state.from)}–${ar(state.to)}${o.student ? ' · ' + o.student : ''}`;
    $('gtrScore').hidden = true;
    say('جارٍ تجهيز الآيات…', '');
    try {
      const rows = await loadVerses(surahNumber);
      const verses = rows.filter(r => r.ayah >= state.from && r.ayah <= state.to);
      if (!verses.length) throw new Error('EMPTY_RANGE');
      state.verses = verses;
      state.words = [];
      verses.forEach(v => tokens(v.text).forEach((t, wi) => state.words.push({text: t, ayah: v.ayah, index: wi, ayahText: v.text})));
      render();
      say('الآيات مخفية. اضغط «اكشف كلمة» لو الطفل احتاج مساعدة، أو «سمّع لي» ليقيس تسميعه.', '');
      openWorker();
    } catch (e) {
      say('تعذّر تحميل نص الآيات. تأكد من الإنترنت وحاول تاني.', 'error');
    }
    return true;
  }
  function close() {
    stopListening();
    const host = $('guardianTrain');
    if (host) host.classList.add('hide');
  }

  /* ── سياق البوابة: التكليف الحالي والطالب ───────────────────── */
  let ctx = null;
  function setContext(data) {
    ctx = data || null;
    const host = $('portalTrainMistakes');
    if (host) renderMistakes(host);
  }
  function surahNumberFor(a) {
    const direct = Number(a?.surahNumber || a?.surahId || 0);
    if (direct > 0) return direct;
    const list = Array.isArray(g.S) ? g.S : [];
    const name = String(a?.surah || '').replace(/^سورة\s*/, '').trim();
    const hit = list.find(x => String(x.n) === name || ('سورة ' + x.n) === String(a?.surah || ''));
    if (hit) return list.indexOf(hit) + 1;
    return 0;
  }
  function current() {
    const a = ctx?.learning?.newAssignment || ctx?.assignment || null;
    if (!a || !a.surah) return null;
    const number = surahNumberFor(a);
    if (!number) return null;
    const full = !!a.full;
    return {
      surah: String(a.surah).replace(/^سورة\s*/, ''),
      surahNumber: number,
      from: full ? 1 : Math.max(1, Number(a.from) || 1),
      to: full ? 999 : Math.max(1, Number(a.to) || Number(a.from) || 1),
      student: ctx?.student?.name || ctx?.studentName || ''
    };
  }
  function openCurrent() {
    const c = current();
    if (!c) { try { g.toast?.('لا يوجد تكليف حفظ منشور لفتح التدريب عليه.', 'info'); } catch (_) {} return false; }
    return open(c);
  }
  /* كشكول غلطاتي في البوابة */
  function renderMistakes(host) {
    const who = ctx?.student?.name || ctx?.studentName || '';
    const rows = mistakesFor(who).slice(0, 12);
    if (!rows.length) { host.innerHTML = '<div class="gtr-mistakes-empty">لسه مفيش كلمات متسجلة. لما الطفل يسمّع في «درّب ابنك» الكلمات الغلط بتتسجل هنا.</div>'; return; }
    host.innerHTML = '<ul class="gtr-mistakes">' + rows.map(m =>
      '<li><b>' + esc(m.word || '') + '</b><small>سورة ' + esc(m.surah || '') + ' · آية ' + ar(m.ayah || '') + ' · ' +
      esc(new Date(m.at).toLocaleDateString('ar-EG', {day: 'numeric', month: 'long'})) + '</small></li>').join('') + '</ul>';
  }

  g.ImamGuardianTrain = {open, openCurrent, close, setContext, current, mistakesFor, renderMistakes, PASS, CAP_MISSING, _norm: norm, _tokens: tokens, _near: near};
})(window);
