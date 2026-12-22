// مزامنة وتحديات مصحف الإمام — Cloudflare Worker + D1
// البيانات تُخزَّن عادية (غير مشفَّرة) بناءً على طلب صاحب الموقع، وله مسار إداري محمي.
const MAX_ITEMS = 2000;
const MAX_BYTES = 5 * 1024 * 1024;   // ٥ ميجا لكل مستخدم
const MAX_ITEM_BYTES = 64 * 1024;    // ٦٤ كيلو للعنصر
const MAX_PUSH = 300;                // أقصى عدد عناصر في الطلب الواحد
const CODE_LEN = 22;

const enc = new TextEncoder();

const json = (data, status = 200, origin = '*') =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': origin,
      'access-control-allow-headers': 'content-type,x-sync-code',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff'
    }
  });

function corsOrigin(env, request) {
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const origin = request.headers.get('Origin') || '';
  if (!allowed.length) return '*';
  return allowed.includes(origin) ? origin : allowed[0];
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function randCode(n) {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789abcdefghijkmnopqrstuvwxyz';
  const b = crypto.getRandomValues(new Uint8Array(n));
  return [...b].map((x) => a[x % a.length]).join('');
}

const clean = (s, max) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
const nowISO = () => new Date().toISOString();

async function limited(env, bucket, minutes, max) {
  const row = await env.DB.prepare(
    "select count(*) as n from rate where bucket = ? and created_at > datetime('now', ?)"
  ).bind(bucket, `-${minutes} minutes`).first();
  await env.DB.prepare('insert into rate (bucket) values (?)').bind(bucket).run();
  return !!(row && row.n >= max);
}

async function userByCode(env, code) {
  const c = String(code || '');
  if (c.length < 10) return null;
  const h = await sha256('sync-code:' + c);
  return env.DB.prepare('select id, bytes_used, items_count from users where code_hash = ?').bind(h).first();
}

function panelHTML(env) {
  return `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>مزامنة مصحف الإمام — الإدارة</title>
<style>body{font:16px/1.6 system-ui,sans-serif;margin:0;padding:20px;background:#faf7ef;color:#1c1b19}
h1{font-size:20px}table{border-collapse:collapse;width:100%;margin-top:12px}td,th{border:1px solid #ddd;padding:6px;font-size:14px}
input,button{font:inherit;padding:6px 10px}pre{background:#fff;border:1px solid #ddd;padding:10px;overflow:auto;max-height:60vh}</style>
<h1>مزامنة مصحف الإمام — لوحة الإدارة</h1>
<p>المفتاح يُدخل مرة واحدة ويُحفظ في هذه الصفحة.</p>
<p><input id="t" placeholder="مفتاح الإدارة" type="password"> <button onclick="go()">دخول</button></p>
<div id="out"></div>
<script>
let T='';
function go(){T=document.getElementById('t').value;load();}
async function api(p,o){o=o||{};o.headers={'content-type':'application/json','x-admin':T};const r=await fetch(p,o);return r.json();}
async function load(){const d=await api('api/admin/list');const o=document.getElementById('out');
 if(!d.ok){o.textContent=d.error||'خطأ';return;}
 let h='<table><tr><th>#</th><th>أنشئ</th><th>آخر ظهور</th><th>عناصر</th><th>بايت</th><th></th></tr>';
 for(const u of d.users){h+='<tr><td>'+u.id+'</td><td>'+(u.created_at||'')+'</td><td>'+(u.last_seen||'')+'</td><td>'+u.items_count+'</td><td>'+u.bytes_used+'</td><td><button onclick="dump('+u.id+')">بياناته</button> <button onclick="csv('+u.id+')">CSV</button></td></tr>';}
 h+='</table>';o.innerHTML=h;}
async function dump(id){const d=await api('api/admin/user?id='+id);document.getElementById('out').innerHTML='<h3>مستخدم '+id+'</h3><pre>'+JSON.stringify(d,null,1).replace(/</g,'&lt;')+'</pre><button onclick="load()">رجوع</button>';}
function csv(id){location.href='api/admin/export?id='+id+'&format=csv&t='+encodeURIComponent(T);}
</script></html>`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const origin = corsOrigin(env, request);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'content-type,x-sync-code,x-admin', 'access-control-allow-methods': 'GET,POST,OPTIONS' } });

    if (path === env.ADMIN_PATH || path === env.ADMIN_PATH + '/') {
      return new Response(panelHTML(env), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } });
    }

    try {
      // ---------- إدارة ----------
      if (path.startsWith('/api/admin/')) {
        const key = request.headers.get('x-admin') || url.searchParams.get('t') || '';
        const ip = request.headers.get('CF-Connecting-IP') || '';
        const ipHash = ip ? await sha256('admin-ip:' + ip) : 'none';
        if (await limited(env, 'admin:' + ipHash, 60, 20)) return json({ ok: false, error: 'rate' }, 429, origin);
        if (!env.ADMIN_KEY || (await sha256('admin-key:' + key)) !== env.ADMIN_KEY) return json({ ok: false, error: 'auth' }, 401, origin);

        if (path === '/api/admin/list') {
          const { results } = await env.DB.prepare('select id, created_at, last_seen, items_count, bytes_used from users order by id desc limit 500').all();
          return json({ ok: true, users: results || [] }, 200, origin);
        }
        if (path === '/api/admin/user') {
          const id = Number(url.searchParams.get('id'));
          if (!Number.isInteger(id) || id < 1) return json({ ok: false, error: 'bad_id' }, 400, origin);
          const u = await env.DB.prepare('select id, created_at, last_seen, items_count, bytes_used from users where id = ?').bind(id).first();
          const { results } = await env.DB.prepare('select kind, item_id, rev, deleted, payload, updated_at from items where user_id = ? order by kind, item_id').bind(id).all();
          return json({ ok: true, user: u || null, items: results || [] }, 200, origin);
        }
        if (path === '/api/admin/export') {
          const id = Number(url.searchParams.get('id'));
          const fmt = (url.searchParams.get('format') || 'json').toLowerCase();
          if (!Number.isInteger(id) || id < 1) return json({ ok: false, error: 'bad_id' }, 400, origin);
          const { results } = await env.DB.prepare('select kind, item_id, rev, deleted, payload, updated_at from items where user_id = ? order by kind, item_id').bind(id).all();
          if (fmt === 'csv') {
            const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
            const rows = [['kind', 'item_id', 'rev', 'deleted', 'updated_at', 'payload'].join(',')];
            for (const r of results || []) rows.push([r.kind, r.item_id, r.rev, r.deleted, r.updated_at, r.payload].map(esc).join(','));
            return new Response('\ufeff' + rows.join('\r\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="user-${id}.csv"`, 'cache-control': 'no-store' } });
          }
          return json({ ok: true, user_id: id, items: results || [] }, 200, origin);
        }
        if (path === '/api/admin/edit' && request.method === 'POST') {
          const b = await request.json().catch(() => null);
          if (!b) return json({ ok: false, error: 'bad_body' }, 400, origin);
          const id = Number(b.user_id), kind = clean(b.kind, 40), itemId = clean(b.item_id, 120);
          if (!Number.isInteger(id) || !kind || !itemId) return json({ ok: false, error: 'bad' }, 400, origin);
          await env.DB.prepare('update items set payload = ?, deleted = ?, rev = rev + 1, updated_at = ? where user_id = ? and kind = ? and item_id = ?')
            .bind(String(b.payload == null ? '' : b.payload), b.deleted ? 1 : 0, nowISO(), id, kind, itemId).run();
          return json({ ok: true }, 200, origin);
        }
        return json({ ok: false, error: 'not_found' }, 404, origin);
      }

      // ---------- عام ----------
      if (path === '/api/register' && request.method === 'POST') {
        const ip = request.headers.get('CF-Connecting-IP') || '';
        const ipHash = ip ? await sha256('sync-ip:' + ip) : 'none';
        if (await limited(env, 'reg:' + ipHash, 60, 10)) return json({ ok: false, error: 'rate' }, 429, origin);
        const code = randCode(CODE_LEN);
        const h = await sha256('sync-code:' + code);
        await env.DB.prepare('insert into users (code_hash, last_seen) values (?, ?)').bind(h, nowISO()).run();
        return json({ ok: true, code }, 200, origin);
      }

      if (path === '/api/push' && request.method === 'POST') {
        const b = await request.json().catch(() => null);
        const code = String((b && b.code) || request.headers.get('x-sync-code') || '');
        const u = await userByCode(env, code);
        if (!u) return json({ ok: false, error: 'auth' }, 401, origin);
        const list = Array.isArray(b && b.items) ? b.items : [];
        if (list.length > MAX_PUSH) return json({ ok: false, error: 'too_many' }, 413, origin);
        let applied = 0, rejected = [], bytes = 0;
        for (const it of list) {
          const kind = clean(it.kind, 40), itemId = clean(it.item_id, 120);
          const rev = Number(it.rev);
          if (!kind || !itemId || !Number.isInteger(rev) || rev < 1) { rejected.push({ kind, item_id: itemId, reason: 'bad' }); continue; }
          const payload = it.payload == null ? '' : String(it.payload);
          const size = enc.encode(payload).length;
          if (size > MAX_ITEM_BYTES) { rejected.push({ kind, item_id: itemId, reason: 'item_too_big' }); continue; }
          const cur = await env.DB.prepare('select rev from items where user_id = ? and kind = ? and item_id = ?').bind(u.id, kind, itemId).first();
          if (cur && cur.rev >= rev) { rejected.push({ kind, item_id: itemId, reason: 'stale', rev: cur.rev }); continue; }
          const ts = nowISO();
          const deleted = it.deleted ? 1 : 0;
          await env.DB.prepare('insert into items (user_id, kind, item_id, rev, deleted, payload, updated_at) values (?,?,?,?,?,?,?) on conflict(user_id, kind, item_id) do update set rev = excluded.rev, deleted = excluded.deleted, payload = excluded.payload, updated_at = excluded.updated_at')
            .bind(u.id, kind, itemId, rev, deleted, payload, ts).run();
          await env.DB.prepare('insert into changes (user_id, kind, item_id, rev, deleted, updated_at) values (?,?,?,?,?,?)').bind(u.id, kind, itemId, rev, deleted, ts).run();
          applied++; bytes += size;
        }
        if (applied) {
          await env.DB.prepare('update users set last_seen = ?, bytes_used = (select coalesce(sum(length(payload)),0) from items where user_id = ?), items_count = (select count(*) from items where user_id = ? and deleted = 0) where id = ?').bind(nowISO(), u.id, u.id, u.id).run();
        }
        const after = await env.DB.prepare('select bytes_used, items_count from users where id = ?').bind(u.id).first();
        if (after && (after.bytes_used > MAX_BYTES || after.items_count > MAX_ITEMS)) {
          return json({ ok: false, error: 'quota', bytes_used: after.bytes_used, items_count: after.items_count, applied }, 413, origin);
        }
        const seq = await env.DB.prepare('select coalesce(max(seq),0) as s from changes where user_id = ?').bind(u.id).first();
        return json({ ok: true, applied, rejected, seq: seq ? seq.s : 0 }, 200, origin);
      }

      if (path === '/api/pull' && request.method === 'GET') {
        const code = url.searchParams.get('code') || request.headers.get('x-sync-code') || '';
        const u = await userByCode(env, code);
        if (!u) return json({ ok: false, error: 'auth' }, 401, origin);
        const since = Number(url.searchParams.get('since') || 0) || 0;
        const { results } = await env.DB.prepare(
          'select c.seq, c.kind, c.item_id, c.rev, c.deleted, i.payload, c.updated_at from changes c left join items i on i.user_id = c.user_id and i.kind = c.kind and i.item_id = c.item_id where c.user_id = ? and c.seq > ? order by c.seq asc limit 500'
        ).bind(u.id, since).all();
        const seq = await env.DB.prepare('select coalesce(max(seq),0) as s from changes where user_id = ?').bind(u.id).first();
        return json({ ok: true, items: results || [], seq: seq ? seq.s : 0 }, 200, origin);
      }

      if (path === '/api/challenge/create' && request.method === 'POST') {
        const b = await request.json().catch(() => null);
        const u = await userByCode(env, String((b && b.code) || ''));
        if (!u) return json({ ok: false, error: 'auth' }, 401, origin);
        const name = clean(b && b.name, 40);
        if (name.length < 3) return json({ ok: false, error: 'name_short' }, 400, origin);
        let join = '';
        for (let i = 0; i < 5; i++) {
          const c = randCode(6);
          const ex = await env.DB.prepare('select id from challenges where join_code = ?').bind(c).first();
          if (!ex) { join = c; break; }
        }
        if (!join) return json({ ok: false, error: 'retry' }, 500, origin);
        await env.DB.prepare('insert into challenges (join_code, name, owner_id) values (?,?,?)').bind(join, name, u.id).run();
        const ch = await env.DB.prepare('select id from challenges where join_code = ?').bind(join).first();
        await env.DB.prepare('insert or ignore into challenge_members (challenge_id, user_id, nickname) values (?,?,?)').bind(ch.id, u.id, clean(b && b.nickname, 20) || 'صاحب المجموعة').run();
        return json({ ok: true, id: ch.id, join_code: join }, 200, origin);
      }

      if (path === '/api/challenge/join' && request.method === 'POST') {
        const b = await request.json().catch(() => null);
        const u = await userByCode(env, String((b && b.code) || ''));
        if (!u) return json({ ok: false, error: 'auth' }, 401, origin);
        const join = clean(b && b.join_code, 10);
        const nick = clean(b && b.nickname, 20);
        if (nick.length < 2) return json({ ok: false, error: 'nick_short' }, 400, origin);
        const ch = await env.DB.prepare('select id from challenges where join_code = ?').bind(join).first();
        if (!ch) return json({ ok: false, error: 'not_found' }, 404, origin);
        const cnt = await env.DB.prepare('select count(*) as n from challenge_members where challenge_id = ?').bind(ch.id).first();
        if (cnt && cnt.n >= 100) return json({ ok: false, error: 'full' }, 409, origin);
        await env.DB.prepare('insert or replace into challenge_members (challenge_id, user_id, nickname) values (?,?,?)').bind(ch.id, u.id, nick).run();
        return json({ ok: true, id: ch.id }, 200, origin);
      }

      if (path === '/api/challenge/state' && request.method === 'GET') {
        const u = await userByCode(env, url.searchParams.get('code') || '');
        if (!u) return json({ ok: false, error: 'auth' }, 401, origin);
        const id = Number(url.searchParams.get('id'));
        const member = await env.DB.prepare('select nickname from challenge_members where challenge_id = ? and user_id = ?').bind(id, u.id).first();
        if (!member) return json({ ok: false, error: 'forbidden' }, 403, origin);
        const ch = await env.DB.prepare('select id, name, join_code, created_at from challenges where id = ?').bind(id).first();
        const { results: mem } = await env.DB.prepare('select user_id, nickname, joined_at from challenge_members where challenge_id = ? order by joined_at asc').bind(id).all();
        const { results: days } = await env.DB.prepare("select user_id, day, pages from challenge_days where challenge_id = ? and day >= date('now','-14 days') order by day asc").bind(id).all();
        return json({ ok: true, challenge: ch || null, members: mem || [], days: days || [] }, 200, origin);
      }

      if (path === '/api/challenge/log' && request.method === 'POST') {
        const b = await request.json().catch(() => null);
        const u = await userByCode(env, String((b && b.code) || ''));
        if (!u) return json({ ok: false, error: 'auth' }, 401, origin);
        const id = Number(b && b.id);
        const member = await env.DB.prepare('select nickname from challenge_members where challenge_id = ? and user_id = ?').bind(id, u.id).first();
        if (!member) return json({ ok: false, error: 'forbidden' }, 403, origin);
        const day = clean(b && b.day, 10);
        const pages = Math.max(0, Math.min(604, Number(b && b.pages) || 0));
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return json({ ok: false, error: 'bad_day' }, 400, origin);
        await env.DB.prepare('insert into challenge_days (challenge_id, user_id, day, pages, updated_at) values (?,?,?,?,?) on conflict(challenge_id, user_id, day) do update set pages = excluded.pages, updated_at = excluded.updated_at')
          .bind(id, u.id, day, pages, nowISO()).run();
        return json({ ok: true }, 200, origin);
      }

      return json({ ok: false, error: 'not_found' }, 404, origin);
    } catch (e) {
      return json({ ok: false, error: 'server', detail: String(e && e.message || e).slice(0, 200) }, 500, origin);
    }
  }
};
