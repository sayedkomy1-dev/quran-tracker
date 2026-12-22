// محوّلات المصحف لمزامنة sync2 — برّه التطبيق، بتقرا وتكتب في تخزينه الحقيقي
// - mushaf-settings-v1 (localStorage): الصفحة + العلامات + الورد + الختمة
// - mushaf-app / hifz (IndexedDB): المحفوظ، مفتاحه سورة:آية أصلاً
// - الإعدادات الجمالية (الخط/الثيم/القارئ/التكرار/التفسير) مقصودة إنها ما تتزامنش

export const SETTINGS_KEY = 'mushaf-settings-v1';
export const HIFZ_DB = 'mushaf-app';
export const HIFZ_STORE = 'hifz';

export function readSettings(storage) {
  try {
    const raw = storage.getItem(SETTINGS_KEY);
    const d = raw ? JSON.parse(raw) : null;
    return d && typeof d === 'object' ? d : {};
  } catch { return {}; }
}

export function writeSettings(storage, obj) {
  storage.setItem(SETTINGS_KEY, JSON.stringify(obj));
}

// خريطة الآية↔الصفحة (kfgqpc): surahs[s-1][a-1] = page
export function pageOfAyah(map, s, a) {
  const arr = map && map.surahs && map.surahs[s - 1];
  if (!arr || !arr.length) return null;
  const p = arr[a - 1];
  return Number.isInteger(p) ? p : null;
}

// آخر آية في صفحة معيّنة — المرساة لترحيل العلامات القديمة
export function lastAyahOfPage(map, page) {
  if (!map || !Array.isArray(map.surahs)) return null;
  for (let s = 1; s <= map.surahs.length; s++) {
    const arr = map.surahs[s - 1];
    if (!arr) continue;
    for (let a = arr.length; a >= 1; a--) {
      if (arr[a - 1] === page) return s + ':' + a;
      if (arr[a - 1] < page) break;
    }
  }
  return null;
}

export function parseKey(key) {
  const m = /^(\d{1,3}):(\d{1,3})$/.exec(String(key || ''));
  if (!m) return null;
  const s = Number(m[1]), a = Number(m[2]);
  return s >= 1 && s <= 114 && a >= 1 ? { s, a } : null;
}

// علامة قديمة {page,time} → مفتاح سورة:آية (آخر آية في الصفحة)
export function bookmarkKey(bm, map) {
  if (!bm) return null;
  if (bm.key && parseKey(bm.key)) return bm.key;
  if (bm.surah && bm.ayah) return bm.surah + ':' + bm.ayah;
  if (Number.isInteger(bm.page)) {
    const key = lastAyahOfPage(map, bm.page);
    if (key) return key;
  }
  return null;
}

function todayKey(now) {
  const d = new Date(now);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + mm + '-' + dd;
}

// محوّل IndexedDB صغير (open/put/delete/getAll) — بيفشل بهدوء
export function makeIdb(dbName = HIFZ_DB, storeName = HIFZ_STORE, factory = globalThis.indexedDB) {
  let dbp = null;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      const rq = factory.open(dbName, 1);
      rq.onupgradeneeded = () => {
        const db = rq.result;
        if (!db.objectStoreNames.contains(storeName)) db.createObjectStore(storeName, { keyPath: 'id' });
      };
      rq.onsuccess = () => resolve(rq.result);
      rq.onerror = () => reject(rq.error || new Error('idb_open'));
    }).catch(() => null);
    return dbp;
  }
  const tx = async (mode, fn) => {
    const db = await open();
    if (!db) return null;
    return new Promise((resolve) => {
      let t;
      try { t = db.transaction(storeName, mode); } catch { resolve(null); return; }
      const st = t.objectStore(storeName);
      let out = null;
      try { out = fn(st); } catch { resolve(null); return; }
      t.oncomplete = () => resolve(out && out.result !== undefined ? out.result : null);
      t.onerror = () => resolve(null);
      t.onabort = () => resolve(null);
    });
  };
  return {
    all: () => tx('readonly', (st) => st.getAll()),
    put: (rec) => tx('readwrite', (st) => st.put(rec)),
    del: (id) => tx('readwrite', (st) => st.delete(id))
  };
}


// قفل بسيط: أي تعديل على البلوب بيدخل طابور واحد، وجوّه القفل بنقرا من جديد
const locks = new WeakMap();
export function withSettingsLock(storage, fn) {
  const prev = locks.get(storage) || Promise.resolve();
  const next = prev.then(fn, fn);
  locks.set(storage, next.then(() => {}, () => {}));
  return next;
}

