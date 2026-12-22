// اختبار محوّلات المصحف — تخزين وهمي + IndexedDB وهمي + خريطة الآية↔الصفحة الحقيقية
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createAdapters, readSettings, bookmarkKey, lastAyahOfPage, pageOfAyah, SETTINGS_KEY, exportData, importData, withSettingsLock, takeWarnings } from './adapters.js';

const map = JSON.parse(fs.readFileSync(new URL('../../../assets/kfgqpc/ayah-page-map.json', import.meta.url), 'utf8'));

const mkStorage = (init) => {
  const m = new Map(Object.entries(init || {}));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m };
};
const mkIdb = (rows) => {
  const m = new Map((rows || []).map((r) => [r.id, r]));
  return { all: async () => [...m.values()].map((r) => ({ ...r })), put: async (r) => { m.set(r.id, { ...r }); }, del: async (id) => { m.delete(id); }, _m: m };
};

let pass = 0;
const ok = (name, cond) => { assert.ok(cond, name); pass++; console.log('✓', name); };

// الخريطة
ok('خريطة: ٢:١٢٧ في صفحة ٢٠', pageOfAyah(map, 2, 127) === 20);
ok('خريطة: آخر آية في صفحة ٢٠ = ٢:١٣٤', lastAyahOfPage(map, 20) === '2:134');
ok('خريطة: صفحة ١ = ١:١', lastAyahOfPage(map, 1) === '1:7');

// القيمة الابتدائية كما في المتصفح الحي
const settings = {
  page: 20, readWord: '2:127:1', lastAyah: '2:127',
  bookmarks: [{ page: 20, time: 1797924016197 }],
  wird: { day: '2026-12-22', pages: [20] },
  wirdDays: { '2026-12-22': [1, 20] },
  khatmaRead: '0'.repeat(19) + '1' + '0'.repeat(584),
  readSize: 30, view: 'reading'
};
const storage = mkStorage({ [SETTINGS_KEY]: JSON.stringify(settings) });
const idb = mkIdb([{ id: '2:127-2:131', from: '2:127', to: '2:131', added: '2026-12-22', reviews: [] }]);
const A = createAdapters({ storage, idb, map, now: () => Date.parse('2026-12-22T09:00:00Z') });

const listed = await A.list();
ok('list: الصفحة عنصر واحد', listed.p.length === 1 && listed.p[0].payload.page === 20);
ok('list: العلامة القديمة اتحولت لمفتاح سورة:آية', listed.b.length === 1 && listed.b[0].id === '2:134');
ok('list: الورد عنصر لكل يوم', listed.w.length === 1 && listed.w[0].id === '2026-12-22' && listed.w[0].payload.pages.join(',') === '1,20');
ok('list: الختمة عنصر واحد', listed.k.length === 1 && listed.k[0].payload.bitmap.length === 604);
ok('list: المحفوظ من IndexedDB', listed.h.length === 1 && listed.h[0].id === '2:127-2:131');

// الإعدادات الجمالية ما ظهرتش كعناصر
const allIds = JSON.stringify(listed);
ok('list: مفيش readSize/view/ثيم في العناصر', !allIds.includes('readSize') && !allIds.includes('reading'));

// تطبيق صفحة جديدة من جهاز تاني
await A.apply('p', 'current', { page: 5 });
ok('apply p: الصفحة اتكتبت', readSettings(storage).page === 5);
ok('apply p: readSize ما اتلمسش', readSettings(storage).readSize === 30);

// تطبيق علامة جديدة (سورة:آية) — بتتحول لصفحة في التخزين
await A.apply('b', '2:255', { s: 2, a: 255, page: 42, time: 111 });
const bms = readSettings(storage).bookmarks;
ok('apply b: العلامة اتضافت بصفحتها', bms.length === 2 && bms.some((x) => x.page === 42));
ok('apply b: مفيش تكرار', bms.filter((x) => x.page === 42).length === 1);
ok('apply b: المفتاح اتحفظ مع العلامة', bms.find((x) => x.page === 42).key === '2:255');
await A.apply('b', '2:255', { s: 2, a: 255, page: 42, time: 222 });
ok('apply b: التطبيق التاني ما كررش', readSettings(storage).bookmarks.filter((x) => x.page === 42).length === 1);

