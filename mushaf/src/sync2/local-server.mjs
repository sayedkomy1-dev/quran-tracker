// سيرفر محلي للاختبار: بيشغّل نفس worker.js على SQLite حقيقي (node:sqlite) بدون شبكة Cloudflare
import http from 'node:http';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../../../cloudflare/sync-worker/v2/worker.js';

const schema = fs.readFileSync(new URL('../../../cloudflare/sync-worker/v2/schema.sql', import.meta.url), 'utf8');
const db = new DatabaseSync(':memory:');
db.exec(schema);

const mkStmt = (sql, params) => {
  const s = db.prepare(sql);
  return {
    bind: (...a) => mkStmt(sql, a),
    first: () => { const r = s.get(...params); return r === undefined ? null : r; },
    all: () => ({ results: s.all(...params) }),
    run: () => { const r = s.run(...params); return Promise.resolve({ meta: { changes: Number(r.changes) } }); },
    _s: s, _p: params
  };
};
const DB = {
  prepare: (sql) => mkStmt(sql, []),
  batch: async (stmts) => {
    const out = [];
    db.exec('begin');
    try {
      for (const st of stmts) { const r = st._s.run(...st._p); out.push({ meta: { changes: Number(r.changes) } }); }
      db.exec('commit');
    } catch (e) { db.exec('rollback'); throw e; }
    return out;
  }
};
const env = { DB, ALLOWED_ORIGINS: 'https://welivequran.online,http://127.0.0.1:8788', ADMIN_PATH: '/adm-local', ADMIN_KEY: null };

export function startLocal(port = Number(process.env.PORT || 8788)) {
  return new Promise((resolve, reject) => {
const server = http.createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const headers = { ...req.headers, 'cf-connecting-ip': '127.0.0.1' };
  const request = new Request('http://' + req.headers.host + req.url, {
    method: req.method, headers, body: (req.method === 'GET' || req.method === 'HEAD') ? undefined : body
  });
  try {
    const r = await worker.fetch(request, env);
    const buf = Buffer.from(await r.arrayBuffer());
    const h = {}; r.headers.forEach((v, k) => { h[k] = v; });
    res.writeHead(r.status, h); res.end(buf);
  } catch (e) {
    res.writeHead(500, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: 'harness:' + (e && e.message) }));
  }
});
server.on('error', reject);
server.listen(port, '127.0.0.1', () => resolve({ port, base: 'http://127.0.0.1:' + port, close: () => new Promise((r) => server.close(r)) }));
  });
}

if (process.argv[1] && process.argv[1].endsWith('local-server.mjs')) {
  const l = await startLocal();
  console.log('local sync server on', l.port);
}
