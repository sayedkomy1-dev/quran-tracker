import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import worker from './src/worker.js';

const db = new DatabaseSync(':memory:');
db.exec(fs.readFileSync('schema.sql', 'utf8'));

function stmt(sql, params) {
  const s = db.prepare(sql);
  return {
    bind: (...a) => stmt(sql, a),
    first: () => { const r = s.get(...params); return r === undefined ? null : r; },
    all: () => ({ results: s.all(...params) }),
    run: () => { const r = s.run(...params); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; }
  };
}
const env = {
  DB: { prepare: (sql) => stmt(sql, []) },
  ALLOWED_ORIGINS: 'https://welivequran.online',
  ADMIN_PATH: '/adm-test',
  ADMIN_KEY: await sha256('admin-key:testkey-123')
};
async function sha256(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }

const call = (path, body, method = body ? 'POST' : 'GET', headers = {}) =>
  worker.fetch(new Request('https://x' + path, { method, headers: { 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined }), env)
    .then(async r => ({ status: r.status, body: await r.json().catch(() => null) }));

const log = (name, v) => console.log(name.padEnd(34), JSON.stringify(v));

// 1) register
const reg = await call('/api/register', {});
log('register', reg.status + ' ' + (reg.body.code ? 'code=' + reg.body.code.length + 'ch' : reg.body.error));
const code = reg.body.code;

// 2) push 3 items
let p = await call('/api/push', { code, items: [
  { kind: 'bookmark', item_id: 'p12', rev: 1, payload: '{"page":12}' },
  { kind: 'hifz', item_id: '2:255', rev: 1, payload: '{"mem":true}' },
  { kind: 'goal', item_id: 'daily', rev: 1, payload: '{"pages":20}' }
]});
log('push 3 new', { status: p.status, applied: p.body.applied, seq: p.body.seq });

// 3) pull since 0
let g = await call('/api/pull?code=' + code + '&since=0');
log('pull since 0', { status: g.status, items: g.body.items.length, seq: g.body.seq });

// 4) stale push rejected
p = await call('/api/push', { code, items: [{ kind: 'bookmark', item_id: 'p12', rev: 1, payload: '{"page":99}' }] });
log('stale rev=1 push', { status: p.status, applied: p.body.applied, rejected: p.body.rejected });

// 5) newer rev wins
p = await call('/api/push', { code, items: [{ kind: 'bookmark', item_id: 'p12', rev: 2, payload: '{"page":40}' }] });
log('newer rev=2 push', { status: p.status, applied: p.body.applied });

// 6) tombstone
p = await call('/api/push', { code, items: [{ kind: 'hifz', item_id: '2:255', rev: 2, deleted: 1, payload: '' }] });
log('tombstone', { status: p.status, applied: p.body.applied });

// 7) pull since previous seq -> only changes
g = await call('/api/pull?code=' + code + '&since=3');
log('pull since 3', { items: g.body.items.map(i => i.kind + '/' + i.item_id + '/rev' + i.rev + (i.deleted ? '/del' : '')) });

// 8) wrong code
g = await call('/api/pull?code=WRONGCODE1234567890&since=0');
log('wrong code', g.status + ' ' + g.body.error);

// 9) challenge create + join + log + state
const reg2 = await call('/api/register', {});
const code2 = reg2.body.code;
const ch = await call('/api/challenge/create', { code, name: 'ختمة الأسرة', nickname: 'أحمد' });
log('challenge create', { status: ch.status, id: ch.body.id, join: ch.body.join_code });
const jn = await call('/api/challenge/join', { code: code2, join_code: ch.body.join_code, nickname: 'سارة' });
log('challenge join', { status: jn.status, id: jn.body.id });
const lg = await call('/api/challenge/log', { code, id: ch.body.id, day: '2026-12-22', pages: 12 });
log('challenge log', { status: lg.status, ok: lg.body.ok });
const st = await call('/api/challenge/state?code=' + code + '&id=' + ch.body.id);
log('challenge state', { status: st.status, members: st.body.members.length, days: st.body.days.length, name: st.body.challenge && st.body.challenge.name });

// 10) admin: list + dump + edit
const ad = await call('/api/admin/list', null, 'GET', { 'x-admin': 'testkey-123' });
log('admin list', { status: ad.status, users: ad.body.users && ad.body.users.length });
const usr = await call('/api/admin/user?id=1', null, 'GET', { 'x-admin': 'testkey-123' });
log('admin dump user 1', { status: usr.status, items: usr.body.items && usr.body.items.length });
const ed = await call('/api/admin/edit', { user_id: 1, kind: 'goal', item_id: 'daily', payload: '{"pages":30}' }, 'POST', { 'x-admin': 'testkey-123' });
log('admin edit', { status: ed.status, ok: ed.body.ok });
const bad = await call('/api/admin/list', null, 'GET', { 'x-admin': 'nope' });
log('admin wrong key', bad.status + ' ' + bad.body.error);

// 11) quota: push a big payload
const big = 'x'.repeat(70 * 1024);
const q = await call('/api/push', { code, items: [{ kind: 'note', item_id: 'big', rev: 1, payload: big }] });
log('oversize item', { status: q.status, rejected: q.body.rejected });
