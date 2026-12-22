// طلبات الدعاء — مصحف الإمام (welivequran.online/mushaf)
// Cloudflare Worker + D1. لا يُخزَّن الاسم الكامل ولا البريد ولا رقم الهاتف ولا عنوان IP.
// فقط الاسم الأول ونص الطلب، وبصمة جهاز مُجزّأة (SHA-256) لمنع تكرار الإرسال، وتُحذف مع الطلب.
import { PANEL_HTML } from './panel.js';

const MAX_NAME = 25;
const MAX_BODY = 300;
const KEEP_DAYS = 30;
const SESSION_HOURS = 12;
const enc = new TextEncoder();

const json = (data, status = 200, origin = '*') =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': origin,
      'access-control-allow-headers': 'content-type,x-device',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff'
    }
  });

function corsOrigin(env, request) {
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const origin = request.headers.get('Origin') || '';
  if (allowed.length === 0) return '*';
  return allowed.includes(origin) ? origin : allowed[0];
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function randKey(n) {
  const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
  const b = crypto.getRandomValues(new Uint8Array(n));
  return [...b].map((x) => a[x & 63]).join('');
}

const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
const unhex = (s) => new Uint8Array((String(s).match(/.{2}/g) || []).map((h) => parseInt(h, 16)));
const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function sameText(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function hmacB64(secret, msg) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(msg))));
}

async function newToken(env) {
  const exp = Date.now() + SESSION_HOURS * 3600 * 1000;
  return `${exp}.${await hmacB64(env.SESSION_SECRET, String(exp))}`;
}

async function tokenOk(env, token) {
  const [expS, sig] = String(token || '').split('.');
  const exp = Number(expS);
  if (!Number.isFinite(exp) || exp < Date.now() || !sig) return false;
  return sameText(await hmacB64(env.SESSION_SECRET, String(exp)), sig);
}

async function pbkdf2(password, saltHex, iterations) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: unhex(saltHex), iterations, hash: 'SHA-256' }, key, 256);
  return hex(new Uint8Array(bits));
}

const cairoDay = (date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);

async function setting(env, key) {
  const row = await env.DB.prepare('select value from dua_settings where key = ?').bind(key).first();
  return row ? row.value : null;
}

async function setSetting(env, key, value) {
  await env.DB.prepare('insert into dua_settings (key, value) values (?, ?) on conflict(key) do update set value = excluded.value').bind(key, value).run();
}

async function adminPassword(env) {
  const stored = await setting(env, 'pw');
  if (stored) {
    const [hash, salt, iter] = stored.split(':');
    return { hash, salt, iter: Number(iter) || 100000 };
  }
  return { hash: env.ADMIN_HASH || '', salt: env.ADMIN_SALT || '', iter: Number(env.ADMIN_ITER || 100000) };
}

async function passwordOk(env, password) {
  const { hash, salt, iter } = await adminPassword(env);
  if (!hash || !salt) return false;
  return sameText(await pbkdf2(String(password || ''), salt, iter), hash);
}

async function authOk(env, request) {
  const header = request.headers.get('authorization') || '';
  return tokenOk(env, header.replace(/^Bearer\s+/i, ''));
}

function clean(text, max) {
  return String(text == null ? '' : text)
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

const cleanMultiline = (text, max) =>
  String(text == null ? '' : text)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]+/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);

async function limited(env, table, key, minutes, max) {
  const row = await env.DB.prepare(
    `select count(*) as n from ${table} where bucket = ? and created_at > datetime('now', ?)`
  ).bind(key, `-${minutes} minutes`).first();
  await env.DB.prepare(`insert into ${table} (bucket) values (?)`).bind(key).run();
  return !!(row && row.n >= max);
}

async function prune(env) {
  await env.DB.prepare(`delete from dua_requests where created_at < datetime('now', '-${KEEP_DAYS} days')`).run();
  await env.DB.prepare(`delete from dua_votes where request_id not in (select id from dua_requests)`).run();
  await env.DB.prepare(`delete from dua_rate where created_at < datetime('now', '-2 days')`).run();
  await env.DB.prepare(`delete from dua_login where created_at < datetime('now', '-1 day')`).run();
}

const rowOut = (r) => ({ id: r.id, name: r.name, body: r.body, status: r.status, day: r.day, count: r.duaa_count, created_at: r.created_at, approved_at: r.approved_at });

