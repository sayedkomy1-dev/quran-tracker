'use strict';
// beta.48 — one tap, one message. The send path used to return the same false for
// "lesson refused", "storage full" and "saved fine but the number cannot open
// WhatsApp", and two wrappers turned all three into a red banner blaming the save.
// This runs the real app.js send path and pins the exact wording for each outcome.
const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');

function makeEl(id) {
  const el = {
    id, value: '', textContent: '', innerHTML: '', checked: false, disabled: false,
    dataset: {}, style: {}, options: [], selectedIndex: 0, files: [],
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    appendChild() {}, append() {}, insertAdjacentHTML() {}, insertAdjacentElement() { return el; },
    addEventListener() {}, removeEventListener() {}, setAttribute() {}, removeAttribute() {},
    querySelector: () => null, querySelectorAll: () => [], closest: () => null,
    scrollIntoView() {}, focus() {}, click() {}, remove() {}, cloneNode() { return makeEl(id); },
    getAttribute: () => null, hasAttribute: () => false, contains: () => false,
    width: 300, height: 150,
    getContext: () => new Proxy({}, { get: (t, k) => { if (k === 'canvas') return { width: 0, height: 0 }; if (k === 'measureText') return () => ({ width: 0 }); if (k === 'getImageData') return () => ({ data: [] }); if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') return () => ({ addColorStop() {} }); return () => {}; } }),
    getBoundingClientRect: () => ({ top: 0, left: 0, width: 0, height: 0 })
  };
  return el;
}

function boot(opts) {
  const els = new Map();
  const toasts = [];
  const getEl = id => { if (!els.has(id)) els.set(id, makeEl(id)); return els.get(id); };
  const store = new Map();
  const doc = {
    readyState: 'complete', visibilityState: 'visible',
    getElementById: id => (opts.missing && opts.missing.includes(id) ? null : getEl(id)),
    querySelector: sel => (sel && sel.startsWith('#') ? getEl(sel.slice(1)) : null),
    querySelectorAll: () => [], createElement: () => makeEl('new'),
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    documentElement: { dataset: {}, classList: { add() {}, remove() {} }, style: {}, getAttribute: () => null, setAttribute() {}, hasAttribute: () => false, removeAttribute() {} },
    body: { appendChild() {}, classList: { add() {}, remove() {} }, dataset: {}, innerText: '' },
    head: { appendChild() {} }, createTextNode: t => ({ textContent: t })
  };
  const w = {
    console: { log() {}, warn() {}, error: console.error }, Date, Intl, JSON, Set, Map, Number, String, Array, Object, Promise, Error, RegExp, Math, Boolean, isNaN, parseInt, parseFloat, encodeURIComponent, decodeURIComponent,
    crypto: require('node:crypto').webcrypto, btoa, atob, TextEncoder, TextDecoder, Uint8Array, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, Blob: class {},
    document: doc, navigator: { onLine: opts.online !== false, language: 'ar' },
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => { if (opts.quota) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } store.set(k, String(v)); },
      removeItem: k => store.delete(k), key: () => null, length: 0
    },
    location: { href: 'https://welivequran.online/', hash: '', search: '', pathname: '/' },
    addEventListener() {}, removeEventListener() {}, setTimeout: () => 1, clearTimeout() {}, queueMicrotask: f => { try { f(); } catch (_) {} }, setInterval: () => 1, clearInterval() {},
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    alert() {}, confirm: () => true, prompt: () => null,
    toast: (m, t) => toasts.push({ layer: 'toast', msg: String(m), type: t || 'info' }),
    v8Toast: (m, t) => toasts.push({ layer: 'v8Toast', msg: String(m), type: t || 'info' }),
    vibrate() {}, requestAnimationFrame: f => 1, indexedDB: undefined, caches: undefined, serviceWorker: undefined,
    Image: class { }, FileReader: class { }, Audio: class { play() {} pause() {} },
    SpeechSynthesisUtterance: class { }, speechSynthesis: { speak() {}, cancel() {} },
    APP_VERSION: '11.12.1-beta.46', SCHEMA_VERSION: 12, S: [], GRADE_MAP: {}, GRADE_ORDER: {}
  };
  w.window = w; w.globalThis = w; w.self = w;
  const ctx = vm.createContext(w);
  for (const n of ['goPage','renderHome','renderSt','renderV8Settings','renderSyncStatus','v8Toast','setDraftState','clearDraft','initV8DOM','renderWeeklyGoals','scheduleAutoBackup','createAutoBackup','renderAutoBackupStatus','renderSecurityStatus','initSecurityLayer','hideAppLock','lockApp','v10Migrate','renderCheckin','initSettings','renderReport','esc','filterSt','openAddSt','editSt','saveSt','initSession','onSesSt','applySessionToEditor','openQuranTextModal','closeQuranTextModal','playQuranRange','playNextQuranAudio','stopQuranAudio','ensureMediaStore','celebrate','buildSumText','validateSessionSections','buildSesData','localDateKey','makeSessionISO','findDailySession','makeId','save','clearSessionDirty','setSessionStep','renderV9Settings']) { if (typeof w[n] !== 'function') w[n] = () => {}; }
  try { vm.runInContext(read('sync-core.js'), ctx, { filename: 'sync-core.js' }); } catch (e) { return { error: 'sync-core: ' + e.message }; }
  try { vm.runInContext(read('app.js'), ctx, { filename: 'app.js' }); } catch (e) { return { error: 'app.js: ' + e.message }; }
  try { vm.runInContext(read('v8.js'), ctx, { filename: 'v8.js' }); } catch (e) { return { error: 'v8.js: ' + e.message }; }
  const realToast = w.toast;
  w.toast = (m, t) => { toasts.push({ layer: 'app.toast', msg: String(m), type: t || 'info' }); };
  const realStatus = w.setDraftState;
  w.setDraftState = (m, s) => { toasts.push({ layer: 'draftState', msg: String(m), state: s }); return realStatus ? realStatus(m, s) : undefined; };
  return { w, ctx, els, getEl, toasts, store };
}


function scenario(opts, setup) {
  const b = boot(opts);
  if (b.error) throw new Error('boot failed: ' + b.error);
  const ev = code => vm.runInContext(code, b.ctx);
  let href = null;
  Object.defineProperty(b.w.location, 'href', { set(v) { href = v; }, get() { return href; }, configurable: true });
  const out = setup(b, ev, () => href);
  out.sessionsAfter = ev('sessions.length');
  out.sessionIds = Array.from(ev('sessions.map(s=>s.id)'));
  out.outcome = ev('globalThis.ImamApp && globalThis.ImamApp.SendOutcome ? JSON.parse(JSON.stringify(globalThis.ImamApp.SendOutcome)) : null');
  out.saveHealth = ev('globalThis.ImamApp && globalThis.ImamApp.SaveHealth ? {ok: globalThis.ImamApp.SaveHealth.ok, message: globalThis.ImamApp.SaveHealth.message || null} : "none"');
  out.errors = Array.from(b.toasts.filter(t => t.type === 'error'), t => ({ msg: String(t.msg), type: t.type }));
  return out;
}

// 1) saved and WhatsApp opened: one green line, nothing red
const a = scenario({}, (b, ev, href) => {
  ev("students=[{id:'st-1',name:'STUDENT ONE',phone:'01012345678'}]; sessions=[]; sesStatus='حضر';");
  b.getEl('sesSt').value = 'st-1'; b.getEl('sesDate').value = '2026-12-09';
  return { returned: b.w.saveAndSendWA(), href: href() };
});
assert.equal(a.returned, true, 'a valid number must report success');
assert.match(String(a.href), /^https:\/\/wa\.me\/201012345678\?text=/, 'WhatsApp must open the guardian conversation');
assert.equal(a.errors.length, 0, 'no red message on success');
assert.equal(a.outcome.ok, true);
assert.equal(a.sessionsAfter, 1);

// 2) saved, but the number cannot open WhatsApp: calm, names the number, says the lesson is safe
const b2 = scenario({}, (b, ev) => {
  ev("students=[{id:'st-1',name:'STUDENT ONE',phone:'0223456789'}]; sessions=[]; sesStatus='حضر';");
  b.getEl('sesSt').value = 'st-1'; b.getEl('sesDate').value = '2026-12-09';
  return { returned: b.w.saveAndSendWA() };
});
assert.equal(b2.returned, false);
assert.equal(b2.sessionsAfter, 1, 'the lesson must be saved even when WhatsApp cannot open');
assert.equal(b2.saveHealth.ok, true, 'the save is healthy');
assert.equal(b2.errors.length, 1, 'exactly one red line, not three');
assert.equal(b2.errors[0].msg, 'حُفظت الحصة على الجهاز. لم تُفتح محادثة ولي الأمر لأن رقم الواتساب غير صالح. صحّح الرقم من ملف الطالب ثم أعد المشاركة؛ الحصة محفوظة.');
assert.equal(b2.outcome.reason, 'phone');
assert.equal(b2.outcome.canReshare, true, 'the teacher must get a re-share action');
assert(!/خطأ/.test(b2.errors[0].msg), 'case 1 stays calm and never says خطأ');

// 3) the lesson is refused: one line that names the field, and nothing half-saved
const c3 = scenario({}, (b, ev) => {
  ev("students=[{id:'st-1',name:'STUDENT ONE',phone:'01012345678'}]; sessions=[{id:'ses-existing',studentId:'st-1',sessionDate:'2026-12-09',status:'حضر'}]; sesStatus='حضر';");
  b.getEl('sesSt').value = ''; b.getEl('sesDate').value = '2026-12-09';
  return { returned: b.w.saveAndSendWA() };
});
assert.equal(c3.returned, false);
assert.deepEqual(c3.sessionIds, ['ses-existing'], 'a refused lesson must not be written');
assert.equal(c3.errors.length, 1, 'exactly one red line');
assert.equal(c3.errors[0].msg, 'لم تُحفظ الحصة. اختر الطالب أولاً. لم تُفتح واتساب؛ أكمل الحقل ثم اضغط حفظ وإرسال.');
assert.equal(c3.outcome.reason, 'refused');
assert(!/لم يتم إرسال التقرير/.test(c3.errors[0].msg), 'the old generic wording is gone');

// 4) storage refuses the save: the accurate storage text, and the session is reverted
const d4 = scenario({ quota: true }, (b, ev) => {
  ev("students=[{id:'st-1',name:'STUDENT ONE',phone:'01012345678'}]; sessions=[{id:'ses-existing',studentId:'st-1',sessionDate:'2026-12-09',status:'حضر'}]; sesStatus='حضر';");
  b.getEl('sesSt').value = 'st-1'; b.getEl('sesDate').value = '2026-12-09';
  return { returned: b.w.saveAndSendWA() };
});
assert.equal(d4.returned, false);
assert.deepEqual(d4.sessionIds, ['ses-existing'], 'a failed save must not leave a half-saved session');
assert.equal(d4.saveHealth.ok, false);
assert.equal(d4.errors.length, 1, 'exactly one red line');
assert.equal(d4.errors[0].msg, d4.saveHealth.message, 'the storage line must be the accurate one, not a generic banner');
assert.match(d4.errors[0].msg, /مساحة التخزين ممتلئة/);
assert.equal(d4.outcome.reason, 'storage');

// 5) the two wrapper layers must not add their own words when the reason is known
const si = fs.readFileSync(path.join(__dirname, '..', 'js/features/session-intelligence-119.js'), 'utf8');
const rc = fs.readFileSync(path.join(__dirname, '..', 'js/features/rc11-teacher-flow.js'), 'utf8');
assert.ok(si.includes("if(outcome&&outcome.ok===false&&action!=='save'){return out===false?false:out;}"), 'the session panel must stay silent when the send path named the reason');
assert.ok(rc.includes("type==='send'&&outcome&&outcome.message?outcome.message:explainError(type)"), 'the footer must repeat the named reason, not compose one');

console.log('PASS beta.48 send outcomes: one message per outcome (saved + opened, saved + bad number, refused with the field named, storage full), no half-saved session, wrappers stay quiet');
