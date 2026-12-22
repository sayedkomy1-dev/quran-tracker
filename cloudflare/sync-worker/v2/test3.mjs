import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import worker from './worker.js';

const db = new DatabaseSync(':memory:');
db.exec(fs.readFileSync('schema.sql', 'utf8'));

function mk(sql, params) {
  const s = db.prepare(sql);
  return {
    bind: (...a) => mk(sql, a),
    first: () => { const r = s.get(...params); return r === undefined ? null : r; },
    all: () => ({ results: s.all(...params) }),
    run: () => { const r = s.run(...params); return { meta: { changes: Number(r.changes) } }; },
    _s: s, _p: params
  };
}
const DB = {
  prepare: (sql) => mk(sql, []),
  batch: async (stmts) => {
    const out = [];
    db.exec('begin');
    try { for (const st of stmts) { const r = st._s.run(...st._p); out.push({ meta: { changes: Number(r.changes) } }); } db.exec('commit'); }
    catch (e) { db.exec('rollback'); throw e; }
    return out;
  }
};
const env = { DB, ALLOWED_ORIGINS: 'https://welivequran.online', ADMIN_PATH: '/adm', ADMIN_KEY: null };
const h = async (t) => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); };
env.ADMIN_KEY = await h('admin-key:testkey');

