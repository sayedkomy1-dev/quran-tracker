// مزامنة مصحف الإمام — عنصر بعنصر (النسخة الجديدة، معزولة تمامًا عن sync القديمة)
// - لا تلمس أي مفتاح تخزين قديم: كل حالتها في mushaf-sync2-v1
// - تعمل عبر محوّلات (adapters) تُمرَّر لها، فما تعرفش شكل التطبيق من جوّه
// - دمج بلا فقد: لكل عنصر rev، والحذف tombstone

export const LS_KEY = 'mushaf-sync2-v1';
export const DEFAULT_BASE = 'https://mushaf-sync.sayedkomy1.workers.dev';
export const PROTOCOL = 2;
export const MAX_PUSH = 45;   // حد D1: ٥٠ استعلام للـbatch

const KINDS = ['h', 'm', 'p', 'g'];

function blank() { return { code: null, recovery: null, seq: 0, items: {} }; }

export function load(storage) {
  try {
    const raw = storage.getItem(LS_KEY);
    const d = raw ? JSON.parse(raw) : null;
    if (!d || typeof d !== 'object') return blank();
    return {
      code: typeof d.code === 'string' ? d.code : null,
      recovery: typeof d.recovery === 'string' ? d.recovery : null,
      seq: Number.isInteger(d.seq) ? d.seq : 0,
      items: d.items && typeof d.items === 'object' ? d.items : {}
    };
  } catch { return blank(); }
}

export function save(storage, st) {
  try { storage.setItem(LS_KEY, JSON.stringify(st)); } catch {}
}

const fp = (v) => { try { return JSON.stringify(v); } catch { return String(v); } };

