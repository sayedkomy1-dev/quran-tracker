// مزامنة مقرأة الإمام + العدّاد — Cloudflare Worker + D1
// الكود 10 حروف Crockford، يُخزَّن هاش SHA-256 فقط. لا اسم ولا تليفون ولا إيميل.

const KINDS = new Set(['wird', 'hifz', 'khatma', 'marks', 'settings']);
const STAT_KINDS = new Set(['visit', 'page_open', 'listen', 'hifz']);
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ'; // 30 حرفًا بلا 0/O/1/I/L

const json = (data, status = 200, origin = '*') =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': origin,
      'access-control-allow-headers': 'content-type',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
      'cache-control': 'no-store'
    }
  });

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function newCode() {
  const raw = crypto.getRandomValues(new Uint8Array(10));
  let out = '';
  for (const b of raw) out += ALPHABET[b % ALPHABET.length];
  return out;
}

const normCode = (c) => String(c || '').toUpperCase().replace(/[^0-9A-Z]/g, '');

function cors(env, request) {
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const origin = request.headers.get('Origin') || '';
  if (allowed.includes(origin)) return origin;
  if (allowed.length === 0) return '*';
  return allowed[0];
}

async function rateLimited(env, ip) {
  if (!ip) return false;
  const ipHash = await sha256('maqraa:' + ip);
  const row = await env.DB.prepare(
    "select count(*) as n from attempts where ip_hash = ? and created_at > datetime('now','-1 hour')"
  ).bind(ipHash).first();
  await env.DB.prepare('insert into attempts (ip_hash) values (?)').bind(ipHash).run();
  return (row && row.n >= 30);
}

export default {
  async fetch(request, env) {
    const origin = cors(env, request);
    const url = new URL(request.url);
    const ip = request.headers.get('CF-Connecting-IP') || '';

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'access-control-allow-origin': origin,
          'access-control-allow-headers': 'content-type',
          'access-control-allow-methods': 'GET,POST,OPTIONS'
        }
      });
    }

    try {
      if (url.pathname === '/code' && request.method === 'POST') {
        if (await rateLimited(env, ip)) return json({ ok: false, error: 'rate_limited' }, 429, origin);
        let code = newCode();
        for (let i = 0; i < 3; i++) {
          const exists = await env.DB.prepare('select 1 from codes where code_hash = ?').bind(await sha256(code)).first();
          if (!exists) break;
          code = newCode();
        }
        await env.DB.prepare('insert into codes (code_hash) values (?)').bind(await sha256(code)).run();
        return json({ ok: true, code: code.slice(0, 5) + '-' + code.slice(5) }, 200, origin);
      }

      if (url.pathname === '/push' && request.method === 'POST') {
        if (await rateLimited(env, ip)) return json({ ok: false, error: 'rate_limited' }, 429, origin);
        const body = await request.json().catch(() => null);
        const code = normCode(body && body.code);
        const kind = String((body && body.kind) || '');
        if (!KINDS.has(kind)) return json({ ok: false, error: 'bad_kind' }, 400, origin);
        const payload = JSON.stringify((body && body.payload) !== undefined ? body.payload : null);
        if (payload.length > 200000) return json({ ok: false, error: 'too_large' }, 413, origin);
        const h = await sha256(code);
        const known = await env.DB.prepare('select 1 from codes where code_hash = ?').bind(h).first();
        if (!known) return json({ ok: false, error: 'bad_code' }, 404, origin);
        await env.DB.prepare(
          "insert into sync_items (code_hash, kind, payload, rev) values (?, ?, ?, 1) " +
          "on conflict(code_hash, kind) do update set payload = excluded.payload, rev = sync_items.rev + 1, updated_at = datetime('now')"
        ).bind(h, kind, payload).run();
        const row = await env.DB.prepare('select rev, updated_at from sync_items where code_hash = ? and kind = ?').bind(h, kind).first();
        await env.DB.prepare("update codes set last_seen_at = datetime('now') where code_hash = ?").bind(h).run();
        return json({ ok: true, kind: kind, rev: row.rev, updated_at: row.updated_at }, 200, origin);
      }

      if (url.pathname === '/pull' && request.method === 'GET') {
        if (await rateLimited(env, ip)) return json({ ok: false, error: 'rate_limited' }, 429, origin);
        const h = await sha256(normCode(url.searchParams.get('code')));
        const known = await env.DB.prepare('select 1 from codes where code_hash = ?').bind(h).first();
        if (!known) return json({ ok: false, error: 'bad_code' }, 404, origin);
        const { results } = await env.DB.prepare('select kind, payload, rev, updated_at from sync_items where code_hash = ?').bind(h).all();
        const kinds = {};
        for (const r of results || []) kinds[r.kind] = { payload: JSON.parse(r.payload), rev: r.rev, updated_at: r.updated_at };
        await env.DB.prepare("update codes set last_seen_at = datetime('now') where code_hash = ?").bind(h).run();
        return json({ ok: true, kinds: kinds }, 200, origin);
      }

      if (url.pathname === '/stat' && request.method === 'POST') {
        if (await rateLimited(env, ip)) return json({ ok: false, error: 'rate_limited' }, 429, origin);
        const body = await request.json().catch(() => null);
        const kind = String((body && body.kind) || '');
        if (!STAT_KINDS.has(kind)) return json({ ok: false, error: 'bad_kind' }, 400, origin);
        let page = Number(body && body.page);
        if (!Number.isInteger(page) || page < 1 || page > 604) page = null;
        await env.DB.prepare('insert into stats (kind, page) values (?, ?)').bind(kind, page).run();
        return json({ ok: true }, 200, origin);
      }

      return json({ ok: false, error: 'not_found' }, 404, origin);
    } catch (e) {
      return json({ ok: false, error: 'server_error', detail: String((e && e.message) || e).slice(0, 200) }, 500, origin);
    }
  }
};
