'use strict';
/* بيانات المصحف على Cloudflare Pages مع مسار رجوع محلي:
   - الطلبات على data/… تُقرأ من السحابة أولًا، وأي فشل/مهلة/رد غير ناجح يرجع للملف المحلي.
   - أوفلاين: المحلي مباشرة.
   - أي مسار مش data/ مايتغيّرش خالص.
   - مانيفست المحتوى يسجّل إن مصدر الصفحات والكلمات والتجويد غير موثّق (بلا ادّعاء مصدر). */
const fs = require('fs'), path = require('path'), vm = require('vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('FAIL ' + m); } else console.log('ok   ' + m); };

const src = read('mushaf/data-cdn.js');
const app = read('mushaf/app.html');
const maqraa = read('maqraa.html');
const sw = read('mushaf/sw.js');

ok(app.indexOf('data-cdn.js') > -1, 'الشيم محمّل في mushaf/app.html');
ok(app.indexOf('data-cdn.js') < app.indexOf('app-') || app.indexOf('data-cdn.js') < app.indexOf('<script type="module"'), 'الشيم قبل موديولات التطبيق');
ok(maqraa.indexOf('mushaf/data-cdn.js') > -1, 'الشيم محمّل في maqraa.html');
ok(sw.indexOf('data-cdn.js') > -1, 'الشيم داخل precache لعامل خدمة المصحف');
ok(/mushaf-data-tafsir\.pages\.dev/.test(src) && /mushaf-data-audio\.pages\.dev/.test(src) && /mushaf-data\.pages\.dev/.test(src), 'القواعد الثلاثة للسحابة موجودة');
ok(!/fetch\(|XMLHttpRequest/.test(src.replace(/g\.fetch/g, '')), 'الشيم نفسه لا يفتح أي طلب من عنده');

/* سلوك */
function run(opts = {}) {
  const calls = [];
  const fetchImpl = (u, i) => {
    const url = String(u && u.url || u);
    calls.push(url);
    const fail = (opts.failRemote && /pages\.dev/.test(url)) || (opts.failAll);
    if (fail) return Promise.reject(new Error('net'));
    if (opts.notOkRemote && /pages\.dev/.test(url)) return Promise.resolve({ ok: false, status: 404 });
    return Promise.resolve({ ok: true, url });
  };
  const sb = { console, JSON, String, Object, Promise, Error, RegExp, Array, Number,
    navigator: { onLine: opts.online === false ? false : true },
    setTimeout: (fn, ms) => setTimeout(fn, 0), clearTimeout: (t) => clearTimeout(t),
    fetch: fetchImpl };
  sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(src, sb);
  return { sb, calls };
}

(async () => {
  /* مسار عادي: من السحابة */
  let { sb, calls } = run();
  let r = await sb.fetch('data/pages/001.json');
  ok(r.ok && /mushaf-data\.pages\.dev\/pages\/001\.json$/.test(calls[0]), 'صفحات: تُقرأ من mushaf-data.pages.dev');
  ok(calls.length === 1, 'طلب واحد لما السحابة ردت');

  ({ sb, calls } = run());
  await sb.fetch('data/tafsir/mukhtasar/012.json');
  ok(/mushaf-data-tafsir\.pages\.dev\/mukhtasar\/012\.json$/.test(calls[0]), 'تفسير: من مشروع التفسير');
  ({ sb, calls } = run());
  await sb.fetch('data/audio/words/x.json');
  ok(/mushaf-data-audio\.pages\.dev\/words\/x\.json$/.test(calls[0]), 'الصوت: من مشروع الصوت');

  /* فشل الشبكة: يرجع للمحلي */
  ({ sb, calls } = run({ failRemote: true }));
  r = await sb.fetch('data/pages/001.json');
  ok(r.ok && calls[0].includes('pages.dev') && calls[1] === 'data/pages/001.json', 'فشل السحابة → الملف المحلي');

  /* رد 404 من السحابة: يرجع للمحلي كذلك */
  ({ sb, calls } = run({ notOkRemote: true }));
  r = await sb.fetch('data/pages/001.json');
  ok(r.ok && calls[calls.length - 1] === 'data/pages/001.json', 'رد غير ناجح من السحابة → المحلي');

  /* أوفلاين: المحلي مباشرة، بلا أي طلب سحابة */
  ({ sb, calls } = run({ online: false }));
  await sb.fetch('data/pages/001.json');
  ok(calls.length === 1 && calls[0] === 'data/pages/001.json', 'أوفلاين: المحلي مباشرة');

  /* أي مسار غير data/ مايتغيّرش */
  ({ sb, calls } = run());
  await sb.fetch('https://api.quran.com/api/v4/verses?x=1');
  ok(calls.length === 1 && calls[0].startsWith('https://api.quran.com'), 'المسارات الأخرى لا تُلمس');

  /* المانيفست: مصدر غير موثّق مسجّل بلا ادّعاء */
  const man = JSON.parse(read('mushaf/data/content-manifest.json'));
  ['mushaf.pages', 'mushaf.words', 'mushaf.tajweed'].forEach(k => {
    const l = man.layers[k];
    ok(!!l, 'طبقة ' + k + ' موجودة في المانيفست');
    ok(l && l.status === 'undocumented-source', 'طبقة ' + k + ': الحالة undocumented-source');
    ok(l && !l.source.name && !l.source.url && !l.licence, 'طبقة ' + k + ': بلا مصدر أو ترخيص مزعوم');
    ok(l && /غير موثّق/.test(String(l.source.note)), 'طبقة ' + k + ': ملاحظة صريحة أن المصدر غير موثّق');
  });
  ok(man.layers['search.words'] && man.layers['search.words'].licence && man.layers['search.words'].licence.name, 'طبقات المصادر الموثّقة (Tanzil) ما اتلمستش');

  if (fails) { console.error('data cdn: ' + fails + ' FAIL'); process.exit(1); }
  console.log('PASS data cdn: السحابة أولًا، المحلي مسار رجوع، والمانيفست صادق');
})();