// persist(): بنطلبه مرة واحدة بعد أول حفظ ناجح
export async function ensurePersisted(env = globalThis.navigator) {
  try {
    const st = env && env.storage;
    if (!st || typeof st.persist !== 'function') return { supported: false };
    const already = typeof st.persisted === 'function' ? await st.persisted() : false;
    if (already) return { supported: true, persisted: true, requested: false };
    const ok = await st.persist();
    return { supported: true, persisted: !!ok, requested: true };
  } catch { return { supported: false }; }
}


// حماية من الفقد الصامت: لو شفنا علامات قبل كده والبلوب رجع فاضي منها،
// أي كتابة مش من العلامات نفسها بتتوقف وبتتسجل في warnings
const seenBookmarks = new WeakMap();
export const warnings = [];
function noteBookmarks(storage, n) { seenBookmarks.set(storage, n); }
function guardTrip(storage, kind, freshCount, now) {
  const prev = seenBookmarks.get(storage) || 0;
  if (kind === 'b') return false;
  if (prev > 0 && freshCount === 0) {
    warnings.push({ at: now(), kind, reason: 'bookmarks_disappeared', prev });
    if (warnings.length > 50) warnings.shift();
    return true;
  }
  return false;
}
export function takeWarnings() { const w = warnings.slice(); warnings.length = 0; return w; }

// تصدير/استيراد بيانات المصحف كملف JSON
export async function exportData({ storage, idb, now = () => Date.now() }) {
  const st = readSettings(storage);
  const hifz = idb ? ((await idb.all()) || []) : [];
  return {
    format: 'mushaf-data',
    v: 1,
    at: new Date(now()).toISOString(),
    settings: {
      page: Number.isInteger(st.page) ? st.page : null,
      bookmarks: Array.isArray(st.bookmarks) ? st.bookmarks : [],
      wird: st.wird || null,
      wirdDays: st.wirdDays || {},
      khatmaRead: typeof st.khatmaRead === 'string' ? st.khatmaRead : ''
    },
    hifz: hifz.map((r) => ({ id: r.id, from: r.from, to: r.to, added: r.added, reviews: r.reviews || [] }))
  };
}

export async function importData(data, { storage, idb, map, now = () => Date.now() }) {
  if (!data || data.format !== 'mushaf-data' || !data.settings) throw new Error('bad_export');
  const out = { bookmarks: 0, hifz: 0, wirdDays: 0, page: false, khatma: false };
  await withSettingsLock(storage, async () => {
    const st = readSettings(storage);
    const src = data.settings;
    if (Number.isInteger(src.page) && src.page >= 1 && src.page <= 604) { st.page = src.page; out.page = true; }
    const list = Array.isArray(st.bookmarks) ? st.bookmarks : [];
    for (const bm of Array.isArray(src.bookmarks) ? src.bookmarks : []) {
      const key = bookmarkKey(bm, map);
      if (!key) continue;
      if (list.some((x) => bookmarkKey(x, map) === key)) continue;
      const page = Number.isInteger(bm.page) ? bm.page : pageOfAyah(map, parseKey(key).s, parseKey(key).a);
      if (!Number.isInteger(page)) continue;
      list.push({ page, time: bm.time || now(), key });
      out.bookmarks++;
    }
    st.bookmarks = list;
    const days = st.wirdDays && typeof st.wirdDays === 'object' ? st.wirdDays : {};
    for (const [day, pages] of Object.entries(src.wirdDays || {})) {
      if (!Array.isArray(pages)) continue;
      const merged = new Set([...(days[day] || []), ...pages.filter((n) => Number.isInteger(n))]);
      days[day] = [...merged].sort((a, b) => a - b);
      out.wirdDays++;
    }
    st.wirdDays = days;
    if (typeof src.khatmaRead === 'string' && src.khatmaRead.length) {
      const a = st.khatmaRead || '', b = src.khatmaRead;
      const len = Math.max(a.length, b.length);
      let res = '';
      for (let i = 0; i < len; i++) res += (a[i] === '1' || b[i] === '1') ? '1' : '0';
      st.khatmaRead = res; out.khatma = true;
    }
    writeSettings(storage, st);
  });
  if (idb && Array.isArray(data.hifz)) {
    for (const r of data.hifz) {
      if (!r || !r.id) continue;
      const existing = ((await idb.all()) || []).some((x) => x.id === r.id);
      if (existing) continue;
      await idb.put({ id: r.id, from: r.from, to: r.to, added: r.added, reviews: r.reviews || [] });
      out.hifz++;
    }
  }
  return out;
}