export default {
  async fetch(request, env) {
    const origin = corsOrigin(env, request);
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'access-control-allow-origin': origin,
          'access-control-allow-headers': 'content-type,x-device',
          'access-control-allow-methods': 'GET,POST,OPTIONS'
        }
      });
    }

    // لوحة الإدارة: مسار سري + صفحة واحدة، لا تُذكر في الموقع العام
    // fail closed: لو المتغيّر مش متظبط مفيش لوحة خالص (مفيش مسار افتراضي معروف)
    const panelPath = typeof env.ADMIN_PATH === 'string' ? env.ADMIN_PATH.trim() : '';
    if (panelPath && (path === panelPath || path === panelPath + '/')) {
      return new Response(PANEL_HTML, {
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-store',
          'x-robots-tag': 'noindex, nofollow, noarchive',
          'referrer-policy': 'no-referrer',
          'x-frame-options': 'DENY',
          'x-content-type-options': 'nosniff'
        }
      });
    }

    try {
      if (path === '/api/today' && request.method === 'GET') {
        const enabled = (await setting(env, 'enabled')) !== '0';
        if (!enabled) return json({ ok: true, enabled: false, day: cairoDay(), requests: [] }, 200, origin);
        const { results } = await env.DB.prepare(
          "select id, name, body, duaa_count from dua_requests where status = 'approved' and day = ? order by approved_at asc, id asc limit 100"
        ).bind(cairoDay()).all();
        return json({ ok: true, enabled: true, day: cairoDay(), requests: (results || []).map((r) => ({ id: r.id, name: r.name, body: r.body, count: r.duaa_count })) }, 200, origin);
      }

      if (path === '/api/request' && request.method === 'POST') {
        if ((await setting(env, 'enabled')) === '0') return json({ ok: false, error: 'disabled' }, 403, origin);
        const body = await request.json().catch(() => null);
        if (!body) return json({ ok: false, error: 'bad_body' }, 400, origin);
        if (clean(body.website, 50)) return json({ ok: true, pending: true }, 200, origin); // فخّ السبام: نتجاهل بهدوء
        const name = clean(body.name, MAX_NAME);
        const text = cleanMultiline(body.body, MAX_BODY);
        if (name.length < 2) return json({ ok: false, error: 'name_short' }, 400, origin);
        if (text.length < 5) return json({ ok: false, error: 'text_short' }, 400, origin);
        const device = String(request.headers.get('x-device') || body.device || '').slice(0, 80);
        const devHash = device ? await sha256('dua-device:' + device) : '';
        const ip = request.headers.get('CF-Connecting-IP') || '';
        const ipHash = ip ? await sha256('dua-ip:' + ip) : '';
        if (devHash && (await limited(env, 'dua_rate', 'd:' + devHash, 1440, 3))) return json({ ok: false, error: 'device_limit' }, 429, origin);
        if (ipHash && (await limited(env, 'dua_rate', 'i:' + ipHash, 60, 10))) return json({ ok: false, error: 'rate_limited' }, 429, origin);
        const key = randKey(22);
        const keyHash = await sha256('dua-key:' + key);
        const ins = await env.DB.prepare("insert into dua_requests (name, body, status, device_hash, key_hash) values (?, ?, 'pending', ?, ?)").bind(name, text, devHash, keyHash).run();
        const newId = ins && ins.meta ? ins.meta.last_row_id : 0;
        await prune(env);
        return json({ ok: true, pending: true, id: newId, key }, 200, origin);
      }

      if (path === '/api/dua' && request.method === 'POST') {
        const body = await request.json().catch(() => null);
        const id = Number(body && body.id);
        if (!Number.isInteger(id) || id < 1) return json({ ok: false, error: 'bad_id' }, 400, origin);
        const device = String(request.headers.get('x-device') || (body && body.device) || '').slice(0, 80);
        const devHash = await sha256('dua-device:' + device);
        const row = await env.DB.prepare("select id, duaa_count from dua_requests where id = ? and status = 'approved' and day = ?").bind(id, cairoDay()).first();
        if (!row) return json({ ok: false, error: 'not_found' }, 404, origin);
        const ins = await env.DB.prepare('insert or ignore into dua_votes (request_id, device_hash) values (?, ?)').bind(id, devHash).run();
        if (ins.meta && ins.meta.changes) {
          await env.DB.prepare('update dua_requests set duaa_count = duaa_count + 1 where id = ?').bind(id).run();
        }
        const now = await env.DB.prepare('select duaa_count from dua_requests where id = ?').bind(id).first();
        return json({ ok: true, counted: !!(ins.meta && ins.meta.changes), count: now ? now.duaa_count : row.duaa_count }, 200, origin);
      }

      if (path === '/api/mine' && request.method === 'POST') {
        const body = await request.json().catch(() => null);
        const k = String((body && body.k) || '');
        const m = /^(\d{1,12})\.([A-Za-z0-9_-]{16,40})$/.exec(k);
        if (!m) return json({ ok: false, error: 'auth' }, 401, origin);
        const keyHash = await sha256('dua-key:' + m[2]);
        const row = await env.DB.prepare(
          "select id, name, body, status, day, duaa_count, created_at from dua_requests where id = ? and key_hash = ?"
        ).bind(Number(m[1]), keyHash).first();
        if (!row) return json({ ok: false, error: 'auth' }, 401, origin);
        const state = row.status === 'approved' ? 'ok' : row.status === 'pending' ? 'wait' : 'no';
        return json({ ok: true, mine: { state, day: row.day || '', body: row.body, name: row.name, count: row.duaa_count, edited: false } }, 200, origin);
      }

      if (path === '/api/cancel' && request.method === 'POST') {
        const body = await request.json().catch(() => null);
        const k = String((body && body.k) || '');
        const m = /^(\d{1,12})\.([A-Za-z0-9_-]{16,40})$/.exec(k);
        if (!m) return json({ ok: false, error: 'auth' }, 401, origin);
        const keyHash = await sha256('dua-key:' + m[2]);
        const res = await env.DB.prepare(
          "update dua_requests set status = 'hidden' where id = ? and key_hash = ?"
        ).bind(Number(m[1]), keyHash).run();
        if (!res || !res.meta || !res.meta.changes) return json({ ok: false, error: 'auth' }, 401, origin);
        return json({ ok: true }, 200, origin);
      }

      if (path === '/api/report' && request.method === 'POST') {
        const body = await request.json().catch(() => null);
        const id = Number(body && body.id);
        if (!Number.isInteger(id) || id < 1) return json({ ok: false, error: 'bad_id' }, 400, origin);
        const device = String(request.headers.get('x-device') || (body && body.device) || '').slice(0, 80);
        const devHash = await sha256('dua-device:' + device);
        await env.DB.prepare('insert or ignore into dua_reports (request_id, device_hash) values (?, ?)').bind(id, devHash).run();
        const n = await env.DB.prepare('select count(*) as n from dua_reports where request_id = ?').bind(id).first();
        if (n && n.n >= 3) await env.DB.prepare("update dua_requests set status = 'hidden' where id = ?").bind(id).run();
        return json({ ok: true }, 200, origin);
      }

      if (path === '/api/admin/login' && request.method === 'POST') {
        const ip = request.headers.get('CF-Connecting-IP') || '';
        const ipHash = await sha256('dua-login:' + ip);
        if (await limited(env, 'dua_login', ipHash, 15, 5)) return json({ ok: false, error: 'too_many_tries' }, 429, origin);
        const body = await request.json().catch(() => null);
        if (!(await passwordOk(env, body && body.password))) return json({ ok: false, error: 'wrong_password' }, 401, origin);
        await env.DB.prepare('delete from dua_login where bucket = ?').bind(ipHash).run();
        return json({ ok: true, token: await newToken(env), hours: SESSION_HOURS }, 200, origin);
      }

      if (path === '/api/admin/setup' && request.method === 'POST') {
        const body = await request.json().catch(() => null);
        if (!env.SETUP_TOKEN || String((body && body.token) || '') !== env.SETUP_TOKEN) return json({ ok: false, error: 'forbidden' }, 403, origin);
        if (await setting(env, 'pw')) return json({ ok: false, error: 'already_set' }, 409, origin);
        const next = String((body && body.password) || '');
        if (next.length < 10) return json({ ok: false, error: 'too_short' }, 400, origin);
        const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
        const hash = await pbkdf2(next, salt, 100000);
        await setSetting(env, 'pw', `${hash}:${salt}:100000`);
        return json({ ok: true, token: await newToken(env) }, 200, origin);
      }

      if (path.startsWith('/api/admin/')) {
        if (!(await authOk(env, request))) return json({ ok: false, error: 'unauthorized' }, 401, origin);

        if (path === '/api/admin/list' && request.method === 'GET') {
          const { results } = await env.DB.prepare(
            'select id, name, body, status, day, duaa_count, created_at, approved_at from dua_requests order by id desc limit 500'
          ).all();
          const today = cairoDay();
          const rows = (results || []).map(rowOut);
          return json({
            ok: true,
            enabled: (await setting(env, 'enabled')) !== '0',
            today,
            requests: rows,
            stats: {
              pending: rows.filter((r) => r.status === 'pending').length,
              approved: rows.filter((r) => r.status === 'approved').length,
              today: rows.filter((r) => r.status === 'approved' && r.day === today).length,
              rejected: rows.filter((r) => r.status === 'rejected').length,
              hidden: rows.filter((r) => r.status === 'hidden').length,
              total: rows.length,
              duas: rows.reduce((s, r) => s + (r.count || 0), 0)
            }
          }, 200, origin);
        }

        if (path === '/api/admin/action' && request.method === 'POST') {
          const body = await request.json().catch(() => null);
          const id = Number(body && body.id);
          const action = String((body && body.action) || '');
          if (!Number.isInteger(id)) return json({ ok: false, error: 'bad_id' }, 400, origin);
          if (action === 'delete') {
            await env.DB.prepare('delete from dua_requests where id = ?').bind(id).run();
            await env.DB.prepare('delete from dua_votes where request_id = ?').bind(id).run();
            return json({ ok: true }, 200, origin);
          }
          const map = { approve: 'approved', reject: 'rejected', hide: 'hidden', unhide: 'approved' };
          const status = map[action];
          if (!status) return json({ ok: false, error: 'bad_action' }, 400, origin);
          if (status === 'approved') {
            await env.DB.prepare("update dua_requests set status = 'approved', day = ?, approved_at = coalesce(approved_at, datetime('now')) where id = ?").bind(cairoDay(), id).run();
          } else {
            await env.DB.prepare('update dua_requests set status = ? where id = ?').bind(status, id).run();
          }
          return json({ ok: true }, 200, origin);
        }

        if (path === '/api/admin/edit' && request.method === 'POST') {
          const body = await request.json().catch(() => null);
          const id = Number(body && body.id);
          const name = clean(body && body.name, MAX_NAME);
          const text = cleanMultiline(body && body.body, MAX_BODY);
          if (!Number.isInteger(id)) return json({ ok: false, error: 'bad_id' }, 400, origin);
          if (name.length < 2 || text.length < 5) return json({ ok: false, error: 'too_short' }, 400, origin);
          await env.DB.prepare('update dua_requests set name = ?, body = ? where id = ?').bind(name, text, id).run();
          return json({ ok: true }, 200, origin);
        }

        if (path === '/api/admin/add' && request.method === 'POST') {
          const body = await request.json().catch(() => null);
          const name = clean(body && body.name, MAX_NAME);
          const text = cleanMultiline(body && body.body, MAX_BODY);
          if (name.length < 2 || text.length < 5) return json({ ok: false, error: 'too_short' }, 400, origin);
          const publish = !!(body && body.publish);
          await env.DB.prepare(
            "insert into dua_requests (name, body, status, day, approved_at) values (?, ?, ?, ?, ?)"
          ).bind(name, text, publish ? 'approved' : 'pending', publish ? cairoDay() : null, publish ? new Date().toISOString() : null).run();
          return json({ ok: true }, 200, origin);
        }

        if (path === '/api/admin/settings' && request.method === 'POST') {
          const body = await request.json().catch(() => null);
          if (typeof (body && body.enabled) === 'boolean') await setSetting(env, 'enabled', body.enabled ? '1' : '0');
          return json({ ok: true, enabled: (await setting(env, 'enabled')) !== '0' }, 200, origin);
        }

        if (path === '/api/admin/password' && request.method === 'POST') {
          const body = await request.json().catch(() => null);
          if (!(await passwordOk(env, body && body.current))) return json({ ok: false, error: 'wrong_password' }, 401, origin);
          const next = String((body && body.next) || '');
          if (next.length < 10) return json({ ok: false, error: 'too_short' }, 400, origin);
          const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
          const hash = await pbkdf2(next, salt, 100000);
          await setSetting(env, 'pw', `${hash}:${salt}:100000`);
          return json({ ok: true }, 200, origin);
        }

        if (path === '/api/admin/export' && request.method === 'GET') {
          const { results } = await env.DB.prepare(
            'select id, name, body, status, day, duaa_count, created_at, approved_at from dua_requests order by id asc'
          ).all();
          const payload = JSON.stringify({ exported_at: new Date().toISOString(), timezone: 'Africa/Cairo', requests: (results || []).map(rowOut) }, null, 2);
          return new Response(payload, {
            headers: {
              'content-type': 'application/json; charset=utf-8',
              'content-disposition': `attachment; filename="dua-requests-${cairoDay()}.json"`,
              'access-control-allow-origin': origin,
              'cache-control': 'no-store'
            }
          });
        }

        if (path === '/api/admin/delete-all' && request.method === 'POST') {
          const body = await request.json().catch(() => null);
          if (String((body && body.confirm) || '') !== 'DELETE_ALL') return json({ ok: false, error: 'confirm_required' }, 400, origin);
          await env.DB.prepare('delete from dua_requests').run();
          await env.DB.prepare('delete from dua_votes').run();
          return json({ ok: true }, 200, origin);
        }
      }

      return json({ ok: false, error: 'not_found' }, 404, origin);
    } catch (e) {
      return json({ ok: false, error: 'server_error', detail: String((e && e.message) || e).slice(0, 200) }, 500, origin);
    }
  }
};