// ورد يوم تاني
await A.apply('w', '2026-12-21', { day: '2026-12-21', pages: [3, 4] });
ok('apply w: يوم جديد اتضاف', readSettings(storage).wirdDays['2026-12-21'].join(',') === '3,4');
ok('apply w: يوم النهارده ما اتلمسش', readSettings(storage).wirdDays['2026-12-22'].join(',') === '1,20');

// ختمة
await A.apply('k', 'khatma', { bitmap: '1'.repeat(604) });
ok('apply k: الختمة اتحدثت', readSettings(storage).khatmaRead === '1'.repeat(604));

// محفوظ
await A.apply('h', '3:1-3:5', { from: '3:1', to: '3:5', added: '2026-12-22', reviews: [] });
ok('apply h: اتكتب في IndexedDB', idb._m.has('3:1-3:5'));

// حذف علامة
await A.remove('b', '2:134');
ok('remove b: العلامة اتشالت', readSettings(storage).bookmarks.every((x) => x.page !== 20));
await A.remove('h', '2:127-2:131');
ok('remove h: المحفوظ اتشال', !idb._m.has('2:127-2:131'));

// علامة بصفحة مش في الخريطة ما تتزامنش
const s2 = mkStorage({ [SETTINGS_KEY]: JSON.stringify({ bookmarks: [{ page: 9999, time: 1 }] }) });
const B = createAdapters({ storage: s2, idb: mkIdb([]), map, now: () => Date.now() });
ok('علامة بصفحة غلط: ما بتظهرش', (await B.list()).b.length === 0);

// مزامنة كاملة على سيرفر محلي: جهازين، نفس الكود، والمحوّلات الحقيقية
const { sync, status } = await import('./sync2.js');
const { startLocal } = await import('./local-server.mjs');
const local = await startLocal(8791);
const base = local.base;
const s1 = mkStorage({ [SETTINGS_KEY]: JSON.stringify({ page: 20, bookmarks: [{ page: 20, time: 5 }], wirdDays: { '2026-12-22': [20] }, khatmaRead: '0'.repeat(19) + '1' + '0'.repeat(584), readSize: 30 }) });
const i1 = mkIdb([{ id: '2:127-2:131', from: '2:127', to: '2:131', added: '2026-12-22', reviews: [] }]);
const D1 = createAdapters({ storage: s1, idb: i1, map });
const stateA = mkStorage({});
const first = await sync({ base, adapters: D1, storage: stateA });
ok('مزامنة أولى: دفعت ٥ عناصر', first.pushed === 5);
const code = first.code;

const s2b = mkStorage({ [SETTINGS_KEY]: JSON.stringify({ readSize: 26 }) });
const i2 = mkIdb([]);
const D2 = createAdapters({ storage: s2b, idb: i2, map });
const stateB = mkStorage({});
const second = await sync({ base, adapters: D2, storage: stateB, code });
ok('جهاز تاني: استلم ٥', second.wrote === 5);
const st2 = readSettings(s2b);
ok('جهاز تاني: الصفحة وصلت', st2.page === 20);
ok('جهاز تاني: العلامة وصلت بصفحتها', Array.isArray(st2.bookmarks) && st2.bookmarks.some((x) => x.page === 20));
ok('جهاز تاني: الورد وصل', st2.wirdDays['2026-12-22'].join(',') === '20');
ok('جهاز تاني: الختمة وصلت', st2.khatmaRead.length === 604);
ok('جهاز تاني: المحفوظ وصل IndexedDB', i2._m.has('2:127-2:131'));
ok('جهاز تاني: readSize بتاعه ما اتغيّرش', st2.readSize === 26);

