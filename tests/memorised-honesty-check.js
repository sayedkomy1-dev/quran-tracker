'use strict';
/* سجل المحفوظ لازم يقول الحقيقة: لو التخزين رفض، مفيش «تم الحفظ»، وفيه مؤشر «غير محفوظ» + إمكانية إعادة المحاولة. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('FAIL ' + m); } else console.log('ok   ' + m); };

const src = read('js/features/memorised-log.js');
const hifz = read('js/features/maqraa-hifz.js');
const screen = read('js/features/maqraa-memorised-screen.js');

// ---------- ثابت ----------
ok(!/setItem\([^)]*\)\s*;\s*\}\s*catch\s*\([^)]*\)\s*\{\s*\}/.test(src), 'مفيش catch فاضي حوالين setItem');
ok(/catch\(e\)\{\s*ok=false/.test(src), 'فشل التخزين بيتسجل (ok=false)');
ok(/wlq:memorised-failed/.test(src), 'حدث فشل منفصل عن حدث النجاح');
ok(/isDirty/.test(src) && /flush/.test(src), 'الوحدة بتعلن isDirty و flush');
ok(/isDirty\?\.\(\)/.test(hifz), 'وضع الحفظ بيفحص isDirty قبل ما يقول «حُفظت»');
ok(/wlq:memorised-failed/.test(screen) && /unsavedNote/.test(screen), 'شاشة المحفوظ بتعرض تنبيه «مش متحفظ»');

// ---------- سلوكي ----------
function load(store, events) {
  const sandbox = {
    localStorage: store,
    dispatchEvent: (e) => { events.push({ type: e.type, detail: e.detail }); return true; },
    CustomEvent: function (type, init) { this.type = type; this.detail = init && init.detail; }
  };
  const code = src.replace(/\}\)\(globalThis\);\s*$/, '})(SANDBOX);');
  vm.runInNewContext(code, { SANDBOX: sandbox, CustomEvent: sandbox.CustomEvent, JSON, Date, Number, Set, Array, String, Object, console });
  return sandbox.MaqraaMemorised;
}

// 1) تخزين رافض (ممتلئ)
{
  const events = [];
  const log = load({ getItem: () => null, setItem: () => { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } }, events);
  const added = log.add(2, 255);
  ok(added === false, 'add() بترجع false لما التخزين يرفض');
  ok(log.isDirty() === true, 'isDirty() بترجع true بعد فشل الحفظ');
  const failed = events.filter((e) => e.type === 'wlq:memorised-failed');
  const changed = events.filter((e) => e.type === 'wlq:memorised-changed');
  ok(failed.length === 1 && changed.length === 0, 'بيتبعت حدث فشل بس — مفيش حدث «تم» كاذب');
  ok(log.read().ayahs.length === 1 && log.read().dirty === true, 'الآية ظاهرة كمسودة غير محفوظة');
}

// 2) تخزين شغال
{
  const events = [];
  const mem = new Map();
  const log = load({ getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v) }, events);
  ok(log.add(2, 255) === true, 'add() بترجع true لما الحفظ ينجح');
  ok(log.isDirty() === false, 'isDirty() false بعد نجاح الحفظ');
  ok(events.some((e) => e.type === 'wlq:memorised-changed'), 'حدث النجاح بيتبعت بعد الحفظ الفعلي');
  ok(log.ayahCount() === 1, 'العدّاد بيعكس المحفوظ');
}

// 3) فشل ثم إصلاح: flush بيعيد المحاولة
{
  const events = [];
  const mem = new Map();
  let broken = true;
  const store = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => { if (broken) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } mem.set(k, v); }
  };
  const log = load(store, events);
  log.add(3, 1);
  ok(log.isDirty() === true, 'بعد الفشل: غير محفوظ');
  broken = false;
  const r = log.flush();
  ok(r.ok === true && log.isDirty() === false, 'flush() بعد تفريغ المساحة بينجح ويرفع علامة «غير محفوظ»');
  ok(JSON.parse(mem.get(log.key)).ayahs.length === 1, 'البيانات اتكتبت فعلًا بعد flush');
}

console.log(fails ? `\n${fails} فشل` : '\nكل اختبارات صدق الحفظ نجحت');
process.exit(fails ? 1 : 0);
