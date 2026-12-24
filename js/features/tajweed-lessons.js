/* We Live Quran — دروس الأحكام والتجويد داخل الحصة
 * محتوى ثابت من data/tajweed/*.json، والنتائج تتحفظ كحقل اختياري في سجل الطالب
 * وفي سجل الحصة. مفيش أي migration ومفيش جداول جديدة.
 * الدمج (merge) مش الاستبدال: سجل محلي في IndexedDB (ledger) بيعيد أي نتيجة
 * ضاعت من مزامنة جهاز قديم.
 */
(function () {
  'use strict';
  const g = globalThis;
  const $ = id => g.document?.getElementById?.(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const toast = (m, t) => { try { g.toast ? g.toast(m, t) : console.log(m); } catch (_) {} };
  const DB_NAME = 'wlq-tajweed-v1', STORE = 'results';
  const PASS = 60;
  let curriculum = null, hadiths = new Map(), loading = null;
  let state = { level: null, lesson: null, quiz: null, answers: [], studentId: '' };

  /* ── تخزين النتائج ─────────────────────────────────────────── */
  function openDb() {
    return new Promise((resolve, reject) => {
      try {
        const req = g.indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => { const db = req.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'key' }); };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      } catch (err) { reject(err); }
    });
  }
  async function ledgerPut(row) {
    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(row);
        tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch (err) { console.warn('[tajweed ledger]', err); }
  }
  async function ledgerAll() {
    try {
      const db = await openDb();
      const rows = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly'), req = tx.objectStore(STORE).getAll();
        req.onsuccess = () => resolve(req.result || []); req.onerror = () => reject(req.error);
      });
      db.close(); return rows;
    } catch (err) { console.warn('[tajweed ledger]', err); return []; }
  }
  const studentsRef = () => (Array.isArray(g.students) ? g.students : []);
  function studentById(id) { return studentsRef().find(s => String(s.id) === String(id)) || null; }
  function progressOf(st) {
    if (!st) return { v: 1, lessons: {} };
    if (!st.tajweed || typeof st.tajweed !== 'object') st.tajweed = { v: 1, lessons: {} };
    if (!st.tajweed.lessons || typeof st.tajweed.lessons !== 'object') st.tajweed.lessons = {};
    st.tajweed.v = 1;
    return st.tajweed;
  }
  function bestOf(st, lessonId) {
    const row = st && st.tajweed && st.tajweed.lessons ? st.tajweed.lessons[lessonId] : null;
    return row && Number.isFinite(Number(row.best)) ? Number(row.best) : null;
  }
  /* الدمج: الأفضل والأحدث بس، ومفيش مسح */
  async function mergeLedger() {
    const rows = await ledgerAll();
    if (!rows.length) return 0;
    let changed = 0;
    rows.forEach(row => {
      const st = studentById(row.studentId); if (!st) return;
      const p = progressOf(st), cur = p.lessons[row.lessonId] || null;
      const best = Math.max(Number(row.best) || 0, cur ? Number(cur.best) || 0 : 0);
      const lastAt = [row.lastAt, cur && cur.lastAt].filter(Boolean).sort().pop() || new Date().toISOString();
      if (!cur || best !== Number(cur.best) || lastAt !== cur.lastAt) {
        p.lessons[row.lessonId] = { best, attempts: Math.max(Number(row.attempts) || 1, cur ? Number(cur.attempts) || 0 : 0), lastAt, levelId: row.levelId || (cur && cur.levelId) || '' };
        changed++;
      }
    });
    if (changed && typeof g.save === 'function') { try { g.save(); } catch (err) { console.warn('[tajweed merge save]', err); } }
    return changed;
  }
  async function recordResult({ studentId, lessonId, levelId, correct, total }) {
    const st = studentById(studentId);
    if (!st) { toast('اختر طالبًا أولاً', 'error'); return null; }
    const percent = total ? Math.round((correct / total) * 100) : 0;
    const at = new Date().toISOString();
    const p = progressOf(st), cur = p.lessons[lessonId] || null;
    p.lessons[lessonId] = {
      best: Math.max(percent, cur ? Number(cur.best) || 0 : 0),
      attempts: (cur ? Number(cur.attempts) || 0 : 0) + 1,
      lastAt: at, levelId
    };
    /* الحصة: نلحق النتيجة بآخر حصة للطالب لو موجودة، وإلا نتركها على سجل الطالب فقط */
    try {
      const sessions = Array.isArray(g.sessions) ? g.sessions : [];
      const last = sessions.filter(x => String(x.studentId) === String(studentId)).sort((a, b) => new Date(b.date) - new Date(a.date))[0];
      if (last) {
        last.tajweed = last.tajweed && typeof last.tajweed === 'object' ? last.tajweed : {};
        last.tajweed[lessonId] = { levelId, correct, total, score: percent, at };
      }
    } catch (err) { console.warn('[tajweed session]', err); }
    try { if (typeof g.save === 'function') g.save(); } catch (err) { console.warn('[tajweed save]', err); }
    await ledgerPut({ key: `${studentId}|${lessonId}`, studentId, lessonId, levelId, best: p.lessons[lessonId].best, attempts: p.lessons[lessonId].attempts, lastAt: at });
    return p.lessons[lessonId];
  }

  /* ── المحتوى ───────────────────────────────────────────────── */
  async function load() {
    if (curriculum) return curriculum;
    if (loading) return loading;
    loading = (async () => {
      const res = await fetch('data/tajweed/curriculum.json', { cache: 'force-cache' });
      if (!res.ok) throw new Error('CURRICULUM_LOAD_FAILED');
      curriculum = await res.json();
      try {
        const hb = await fetch('data/tajweed/hadith-bank.json', { cache: 'force-cache' });
        if (hb.ok) { const data = await hb.json(); (data.hadiths || []).forEach(h => hadiths.set(h.id, h)); }
      } catch (err) { console.warn('[tajweed hadith]', err); }
      return curriculum;
    })();
    return loading;
  }
  const levels = () => (curriculum?.levels || []);
  function lessonById(id) { for (const lv of levels()) { const l = (lv.lessons || []).find(x => x.id === id); if (l) return { level: lv, lesson: l }; } return null; }

  /* ── واجهة ─────────────────────────────────────────────────── */
  function overlay() {
    let el = $('twlOverlay');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'twlOverlay'; el.className = 'twl-overlay'; el.hidden = true;
    el.innerHTML = '<div class="twl-sheet" role="dialog" aria-modal="true" aria-label="دروس الأحكام">'
      + '<header class="twl-head"><div><b id="twlTitle">دروس الأحكام</b><small id="twlSub">اختر المستوى والدرس</small></div>'
      + '<button type="button" class="twl-x" id="twlClose" aria-label="إغلاق">✕</button></header>'
      + '<div class="twl-body" id="twlBody"></div></div>';
    document.body.appendChild(el);
    el.addEventListener('click', e => { if (e.target === el) close(); });
    $('twlClose').addEventListener('click', close);
    return el;
  }
  function open(studentId) {
    state = { level: null, lesson: null, quiz: null, answers: [], studentId: studentId || state.studentId || '' };
    const el = overlay(); el.hidden = false;
    document.body.classList.add('twl-lock');
    render();
  }
  function close() { const el = $('twlOverlay'); if (el) el.hidden = true; document.body.classList.remove('twl-lock'); }

  function render() {
    const body = $('twlBody'); if (!body) return;
    if (!state.studentId) {
      const list = studentsRef().filter(s => !s.studentStatus || s.studentStatus === 'active');
      body.innerHTML = '<div class="twl-pick"><h3>اختر الطالب</h3>' + (list.length
        ? list.map(s => `<button type="button" class="twl-row" data-tw-student="${esc(s.id)}"><b>${esc(s.name)}</b><small>${esc(s.group || '')}</small></button>`).join('')
        : '<p class="twl-empty">لا يوجد طلاب نشطون.</p>') + '</div>';
      return;
    }
    if (state.lesson) return renderLesson();
    if (state.level) return renderLessons();
    return renderLevels();
  }

  function renderLevels() {
    const st = studentById(state.studentId);
    $('twlSub').textContent = st ? `الطالب: ${st.name}` : 'اختر المستوى والدرس';
    const body = $('twlBody');
    body.innerHTML = '<div class="twl-levels">' + levels().map(lv => {
      const done = (lv.lessons || []).filter(l => bestOf(st, l.id) !== null).length;
      return `<button type="button" class="twl-level" data-tw-level="${lv.level}">
        <span class="twl-level-num">${lv.level}</span>
        <span class="twl-level-main"><b>${esc(lv.title)}</b><small>${esc(lv.goal || '')}</small></span>
        <span class="twl-level-meta">${done}/${(lv.lessons || []).length}</span></button>`;
    }).join('') + '</div>';
  }

  function renderLessons() {
    const st = studentById(state.studentId);
    const lv = levels().find(x => String(x.level) === String(state.level));
    if (!lv) return renderLevels();
    $('twlTitle').textContent = `المستوى ${lv.level}`;
    $('twlSub').textContent = lv.title;
    const body = $('twlBody');
    body.innerHTML = `<button type="button" class="twl-back" data-tw-back="levels">→ كل المستويات</button>`
      + '<div class="twl-lessons">' + (lv.lessons || []).map((l, i) => {
        const best = bestOf(st, l.id);
        const prev = i > 0 ? lv.lessons[i - 1] : null;
        const locked = prev && bestOf(st, prev.id) === null;
        return `<button type="button" class="twl-lesson${locked ? ' locked' : ''}" data-tw-lesson="${esc(l.id)}"${locked ? ' data-locked="1"' : ''}>
          <span class="twl-lesson-order">${l.order || i + 1}</span>
          <span class="twl-lesson-main"><b>${esc(l.title)}</b><small>${esc(l.single_rule || '')}</small></span>
          <span class="twl-lesson-score${best === null ? '' : best >= PASS ? ' ok' : ' low'}">${best === null ? (locked ? '🔒' : '—') : best + '%'}</span>
        </button>`;
      }).join('') + '</div>';
  }

  function highlight(text, needle) {
    const t = String(text || ''), n = String(needle || '').trim();
    if (!n) return esc(t);
    const i = t.indexOf(n);
    if (i < 0) return esc(t);
    return esc(t.slice(0, i)) + '<mark class="twl-mark">' + esc(t.slice(i, i + n.length)) + '</mark>' + esc(t.slice(i + n.length));
  }

  function renderLesson() {
    const found = lessonById(state.lesson);
    if (!found) return renderLessons();
    const { level, lesson } = found;
    const st = studentById(state.studentId);
    const best = bestOf(st, lesson.id);
    $('twlTitle').textContent = lesson.title;
    $('twlSub').textContent = `المستوى ${level.level} · ${level.title} · ${lesson.minutes || 10} دقائق`;
    const examples = (lesson.examples || []).map((ex, i) => `
      <article class="twl-example">
        <div class="twl-ex-head"><b>${esc(ex.surah)} ${esc(String(ex.ayah))}</b><span>مثال ${i + 1}</span></div>
        <p class="twl-ayah">${highlight(ex.text, ex.highlight)}</p>
        ${ex.why ? `<p class="twl-why">${esc(ex.why)}</p>` : ''}
      </article>`).join('');
    const points = (lesson.key_points || []).map(p => `<li>${esc(p)}</li>`).join('');
    const hadith = (curriculum?.hadith_bank?.hadiths || []).find(h => String(h.level) === String(level.level));
    const body = $('twlBody');
    body.innerHTML = `<button type="button" class="twl-back" data-tw-back="lessons">→ كل دروس المستوى</button>
      <div class="twl-lesson-body">
        <div class="twl-rule"><span>الحكم</span><b>${esc(lesson.single_rule || lesson.title)}</b></div>
        ${lesson.definition ? `<p class="twl-def">${esc(lesson.definition)}</p>` : ''}
        ${lesson.qaida ? `<p class="twl-qaida"><b>القاعدة:</b> ${esc(lesson.qaida)}</p>` : ''}
        ${points ? `<ul class="twl-points">${points}</ul>` : ''}
        ${lesson.common_mistake ? `<p class="twl-mistake"><b>خطأ شائع:</b> ${esc(lesson.common_mistake)}</p>` : ''}
        <h4 class="twl-h4">أمثلة من القرآن (${(lesson.examples || []).length})</h4>
        <div class="twl-examples">${examples}</div>
        ${hadith ? `<div class="twl-hadith"><b>حديث ${esc(hadith.grade || '')}</b><p>${esc(hadith.text)}</p><small>${esc(hadith.reference?.book || '')} ${esc(String(hadith.reference?.number || ''))}</small></div>` : ''}
        <div class="twl-start">
          <div>${best === null ? 'لسه مفيش نتيجة لهذا الدرس' : `أفضل نتيجة: <b>${best}%</b>`}</div>
          <button type="button" class="twl-btn" data-tw-quiz="${esc(lesson.id)}">ابدأ الأسئلة (${(lesson.questions || []).length})</button>
        </div>
      </div>`;
  }

  function renderQuiz() {
    const found = lessonById(state.lesson); if (!found) return renderLesson();
    const qs = found.lesson.questions || [];
    const answered = state.answers.filter(a => a !== null && a !== undefined).length;
    const done = answered === qs.length;
    const correct = state.answers.reduce((n, a, i) => n + (a === qs[i].answer_index ? 1 : 0), 0);
    $('twlTitle').textContent = 'أسئلة الدرس';
    $('twlSub').textContent = found.lesson.title;
    const body = $('twlBody');
    body.innerHTML = `<div class="twl-quiz">
      ${qs.map((q, qi) => {
        const picked = state.answers[qi];
        const answeredThis = picked !== null && picked !== undefined;
        return `<article class="twl-q${answeredThis ? (picked === q.answer_index ? ' right' : ' wrong') : ''}">
          <div class="twl-q-head"><span>سؤال ${qi + 1} من ${qs.length}</span>${answeredThis ? (picked === q.answer_index ? '<b class="ok">✓ صح</b>' : '<b class="no">✕ غلط</b>') : ''}</div>
          <p class="twl-q-text">${esc(q.prompt)}</p>
          <div class="twl-opts">${(q.options || []).map((o, oi) => {
            const cls = answeredThis ? (oi === q.answer_index ? ' correct' : (oi === picked ? ' picked' : '')) : '';
            return `<button type="button" class="twl-opt${cls}" data-tw-answer="${qi}:${oi}"${answeredThis ? ' disabled' : ''}>${esc(o)}</button>`;
          }).join('')}</div>
          ${answeredThis && q.explanation ? `<p class="twl-exp">${esc(q.explanation)}</p>` : ''}
        </article>`;
      }).join('')}
      ${done ? `<div class="twl-result"><b>${correct} من ${qs.length} — ${Math.round(correct / qs.length * 100)}%</b>
        <small>${correct / qs.length * 100 >= PASS ? 'أتقن الدرس ✅' : 'يحتاج إعادة'}</small></div>` : ''}
      <div class="twl-quiz-actions">
        <button type="button" class="twl-back" data-tw-back="lesson">→ الدرس</button>
        ${done ? '<button type="button" class="twl-btn" id="twlSave">احفظ النتيجة على الطالب</button>' : ''}
      </div></div>`;
    const saveBtn = $('twlSave');
    if (saveBtn) saveBtn.addEventListener('click', async () => {
      saveBtn.disabled = true;
      const row = await recordResult({ studentId: state.studentId, lessonId: found.lesson.id, levelId: found.level.level, correct, total: qs.length });
      toast(row ? `تم حفظ النتيجة: ${row.best}%` : 'تعذر الحفظ', row ? 'success' : 'error');
      state.quiz = null; state.answers = []; renderLesson();
    });
  }

  /* ── أحداث ─────────────────────────────────────────────────── */
  function bind() {
    document.addEventListener('click', e => {
      const t = e.target.closest ? e.target.closest('[data-tw-student],[data-tw-level],[data-tw-lesson],[data-tw-quiz],[data-tw-answer],[data-tw-back]') : null;
      if (!t) return;
      if (t.dataset.twStudent) { state.studentId = t.dataset.twStudent; state.level = null; state.lesson = null; return render(); }
      if (t.dataset.twLevel) { state.level = t.dataset.twLevel; state.lesson = null; return render(); }
      if (t.dataset.twLesson) {
        if (t.dataset.locked) { toast('خلّص الدرس اللي قبله الأول', 'info'); return; }
        state.lesson = t.dataset.twLesson; state.quiz = null; state.answers = []; return render();
      }
      if (t.dataset.twQuiz) { state.quiz = t.dataset.twQuiz; state.answers = new Array((lessonById(state.lesson)?.lesson.questions || []).length).fill(null); return renderQuiz(); }
      if (t.dataset.twAnswer) {
        const [qi, oi] = t.dataset.twAnswer.split(':').map(Number);
        if (state.answers[qi] !== null && state.answers[qi] !== undefined) return;
        state.answers[qi] = oi; return renderQuiz();
      }
      if (t.dataset.twBack) {
        const to = t.dataset.twBack;
        if (to === 'levels') { state.level = null; state.lesson = null; return render(); }
        if (to === 'lessons') { state.lesson = null; return render(); }
        if (to === 'lesson') { state.quiz = null; return renderLesson(); }
      }
    });
  }

  function mountMoreEntry() {
    const grid = $('v9MoreGrid'); if (!grid || grid.querySelector('[data-twl-more]')) return;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'v9-more-item'; btn.dataset.twlMore = '1';
    btn.innerHTML = '<b>📗 دروس الأحكام</b><small>تجويد متدرج بأسئلة ونتيجة</small>';
    btn.addEventListener('click', () => { try { g.closeV9More?.(); } catch (_) {} open(''); });
    grid.append(btn);
  }

  async function init() {
    bind();
    try { await load(); } catch (err) { console.warn('[tajweed]', err); }
    mountMoreEntry();
    try { await mergeLedger(); } catch (err) { console.warn('[tajweed merge]', err); }
    const obs = new MutationObserver(() => mountMoreEntry());
    if (document.body) obs.observe(document.body, { childList: true, subtree: true });
  }

  g.ImamTajweed = { open, close, load, recordResult, mergeLedger, progressOf, bestOf, lessonById, render, _state: () => state };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else setTimeout(init, 0);
})();
