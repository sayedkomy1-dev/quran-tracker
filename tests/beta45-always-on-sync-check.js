'use strict';
/**
 * beta.45 check: automatic sync is not a switch a teacher can leave off, and the
 * lesson caption names the cause when the cloud copy is not armed on this device.
 * Static assertions on the shipped files plus a fake-DOM run of the caption.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const v8 = fs.readFileSync('v8.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const rc8 = fs.readFileSync('js/features/rc8-premium-workspace.js', 'utf8');

// 1. migration forces auto on for every account, every load
assert.match(v8, /if\(settings\.sync\.auto!==true\)\{settings\.sync\.auto=true;changed=true;\}/,
  'migration must force auto sync on instead of trusting a stored value');

// 2. the settings save cannot write auto=false back
assert.match(v8, /auto:true\};/, 'saveV8Settings must store auto as a constant true');
assert.doesNotMatch(v8, /document\.getElementById\('syncAuto'\)\?\.checked/,
  'no code path may read a switch that no longer exists');

// 3. the switch is gone from the page and replaced by a fixed statement
assert.doesNotMatch(html, /id="syncAuto"/, 'the auto-sync checkbox must be gone');
assert.match(html, /id="syncAlwaysOn"/, 'the page states that sync is always on');

// 4. the caption has a branch for "this device has no armed cloud copy"
assert.match(rc8, /sync\.valid===false\)net\.textContent='● متصل — النسخة السحابية غير مفعّلة على هذا الجهاز'/,
  'caption must name the cause, not only the state');

// 4b. a refused push is recorded in memory only, exposed to the caption, and cleared on success
assert.match(v8, /V8\.syncLastError=\{at:v8Now\(\),kind:wrong\?'auth':'push'/, 'a refused push records its kind');
assert.match(v8, /V8\.syncLastError=null;/, 'a successful push clears the recorded failure');
assert.doesNotMatch(v8, /settings\.sync\.lastError/, 'the failure is never written to settings: that would schedule another push');
assert.match(v8, /error:V8\.syncLastError\?\{at:V8\.syncLastError\.at,kind:V8\.syncLastError\.kind\}:null/, 'the failure is exposed to the lesson screen');
assert.match(rc8, /sync\.error\)net\.textContent='● متصل — تعذر رفع النسخة السحابية/, 'the caption states a refused push');

// 5. runtime: the caption follows valid / pending / lastPush
function makeEl(tag) {
  const el = {
    tagName: String(tag || 'div').toUpperCase(), dataset: {}, children: [], listeners: {},
    textContent: '', id: '', className: '', style: {}, selectedOptions: [], value: '',
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    setAttribute() {}, getAttribute() { return null; }, removeAttribute() {},
    append(...kids) { kids.forEach(k => el.children.push(k)); },
    appendChild(k) { el.children.push(k); return k; },
    insertBefore(k) { el.children.unshift(k); return k; },
    insertAdjacentElement(_w, k) { el.children.push(k); return k; },
    addEventListener(type, fn) { (el.listeners[type] = el.listeners[type] || []).push(fn); },
    querySelector() { return null; }, querySelectorAll() { return []; },
    closest() { return null; }, remove() {}
  };
  return el;
}
function caption(sync) {
  const byId = new Map(), created = [], docListeners = {};
  const page = makeEl('div'); page.id = 'pg-session';
  const student = makeEl('select'); student.value = 's1'; student.selectedOptions = [{ textContent: 'طالب' }];
  byId.set('pg-session', page); byId.set('sesSt', student);
  const document = {
    readyState: 'complete',
    getElementById: id => byId.get(id) || null,
    createElement: tag => { const el = makeEl(tag); created.push(el); return el; },
    addEventListener: (t, fn) => { (docListeners[t] = docListeners[t] || []).push(fn); },
    querySelector: () => null, querySelectorAll: () => []
  };
  const g = {
    document, navigator: { onLine: true }, addEventListener() {},
    ImamApp: { SaveHealth: { ok: true } },
    ImamSessionDirty: () => false,
    ImamSyncInfo: () => sync
  };
  g.globalThis = g;
  vm.createContext(g);
  vm.runInContext(rc8, g, { filename: 'rc8-premium-workspace.js' });
  const net = created.find(el => Object.prototype.hasOwnProperty.call(el.dataset, 'ia8Online'));
  assert.ok(net, 'sync caption is rendered');
  return net.textContent;
}

assert.match(caption({ auto: true, valid: false, lastPush: '' }), /غير مفعّلة على هذا الجهاز/,
  'an unarmed device says the cloud copy is not active here');
assert.match(caption({ auto: true, valid: true, lastPush: '2026-12-09T05:36:17.000Z' }), /آخر رفع/,
  'a working device shows the last push');
assert.match(caption({ auto: true, valid: true, pending: true, lastPush: '' }), /بانتظار الرفع/,
  'a pending push is shown');
assert.match(caption({ auto: true, valid: true, pending: false, lastPush: '' }), /لم يُرفع شيء بعد/,
  'a never-pushed account says so');
assert.match(caption({ auto: true, valid: true, error: { at: '2026-12-09T08:00:00.000Z', kind: 'push' }, lastPush: '2026-12-09T05:36:17.000Z' }), /تعذر رفع النسخة السحابية/,
  'a refused push outranks the last successful push');
assert.match(caption({ auto: true, valid: false, error: { at: 'x', kind: 'auth' } }), /غير مفعّلة على هذا الجهاز/,
  'a missing key is stated before a stale error');

console.log('beta45 always-on sync: ok');
