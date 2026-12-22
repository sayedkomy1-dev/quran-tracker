'use strict';
/* بيانات المصحف من Cloudflare Pages، والملف المحلي هو مسار الرجوع.
   - لا يغيّر أي شيء إلا طلبات «data/…»: كل مسار آخر يمرّ كما هو.
   - أوفلاين: يقرأ المحلي مباشرة (لا وقت ضائع على الشبكة).
   - أي فشل أو مهلة أو رد غير ناجح من السحابة: يعيد الطلب المحلي كما هو.
   - مفيش شاشة بيضا ولا 404 في أي حالة: أسوأ حالة هي الملف المحلي زي ما كان قبل النقل. */
(function maqraaDataCdn(g) {
  const CDN = {
    'tafsir/': 'https://mushaf-data-tafsir.pages.dev/',
    'audio/': 'https://mushaf-data-audio.pages.dev/',
    '': 'https://mushaf-data.pages.dev/'
  };
  const TIMEOUT = 6000;
  const orig = g.fetch;
  if (typeof orig !== 'function') return;

  function remoteFor(url) {
    const m = String(url || '').match(/(?:^|\/)data\/(.+)$/);
    if (!m) return null;
    const rest = m[1];
    const prefix = rest.indexOf('tafsir/') === 0 ? 'tafsir/' : (rest.indexOf('audio/') === 0 ? 'audio/' : '');
    return CDN[prefix] + rest.slice(prefix.length);
  }

  function timed(p, ms) {
    return new Promise(function (resolve, reject) {
      let done = false;
      const t = g.setTimeout(function () { if (!done) { done = true; reject(new Error('CDN_TIMEOUT')); } }, ms);
      p.then(function (v) { if (!done) { done = true; g.clearTimeout(t); resolve(v); } },
             function (e) { if (!done) { done = true; g.clearTimeout(t); reject(e); } });
    });
  }

  g.fetch = function (input, init) {
    const args = arguments;
    const url = typeof input === 'string' ? input : (input && input.url);
    const remote = url ? remoteFor(url) : null;
    /* أوفلاين أو مسار غير بيانات: زي ما هو */
    if (!remote || g.navigator.onLine === false) return orig.apply(g, args);
    return timed(orig.call(g, remote, init), TIMEOUT).then(function (res) {
      if (res && res.ok) return res;
      return orig.apply(g, args);
    }).catch(function () {
      return orig.apply(g, args);
    });
  };

  g.MaqraaDataCdn = { remoteFor, bases: CDN };
})(globalThis);