async function api(base, path, body, code) {
  const res = await fetch(base.replace(/\/$/, '') + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json', ...(code ? { 'x-sync-code': code } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  let data = null;
  try { data = await res.json(); } catch {}
  if (!res.ok) {
    const err = new Error((data && data.error) || ('http_' + res.status));
    err.status = res.status; err.data = data;
    throw err;
  }
  return data || {};
}

// يجمع العناصر الحالية من المحوّلات بمفتاح واحد موحّد: h:<id> | m:<key> | p:<page> | g:<id>
export async function collect(adapters) {
  const out = new Map();
  const src = (await adapters.list()) || {};
  const kinds = new Set([...KINDS, ...Object.keys(src)]);
  for (const k of kinds) {
    const arr = Array.isArray(src[k]) ? src[k] : [];
    for (const it of arr) {
      if (!it || it.id == null) continue;
      out.set(k + ':' + it.id, { kind: k, id: String(it.id), payload: fp(it.payload === undefined ? it : it.payload) });
    }
  }
  return out;
}

// يحسب الفروق المحلية مقابل آخر حالة معروفة (بدون شبكة)
export async function diff(adapters, st) {
  const cur = await collect(adapters);
  const pushes = [];
  for (const [key, it] of cur) {
    const known = st.items[key];
    if (!known || known.payload !== it.payload || known.del) {
      pushes.push({ key, kind: it.kind, id: it.id, payload: it.payload, baseRev: known ? known.rev : 0, deleted: 0 });
    }
  }
  for (const [key, known] of Object.entries(st.items)) {
    if (!known.del && !cur.has(key)) {
      pushes.push({ key, kind: known.kind, id: known.id, payload: '', baseRev: known.rev, deleted: 1 });
    }
  }
  return pushes;
}

export async function register(base, storage) {
  const st = load(storage);
  if (st.code) return st.code;
  const d = await api(base, '/api/register', {});
  if (!d.code) throw new Error('no_code');
  st.code = d.code;
  if (d.recovery) st.recovery = d.recovery;   // يتعرض للمستخدم مرة واحدة
  save(storage, st);
  return d.code;
}

// استرداد: رمز الاسترداد بيبدّل الكود بكود جديد
export async function recover(base, storage, recovery) {
  const d = await api(base, '/api/recover', { recovery });
  if (!d.code) throw new Error('no_code');
  const st = load(storage);
  st.code = d.code; st.seq = 0; st.items = {};
  save(storage, st);
  return d.code;
}

// مزامنة واحدة: ادفع فروقي، اسحب الجديد، طبّقه
export async function sync({ base, adapters, storage, code }) {
  let st = load(storage);
  if (code) st.code = code;
  if (!st.code) { await register(base, storage); st = load(storage); }   // إعادة تحميل عشان رمز الاسترداد

  // 1) دفع — ٤٥ عنصر في الدفعة كحد أقصى (حد batch في D1)
  // بروتوكول v2: base_rev = نسخة العميل المعروفة (0 لو جديد)، والسيرفر بيقبل بس لو لسه زي ما هي
  const pushes = await diff(adapters, st);
  let applied = 0, rejected = 0;
  const conflicts = [];
  for (let i = 0; i < pushes.length; i += MAX_PUSH) {
    const chunk = pushes.slice(i, i + MAX_PUSH);
    const d = await api(base, '/api/push', {
      protocol: PROTOCOL,
      items: chunk.map((p) => ({ kind: p.kind, item_id: p.id, base_rev: p.baseRev, deleted: p.deleted, payload: p.payload }))
    }, st.code);
    applied += d.applied || 0;
    const rej = new Map((d.rejected || []).map((r) => [r.kind + ':' + r.item_id, r]));
    rejected += rej.size;
    const conf = d.conflict || [];
    for (const c of conf) conflicts.push(c);
    const confKeys = new Set(conf.map((c) => c.kind + ':' + c.item_id));
    for (const p of chunk) {
      const r = rej.get(p.key);
      if (r) {
        if (r.reason === 'deleted') {   // السيرفر شايفه محذوف: نمسحه محليًا
          await adapters.remove(p.kind, p.id);
          st.items[p.key] = { kind: p.kind, id: p.id, rev: p.baseRev, del: 1, payload: '' };
        }
        continue;   // غير كده: السحب تحت هيتصالح
      }
      if (confKeys.has(p.key)) continue;   // تعارض: نتبنّى نسخة السيرفر تحت
      st.items[p.key] = { kind: p.kind, id: p.id, rev: p.baseRev + 1, del: p.deleted, payload: p.deleted ? '' : p.payload };
    }
    save(storage, st);
  }
  // التعارض: نتبنّى نسخة السيرفر (rev أعلى) — آخر كاتب بيفوز
  for (const c of conflicts) {
    const key = c.kind + ':' + c.item_id;
    if (c.deleted) { await adapters.remove(c.kind, String(c.item_id)); }
    else { try { await adapters.apply(c.kind, String(c.item_id), JSON.parse(c.payload)); } catch {} }
    st.items[key] = { kind: c.kind, id: String(c.item_id), rev: c.rev, del: c.deleted ? 1 : 0, payload: c.deleted ? '' : c.payload };
  }
  if (conflicts.length) save(storage, st);

  // 2) سحب — لو فيه عنصر مرفوض نسحب من الأول عشان نتصالح مع نسخة السيرفر
  let wrote = 0, deleted = 0, pulled = 0, pages = 0;
  do {
  const since = rejected > 0 && pages === 0 ? 0 : (st.seq || 0);
  const pull = await api(base, '/api/pull?since=' + since, null, st.code);
  const remote = pull.items || [];
  pulled += remote.length;
  for (const it of remote) {
    const key = it.kind + ':' + it.item_id;
    const known = st.items[key];
    if (known && known.rev >= it.rev) continue;   // عندنا أحدث
    if (it.deleted) { await adapters.remove(it.kind, String(it.item_id)); deleted++; }
    else { await adapters.apply(it.kind, String(it.item_id), JSON.parse(it.payload)); wrote++; }
    st.items[key] = { kind: it.kind, id: String(it.item_id), rev: it.rev, del: it.deleted ? 1 : 0, payload: it.deleted ? '' : it.payload };
  }
  if (Number.isInteger(pull.next_since)) st.seq = pull.next_since;
  save(storage, st);
  pages++;
  if (!pull.has_more) break;
  } while (pages < 50);

  return { pushed: applied, rejected, conflicts: conflicts.length, pulled, wrote, deleted, seq: st.seq, code: st.code };
}

// نسخة لا ترمي استثناء أبدًا — للتطبيق: أي فشل بيرجع {ok:false} والحفظ المحلي مايتأثرش
export async function syncSafe(opts) {
  try { const r = await sync(opts); return { ok: true, ...r }; }
  catch (e) { return { ok: false, error: (e && (e.message || e.name)) || 'error', offline: true }; }
}

export function status(storage) {
  const st = load(storage);
  return { code: st.code, seq: st.seq, items: Object.keys(st.items).length };
}
