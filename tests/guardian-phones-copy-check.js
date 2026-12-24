'use strict';
/* زر «انسخ أرقام كل الأولياء» في مركز التواصل:
   - نسخ محلي فقط: لا شبكة ولا رفع لأي سيرفر.
   - صيغة دولية +20xxxxxxxxxx، رقم في كل سطر، من غير تكرار.
   - الرقم الناقص/غير الصالح لا يُنسخ ويُبلَّغ عدده.
   - لو الـclipboard اترفض: صندوق نص محدد كله جاهز للنسخ اليدوي. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('FAIL ' + m); } else console.log('ok   ' + m); };

const html = read('index.html'), mod = read('js/features/guardian-communication.js'), sw = read('sw.js');

/* ── ثوابت الواجهة ─────────────────────────────────────────────── */
ok(html.includes('id="guardianCopyPhonesBtn"') && html.includes('onclick="copyAllGuardianPhones()"'), 'زر النسخ موجود ومربوط');
ok(html.includes('انسخ أرقام كل الأولياء'), 'نص الزر كما طُلب');
ok(html.includes('اعمل بيهم قائمة بث في واتساب مرة واحدة، وهتبعت لكل الأولياء برسالة واحدة.'), 'السطر التوضيحي تحت الزر كما طُلب');
ok(html.includes('id="guardianPhonesFallback"') && html.includes('id="guardianPhonesFallbackWrap"'), 'صندوق النسخ البديل موجود');
ok(/id="guardianPhonesFallback"[^>]*readonly/.test(html), 'الصندوق البديل للقراءة فقط');
ok(sw.includes("'./js/features/guardian-communication.js?v=bq3'"), 'الوحدة مربوطة بقشرة عامل الخدمة بالجيل الجديد');

/* ── لا شبكة ولا تسريب ─────────────────────────────────────────── */
const start = mod.indexOf('function normalizeGuardianPhone');
const end = mod.indexOf('Object.assign(globalThis');
const block = mod.slice(start, end);
ok(start > -1 && end > start, 'دوال النسخ موجودة في الوحدة');
ok(!/fetch\s*\(|XMLHttpRequest|navigator\.sendBeacon|supabase|\.rpc\s*\(/.test(block), 'مفيش أي طلب شبكة جوه كود النسخ');
ok(mod.includes('copyAllGuardianPhones') && /Object\.assign\(globalThis,\{[^}]*copyAllGuardianPhones/.test(mod), 'الدالة مُصدَّرة للواجهة');

/* ── سلوك فعلي في sandbox ──────────────────────────────────────── */
function harness(opts = {}) {
  const els = {};
  const el = id => els[id] || (els[id] = { id, style: {}, innerHTML: '', value: '', textContent: '', hidden: true,
    classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} },
    setAttribute() {}, addEventListener() {}, focus() { this.focused = true; }, select() { this.selected = true; },
    querySelectorAll: () => [], querySelector: () => null, appendChild() {}, remove() {} });
  const copied = { text: null };
  const store = {};
  const sandbox = {
    console, Date, JSON, Set, Map, Array, Number, String, Math, Object, Promise, RegExp, Error, isNaN, parseInt,
    document: { readyState: 'complete', getElementById: el, addEventListener() {}, querySelectorAll: () => [],
      createElement: () => ({ style: {}, select() {}, remove() {}, setAttribute() {} }), body: { appendChild() {} },
      execCommand: () => opts.execCommandOk === true },
    sessionStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } },
    navigator: { clipboard: { writeText: async t => { if (opts.clipboardFails) throw new Error('denied'); copied.text = t; } } },
    students: opts.students, sessions: [], settings: { name: 'حلقة الاختبار', circle: 'الاختبار' }, ACADEMY_TAGLINE: '',
    broadcastSelected: new Set(), broadcastQueue: [], broadcastQueueIndex: 0,
    toast() {}, openWhatsApp() {}, esc: s => String(s), localDateKey: () => '2026-12-22',
    setTimeout() { return 0; }, clearTimeout() {}, setInterval() { return 0; }, confirm: () => true, alert() {}
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(mod, sandbox);
  return { sandbox, els, copied, el };
}

const students = [
  { id: '1', name: 'أحمد', phone: '201000000001', studentStatus: 'active' },
  { id: '2', name: 'بشر', phone: '01000000002', studentStatus: 'active' },          // محلي ١٠ أرقام → دولي
  { id: '3', name: 'أخ أحمد', phone: '+20 100 000 0001', studentStatus: 'active' }, // نفس رقم أحمد بصيغة تانية
  { id: '4', name: 'ناقص', phone: '0100', studentStatus: 'active' },               // غير صالح
  { id: '5', name: 'بدون رقم', phone: '', studentStatus: 'active' },               // ناقص
  { id: '6', name: 'غير نشط', phone: '201000000009', studentStatus: 'inactive' }    // خارج القائمة أصلًا
];

(async () => {
  /* نجاح النسخ */
  let h = harness({ students });
  let r = await h.sandbox.copyAllGuardianPhones();
  ok(r.copied === 2, 'عدد الأرقام المنسوخة = ٢ (بعد إزالة التكرار) — got ' + r.copied);
  ok(r.dropped === 2, 'عدد الأرقام المشالة = ٢ (ناقص/غير صالح) — got ' + r.dropped);
  ok(r.dupes === 1, 'التكرار اتشال مرة واحدة — got ' + r.dupes);
  ok(h.copied.text === '+201000000001\n+201000000002', 'الصيغة دولية وسطر لكل رقم — got ' + JSON.stringify(h.copied.text));
  ok(/^\+20\d{10}$/.test(h.copied.text.split('\n')[0]), 'الصيغة +20xxxxxxxxxx');
  ok(h.els.guardianPhonesFallbackWrap.hidden === true, 'الصندوق البديل مخفي عند نجاح النسخ');
  ok(!h.copied.text.includes('201000000009'), 'الطالب غير النشط خارج القائمة');

  /* فشل النسخ → fallback */
  h = harness({ students, clipboardFails: true, execCommandOk: false });
  r = await h.sandbox.copyAllGuardianPhones();
  ok(r.fallback === true && r.ok === false, 'عند رفض الـclipboard يرجع fallback');
  ok(h.els.guardianPhonesFallbackWrap.hidden === false, 'الصندوق البديل بيظهر');
  ok(h.els.guardianPhonesFallback.value === '+201000000001\n+201000000002', 'الصندوق البديل فيه نفس الأرقام');
  ok(h.els.guardianPhonesFallback.selected === true, 'النص محدد كله جاهز للنسخ');

  /* لا أرقام صالحة */
  h = harness({ students: [{ id: '9', name: 'س', phone: 'abc', studentStatus: 'active' }] });
  r = await h.sandbox.copyAllGuardianPhones();
  ok(r.copied === 0 && r.text === '', 'مفيش نسخ لما مفيش أرقام صالحة');

  if (fails) { console.error('guardian phones copy check: ' + fails + ' FAIL'); process.exit(1); }
  console.log('guardian phones copy check: PASS');
})();