// المحوّلات اللي sync2 بيتكلم معاها: list / apply / remove
export function createAdapters({ storage, idb, map, now = () => Date.now() }) {
  return {
    async list() {
      const st = readSettings(storage);
      const out = { p: [], b: [], w: [], k: [], h: [] };

      if (Number.isInteger(st.page) && st.page >= 1) {
        out.p.push({ id: 'current', payload: { page: st.page } });
      }

      let migrated = false;
      for (const bm of Array.isArray(st.bookmarks) ? st.bookmarks : []) {
        const key = bookmarkKey(bm, map);
        if (!key) continue;                        // علامة مش قادرين نحدد آيتها: ما تتزامنش
        if (!bm.key) { bm.key = key; migrated = true; }   // ترحيل: نثبّت المفتاح عشان الهوية تبقى مستقرة
        const { s, a } = parseKey(key);
        out.b.push({ id: key, payload: { s, a, page: Number.isInteger(bm.page) ? bm.page : pageOfAyah(map, s, a), time: bm.time || null } });
      }
      if (migrated) writeSettings(storage, st);
      noteBookmarks(storage, Array.isArray(st.bookmarks) ? st.bookmarks.length : 0);

      const days = st.wirdDays && typeof st.wirdDays === 'object' ? st.wirdDays : {};
      for (const [day, pages] of Object.entries(days)) {
        if (!Array.isArray(pages) || !pages.length) continue;
        out.w.push({ id: day, payload: { day, pages: [...new Set(pages)].sort((x, y) => x - y) } });
      }
      const today = todayKey(now());
      if (st.wird && Array.isArray(st.wird.pages) && st.wird.pages.length && !days[today]) {
        out.w.push({ id: today, payload: { day: today, pages: [...new Set(st.wird.pages)].sort((x, y) => x - y) } });
      }

      if (typeof st.khatmaRead === 'string' && st.khatmaRead) {
        out.k.push({ id: 'khatma', payload: { bitmap: st.khatmaRead } });
      }

      if (idb) {
        const rows = (await idb.all()) || [];
        for (const r of rows) {
          if (!r || !r.id) continue;
          out.h.push({
            id: r.id,
            payload: { from: r.from || null, to: r.to || null, added: r.added || null, reviews: Array.isArray(r.reviews) ? r.reviews : [] }
          });
        }
      }
      return out;
    },

    async apply(kind, id, payload) {
      if (kind === 'h' && idb) { await idb.put({ id: String(id), from: payload.from, to: payload.to, added: payload.added || todayKey(now()), reviews: payload.reviews || [] }); return; }
      await withSettingsLock(storage, async () => {
      const st = readSettings(storage);
      const freshCount = Array.isArray(st.bookmarks) ? st.bookmarks.length : 0;
      if (guardTrip(storage, kind, freshCount, now)) return;   // فقد علامات: ما بنكتبش
      if (kind === 'p') {
        if (Number.isInteger(payload.page)) { st.page = payload.page; writeSettings(storage, st); }
        return;
      }
      if (kind === 'b') {
        const list = Array.isArray(st.bookmarks) ? st.bookmarks : [];
        const page = Number.isInteger(payload.page) ? payload.page : pageOfAyah(map, payload.s, payload.a);
        const exists = list.some((bm) => bookmarkKey(bm, map) === String(id));
        if (!exists && Number.isInteger(page)) {
          list.push({ page, time: payload.time || now(), key: String(id) });
          st.bookmarks = list;
          writeSettings(storage, st);
        }
        return;
      }
      if (kind === 'w') {
        const day = String(id);
        const pages = Array.isArray(payload.pages) ? payload.pages.filter((n) => Number.isInteger(n)) : [];
        const days = st.wirdDays && typeof st.wirdDays === 'object' ? st.wirdDays : {};
        days[day] = pages;
        st.wirdDays = days;
        if (day === todayKey(now())) st.wird = { day, pages };
        writeSettings(storage, st);
        return;
      }
      if (kind === 'k') {
        if (typeof payload.bitmap === 'string' && payload.bitmap) { st.khatmaRead = payload.bitmap; writeSettings(storage, st); }
        return;
      }
      noteBookmarks(storage, Array.isArray(readSettings(storage).bookmarks) ? readSettings(storage).bookmarks.length : 0);
      });
    },

    async remove(kind, id) {
      if (kind === 'h' && idb) { await idb.del(String(id)); return; }
      await withSettingsLock(storage, async () => {
      const st = readSettings(storage);
      if (kind === 'b') {
        const list = Array.isArray(st.bookmarks) ? st.bookmarks : [];
        const kept = list.filter((bm) => bookmarkKey(bm, map) !== String(id));
        if (kept.length !== list.length) { st.bookmarks = kept; writeSettings(storage, st); }
        return;
      }
      if (kind === 'w') {
        const days = st.wirdDays && typeof st.wirdDays === 'object' ? st.wirdDays : {};
        if (String(id) in days) { delete days[String(id)]; st.wirdDays = days; writeSettings(storage, st); }
        return;
      }
      // p و k عنصر واحد لكل مستخدم: الحذف معناه إرجاع القيمة الفاضية
      if (kind === 'p') { delete st.page; writeSettings(storage, st); return; }
      if (kind === 'k') { delete st.khatmaRead; writeSettings(storage, st); }
      });
    }
  };
}
