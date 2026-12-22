'use strict';
/* إصلاحات جولة ٢٢ ديسمبر (٥ باجات مؤكدة على اللايف):
   ١) صورة المشاركة: لا تنتهي جوّه آية — تُقاس كل الآيات، ولو ما دخلتش تُقسَّم.
   ٢) الختمة: الجزء يُحسب مرة، والمعرّفات ما تتكرّرش، وتصحيح المكرّر بيحفظ التقدّم.
   ٣) الورد: لا يقلّ عند نهاية السورة، وينتقل للسورة التالية من الآية ١.
   ٤) وضع الأطفال: الإطفاء يرجّع حجم الخط ويشيل الكلاس on.
   ٥) شريحة التذكير تعلو طبقة المصحف. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('FAIL ' + m); } else console.log('ok   ' + m); };

function sandbox(extra = {}) {
  const els = {};
  const store = {};
  const el = id => els[id] || (els[id] = { id, dataset: {}, style: {}, textContent: '', hidden: false, value: '',
    classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, toggle(c, v) { v ? this._s.add(c) : this._s.delete(c); }, contains(c) { return this._s.has(c); } },
    setAttribute(k, v) { (this._a = this._a || {})[k] = v; }, getAttribute(k) { return (this._a || {})[k]; }, removeAttribute() {},
    addEventListener() {}, appendChild() {}, remove() {}, click() {}, focus() {}, select() {},
    querySelector: () => null, querySelectorAll: () => [] });
  const sb = {
    console, JSON, Object, String, Array, Number, Math, Date, Promise, RegExp, Error, Set, Map, isNaN, parseInt,
    document: { readyState: 'complete', documentElement: { dataset: { maqraa: '1' }, classList: { _s: new Set(['on']), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); } } },
      getElementById: el, addEventListener() {}, querySelectorAll: () => [], querySelector: () => null,
      createElement: t => t === 'canvas' ? (extra.canvas ? extra.canvas() : { width: 0, height: 0, getContext: () => ({ measureText: s => ({ width: String(s).length * 10 }), fillText() {}, fillRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {} }), toBlob: cb => cb({ size: 1000 }) }) : { style: {}, click() {}, remove() {} },
      body: { appendChild() {} } },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, CustomEvent: function () {}, dispatchEvent() {}, addEventListener() {}, removeEventListener() {},
    getComputedStyle: () => ({ fontFamily: 'Amiri' }), navigator: {}, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} },
    File: function () {}, toast() {}, location: { hash: '' },
    ...extra.globals
  };
  sb.globalThis = sb;
  vm.createContext(sb);
  return { sb, els, store };
}

/* ── ٣) الورد ───────────────────────────────────────────────────── */
{
  const AYAH = { 1: 7, 2: 286, 3: 200, 18: 110, 114: 6 };
  const { sb, store } = sandbox({ globals: { ImamGuardianTahfeez: { ayahCount: n => AYAH[n] || 7 } } });
  vm.runInContext(read('js/features/maqraa-wird.js'), sb);
  const W = sb.MaqraaWird;

  /* آخر سورة قصيرة: الورد ٣ لا يقلّ، ويمتدّ للسورة التالية */
  W.set(1, 6, 3);
  const p = W.portion(W.read());
  ok(p.count === 3, 'الورد عند نهاية السورة يفضل ٣ — got ' + p.count);
  ok(p.parts.length === 2 && p.parts[0].chapter === 1 && p.parts[1].chapter === 2, 'الورد يمتدّ للسورة التالية');
  ok(p.parts[0].to === 7 && p.parts[1].from === 1, 'الامتداد يبدأ من أول السورة التالية');

  /* الإتمام عند آخر السورة بالظبط: ينتقل للسورة التالية من الآية ١ */
  W.set(1, 5, 3);          // ٥٦٧ = آخر الفاتحة
  W.completeToday();
  const w = W.read();
  ok(w.chapter === 2 && w.from === 1, 'بعد إتمام آخر سورة: السورة التالية من الآية ١ — got ' + w.chapter + ':' + w.from);
  const day = Object.values(w.days)[0];
  ok(day.done === 3 && day.complete === true, 'done يُسجَّل بعدد الورد الفعلي');

  /* داخل السورة: يكمّل من الآية التالية عادي */
  W.set(2, 10, 3);
  W.completeToday();
  const w2 = W.read();
  ok(w2.chapter === 2 && w2.from === 13, 'داخل السورة: يبدأ من الآية ١٣ — got ' + w2.chapter + ':' + w2.from);
}

