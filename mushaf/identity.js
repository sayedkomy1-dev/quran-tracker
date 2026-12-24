/* هوية مقرأة الإمام — «مَدار» نهارًا و«سَحَر» ليلًا.
   لا تلمس بيانات ولا وظائف: تُطبّع أسماء مجموعات الألوان على اسمَي الهوية فقط. */
(function () {
  'use strict';
  var NAMES = {
    'أخضر وذهبي': 'مَدار',
    'ألوان الكتاب': 'ورقي',
    'مريح للعين': 'هادئ',
    'ليلي': 'سَحَر'
  };
  function rename() {
    var nodes = document.querySelectorAll('.b-v-more button, .b-v-more label, .b-v-more span, .b-v-more a');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.children.length) continue;
      var t = (el.textContent || '').trim();
      if (NAMES[t]) el.textContent = NAMES[t];
    }
  }
  function boot() {
    rename();
    try {
      var mo = new MutationObserver(function () { rename(); });
      mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    } catch (e) {}
    document.documentElement.setAttribute('data-identity', 'madar');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