// تعديل من الجهاز التاني يرجع للأول
const st2b = readSettings(s2b); st2b.page = 21; writeBack(s2b, st2b);
await sync({ base, adapters: D2, storage: stateB });
const third = await sync({ base, adapters: D1, storage: stateA });
ok('رجوع: الجهاز الأول شاف الصفحة ٢١', readSettings(s1).page === 21);
ok('رجوع: عدد اللي اتسحب', third.wrote >= 1);

function writeBack(store, obj) { store.setItem(SETTINGS_KEY, JSON.stringify(obj)); }

// تصدير/استيراد
const exp = await exportData({ storage: s1, idb: i1 });
ok('تصدير: الصيغة والنسخة', exp.format === 'mushaf-data' && exp.v === 1);
ok('تصدير: فيه محفوظ وعلامات وورد وختمة', Array.isArray(exp.hifz) && Array.isArray(exp.settings.bookmarks) && !!exp.settings.wirdDays && exp.settings.khatmaRead.length === 604);

const s3 = mkStorage({ [SETTINGS_KEY]: JSON.stringify({ readSize: 22 }) });
const i3 = mkIdb([]);
const merged = await importData(exp, { storage: s3, idb: i3, map });
const st3 = readSettings(s3);
ok('استيراد: الصفحة دخلت', st3.page === exp.settings.page);
ok('استيراد: العلامات دخلت', (st3.bookmarks || []).length === exp.settings.bookmarks.length);
ok('استيراد: الورد دخل', Object.keys(st3.wirdDays || {}).length === Object.keys(exp.settings.wirdDays).length);
ok('استيراد: المحفوظ دخل IndexedDB', i3._m.size === exp.hifz.length);
ok('استيراد: readSize المحلي ما اتلمسش', st3.readSize === 22);
const again = await importData(exp, { storage: s3, idb: i3, map });
ok('استيراد تاني: مفيش تكرار', (readSettings(s3).bookmarks || []).length === exp.settings.bookmarks.length && again.bookmarks === 0);
ok('استيراد: ملف غلط بيترفض', await importData({ format: 'x' }, { storage: s3, idb: i3, map }).then(() => false, () => true));

// القفل: ٢٠ تعديل متوازي على نفس البلوب ما يضيعوش
const s4 = mkStorage({ [SETTINGS_KEY]: JSON.stringify({}) });
const A4 = createAdapters({ storage: s4, idb: mkIdb([]), map });
await Promise.all(Array.from({ length: 20 }, (_, i) => A4.apply('b', `2:${i + 1}`, { s: 2, a: i + 1, page: 2, time: i })));
ok('قفل: ٢٠ علامة متوازية كلها اتكتبت', (readSettings(s4).bookmarks || []).length === 20);
const order = [];
await Promise.all([withSettingsLock(s4, async () => { order.push('a1'); }), withSettingsLock(s4, async () => { order.push('a2'); })]);
ok('قفل: التنفيذ بالتسلسل', order.join(',') === 'a1,a2');


// حماية الفقد الصامت: علامات موجودة → التطبيق مسحها → كتابة غير العلامات لازم تتوقف
const s5 = mkStorage({ [SETTINGS_KEY]: JSON.stringify({ page: 10, bookmarks: [{ page: 10, time: 1 }] }) });
const A5 = createAdapters({ storage: s5, idb: mkIdb([]), map });
await A5.list();                                  // شفنا علامة
takeWarnings();
// التطبيق كتب بلوب جديد بدون علامات
writeBack(s5, { page: 11 });
await A5.apply('p', 'current', { page: 99 });     // كتابة مش من العلامات
ok('حماية: الكتابة اتوقفت', readSettings(s5).page === 11);
ok('حماية: التحذير اتسجل', takeWarnings().some((w) => w.reason === 'bookmarks_disappeared'));
// عملية علامة مسموحة بترجع تشتغل
await A5.apply('b', '2:5', { s: 2, a: 5, page: 2, time: 2 });
ok('حماية: عملية العلامات مسموحة', (readSettings(s5).bookmarks || []).length === 1);

await local.close();
console.log('\nكل اختبارات المحوّلات عدّت:', pass);
