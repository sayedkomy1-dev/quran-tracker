// تقسيم إعدادات المصحف لعناصر مستقلة — عشان تغيير إعداد واحد ما يخانقش الأجهزة على الباقي.
// المفاتيح ثابتة: settings.page | settings.zoom | settings.palette | ...

export const SETTINGS_PREFIX = 'settings.';

export const settingsItemId = (key) => SETTINGS_PREFIX + String(key);

export function splitSettings(obj) {
  const src = obj && typeof obj === 'object' ? obj : {};
  return Object.keys(src).sort().map((k) => ({ id: settingsItemId(k), payload: src[k] }));
}

export function mergeSettings(base, items) {
  const out = { ...(base && typeof base === 'object' ? base : {}) };
  for (const it of items || []) {
    if (!it || typeof it.id !== 'string' || !it.id.startsWith(SETTINGS_PREFIX)) continue;
    out[it.id.slice(SETTINGS_PREFIX.length)] = it.payload;
  }
  return out;
}

// معرّف العلامة: مفتاح آية (سورة:آية) — الصفحة بيانات عرض مش معرّف.
export function bookmarkKey(b) {
  const k = b && (b.key || b.ayah || null);
  return typeof k === 'string' && /^\d{1,3}:\d{1,3}$/.test(k) ? k : null;
}

export function bookmarkItem(b) {
  const key = bookmarkKey(b);
  if (!key) return null;                       // علامة قديمة بالصفحة بس: مش هتزامن كعلامة
  return { id: key, payload: { key, page: b.page == null ? null : Number(b.page), name: b.name || '' } };
}
