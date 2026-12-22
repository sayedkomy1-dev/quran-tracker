import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import worker from './worker.js';

const db = new DatabaseSync(':memory:');
db.exec(fs.readFileSync('schema.sql','utf8'));

function mkStmt(sql, params){
  const s = db.prepare(sql);
  return {
    bind: (...a) => mkStmt(sql, a),
    first: () => { const r = s.get(...params); return r === undefined ? null : r; },
    all: () => ({ results: s.all(...params) }),
    run: () => { const r = s.run(...params); return { meta: { changes: Number(r.changes) } }; },
    _s: s, _p: params
  };
}
const DB = {
  prepare: (sql) => mkStmt(sql, []),
  batch: async (stmts) => {
    const out = [];
    db.exec('begin');
    try {
      for (const st of stmts) {
        const s = db.prepare(st._s.source ? st._s.source : '');
        out.push({ meta: { changes: 0 } });
      }
    } finally { db.exec('commit'); }
    return out;
  }
};
// batch needs to execute each prepared statement with its params
DB.batch = async (stmts) => {
  const out = [];
  db.exec('begin');
  try {
    for (const st of stmts) {
      const r = st._s.run(...st._p);
      out.push({ meta: { changes: Number(r.changes) } });
    }
    db.exec('commit');
  } catch (e) { db.exec('rollback'); throw e; }
  return out;
};
const env = { DB, ALLOWED_ORIGINS: 'https://welivequran.online', ADMIN_PATH: '/adm', ADMIN_KEY: null };
const cryptoKey = async (t) => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''); };
env.ADMIN_KEY = await cryptoKey('admin-key:testkey');

const call = async (path, body, method, headers={}) => {
  const req = new Request('https://x'+path, { method: method || (body?'POST':'GET'), headers: { 'content-type':'application/json', ...headers }, body: body?JSON.stringify(body):undefined });
  const r = await worker.fetch(req, env);
  let j = null; try { j = await r.json(); } catch {}
  return { status: r.status, body: j };
};
const row=(k,v)=>console.log(k.padEnd(30), typeof v==='object'?JSON.stringify(v):v);

// register
let r = await call('/api/register', {});
const code = r.body.code; row('register', r.status+' '+code.length+'ch');
const H = { 'x-sync-code': code };

// push 3
r = await call('/api/push', { items: [
  {kind:'bookmark',item_id:'p12',rev:1,payload:'{"page":12}'},
  {kind:'hifz',item_id:'2:255',rev:1,payload:'{"mem":true}'},
  {kind:'goal',item_id:'daily',rev:1,payload:'{"pages":20}'}]}, 'POST', H);
row('push 3', {s:r.status, applied:r.body.applied, rej:r.body.rejected?.length});

// pull
r = await call('/api/pull?since=0', null, 'GET', H);
row('pull since 0', {items:r.body.items?.length, next_since:r.body.next_since, has_more:r.body.has_more});

// stale push
r = await call('/api/push', { items:[{kind:'bookmark',item_id:'p12',rev:1,payload:'{"page":99}'}]}, 'POST', H);
row('stale push', {applied:r.body.applied, rejected:r.body.rejected});
// newer
r = await call('/api/push', { items:[{kind:'bookmark',item_id:'p12',rev:2,payload:'{"page":40}'}]}, 'POST', H);
row('rev2 push', {applied:r.body.applied});
// tombstone
r = await call('/api/push', { items:[{kind:'hifz',item_id:'2:255',rev:2,deleted:1,payload:''}]}, 'POST', H);
row('tombstone', {applied:r.body.applied});
// pull incremental
const since1 = 3;
r = await call('/api/pull?since='+since1, null, 'GET', H);
row('pull since 3', (r.body.items||[]).map(i=>i.kind+'/'+i.item_id+'/r'+i.rev+(i.deleted?'/del':'')));

// 300-item push (batch)
const many = Array.from({length:300},(_,i)=>({kind:'bulk',item_id:'i'+i,rev:1,payload:JSON.stringify({i})}));
r = await call('/api/push', { items: many }, 'POST', H);
row('push 300', {s:r.status, applied:r.body.applied, rej:r.body.rejected?.length});
r = await call('/api/push', { items: Array.from({length:301},(_,i)=>({kind:'bulk',item_id:'x'+i,rev:1,payload:'{}'}))}, 'POST', H);
row('push 301 (limit)', r.status+' '+r.body.error);

// 1200-change resume: create 1200 more, then pull in pages
const big = Array.from({length:300},(_,i)=>({kind:'big',item_id:'b'+i,rev:1,payload:'{"x":1}'}));
for (let k=0;k<4;k++) await call('/api/push', { items: big.map(x=>({...x,item_id:'b'+k+'_'+x.item_id})) }, 'POST', H);
let since=0, total=0, pages=0, more=true;
while (more && pages<20) { const rr = await call('/api/pull?since='+since, null,'GET',H); total += rr.body.items.length; since = rr.body.next_since; more = rr.body.has_more; pages++; }
row('1200 resume', {total, pages, last_since:since, has_more:more});

// quota
const huge = 'x'.repeat(64*1024-10);
r = await call('/api/push', { items: Array.from({length:90},(_,i)=>({kind:'q',item_id:'q'+i,rev:1,payload:huge})) }, 'POST', H);
row('quota bytes', r.status+' '+(r.body.error||'applied='+r.body.applied));

// admin
r = await call('/api/admin/edit', { user_id:1, kind:'goal', item_id:'daily', payload:'{"pages":30}' }, 'POST', { 'x-admin':'testkey' });
row('admin edit', r.status+' '+JSON.stringify(r.body));
r = await call('/api/admin/edit', { user_id:1, kind:'nope', item_id:'nope', payload:'{}' }, 'POST', { 'x-admin':'testkey' });
row('admin edit missing', r.status+' '+(r.body.error||'ok'));
r = await call('/api/admin/user?id=1', null, 'GET', { 'x-admin':'testkey' });
row('admin dump', r.status+' items='+(r.body.items?.length));
r = await call('/api/admin/list', null, 'GET', { 'x-admin':'bad' });
row('admin bad key', r.status);
// does admin edit reach pull?
r = await call('/api/pull?since='+since, null, 'GET', H);
row('pull after admin edit', (r.body.items||[]).filter(i=>i.item_id==='daily').map(i=>i.rev+':'+i.payload));
// challenges
r = await call('/api/challenge/create', { name:'ختمة', nickname:'أحمد' }, 'POST', H);
const chid=r.body.id, jc=r.body.join_code; row('challenge create', r.status+' '+chid+' '+jc);
const r2 = await call('/api/register', {}); const code2=r2.body.code;
r = await call('/api/challenge/join', { join_code: jc, nickname:'سارة' }, 'POST', { 'x-sync-code': code2 });
row('challenge join', r.status+' '+r.body.id);
r = await call('/api/challenge/log', { id: chid, day:'2026-12-22', pages:12 }, 'POST', H);
row('challenge log', r.status+' '+JSON.stringify(r.body));
r = await call('/api/challenge/log', { id: chid, day:'22-12-2026', pages:12 }, 'POST', H);
row('challenge bad date', r.status+' '+r.body.error);
r = await call('/api/challenge/state?id='+chid, null, 'GET', H);
row('challenge state', r.status+' members='+r.body.members?.length+' days='+r.body.days?.length);
// cors reject
const bad = new Request('https://x/api/register',{method:'POST',headers:{'content-type':'application/json','Origin':'https://evil.example'},body:'{}'});
const rr = await worker.fetch(bad, env); row('cors evil origin', rr.status);
