const BASE = 'https://mushaf-sync.sayedkomy1.workers.dev';
const ADMIN = 'wQEsBwv-eYKTcrvUQMDWViWKryYlf4_G';
const call = async (path, body, method, headers = {}) => {
  const res = await fetch(BASE + path, {
    method: method || (body ? 'POST' : 'GET'),
    headers: { 'content-type': 'application/json', 'user-agent': 'welivequran-selftest/2.0', ...headers },
    body: body ? JSON.stringify(body) : undefined
  });
  let j = null; try { j = await res.json(); } catch {}
  return { s: res.status, b: j };
};
const row = (k, v) => console.log(k.padEnd(30), typeof v === 'object' ? JSON.stringify(v) : v);

let r = await call('/api/register', {});
const code = r.b.code, recovery = r.b.recovery;
row('register', `${r.s} code=${code.length} rec=${recovery.length} p=${r.b.protocol}`);
const H = { 'x-sync-code': code };
const push = (items) => call('/api/push', { protocol: 2, items }, 'POST', H);

r = await push([
  { kind: 'p', item_id: '12', base_rev: 0, payload: '{"name":"البداية"}' },
  { kind: 'h', item_id: '1', base_rev: 0, payload: '{"from":1}' },
  { kind: 'm', item_id: '2:255', base_rev: 0, payload: '{"note":"آية الكرسي"}' }
]);
row('push 3', { s: r.s, applied: r.b.applied });

r = await call('/api/pull?since=0', null, 'GET', H);
row('pull', { items: r.b.items.length, next: r.b.next_since, more: r.b.has_more });

r = await push([{ kind: 'p', item_id: '12', base_rev: 0, payload: '{"name":"قديم"}' }]);
row('OCC conflict', { applied: r.b.applied, conflict: r.b.conflict && r.b.conflict.map(c => c.rev) });

r = await push([{ kind: 'p', item_id: '12', base_rev: 1, payload: '{"name":"جديد"}' }]);
row('OCC ok', { applied: r.b.applied });

r = await push([{ kind: 'h', item_id: '1', base_rev: 1, deleted: 1, payload: '' }]);
row('delete', { applied: r.b.applied });
r = await push([{ kind: 'h', item_id: '1', base_rev: 2, payload: '{"x":1}' }]);
row('edit after delete', { applied: r.b.applied, rejected: r.b.rejected });
r = await push([{ kind: 'h', item_id: '1', base_rev: 2, restore: true, payload: '{"x":1}' }]);
row('restore', { applied: r.b.applied });

r = await push([{ kind: 'p', item_id: '12', base_rev: 2, payload: '{}' }, { kind: 'p', item_id: '12', base_rev: 2, payload: '{}' }]);
row('duplicate', `${r.s} ${r.b.error}`);

r = await call('/api/push', { protocol: 1, items: [] }, 'POST', H);
row('protocol 1', `${r.s} ${r.b.error}`);

// ٣٠٠ عنصر على دفعات ٤٥ (حد D1: ٥٠ استعلام للـbatch)
let totalApplied = 0, chunkErr = 0;
for (let k = 0; k < 7; k++) {
  const items = Array.from({ length: k === 6 ? 30 : 45 }, (_, i) => ({ kind: 'bulk', item_id: `i${k}_${i}`, base_rev: 0, payload: JSON.stringify({ i }) }));
  const rr = await push(items);
  if (rr.s !== 200) chunkErr++; else totalApplied += rr.b.applied;
}
row('push 300 (7 دفعات)', { applied: totalApplied, errors: chunkErr });
r = await push(Array.from({ length: 46 }, (_, i) => ({ kind: 'x', item_id: 'x' + i, base_rev: 0, payload: '{}' })));
row('push 46 (فوق الحد)', `${r.s} ${r.b.error}`);

for (let k = 0; k < 8; k++) await push(Array.from({ length: 45 }, (_, i) => ({ kind: 'big', item_id: `b${k}_${i}`, base_rev: 0, payload: '{"x":1}' })));
let since = 0, total = 0, pages = 0, more = true;
while (more && pages < 30) { const rr = await call('/api/pull?since=' + since, null, 'GET', H); total += rr.b.items.length; since = rr.b.next_since; more = rr.b.has_more; pages++; }
row('1200 resume', { total, pages, since, more });

const huge = 'x'.repeat(60 * 1024);
let quotaHit = '';
for (let k = 0; k < 4 && !quotaHit; k++) {
  const rr = await push(Array.from({ length: 40 }, (_, i) => ({ kind: 'q', item_id: `q${k}_${i}`, base_rev: 0, payload: huge })));
  if (rr.s !== 200) quotaHit = rr.s + ' ' + rr.b.error;
}
row('quota', quotaHit || 'لم يوصل السقف');

const list = await call('/api/admin/list', null, 'GET', { 'x-admin': ADMIN });
const myId = (list.b.users || []).map(u => u.id).sort((a, b) => a - b).pop();
row('my user id', myId);
r = await call('/api/admin/edit', { user_id: myId, kind: 'p', item_id: '12', payload: '{"name":"من الإدارة"}' }, 'POST', { 'x-admin': ADMIN });
row('admin edit', r.s);
r = await call('/api/pull?since=' + Math.max(0, since - 8), null, 'GET', H);
const seen = (r.b.items || []).filter(i => i.item_id === '12');
row('admin edit visible', seen.length ? seen[seen.length - 1].rev + ':' + seen[seen.length - 1].payload : 'none');

r = await call('/api/compact', { days: 0 }, 'POST', H);
row('compact', `${r.s} removed=${r.b.removed}`);

r = await call('/api/recover', { recovery });
row('recover', `${r.s} code=${(r.b.code || '').length}`);
const H2 = { 'x-sync-code': r.b.code };
r = await call('/api/pull?since=0', null, 'GET', H2);
row('pull with recovered', `${r.s} items=${(r.b.items || []).length}`);

r = await call('/api/register', {});
const code2 = r.b.code;
const ch = await call('/api/challenge/create', { name: 'ختمة', nickname: 'أحمد' }, 'POST', { 'x-sync-code': code2 });
row('challenge create', `${ch.s} id=${ch.b.id} join=${ch.b.join_code}`);
const lg = await call('/api/challenge/log', { id: ch.b.id, day: '2026-12-22', pages: 12 }, 'POST', { 'x-sync-code': code2 });
row('challenge log', `${lg.s}`);
const st = await call('/api/challenge/state?id=' + ch.b.id, null, 'GET', { 'x-sync-code': code2 });
row('challenge state', `${st.s} members=${st.b.members && st.b.members.length} days=${st.b.days && st.b.days.length}`);
