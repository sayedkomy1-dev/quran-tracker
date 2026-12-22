'use strict';
/* مزامنة المصحف (sync2): تقسيم الإعدادات لعناصر مستقلة، ومفتاح العلامة آية مش صفحة. بدون شبكة. */
const path = require('path');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('FAIL ' + m); } else console.log('ok   ' + m); };

(async () => {
  const mod = await import(path.join(__dirname, '..', 'mushaf', 'src', 'sync2', 'settings.js'));
  const { splitSettings, mergeSettings, settingsItemId, bookmarkKey, bookmarkItem } = mod;

  // 1) الإعدادات بتتقسم عناصر مستقلة بمفاتيح ثابتة
  const s = { page: 12, zoom: 1.2, palette: 'sepia', tafsir: 'mukhtasar', repeat: 3 };
  const items = splitSettings(s);
  ok(items.length === 5, 'خمسة إعدادات = خمسة عناصر');
  ok(items.map((i) => i.id).join(',') === 'settings.page,settings.palette,settings.repeat,settings.tafsir,settings.zoom', 'المفاتيح ثابتة ومرتبة');
  ok(settingsItemId('zoom') === 'settings.zoom', 'صيغة المعرّف settings.<key>');

  // 2) تغيير إعداد واحد ما بيغيّرش العناصر التانية (يعني مفيش خانقة على الباقي)
  const before = new Map(splitSettings(s).map((i) => [i.id, JSON.stringify(i.payload)]));
  const after = new Map(splitSettings({ ...s, zoom: 1.5 }).map((i) => [i.id, JSON.stringify(i.payload)]));
  const changed = [...after.keys()].filter((k) => before.get(k) !== after.get(k));
  ok(changed.length === 1 && changed[0] === 'settings.zoom', 'تغيير zoom بس بيغيّر عنصر settings.zoom لوحده');

  // 3) الدمج بيرجّع نفس الشكل
  const merged = mergeSettings({}, splitSettings(s));
  const canon = (o) => JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]));
  ok(canon(merged) === canon(s), 'الدمج بيرجّع الإعدادات زي ما هي');
  ok(mergeSettings({ keep: 1 }, [{ id: 'other.x', payload: 2 }]).keep === 1, 'العناصر اللي مش settings مش بتلمس الإعدادات');

  // 4) العلامات بمفتاح آية
  ok(bookmarkKey({ key: '2:255', page: 42 }) === '2:255', 'مفتاح الآية مقبول');
  ok(bookmarkKey({ page: 42 }) === null, 'علامة بالصفحة بس مرفوضة كمعرّف');
  ok(bookmarkKey({ key: 'abc' }) === null, 'مفتاح مش آية مرفوض');
  const bi = bookmarkItem({ key: '18:10', page: 296, name: 'الكهف' });
  ok(bi.id === '18:10' && bi.payload.page === 296 && bi.payload.name === 'الكهف', 'العنصر بيحمل الصفحة كبيانات عرض');

  console.log(fails ? `\n${fails} فشل` : '\nكل اختبارات sync2 نجحت');
  process.exit(fails ? 1 : 0);
})();
