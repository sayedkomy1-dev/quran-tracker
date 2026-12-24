/* مفتاح واحد للوضعين: القشرة (مقرأة الإمام) والتطبيق (مصحف الإمام) يتبدّلان معًا.
   لا تغيّر بيانات: تضبط فقط سمة العرض داخل الإطار عند تبديل الوضع في القشرة. */
(function () {
  'use strict';
  if (!document.documentElement.hasAttribute('data-maqraa')) return;

  var APP_KEY = 'mushaf-settings-v1';

  function isNight() {
    var de = document.documentElement;
    return de.getAttribute('data-portal-theme') === 'dark' || de.getAttribute('data-theme') === 'night';
  }

  function frameDoc() {
    var fr = document.getElementById('mmaFrame');
    if (!fr) return null;
    try { return fr.contentDocument || (fr.contentWindow && fr.contentWindow.document) || null; } catch (e) { return null; }
  }

  function sync() {
    var doc = frameDoc();
    if (!doc || !doc.documentElement) return;
    var night = isNight();
    var want = night ? 'night' : 'shamil';
    if (doc.documentElement.getAttribute('data-palette') !== want) {
      doc.documentElement.setAttribute('data-palette', want);
    }
    try {
      var win = document.getElementById('mmaFrame').contentWindow;
      var s = JSON.parse(win.localStorage.getItem(APP_KEY) || '{}') || {};
      if (s.palette !== want || s.followSystem !== false) {
        s.palette = want;
        s.followSystem = false;
        win.localStorage.setItem(APP_KEY, JSON.stringify(s));
      }
    } catch (e) {}
  }

  function boot() {
    var fr = document.getElementById('mmaFrame');
    if (fr) fr.addEventListener('load', function () { setTimeout(sync, 60); });
    try {
      new MutationObserver(sync).observe(document.documentElement, {
        attributes: true, attributeFilter: ['data-portal-theme', 'data-theme']
      });
    } catch (e) {}
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      if (t.closest('#gcOptNight,#guestThemeToggle,#mqrTreasuresTheme')) setTimeout(sync, 120);
    }, true);
    setTimeout(sync, 400);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
