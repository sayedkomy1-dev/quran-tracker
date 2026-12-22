// مزامنة وتحديات مصحف الإمام — Cloudflare Worker + D1 — بروتوكول v2
// البيانات عادية (غير مشفَّرة) بطلب صاحب الموقع، وله مسار إداري محمي.
const PROTOCOL = 2;
const MAX_PUSH = 45;   // D1: batch واحد ≤ ٥٠ استعلام (٤٥ عنصر + الحارس + العدّادات)
const MAX_USER_BYTES = 5 * 1024 * 1024;
const MAX_USER_ITEMS = 2000;      // عناصر حيّة (deleted = 0)
const MAX_USER_ROWS = 4000;       // كل الصفوف شامل الحذف
const MAX_ITEM_BYTES = 64 * 1024;
const MAX_BODY = 8 * 1024 * 1024;
const PULL_LIMIT = 500;
const REV_CAP = 1e9;
const CODE_LEN = 22;
const TOMBSTONE_DAYS = 30;

const enc = new TextEncoder();
const bytesOf = (s) => enc.encode(s == null ? '' : String(s)).length;
const json = (d, status, origin, extra) => new Response(JSON.stringify(d), {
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
    for (const x of crypto.getRandomValues(new Uint8Array(n * 2))) {
      if (x < max && out.length < n) out.push(ALPHABET[x % ALPHABET.length]);
    }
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
  if (Math.random() < 0.02) {
    await env.DB.prepare("delete from rate where created_at < datetime('now','-2 days')").run().catch(() => {});
  }
  return true;
}

async function userByCode(env, code) {
  const c = String(code || '');
  if (c.length < 10 || c.length > 64) return null;
  const h = await sha256('sync-code:' + c);
  return env.DB.prepare('select id, bytes_used, items_count, rows_count, seq_counter from users where code_hash = ?').bind(h).first();
}

async function body(request) {
  const len = Number(request.headers.get('content-length') || 0);
  if (len && len > MAX_BODY) return { err: 'too_large' };
  const text = await request.text();
  if (text.length > MAX_BODY) return { err: 'too_large' };
  try { return { data: JSON.parse(text || '{}') }; } catch { return { err: 'bad_body' }; }
}

function panelHTML() {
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
 var hr=document.createElement('tr');['#','أُنشئ','آخر ظهور','عناصر','صفوف','بايت',''].forEach(function(x){var th=document.createElement('th');th.textContent=x;hr.appendChild(th);});
 t.appendChild(hr);
 (d.users||[]).forEach(function(u){
  var tr=document.createElement('tr');
  [u.id,u.created_at,u.last_seen,u.items_count,u.rows_count,u.bytes_used].forEach(function(v){var td=document.createElement('td');td.textContent=v==null?'':String(v);tr.appendChild(td);});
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
      return new Response(panelHTML(), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } });
    }

    try {
      // ---------- إدارة ----------
      if (path.startsWith('/api/admin/')) {
        const key = request.headers.get('x-admin') || url.searchParams.get('t') || '';
        const ip = request.headers.get('CF-Connecting-IP') || 'none';
        if (!(await allowed(env, 'admin:' + (await sha256('ip:' + ip)), 60, 20))) return json({ ok: false, error: 'rate' }, 429, origin);
        if (!env.ADMIN_KEY || (await sha256('admin-key:' + key)) !== env.ADMIN_KEY) return json({ ok: false, error: 'auth' }, 401, origin);

        if (path === '/api/admin/list') {
          const { results } = await env.DB.prepare('select id, created_at, last_seen, items_count, rows_count, bytes_used from users order by id desc limit 500').all();
          return json({ ok: true, users: results || [] }, 200, origin);
        }
        if (path === '/api/admin/user') {
          const id = Number(url.searchParams.get('id'));
          if (!Number.isInteger(id) || id < 1) return json({ ok: false, error: 'bad_id' }, 400, origin);
          const u = await env.DB.prepare('select id, created_at, last_seen, items_count, rows_count, bytes_used, seq_counter from users where id = ?').bind(id).first();
          const { results } = await env.DB.prepare('select kind, item_id, rev, deleted, payload, payload_bytes, seq, updated_at from items where user_id = ? order by kind, item_id limit 5000').bind(id).all();
          return json({ ok: true, user: u || null, items: results || [] }, 200, origin);
        }
        if (path === '/api/admin/export') {
          const id = Number(url.searchParams.get('id'));
          if (!Number.isInteger(id) || id < 1) return json({ ok: false, error: 'bad_id' }, 400, origin);
          const { results } = await env.DB.prepare('select kind, item_id, rev, deleted, payload, updated_at from items where user_id = ? order by kind, item_id limit 5000').bind(id).all();
          const esc = (v) => {
            let s = String(v == null ? '' : v);
            if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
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
          const exists = await env.DB.prepare('select 1 as x from items where user_id = ? and kind = ? and item_id = ?').bind(id, kind, itemId).first();
          if (!exists) return json({ ok: false, error: 'not_found' }, 404, origin);
          let payload = String(b.payload == null ? '' : b.payload);
          if (bytesOf(payload) > MAX_ITEM_BYTES) payload = payload.slice(0, MAX_ITEM_BYTES); // قصّ بالبايت أدناه
          while (bytesOf(payload) > MAX_ITEM_BYTES) payload = payload.slice(0, Math.floor(payload.length * 0.9));
          const res = await env.DB.batch([
            env.DB.prepare('update users set seq_counter = seq_counter + 1 where id = ?1').bind(id),
            env.DB.prepare('update items set rev = rev + 1, deleted = ?3, payload = ?4, payload_bytes = ?5, seq = (select seq_counter from users where id = ?1), updated_at = ?6 where user_id = ?1 and kind = ?2 and item_id = ?7')
              .bind(id, kind, b.deleted ? 1 : 0, payload, bytesOf(payload), nowISO(), itemId),
            env.DB.prepare('update users set bytes_used = (select coalesce(sum(payload_bytes),0) from items where user_id = ?1), items_count = (select count(*) from items where user_id = ?1 and deleted = 0), rows_count = (select count(*) from items where user_id = ?1) where id = ?1').bind(id)
          ]);
          const changed = res[1] && res[1].meta ? res[1].meta.changes : 0;
          if (!changed) return json({ ok: false, error: 'not_found' }, 404, origin);
          return json({ ok: true }, 200, origin);
        }
        return json({ ok: false, error: 'not_found' }, 404, origin);
      }

      // ---------- تسجيل ----------
      if (path === '/api/register' && request.method === 'POST') {
        const ip = request.headers.get('CF-Connecting-IP') || 'none';
        if (!(await allowed(env, 'reg:' + (await sha256('ip:' + ip)), 60, 30))) return json({ ok: false, error: 'rate' }, 429, origin);
        for (let i = 0; i < 5; i++) {
          const code = randCode(CODE_LEN);
          const recovery = randCode(CODE_LEN);
          const r = await env.DB.prepare('insert or ignore into users (code_hash, recovery_hash, last_seen) values (?, ?, ?)')
            .bind(await sha256('sync-code:' + code), await sha256('recovery:' + recovery), nowISO()).run();
          if (r.meta && r.meta.changes === 1) return json({ ok: true, code, recovery, protocol: PROTOCOL }, 200, origin);
        }
        return json({ ok: false, error: 'retry' }, 500, origin);
      }

      // ---------- استرداد برمز الاسترداد ----------
      if (path === '/api/recover' && request.method === 'POST') {
        const b = (await body(request)).data;
        if (!b) return json({ ok: false, error: 'bad_body' }, 400, origin);
        const rec = String(b.recovery || '');
        if (rec.length < 10) return json({ ok: false, error: 'bad' }, 400, origin);
        const ip = request.headers.get('CF-Connecting-IP') || 'none';
        if (!(await allowed(env, 'rec:' + (await sha256('ip:' + ip)), 60, 10))) return json({ ok: false, error: 'rate' }, 429, origin);
        const h = await sha256('recovery:' + rec);
        const u = await env.DB.prepare('select id from users where recovery_hash = ?').bind(h).first();
        if (!u) return json({ ok: false, error: 'not_found' }, 404, origin);
        const code = randCode(CODE_LEN);
        await env.DB.prepare('update users set code_hash = ? where id = ?').bind(await sha256('sync-code:' + code), u.id).run();
        return json({ ok: true, code, protocol: PROTOCOL }, 200, origin);
      }

      // ---------- دفع (v2: OCC + حصة ذرية + seq جوّه الدفعة) ----------
      if (path === '/api/push' && request.method === 'POST') {
        const b = (await body(request)).data;
        if (!b) return json({ ok: false, error: 'bad_body' }, 400, origin);
        if (Number(b.protocol || 0) !== PROTOCOL) return json({ ok: false, error: 'protocol', need: PROTOCOL }, 426, origin);
        const code = request.headers.get('x-sync-code') || '';
        const u = await userByCode(env, code);
        if (!u) return json({ ok: false, error: 'auth' }, 401, origin);
        if (!(await allowed(env, 'push:' + u.id, 60, 60))) return json({ ok: false, error: 'rate' }, 429, origin);

        const items = Array.isArray(b.items) ? b.items : [];
        if (!items.length) return json({ ok: true, applied: 0, rejected: [], conflict: [] }, 200, origin);
        if (items.length > MAX_PUSH) return json({ ok: false, error: 'too_many_items' }, 413, origin);

        const norm = [];
        const seen = new Set();
        for (const it of items) {
          const kind = clean(it.kind, 40), itemId = clean(it.item_id, 120);
          const baseRev = Number(it.base_rev);
          if (!kind || !itemId) return json({ ok: false, error: 'bad_item' }, 400, origin);
          const key = kind + '\u0000' + itemId;
          if (seen.has(key)) return json({ ok: false, error: 'DUPLICATE_ITEM', item: itemId }, 400, origin);
          seen.add(key);
          if (!Number.isInteger(baseRev) || baseRev < 0 || baseRev > REV_CAP) return json({ ok: false, error: 'bad_base_rev' }, 400, origin);
          const payload = it.deleted ? '' : String(it.payload == null ? '' : it.payload);
          const pb = bytesOf(payload);
          if (pb > MAX_ITEM_BYTES) return json({ ok: false, error: 'item_too_big' }, 413, origin);
          norm.push({ kind, itemId, baseRev, deleted: it.deleted ? 1 : 0, payload, pb, restore: !!it.restore });
        }

        // الحالة الحالية للعناصر المطلوبة (لحساب delta ولـOCC)
        const wheres = norm.map(() => '(kind = ? and item_id = ?)').join(' or ');
        const params = [];
        for (const it of norm) params.push(it.kind, it.itemId);
        const cur = await env.DB.prepare(`select kind, item_id, rev, deleted, payload_bytes from items where user_id = ? and (${wheres})`).bind(u.id, ...params).all();
        const current = new Map((cur.results || []).map((r) => [r.kind + '\u0000' + r.item_id, r]));

        let dBytes = 0, dItems = 0, dRows = 0;
        for (const it of norm) {
          const old = current.get(it.kind + '\u0000' + it.itemId);
          if (!old) { dRows++; dBytes += it.pb; if (!it.deleted) dItems++; }
          else { dBytes += it.pb - old.payload_bytes; dItems += (it.deleted ? -1 : 0) - (old.deleted ? -1 : 0); }
        }
        // منع تجاوز السقف: الحارس بيمنع الكتابة كلها (413 للدفعة)
        if (u.bytes_used + dBytes > MAX_USER_BYTES || u.items_count + dItems > MAX_USER_ITEMS || u.rows_count + dRows > MAX_USER_ROWS) {
          return json({ ok: false, error: 'quota' }, 413, origin);
        }

        const stmts = [];
        stmts.push(env.DB.prepare(
          'update users set seq_counter = seq_counter + ?2, guard = case when bytes_used + ?3 <= ?4 and items_count + ?5 <= ?6 and rows_count + ?7 <= ?8 then 1 else 0 end where id = ?1'
        ).bind(u.id, norm.length, dBytes, MAX_USER_BYTES, dItems, MAX_USER_ITEMS, dRows, MAX_USER_ROWS));

        // لكل عنصر: INSERT لو جديد (base_rev=0)، أو UPDATE مشروط بـrev لو موجود
        norm.forEach((it, i) => {
          const old = current.get(it.kind + '\u0000' + it.itemId);
          const seqExpr = `(select seq_counter from users where id = ?1) - ?10 + ${i + 1}`;
          if (!old) {
            stmts.push(env.DB.prepare(
              `insert into items (user_id, kind, item_id, rev, deleted, payload, payload_bytes, seq, updated_at)
               values (?1, ?2, ?3, 1, ?4, ?5, ?6, ${seqExpr}, ?9)
               on conflict(user_id, kind, item_id) do nothing`
            ).bind(u.id, it.kind, it.itemId, it.deleted, it.payload, it.pb, it.baseRev, it.restore ? 1 : 0, nowISO(), norm.length));
          } else {
            stmts.push(env.DB.prepare(
              `update items set rev = rev + 1, deleted = ?4, payload = ?5, payload_bytes = ?6,
                 seq = ${seqExpr}, updated_at = ?9
               where user_id = ?1 and kind = ?2 and item_id = ?3 and rev = ?7
                 and (deleted = 0 or ?8 = 1 or ?4 = 1)`
            ).bind(u.id, it.kind, it.itemId, it.deleted, it.payload, it.pb, it.baseRev, it.restore ? 1 : 0, nowISO(), norm.length));
          }
        });
        stmts.push(env.DB.prepare(
          'update users set last_seen = ?2, bytes_used = (select coalesce(sum(payload_bytes),0) from items where user_id = ?1), items_count = (select count(*) from items where user_id = ?1 and deleted = 0), rows_count = (select count(*) from items where user_id = ?1) where id = ?1'
        ).bind(u.id, nowISO()));

        const res = await env.DB.batch(stmts);
        const guardRow = res[0] && res[0].meta ? res[0].meta.changes : 0;
        const rejected = [], conflict = [];
        let applied = 0;
        for (let i = 0; i < norm.length; i++) {
          const ch = res[i + 1] && res[i + 1].meta ? res[i + 1].meta.changes : 0;
          if (ch > 0) { applied++; continue; }
          const old = current.get(norm[i].kind + '\u0000' + norm[i].itemId);
          if (!old) { rejected.push({ kind: norm[i].kind, item_id: norm[i].itemId, reason: 'stale' }); continue; }
          if (old.rev !== norm[i].baseRev) {
            conflict.push({ kind: norm[i].kind, item_id: norm[i].itemId, rev: old.rev, deleted: old.deleted });
          } else if (old.deleted && !norm[i].deleted) {
            rejected.push({ kind: norm[i].kind, item_id: norm[i].itemId, reason: 'deleted' });
          } else {
            rejected.push({ kind: norm[i].kind, item_id: norm[i].itemId, reason: 'rejected' });
          }
        }
        if (!guardRow) return json({ ok: false, error: 'quota' }, 413, origin);
        // تفاصيل التعارض: نرجّع النسخة الحالية كاملة عشان العميل يدمج
        if (conflict.length) {
          const keys = conflict.map((c) => [c.kind, c.item_id]);
          const wh = keys.map(() => '(kind = ? and item_id = ?)').join(' or ');
          const ps = [];
          keys.forEach(([k, id]) => ps.push(k, id));
          const rows = await env.DB.prepare(`select kind, item_id, rev, deleted, payload from items where user_id = ? and (${wh})`).bind(u.id, ...ps).all();
          const byKey = new Map((rows.results || []).map((r) => [r.kind + '\u0000' + r.item_id, r]));
          for (const c of conflict) {
            const r = byKey.get(c.kind + '\u0000' + c.item_id);
            if (r) { c.payload = r.payload; c.deleted = r.deleted; }
          }
        }
        return json({ ok: true, applied, rejected, conflict }, 200, origin);
      }

      // ---------- سحب ----------
      if (path === '/api/pull' && request.method === 'GET') {
        const code = request.headers.get('x-sync-code') || '';
        const u = await userByCode(env, code);
        if (!u) return json({ ok: false, error: 'auth' }, 401, origin);
        if (!(await allowed(env, 'pull:' + u.id, 60, 240))) return json({ ok: false, error: 'rate' }, 429, origin);
        const since = Math.max(0, Number(url.searchParams.get('since') || 0) || 0);
        const { results } = await env.DB.prepare(
          'select kind, item_id, rev, deleted, case when deleted = 1 then \'\' else payload end as payload, seq from items where user_id = ? and seq > ? order by seq asc limit ?'
        ).bind(u.id, since, PULL_LIMIT + 1).all();
        const rows = results || [];
        const hasMore = rows.length > PULL_LIMIT;
        const page = hasMore ? rows.slice(0, PULL_LIMIT) : rows;
        const nextSince = page.length ? page[page.length - 1].seq : since;
        if (!u.last_seen || Date.now() - Date.parse(u.last_seen || 0) > 3600e3) {
          await env.DB.prepare('update users set last_seen = ? where id = ?').bind(nowISO(), u.id).run();
        }
        return json({ ok: true, items: page, next_since: nextSince, has_more: hasMore, protocol: PROTOCOL }, 200, origin);
      }

      // ---------- ضغط البيانات (tombstones قديمة) ----------
      if (path === '/api/compact' && request.method === 'POST') {
        const b = (await body(request)).data || {};
        const code = request.headers.get('x-sync-code') || '';
        const u = await userByCode(env, code);
        if (!u) return json({ ok: false, error: 'auth' }, 401, origin);
        if (!(await allowed(env, 'compact:' + u.id, 60, 3))) return json({ ok: false, error: 'rate' }, 429, origin);
        const days = Math.min(365, Math.max(1, Number(b.days || TOMBSTONE_DAYS)));
        const r = await env.DB.prepare("delete from items where user_id = ? and deleted = 1 and updated_at < datetime('now', ?)").bind(u.id, `-${days} days`).run();
        await env.DB.prepare('update users set bytes_used = (select coalesce(sum(payload_bytes),0) from items where user_id = ?1), items_count = (select count(*) from items where user_id = ?1 and deleted = 0), rows_count = (select count(*) from items where user_id = ?1) where id = ?1').bind(u.id).run();
        return json({ ok: true, removed: (r.meta && r.meta.changes) || 0 }, 200, origin);
      }

      // ---------- تحديات ----------
      if (path === '/api/challenge/create' && request.method === 'POST') {
        const b = (await body(request)).data;
        if (!b) return json({ ok: false, error: 'bad_body' }, 400, origin);
        const u = await userByCode(env, request.headers.get('x-sync-code') || '');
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
        const u = await userByCode(env, request.headers.get('x-sync-code') || '');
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
        const u = await userByCode(env, request.headers.get('x-sync-code') || '');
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
        const u = await userByCode(env, request.headers.get('x-sync-code') || '');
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
