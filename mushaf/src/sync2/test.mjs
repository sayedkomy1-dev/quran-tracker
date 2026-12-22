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

const A = mkDevice('A');
const B = mkDevice('B');
const base = DEFAULT_BASE;
const row = (k, v) => console.log(k.padEnd(34), typeof v === 'object' ? JSON.stringify(v) : v);

// 1) A ينشئ 3 عناصر
A.db.p.set('12', { page: 12, name: 'البداية' });
A.db.h.set('1', { id: 1, from: 1, to: 1 });
A.db.m.set('2:255', { key: '2:255', note: 'آية الكرسي' });
let r = await sync({ base, adapters: A.adapters, storage: A.storage });
row('A first sync', r);

// 2) B جهاز تاني لنفس المستخدم: يدخل كود A (زي ما المستخدم بيعمل)
const ACODE = status(A.storage).code;
r = await sync({ base, adapters: B.adapters, storage: B.storage, code: ACODE });
row('B first sync (pull all)', r);
row('B dump', B.dump());

// 3) B يعدّل صفحة 12
B.db.p.set('12', { page: 12, name: 'بداية الجزء' });
r = await sync({ base, adapters: B.adapters, storage: B.storage });
row('B edit push', r);

// 4) A يسحب التعديل
r = await sync({ base, adapters: A.adapters, storage: A.storage });
row('A pull edit', r);
row('A sees page12', A.db.p.get('12'));

// 5) B يحذف hifz 1
B.db.h.delete('1');
r = await sync({ base, adapters: B.adapters, storage: B.storage });
row('B delete hifz', r);
r = await sync({ base, adapters: A.adapters, storage: A.storage });
row('A pulls delete', r);
row('A hifz keys after delete', [...A.db.h.keys()]);

// 6) تعارض: الاتنين يعدّلوا نفس العنصر بدون مزامنة
A.db.p.set('12', { page: 12, name: 'من A' });
B.db.p.set('12', { page: 12, name: 'من B' });
r = await sync({ base, adapters: A.adapters, storage: A.storage });
row('conflict: A pushes first', r);
r = await sync({ base, adapters: B.adapters, storage: B.storage });
row('conflict: B push+reconcile', r);
row('B page12 after reconcile', B.db.p.get('12'));
r = await sync({ base, adapters: A.adapters, storage: A.storage });
row('conflict: A after', r);
row('A page12 final', A.db.p.get('12'));

// 7) السيرفر واقع: الحفظ المحلي مايتأثرش
const before = JSON.stringify(B.dump());
B.db.g.set('goal-1', { id: 'goal-1', pages: 20 });
const localBefore = JSON.stringify(B.dump());
let failed = false, err = '';
try {
  await sync({ base: 'https://mushaf-sync.invalid-host-for-test.dev', adapters: B.adapters, storage: B.storage });
} catch (e) { failed = true; err = e.name + ':' + (e.message || ''); }
row('server down: threw', failed + ' (' + err.slice(0, 60) + ')');
row('server down: local store intact', JSON.stringify(B.dump()) === localBefore);
row('server down: sync state intact', JSON.stringify(status(B.storage)));

// 8) رجوع الشبكة: العنصر المحلي الجديد يتدفع
r = await sync({ base, adapters: B.adapters, storage: B.storage });
row('back online: B push', r);
r = await sync({ base, adapters: A.adapters, storage: A.storage });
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