const call = async (path, body, method, headers = {}) => {
  const req = new Request('https://x' + path, { method: method || (body ? 'POST' : 'GET'), headers: { 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined });
  const r = await worker.fetch(req, env);
  let j = null; try { j = await r.json(); } catch {}
  return { status: r.status, body: j };
};
const row = (k, v) => console.log(k.padEnd(32), typeof v === 'object' ? JSON.stringify(v) : v);

let r = await call('/api/register', {});
const code = r.body.code, recovery = r.body.recovery;
row('register', `${r.status} code=${code.length} rec=${recovery.length} proto=${r.body.protocol}`);
const H = { 'x-sync-code': code };
const push = (items) => call('/api/push', { protocol: 2, items }, 'POST', H);

// 1) إنشاء 3 عناصر
r = await push([
  { kind: 'p', item_id: '12', base_rev: 0, payload: '{"name":"البداية"}' },
  { kind: 'h', item_id: '1', base_rev: 0, payload: '{"from":1,"to":1}' },
  { kind: 'm', item_id: '2:255', base_rev: 0, payload: '{"note":"آية الكرسي"}' }
]);
row('push 3 new', { s: r.status, applied: r.body.applied, conflict: r.body.conflict.length });

// 2) سحب
r = await call('/api/pull?since=0', null, 'GET', H);
row('pull', { items: r.body.items.length, next: r.body.next_since, more: r.body.has_more });
const seqs = r.body.items.map(i => i.seq);
row('seq بلا فجوات', JSON.stringify(seqs));

// 3) OCC: base_rev غلط
r = await push([{ kind: 'p', item_id: '12', base_rev: 0, payload: '{"name":"قديم"}' }]);
row('OCC conflict', { s: r.status, applied: r.body.applied, conflict: r.body.conflict });

// 4) OCC صحيح
r = await push([{ kind: 'p', item_id: '12', base_rev: 1, payload: '{"name":"جديد"}' }]);
row('OCC ok', { applied: r.body.applied });

// 5) حذف ثم تعديل بدون restore
r = await push([{ kind: 'h', item_id: '1', base_rev: 1, deleted: 1, payload: '' }]);
row('delete', { applied: r.body.applied });
r = await push([{ kind: 'h', item_id: '1', base_rev: 2, payload: '{"x":1}' }]);
row('edit after delete', { applied: r.body.applied, rejected: r.body.rejected });
r = await push([{ kind: 'h', item_id: '1', base_rev: 2, restore: true, payload: '{"x":1}' }]);
row('restore explicit', { applied: r.body.applied });

// 6) مفتاح مكرر
r = await push([{ kind: 'p', item_id: '12', base_rev: 2, payload: '{}' }, { kind: 'p', item_id: '12', base_rev: 2, payload: '{}' }]);
row('duplicate', `${r.status} ${r.body.error}`);

// 7) بروتوكول قديم
r = await call('/api/push', { protocol: 1, items: [] }, 'POST', H);
row('protocol 1', `${r.status} ${r.body.error}`);

// 8) دفعة 300
const many = Array.from({ length: 300 }, (_, i) => ({ kind: 'bulk', item_id: 'i' + i, base_rev: 0, payload: JSON.stringify({ i }) }));
r = await push(many);
row('push 300', { s: r.status, applied: r.body.applied });
const seqAfter = db.prepare('select seq_counter from users where id=1').get().seq_counter;
row('seq_counter بعد الدفعة', seqAfter);

// 9) استئناف ١٢٠٠ تغيير على صفحات
for (let k = 0; k < 4; k++) await push(Array.from({ length: 300 }, (_, i) => ({ kind: 'big', item_id: `b${k}_${i}`, base_rev: 0, payload: '{"x":1}' })));
let since = 0, total = 0, pages = 0, more = true;
while (more && pages < 30) { const rr = await call('/api/pull?since=' + since, null, 'GET', H); total += rr.body.items.length; since = rr.body.next_since; more = rr.body.has_more; pages++; }
row('1200 resume', { total, pages, since, more });

// 10) الحصة: تجاوز البايتات
const huge = 'x'.repeat(64 * 1024 - 5);
const before = db.prepare('select bytes_used, rows_count from users where id=1').get();
r = await push(Array.from({ length: 120 }, (_, i) => ({ kind: 'q', item_id: 'q' + i, base_rev: 0, payload: huge })));
const after = db.prepare('select bytes_used, rows_count from users where id=1').get();
row('quota', { s: r.status, err: r.body.error, bytes_same: before.bytes_used === after.bytes_used, rows_same: before.rows_count === after.rows_count });

// 11) payload المحذوف ما بيتبعتش
r = await call('/api/pull?since=0', null, 'GET', H);
const del = (r.body.items || []).find(i => i.deleted === 1);
row('deleted payload', del ? JSON.stringify(del.payload) : 'none');

// 12ب) عنصر محذوف وثابت: الـpayload ما يتبعتش
await push([{ kind: 'p', item_id: 'del1', base_rev: 0, payload: '{"secret":"x"}' }]);
await push([{ kind: 'p', item_id: 'del1', base_rev: 1, deleted: 1, payload: '' }]);
{
  let sn = 0, more = true, found = null;
  while (more) {
    const rr = await call('/api/pull?since=' + sn, null, 'GET', H);
    for (const it of rr.body.items || []) if (it.item_id === 'del1') found = it;
    sn = rr.body.next_since; more = rr.body.has_more;
  }
  row('deleted payload suppressed', found ? (found.deleted === 1 && found.payload === '') : 'missing');
}

// 13) تعديل إداري يوصل للأجهزة
r = await call('/api/admin/edit', { user_id: 1, kind: 'p', item_id: '12', payload: '{"name":"من الإدارة"}' }, 'POST', { 'x-admin': 'testkey' });
row('admin edit', r.status);
const rr3 = await call('/api/pull?since=' + (since - 2), null, 'GET', H);
row('admin edit in pull', (rr3.body.items || []).filter(i => i.item_id === '12').map(i => i.rev + ':' + i.payload));

// 14) الضغط
r = await call('/api/compact', { days: 0 }, 'POST', H);
row('compact', { s: r.status, removed: r.body.removed });

// 15) الاسترداد (بيعمل rotate للكود، فآخر خطوة)
r = await call('/api/recover', { recovery });
row('recover', `${r.status} ${JSON.stringify(r.body).slice(0,140)}`);
const H2 = { 'x-sync-code': r.body.code };
const rr2 = await call('/api/pull?since=0', null, 'GET', H2);
row('pull with recovered code', rr2.status + ' items=' + (rr2.body.items || []).length);


