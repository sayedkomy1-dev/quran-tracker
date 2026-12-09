'use strict';
/**
 * beta.44 runtime check: the session status chip and the sync caption must report
 * what is true right now, not the last save anywhere and not a fixed sentence.
 * Runs the production feature file against a minimal fake DOM. No network, no data.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('js/features/rc8-premium-workspace.js', 'utf8');

function makeEl(tag) {
  const el = {
    tagName: String(tag || 'div').toUpperCase(), dataset: {}, children: [], listeners: {},
    textContent: '', id: '', className: '', style: {}, selectedOptions: [], value: '',
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    setAttribute() {}, getAttribute() { return null; }, removeAttribute() {},
    append(...kids) { kids.forEach(k => el.children.push(k)); },
    appendChild(k) { el.children.push(k); return k; },
    insertBefore(k) { el.children.unshift(k); return k; },
    insertAdjacentElement(_where, k) { el.children.push(k); return k; },
    addEventListener(type, fn) { (el.listeners[type] = el.listeners[type] || []).push(fn); },
    querySelector() { return null; }, querySelectorAll() { return []; },
    closest() { return null; }, remove() {}
  };
  return el;
}

function boot(overrides = {}) {
  const byId = new Map();
  const created = [];
  const docListeners = {};
  const page = makeEl('div');
  page.id = 'pg-session';
  const student = makeEl('select');
  student.value = 's1';
  student.selectedOptions = [{ textContent: 'طالب' }];
  byId.set('pg-session', page);
  byId.set('sesSt', student);
  const document = {
    readyState: 'complete',
    getElementById: id => byId.get(id) || null,
    createElement: tag => { const el = makeEl(tag); created.push(el); return el; },
    addEventListener: (type, fn) => { (docListeners[type] = docListeners[type] || []).push(fn); },
    querySelector: () => null,
    querySelectorAll: () => []
  };
  const g = {
    document,
    navigator: { onLine: true },
    addEventListener() {},
    ImamApp: { SaveHealth: overrides.health || { ok: true, medium: 'atomic-localStorage' } },
    ImamSessionDirty: () => !!overrides.dirty,
    ImamSyncInfo: () => overrides.sync || null
  };
  g.globalThis = g;
  vm.createContext(g);
  vm.runInContext(source, g, { filename: 'rc8-premium-workspace.js' });

  const chip = created.find(el => Object.prototype.hasOwnProperty.call(el.dataset, 'ia8Save'));
  const net = created.find(el => Object.prototype.hasOwnProperty.call(el.dataset, 'ia8Online'));
  assert.ok(chip, 'save chip is rendered');
  assert.ok(net, 'sync caption is rendered');
  const refresh = () => (docListeners['imam:local-save'] || []).forEach(fn => fn());
  const dispatch = type => (docListeners[type] || []).forEach(fn => fn());
  return { chip, net, refresh, dispatch, g };
}

// 1. a clean lesson with a real push
let t = boot({ health: { ok: true }, dirty: false, sync: { auto: true, lastPush: '2026-12-09T05:36:17.000Z', pending: false } });
assert.match(t.chip.textContent, /محفوظة على الجهاز/, 'clean lesson reports saved');
assert.equal(t.chip.dataset.level, 'good');
assert.match(t.net.textContent, /آخر رفع/, 'caption shows the last real push');
assert.doesNotMatch(t.net.textContent, /منفصلة/, 'the fixed sentence is gone');

// 2. a restored draft that was never saved must not read as saved
t = boot({ health: { ok: true }, dirty: true, sync: { auto: true, lastPush: '2026-12-09T05:36:17.000Z' } });
assert.match(t.chip.textContent, /مسودة غير محفوظة/, 'unsaved draft is labelled as such');
assert.equal(t.chip.dataset.level, 'pending');

// 3. a failed save outranks the draft label and names the next move
t = boot({ health: { ok: false, error: 'QuotaExceededError' }, dirty: true, sync: { auto: true } });
assert.match(t.chip.textContent, /تعذر الحفظ/, 'failed save is unmistakable');
assert.match(t.chip.textContent, /المسودة/, 'failed save says the work is in the draft');
assert.equal(t.chip.dataset.level, 'error');

// 4. the caption follows the real sync state, and says so when auto is off
t = boot({ health: { ok: true }, dirty: false, sync: { auto: true, pending: true, lastPush: '' } });
assert.match(t.net.textContent, /بانتظار الرفع/, 'pending push is shown');
t = boot({ health: { ok: true }, dirty: false, sync: { auto: false, lastPush: '' } });
assert.match(t.net.textContent, /المزامنة التلقائية غير مفعّلة/, 'auto off is stated plainly');
t = boot({ health: { ok: true }, dirty: false, sync: { auto: true, lastPush: '', pending: false } });
assert.match(t.net.textContent, /لم يُرفع شيء بعد/, 'never-pushed account says so');

// 5. going offline says the truth without claiming a sync
t = boot({ health: { ok: true }, dirty: false, sync: { auto: true, lastPush: '2026-12-09T05:36:17.000Z' } });
t.g.navigator.onLine = false;
t.refresh();
assert.match(t.net.textContent, /دون إنترنت/, 'offline caption');
assert.match(t.net.textContent, /الجهاز/, 'offline caption says work stays on the device');

// 6. typing marks the lesson unsaved without waiting for a save attempt
t = boot({ health: { ok: true }, dirty: false, sync: { auto: true, lastPush: '2026-12-09T05:36:17.000Z' } });
assert.match(t.chip.textContent, /محفوظة/, 'starts saved');
t.g.ImamSessionDirty = () => true;
t.dispatch('imam:session-dirty');
assert.match(t.chip.textContent, /مسودة غير محفوظة/, 'typing flips the label immediately');
t.g.ImamSessionDirty = () => false;
t.dispatch('imam:session-clean');
assert.match(t.chip.textContent, /محفوظة/, 'a successful save flips it back');

console.log('beta44 honest labels runtime: ok');
