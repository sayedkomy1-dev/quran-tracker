import { sync, status, LS_KEY, DEFAULT_BASE } from './sync2.js';

function mkDevice(name) {
  const store = new Map();
  const storage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  const db = { h: new Map(), m: new Map(), p: new Map(), g: new Map() };
  const adapters = {
    async list() {
      const o = {};
      for (const k of ['h', 'm', 'p', 'g']) o[k] = [...db[k].entries()].map(([id, payload]) => ({ id, payload }));
      return o;
    },
    async apply(kind, id, payload) { db[kind].set(id, payload); },
    async remove(kind, id) { db[kind].delete(id); }
  };
  return { name, storage, db, adapters, dump: () => ({ h: [...db.h.keys()], m: [...db.m.keys()], p: [...db.p.entries()], g: [...db.g.keys()] }) };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// الشبكة بتحدّ المعدل (429) — نعيد المحاولة بدل ما الاختبار يفشل
async function S(fn) {
  for (let i = 0; i < 8; i++) {
    try { return await fn(); }
    catch (e) {
      if (e && e.status === 429) { console.log('  429 — انتظار', (i + 1) * 15, 'ث'); await sleep(15000); continue; }
      throw e;
    }
  }
  throw new Error('rate_persistent');
}

const A = mkDevice('A');
const B = mkDevice('B');
// افتراضيًا: سيرفر محلي بنفس worker.js (مفيش شبكة ولا حدود معدل) — SYNC_BASE يوجّهه للسيرفر الحقيقي
import { startLocal } from './local-server.mjs';
const local = process.env.SYNC_BASE ? null : await startLocal(0 ? 8788 : 8789);
const base = process.env.SYNC_BASE || local.base;
const row = (k, v) => console.log(k.padEnd(34), typeof v === 'object' ? JSON.stringify(v) : v);

// 1) A ينشئ 3 عناصر
A.db.p.set('12', { page: 12, name: 'البداية' });
A.db.h.set('1', { id: 1, from: 1, to: 1 });
A.db.m.set('2:255', { key: '2:255', note: 'آية الكرسي' });
let r = await S(() => sync({ base, adapters: A.adapters, storage: A.storage }));
row('A first sync', r);

// 2) B جهاز تاني لنفس المستخدم: يدخل كود A (زي ما المستخدم بيعمل)
const ACODE = status(A.storage).code;
r = await S(() => sync({ base, adapters: B.adapters, storage: B.storage, code: ACODE }));
row('B first sync (pull all)', r);
row('B dump', B.dump());

// 3) B يعدّل صفحة 12
B.db.p.set('12', { page: 12, name: 'بداية الجزء' });
r = await S(() => sync({ base, adapters: B.adapters, storage: B.storage }));
row('B edit push', r);

// 4) A يسحب التعديل
r = await S(() => sync({ base, adapters: A.adapters, storage: A.storage }));
row('A pull edit', r);
row('A sees page12', A.db.p.get('12'));

// 5) B يحذف hifz 1
B.db.h.delete('1');
r = await S(() => sync({ base, adapters: B.adapters, storage: B.storage }));
row('B delete hifz', r);
r = await S(() => sync({ base, adapters: A.adapters, storage: A.storage }));
row('A pulls delete', r);
row('A hifz keys after delete', [...A.db.h.keys()]);

// 6) تعارض: الاتنين يعدّلوا نفس العنصر بدون مزامنة
A.db.p.set('12', { page: 12, name: 'من A' });
B.db.p.set('12', { page: 12, name: 'من B' });
r = await S(() => sync({ base, adapters: A.adapters, storage: A.storage }));
row('conflict: A pushes first', r);
r = await S(() => sync({ base, adapters: B.adapters, storage: B.storage }));
row('conflict: B push+reconcile', r);
row('B page12 after reconcile', B.db.p.get('12'));
r = await S(() => sync({ base, adapters: A.adapters, storage: A.storage }));
row('conflict: A after', r);
row('A page12 final', A.db.p.get('12'));

// 6b) تعارض حقيقي بين جهازين: F بيعدّل نسخة قديمة بعد ما E دفع
const E = mkDevice('E'); const F = mkDevice('F');
E.db.p.set('12', { page: 12, name: 'E1' });
const re0 = await S(() => sync({ base, adapters: E.adapters, storage: E.storage }));
F.db.p.set('12', { page: 12, name: 'F-old' });
const rf = await S(() => sync({ base, adapters: F.adapters, storage: F.storage, code: re0.code }));
row('تعارض حقيقي: عدد التعارضات', rf);
row('تعارض حقيقي: قيمة F بعد التصالح', F.db.p.get('12'));
F.db.p.set('12', { page: 12, name: 'F-new' });
const rf2 = await S(() => sync({ base, adapters: F.adapters, storage: F.storage }));
row('تعارض حقيقي: F يدفع بعد التصالح', { pushed: rf2.pushed, rejected: rf2.rejected });
const re1 = await S(() => sync({ base, adapters: E.adapters, storage: E.storage }));
row('تعارض حقيقي: E يستلم', E.db.p.get('12'));

// 7) السيرفر واقع: الحفظ المحلي مايتأثرش
const before = JSON.stringify(B.dump());
B.db.g.set('goal-1', { id: 'goal-1', pages: 20 });
const localBefore = JSON.stringify(B.dump());
let failed = false, err = '';
try {
  await S(() => sync({ base: 'https://mushaf-sync.invalid-host-for-test.dev', adapters: B.adapters, storage: B.storage }));
} catch (e) { failed = true; err = e.name + ':' + (e.message || ''); }
row('server down: threw', failed + ' (' + err.slice(0, 60) + ')');
row('server down: local store intact', JSON.stringify(B.dump()) === localBefore);
row('server down: sync state intact', JSON.stringify(status(B.storage)));

// 8) رجوع الشبكة: العنصر المحلي الجديد يتدفع
r = await S(() => sync({ base, adapters: B.adapters, storage: B.storage }));
row('back online: B push', r);
r = await S(() => sync({ base, adapters: A.adapters, storage: A.storage }));
row('back online: A pull', r);
row('A sees new goal', [...A.db.g.keys()]);
row('state A', status(A.storage));
row('state B', status(B.storage));

// 9) syncSafe: السيرفر واقع → مايرميش استثناء
import { syncSafe } from './sync2.js';
const before2 = JSON.stringify(B.dump());
const safe = await syncSafe({ base: 'https://mushaf-sync.invalid-host-for-test.dev', adapters: B.adapters, storage: B.storage });
row('syncSafe offline', safe);
row('syncSafe: local intact', JSON.stringify(B.dump()) === before2);

// 10) دفعة كبيرة: ١٠٠ عنصر لازم تتقسم على دفعات ٤٥
const C = mkDevice('C');
for (let i = 0; i < 100; i++) C.db.p.set('page' + i, { page: i });
let rc = await S(() => sync({ base, adapters: C.adapters, storage: C.storage }));
row('100 عنصر (دفعات)', { pushed: rc.pushed, pulled: rc.pulled });
const st = status(C.storage);
row('حالة C', st);

// 11) جهاز D بنفس الكود يستلم المية
const D = mkDevice('D');
let rd = await S(() => sync({ base, adapters: D.adapters, storage: D.storage, code: rc.code }));
row('D يستلم', { pulled: rd.pulled, wrote: rd.wrote });
row('عدد صفحات D', D.db.p.size);

// 12) استرداد بكود الاسترداد
import { recover } from './sync2.js';
const stC = JSON.parse(C.storage.getItem(LS_KEY));
row('رمز استرداد محفوظ', !!stC.recovery);
const newCode = await recover(base, C.storage, stC.recovery);
row('recover -> كود جديد', newCode !== rc.code);
const afterRecover = await S(() => sync({ base, adapters: C.adapters, storage: C.storage }));
row('سحب بعد الاسترداد', { pulled: afterRecover.pulled, code: afterRecover.code === newCode });

if (local) { await local.close(); console.log('تم إغلاق السيرفر المحلي'); }