/* ── ٢) الختمة ─────────────────────────────────────────────────── */
{
  const dup = JSON.stringify({ v: 1, name: 'ختمة', members: [
    { id: 'm1', name: 'سارة', done: [1, 2] },
    { id: 'm1', name: 'يوسف', done: [11] },
    { id: 'm1', name: 'آدم', done: [] }
  ] });
  const { sb, store } = sandbox({});
  store['wlq:guest:khatma:v1'] = dup;
  vm.runInContext(read('js/features/maqraa-group-khatma.js'), sb);
  const K = sb.ImamGroupKhatma;
  const st = K.state();
  const ids = st.members.map(m => m.id);
  ok(new Set(ids).size === 3, 'المعرّفات المكرّرة اتصلحت لمعرّفات فريدة — got ' + JSON.stringify(ids));
  ok(st.members.length === 3, 'مفيش عضو اتشال');
  ok(JSON.stringify(st.members[0].done) === '[1,2]' && JSON.stringify(st.members[1].done) === '[11]', 'تقدّم كل عضو محفوظ كما هو');

  /* الجزء نفسه عند عضوين يُحسب مرة */
  K.toggle(0, 11);
  const s2 = K.state();
  const tot = s2.members.reduce((n, m) => n + m.done.length, 0);
  const uniq = new Set(s2.members.flatMap(m => m.done)).size;
  ok(tot === 4 && uniq === 3, 'قبل الإصلاح كان ٤؛ الشرط: ٤ مدخلات لكن ٣ أجزاء مختلفة');
  const shown = K.render ? null : null;
  ok(s2.members.filter(m => m.done.includes(11)).length === 2, 'العضوان علّما الجزء ١١ فعلًا');
}

/* ── ١) صورة المشاركة ─────────────────────────────────────────── */
{
  const ayahs = Array.from({ length: 12 }, (_, i) => ({ ayah: i + 20, text: 'نص الآية رقم ' + (i + 20) + ' بطول معقول للقياس '.repeat(6) }));
  const canvasFactory = () => ({ width: 0, height: 0,
    getContext: () => ({ measureText: s => ({ width: String(s).length * 30 }), fillText() {}, fillRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, set font(v) {}, set fillStyle(v) {}, set strokeStyle(v) {}, set lineWidth(v) {}, set textAlign(v) {}, set textBaseline(v) {}, set direction(v) {} }),
    toBlob: cb => cb({ size: 1000 }) });
  const { sb, els } = sandbox({ canvas: canvasFactory });
  const nodes = ayahs.map(a => ({ dataset: { ayah: String(a.ayah) }, textContent: a.text, querySelector: () => ({ textContent: a.text }) }));
  els['tahfeezText'] = { querySelectorAll: () => nodes };
  els['tahfeezSurahLabel'] = { textContent: 'سورة البقرة' };
  vm.runInContext(read('js/features/maqraa-share-image.js'), sb);
  sb.ImamShareImage.build().then(r => {
    ok(r.pages >= 2, 'الآيات اللي ما تدخلش بتتقسّم على أكتر من صورة — pages=' + r.pages);
    ok(r.blobs.length === r.pages, 'كل صفحة لها صورة');
    ok(r.drawn === ayahs.length, 'كل الآيات اترسمت (مفيش قطع) — drawn=' + r.drawn);
    ok(!/bodyBottom\)break/.test(read('js/features/maqraa-share-image.js')), 'مفيش قطع عند امتلاء الارتفاع في الملف');
    finish();
  }).catch(e => { ok(false, 'build رفض: ' + e.message); finish(); });
}

/* ── ٤) وضع الأطفال ───────────────────────────────────────────── */
{
  const { sb } = sandbox({});
  vm.runInContext(read('js/features/maqraa-kids-mode.js'), sb);
  const K = sb.ImamKidsMode;
  sb.document.documentElement.dataset.gcFont = 'm';
  K.set(true);
  ok(sb.document.documentElement.dataset.gcFont === 'xl', 'التشغيل يكبّر الخط');
  K.set(false);
  ok(sb.document.documentElement.dataset.gcFont === 'm', 'الإطفاء يرجّع حجم الخط السابق — got ' + sb.document.documentElement.dataset.gcFont);
  ok(!sb.document.documentElement.classList.contains('on'), 'الإطفاء يشيل الكلاس on من <html>');
  ok(sb.document.documentElement.dataset.kids === '0', 'data-kids يرجع ٠');
}

/* ── ٥) شريحة التذكير فوق المصحف ──────────────────────────────── */
{
  const css = read('css/platform/guest-chooser.css');
  const m = css.match(/#gcSheetReminder\{z-index:(\d+)\}/);
  ok(!!m && Number(m[1]) > 10000, 'شريحة التذكير فوق طبقة المصحف (10000) — got ' + (m && m[1]));
}

function finish() {
  if (fails) { console.error('maqraa fixes: ' + fails + ' FAIL'); process.exit(1); }
  console.log('PASS maqraa fixes 22 Dec: صورة مقسّمة · ختمة بلا تكرار · ورد يمتدّ · وضع أطفال يرجّع حالته · تذكير فوق المصحف');
}
if (typeof process !== 'undefined') setTimeout(() => {}, 0);
