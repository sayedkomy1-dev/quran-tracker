// مزامنة وتحديات مصحف الإمام — Cloudflare Worker + D1 (نسخة ٢ بعد المراجعة)
// البيانات عادية (غير مشفَّرة) بطلب صاحب الموقع، وله مسار إداري محمي.
const MAX_PUSH = 300;
const MAX_USER_BYTES = 5 * 1024 * 1024;
const MAX_USER_ITEMS = 2000;
const MAX_ITEM_BYTES = 64 * 1024;
const MAX_BODY = 8 * 1024 * 1024;
const PULL_LIMIT = 500;
const REV_CAP = 1e9;
const CODE_LEN = 22;

const enc = new TextEncoder();
const bytesOf = (s) => enc.encode(s == null ? '' : String(s)).length;

const json = (data, status, origin, extra) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': origin,
      'access-control-allow-headers': 'content-type,x-sync-code,x-admin',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...(extra || {})
    }
  });

function corsOrigin(env, request) {
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const origin = request.headers.get('Origin') || '';
  if (!allowed.length) return { ok: true, value: '*' };
  if (!origin) return { ok: true, value: allowed[0] };
  return allowed.includes(origin) ? { ok: true, value: origin } : { ok: false, value: allowed[0] };
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789abcdefghijkmnopqrstuvwxyz';
function randCode(n) {
  const out = [];
  const max = 256 - (256 % ALPHABET.length);
  while (out.length < n) {
    const b = crypto.getRandomValues(new Uint8Array(n * 2));
    for (const x of b) { if (x < max && out.length < n) out.push(ALPHABET[x % ALPHABET.length]); }
  }
  return out.join('');
}

const clean = (s, max) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
const nowISO = () => new Date().toISOString();
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !Number.isNaN(Date.parse(String(s)));

async function allowed(env, bucket, minutes, max) {
  const row = await env.DB.prepare(
    "select count(*) as n from rate where bucket = ? and created_at > datetime('now', ?)"
  ).bind(bucket, `-${minutes} minutes`).first();
  if (row && row.n >= max) return false;
  await env.DB.prepare('insert into rate (bucket) values (?)').bind(bucket).run();
  return true;
}

async function userByCode(env, code) {
  const c = String(code || '');
  if (c.length < 10 || c.length > 64) return null;
  const h = await sha256('sync-code:' + c);
  return env.DB.prepare('select id, bytes_used, items_count from users where code_hash = ?').bind(h).first();
}

async function body(request) {
  const len = Number(request.headers.get('content-length') || 0);
  if (len && len > MAX_BODY) return { err: 'too_large' };
  const text = await request.text();
  if (text.length > MAX_BODY) return { err: 'too_large' };
  try { return { data: JSON.parse(text || '{}') }; } catch { return { err: 'bad_body' }; }
}

function panelHTML(env) {
  const T = '${KEY}';
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>مزامنة مصحف الإمام — الإدارة</title>
<style>body{font-family:system-ui,Segoe UI,Tahoma,sans-serif;margin:1.5rem;background:#faf7ef;color:#221}
h1{font-size:1.1rem}table{border-collapse:collapse;width:100%;font-size:.85rem}td,th{border:1px solid #ddd;padding:.35rem}
button{font:inherit;padding:.25rem .6rem;cursor:pointer}pre{background:#fff;border:1px solid #ddd;padding:.6rem;overflow:auto;max-height:60vh}</style>
</head><body><h1>مزامنة مصحف الإمام — لوحة الإدارة</h1>
<p>المفتاح يُدخل مرة واحدة ويُحفظ في هذه الصفحة.</p>
<p><input id="k" type="password" placeholder="مفتاح الإدارة" size="34"> <button onclick="go()">دخول</button></p>
<div id="out"></div>
<script>
var T=sessionStorage.getItem('adm')||'';document.getElementById('k').value=T;
function go(){T=document.getElementById('k').value.trim();sessionStorage.setItem('adm',T);load();}
async function api(u,opt){opt=opt||{};opt.headers={'x-admin':T,'content-type':'application/json'};var r=await fetch(u,opt);return r.json();}
async function load(){var d=await api('api/admin/list');
 if(!d.ok){document.getElementById('out').textContent=d.error||'خطأ';return;}
 var o=document.getElementById('out');o.textContent='';
 var t=document.createElement('table');
 var hr=document.createElement('tr');['#','أُنشئ','آخر ظهور','عناصر','بايت',''].forEach(function(x){var th=document.createElement('th');th.textContent=x;hr.appendChild(th);});
 t.appendChild(hr);
 (d.users||[]).forEach(function(u){
  var tr=document.createElement('tr');
  [u.id,u.created_at,u.last_seen,u.items_count,u.bytes_used].forEach(function(v){var td=document.createElement('td');td.textContent=v==null?'':String(v);tr.appendChild(td);});
  var td=document.createElement('td');
  var b1=document.createElement('button');b1.textContent='بياناته';b1.onclick=function(){dump(u.id);};
  var b2=document.createElement('button');b2.textContent='CSV';b2.onclick=function(){location.href='api/admin/export?id='+u.id+'&format=csv&t='+encodeURIComponent(T);};
  td.appendChild(b1);td.appendChild(document.createTextNode(' '));td.appendChild(b2);tr.appendChild(td);
  t.appendChild(tr);});
 o.appendChild(t);}
async function dump(id){var d=await api('api/admin/user?id='+id);var o=document.getElementById('out');
 o.textContent='';var h=document.createElement('h3');h.textContent='مستخدم '+id;o.appendChild(h);
 var pre=document.createElement('pre');pre.textContent=JSON.stringify(d,null,1);o.appendChild(pre);
 var b=document.createElement('button');b.textContent='رجوع';b.onclick=load;o.appendChild(b);}
if(T)load();
</script></body></html>`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const co = corsOrigin(env, request);
    const origin = co.value;

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'content-type,x-sync-code,x-admin', 'access-control-allow-methods': 'GET,POST,OPTIONS' } });
    if (!co.ok) return json({ ok: false, error: 'origin' }, 403, origin);

    if (path === env.ADMIN_PATH || path === env.ADMIN_PATH + '/') {
      return new Response(panelHTML(env), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } });
    }

    try {
      // ---------- إدارة ----------
      if (path.startsWith('/api/admin/')) {
        const key = request.headers.get('x-admin') || url.searchParams.get('t') || '';
        const ip = request.headers.get('CF-Connecting-IP') || 'none';
        if (!(await allowed(env, 'admin:' + (await sha256('ip:' + ip)), 60, 20))) return json({ ok: false, error: 'rate' }, 429, origin);
        if (!env.ADMIN_KEY || (await sha256('admin-key:' + key)) !== env.ADMIN_KEY) return json({ ok: false, error: 'auth' }, 401, origin);

        if (path === '/api/admin/list') {
          const { results } = await env.DB.prepare('select id, created_at, last_seen, items_count, bytes_used from users order by id desc limit 500').all();
          return json({ ok: true, users: results || [] }, 200, origin);
        }
        if (path === '/api/admin/user') {
          const id = Number(url.searchParams.get('id'));
          if (!Number.isInteger(id) || id < 1) return json({ ok: false, error: 'bad_id' }, 400, origin);
          const u = await env.DB.prepare('select id, created_at, last_seen, items_count, bytes_used from users where id = ?').bind(id).first();
          const { results } = await env.DB.prepare('select kind, item_id, rev, deleted, payload, payload_bytes, seq, updated_at from items where user_id = ? order by kind, item_id limit 5000').bind(id).all();
          return json({ ok: true, user: u || null, items: results || [] }, 200, origin);
        }
        if (path === '/api/admin/export') {
          const id = Number(url.searchParams.get('id'));
          if (!Number.isInteger(id) || id < 1) return json({ ok: false, error: 'bad_id' }, 400, origin);
          const { results } = await env.DB.prepare('select kind, item_id, rev, deleted, payload, updated_at from items where user_id = ? order by kind, item_id limit 5000').bind(id).all();
          const esc = (v) => {
            let s = String(v == null ? '' : v);
            if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;           // منع حقن صيغ CSV
            return '"' + s.replace(/"/g, '""') + '"';
          };
          const rows = [['kind', 'item_id', 'rev', 'deleted', 'updated_at', 'payload'].join(',')];
          for (const r of results || []) rows.push([r.kind, r.item_id, r.rev, r.deleted, r.updated_at, r.payload].map(esc).join(','));
          return new Response('\ufeff' + rows.join('\r\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="user-${id}.csv"`, 'cache-control': 'no-store' } });
        }
        if (path === '/api/admin/edit' && request.method === 'POST') {
          const b = (await body(request)).data;
          if (!b) return json({ ok: false, error: 'bad_body' }, 400, origin);
          const id = Number(b.user_id), kind = clean(b.kind, 40), itemId = clean(b.item_id, 120);
          if (!Number.isInteger(id) || id < 1 || !kind || !itemId) return json({ ok: false, error: 'bad' }, 400, origin);
          const payload = String(b.payload == null ? '' : b.payload).slice(0, MAX_ITEM_BYTES);
          const exists = await env.DB.prepare('select 1 as x from items where user_id = ? and kind = ? and item_id = ?').bind(id, kind, itemId).first();
          if (!exists) return json({ ok: false, error: 'not_found' }, 404, origin);
          const seqRow = await env.DB.prepare('update counter set v = v + 1 returning v').first();
          const res = await env.DB.prepare(
            'insert into items (user_id, kind, item_id, rev, deleted, payload, payload_bytes, seq, updated_at) values (?1, ?2, ?3, 1, ?4, ?5, ?6, ?7, ?8) ' +
            'on conflict(user_id, kind, item_id) do update set rev = items.rev + 1, deleted = excluded.deleted, payload = excluded.payload, payload_bytes = excluded.payload_bytes, seq = excluded.seq, updated_at = excluded.updated_at'
          ).bind(id, kind, itemId, b.deleted ? 1 : 0, payload, bytesOf(payload), seqRow.v, nowISO()).run();
          if (!res.meta || res.meta.changes === 0) return json({ ok: false, error: 'not_found' }, 404, origin);
          await env.DB.prepare('update users set bytes_used = (select coalesce(sum(payload_bytes),0) from items where user_id = ?1), items_count = (select count(*) from items where user_id = ?1 and deleted = 0) where id = ?1').bind(id).run();
          return json({ ok: true, seq: seqRow.v }, 200, origin);
        }
        return json({ ok: false, error: 'not_found' }, 404, origin);
      }

      // ---------- تسجيل ----------
      if (path === '/api/register' && request.method === 'POST') {
        const ip = request.headers.get('CF-Connecting-IP') || 'none';
        if (!(await allowed(env, 'reg:' + (await sha256('ip:' + ip)), 60, 30))) return json({ ok: false, error: 'rate' }, 429, origin);
        for (let i = 0; i < 5; i++) {
          const code = randCode(CODE_LEN);
          const h = await sha256('sync-code:' + code);
          const r = await env.DB.prepare('insert or ignore into users (code_hash, last_seen) values (?, ?)').bind(h, nowISO()).run();
          if (r.meta && r.meta.changes === 1) return json({ ok: true, code }, 200, origin);
        }
        return json({ ok: false, error: 'retry' }, 500, origin);
      }

      // ---------- دفع ----------
      if (path === '/api/push' && request.method === 'POST') {
        const b = (await body(request)).data;
        if (!b) return json({ ok: false, error: 'bad_body' }, 400, origin);
        const code = request.headers.get('x-sync-code') || b.code || '';
        const u = await userByCode(env, code);
        if (!u) return json({ ok: false, error: 'auth' }, 401, origin);
        if (!(await allowed(env, 'push:' + u.id, 60, 60))) return json({ ok: false, error: 'rate' }, 429, origin);

        const items = Array.isArray(b.items) ? b.items : [];
        if (!items.length) return json({ ok: true, applied: 0, rejected: [] }, 200, origin);
        if (items.length > MAX_PUSH) return json({ ok: false, error: 'too_many_items' }, 413, origin);

        // تحقق + حساب الحجم قبل أي كتابة
        let addBytes = 0;
        const norm = [];
        for (const it of items) {
          const kind = clean(it.kind, 40), itemId = clean(it.item_id, 120);
          const rev = Number(it.rev);
          if (!kind || !itemId) return json({ ok: false, error: 'bad_item' }, 400, origin);
          if (!Number.isInteger(rev) || rev < 1 || rev > REV_CAP) return json({ ok: false, error: 'bad_rev' }, 400, origin);
          const payload = it.deleted ? '' : String(it.payload == null ? '' : it.payload);
          const pb = bytesOf(payload);
          if (pb > MAX_ITEM_BYTES) return json({ ok: false, error: 'item_too_big' }, 413, origin);
          addBytes += pb;
          norm.push({ kind, itemId, rev, deleted: it.deleted ? 1 : 0, payload, pb });
        }
        if (u.bytes_used + addBytes > MAX_USER_BYTES) return json({ ok: false, error: 'quota_bytes' }, 413, origin);
        if (u.items_count + norm.length > MAX_USER_ITEMS) return json({ ok: false, error: 'quota_items' }, 413, origin);

        const seqRow = await env.DB.prepare('update counter set v = v + ? returning v').bind(norm.length).first();
        const base = seqRow.v - norm.length;
        const now = nowISO();
        const stmts = norm.map((it, i) =>
          env.DB.prepare(
            'insert into items (user_id, kind, item_id, rev, deleted, payload, payload_bytes, seq, updated_at) values (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) ' +
            'on conflict(user_id, kind, item_id) do update set rev = excluded.rev, deleted = excluded.deleted, payload = excluded.payload, payload_bytes = excluded.payload_bytes, seq = excluded.seq, updated_at = excluded.updated_at ' +
            'where excluded.rev > items.rev'
          ).bind(u.id, it.kind, it.itemId, it.rev, it.deleted, it.payload, it.pb, base + i + 1, now)
        );
        stmts.push(env.DB.prepare('update users set last_seen = ?1, bytes_used = (select coalesce(sum(payload_bytes),0) from items where user_id = ?2), items_count = (select count(*) from items where user_id = ?2 and deleted = 0) where id = ?2').bind(now, u.id));

        const res = await env.DB.batch(stmts);
        const rejected = [];
        let applied = 0;
        for (let i = 0; i < norm.length; i++) {
          const ch = res[i] && res[i].meta ? res[i].meta.changes : 0;
          if (ch > 0) applied++; else rejected.push({ kind: norm[i].kind, item_id: norm[i].itemId, rev: norm[i].rev, reason: 'stale' });
        }
        return json({ ok: true, applied, rejected }, 200, origin);
      }

      // ---------- سحب ----------
      if (path === '/api/pull' && request.method === 'GET') {
        const code = request.headers.get('x-sync-code') || url.searchParams.get('code') || '';
        const u = await userByCode(env, code);
        if (!u) return json({ ok: false, error: 'auth' }, 401, origin);
        if (!(await allowed(env, 'pull:' + u.id, 60, 240))) return json({ ok: false, error: 'rate' }, 429, origin);
        const since = Math.max(0, Number(url.searchParams.get('since') || 0) || 0);
        const { results } = await env.DB.prepare(
          'select kind, item_id, rev, deleted, payload, seq from items where user_id = ? and seq > ? order by seq asc limit ?'
        ).bind(u.id, since, PULL_LIMIT + 1).all();
        const rows = results || [];
        const hasMore = rows.length > PULL_LIMIT;
        const page = hasMore ? rows.slice(0, PULL_LIMIT) : rows;
        const nextSince = page.length ? page[page.length - 1].seq : since;
        await env.DB.prepare('update users set last_seen = ? where id = ?').bind(nowISO(), u.id).run();
        return json({ ok: true, items: page, next_since: nextSince, has_more: hasMore }, 200, origin);
      }

      // ---------- تحديات ----------
      if (path === '/api/challenge/create' && request.method === 'POST') {
        const b = (await body(request)).data;
        if (!b) return json({ ok: false, error: 'bad_body' }, 400, origin);
        const u = await userByCode(env, request.headers.get('x-sync-code') || b.code || '');
        if (!u) return json({ ok: false, error: 'auth' }, 401, origin);
        if (!(await allowed(env, 'ch:' + u.id, 60, 10))) return json({ ok: false, error: 'rate' }, 429, origin);
        const name = clean(b.name, 80), nick = clean(b.nickname, 40) || 'عضو';
        if (!name) return json({ ok: false, error: 'bad_name' }, 400, origin);
        const jc = randCode(6).toUpperCase();
        const r = await env.DB.prepare('insert into challenges (join_code, name, owner_id) values (?, ?, ?) returning id').bind(jc, name, u.id).first();
        const id = r && r.id;
        await env.DB.prepare('insert into challenge_members (challenge_id, user_id, nickname) values (?, ?, ?) on conflict(challenge_id, user_id) do update set nickname = excluded.nickname').bind(id, u.id, nick).run();
        return json({ ok: true, id, join_code: jc }, 200, origin);
      }
      if (path === '/api/challenge/join' && request.method === 'POST') {
        const b = (await body(request)).data;
        if (!b) return json({ ok: false, error: 'bad_body' }, 400, origin);
        const u = await userByCode(env, request.headers.get('x-sync-code') || b.code || '');
        if (!u) return json({ ok: false, error: 'auth' }, 401, origin);
        if (!(await allowed(env, 'ch:' + u.id, 60, 30))) return json({ ok: false, error: 'rate' }, 429, origin);
        const jc = clean(b.join_code, 12).toUpperCase();
        const nick = clean(b.nickname, 40) || 'عضو';
        const ch = await env.DB.prepare('select id, visibility from challenges where join_code = ?').bind(jc).first();
        if (!ch) return json({ ok: false, error: 'not_found' }, 404, origin);
        if (ch.visibility === 'closed') return json({ ok: false, error: 'closed' }, 403, origin);
        await env.DB.prepare('insert into challenge_members (challenge_id, user_id, nickname) values (?, ?, ?) on conflict(challenge_id, user_id) do update set nickname = excluded.nickname').bind(ch.id, u.id, nick).run();
        return json({ ok: true, id: ch.id }, 200, origin);
      }
      if (path === '/api/challenge/log' && request.method === 'POST') {
        const b = (await body(request)).data;
        if (!b) return json({ ok: false, error: 'bad_body' }, 400, origin);
        const u = await userByCode(env, request.headers.get('x-sync-code') || b.code || '');
        if (!u) return json({ ok: false, error: 'auth' }, 401, origin);
        if (!(await allowed(env, 'log:' + u.id, 60, 120))) return json({ ok: false, error: 'rate' }, 429, origin);
        const id = Number(b.id), day = String(b.day || ''), pages = Number(b.pages);
        if (!Number.isInteger(id) || !isDay(day) || !Number.isInteger(pages) || pages < 0 || pages > 604) return json({ ok: false, error: 'bad' }, 400, origin);
        const m = await env.DB.prepare('select 1 as x from challenge_members where challenge_id = ? and user_id = ?').bind(id, u.id).first();
        if (!m) return json({ ok: false, error: 'not_member' }, 403, origin);
        await env.DB.prepare('insert into challenge_days (challenge_id, user_id, day, pages, updated_at) values (?, ?, ?, ?, ?) on conflict(challenge_id, user_id, day) do update set pages = excluded.pages, updated_at = excluded.updated_at').bind(id, u.id, day, pages, nowISO()).run();
        return json({ ok: true }, 200, origin);
      }
      if (path === '/api/challenge/state' && request.method === 'GET') {
        const u = await userByCode(env, request.headers.get('x-sync-code') || url.searchParams.get('code') || '');
        if (!u) return json({ ok: false, error: 'auth' }, 401, origin);
        const id = Number(url.searchParams.get('id'));
        if (!Number.isInteger(id)) return json({ ok: false, error: 'bad' }, 400, origin);
        const ch = await env.DB.prepare('select id, name, join_code, visibility, created_at from challenges where id = ?').bind(id).first();
        if (!ch) return json({ ok: false, error: 'not_found' }, 404, origin);
        const mem = await env.DB.prepare('select 1 as x from challenge_members where challenge_id = ? and user_id = ?').bind(id, u.id).first();
        if (!mem) return json({ ok: false, error: 'not_member' }, 403, origin);
        const members = await env.DB.prepare('select user_id, nickname, joined_at from challenge_members where challenge_id = ? order by joined_at').bind(id).all();
        const days = await env.DB.prepare('select user_id, day, pages from challenge_days where challenge_id = ? order by day').bind(id).all();
        return json({ ok: true, challenge: ch, members: members.results || [], days: days.results || [] }, 200, origin);
      }

      return json({ ok: false, error: 'not_found' }, 404, origin);
    } catch (e) {
      return json({ ok: false, error: 'server' }, 500, origin);
    }
  }
};
