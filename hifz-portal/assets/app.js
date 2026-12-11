/* ==========================================================================
   حفظي — تطبيق الحفظ والمراجعة
   كل حاجة محفوظة على الجهاز (localStorage). مفيش حساب مطلوب.
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- الهوية: الاسم والوصف في مكان واحد ---------- */
  var BRAND = {
    name: 'حفظي',              // ← الاسم النهائي يتغيّر هنا وبس
    tagline: 'حفظك على راحتك',
    monogram: 'ح'
  };

  var KEY = 'hifz.portal.v1';        // لا يتغيّر مع تغيير الاسم
  var AUDIO_BASE = 'https://everyayah.com/data/';

  /* ---------- أيقونات ---------- */
  var P = {
    home: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1Z"/>',
    play: '<path d="M8 5.2v13.6L19 12Z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="7" y="5" width="3.6" height="14" rx="1.3" fill="currentColor" stroke="none"/><rect x="13.4" y="5" width="3.6" height="14" rx="1.3" fill="currentColor" stroke="none"/>',
    book: '<path d="M5 4.5h5.5A3 3 0 0 1 13.5 7.5V20a2.5 2.5 0 0 0-2.5-2.5H5Z"/><path d="M19 4.5h-2.5A3 3 0 0 0 13.5 7.5V20a2.5 2.5 0 0 1 2.5-2.5H19Z"/>',
    chart: '<path d="M5 19V9M12 19V5M19 19v-6"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3.5v2M12 18.5v2M4.6 7.8l1.7 1M17.7 15.2l1.7 1M4.6 16.2l1.7-1M17.7 8.8l1.7-1"/>',
    head: '<path d="M4 14.5v-2.2a8 8 0 0 1 16 0v2.2"/><rect x="2.5" y="13.6" width="4.4" height="7" rx="2.1"/><rect x="17.1" y="13.6" width="4.4" height="7" rx="2.1"/>',
    mic: '<path d="M12 3.2a3 3 0 0 1 3 3v5.6a3 3 0 0 1-6 0V6.2a3 3 0 0 1 3-3Z"/><path d="M6 11.2a6 6 0 0 0 12 0"/><path d="M12 17.4v3.4"/>',
    repeat: '<path d="M17 3.5l3 3-3 3"/><path d="M4.5 11V9.5a3 3 0 0 1 3-3H20"/><path d="M7 20.5l-3-3 3-3"/><path d="M19.5 13v1.5a3 3 0 0 1-3 3H4"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
    mark: '<path d="M6.5 3.5h11v17.5l-5.5-4.2L6.5 21Z"/>',
    check: '<path d="M4.5 12.5 9.8 18 19.5 6.8"/>',
    flame: '<path d="M12 3c4 4.6 6 7.3 6 10.1a6 6 0 0 1-12 0C6 10.3 8 7.6 12 3Z"/>',
    lock: '<rect x="4.6" y="10" width="14.8" height="10.4" rx="2.6"/><path d="M8.2 10V7.6a3.8 3.8 0 0 1 7.6 0V10"/>',
    download: '<path d="M12 3.5v11"/><path d="M7.2 10.4 12 15.2l4.8-4.8"/><path d="M4.5 20h15"/>',
    back: '<path d="M14 6l6 6-6 6"/><path d="M20 12H5"/>',
    close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    replay: '<path d="M4.2 12a7.8 7.8 0 1 0 2.4-5.6"/><path d="M4 4.2v5h5"/>',
    plus: '<path d="M12 5.5v13M5.5 12h13"/>',
    minus: '<path d="M5.5 12h13"/>',
    star: '<path d="M12 3.6l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8Z"/>',
    chev: '<path d="M9 5.5 15.5 12 9 18.5"/>',
    moon: '<path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2.4M12 18.8v2.4M3.6 12h2.4M18 12h2.4M6 6l1.7 1.7M16.3 16.3 18 18M6 18l1.7-1.7M16.3 7.7 18 6"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>',
    trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>',
    user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.2"/>'
  };
  function ic(n, size, sw) {
    return '<svg width="' + (size || 22) + '" height="' + (size || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="' + (sw || 2) + '" stroke-linecap="round" stroke-linejoin="round">' + P[n] + '</svg>';
  }

  /* ---------- أدوات ---------- */
  var AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  function ar(n) {
    return String(n).replace(/\d/g, function (d) { return AR_DIGITS[+d]; });
  }
  function pct(a, b) { return b ? Math.round((a / b) * 100) : 0; }
  function ayahWord(n) {
    n = +n;
    if (n === 1) return 'آية واحدة';
    if (n === 2) return 'آيتين';
    if (n >= 3 && n <= 10) return n + ' آيات';
    return n + ' آية';
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function todayISO(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function daysBetween(a, b) { return Math.round((new Date(b) - new Date(a)) / 86400000); }

  /* ---------- الحالة ---------- */
  function defaults() {
    return {
      settings: { reciter: 'husary', speed: 1, repeats: 3, pause: 3, theme: 'light', hideText: false },
      bookmarks: [], sessions: [], done: {}, streak: { days: [], last: null },
      last: null, createdAt: new Date().toISOString()
    };
  }
  var S;
  try { S = JSON.parse(localStorage.getItem(KEY) || 'null') || defaults(); } catch (e) { S = defaults(); }
  if (!S.settings) S = defaults();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('مش قادر أحفظ على الجهاز — المساحة ممكن تكون مليانة'); } }

  var QURAN = null, RECITERS = null, BYN = {};

  /* ---------- تحميل البيانات ---------- */
  /* نص المصحف: من الملف المحلي لو موجود، وإلا من الـ API (لو الملف مش متضمّن في النسخة) */
  function fetchQuran() {
    return fetch('assets/data/quran.json').then(function (r) {
      if (!r.ok) throw new Error('no local bundle');
      return r.json();
    }).then(function (j) { return j.surahs; })
    .catch(function () {
      return fetch('https://api.alquran.cloud/v1/quran/quran-uthmani')
        .then(function (r) { return r.json(); })
        .then(function (j) {
          return j.data.surahs.map(function (s) {
            return { n: s.number, name: s.name, type: s.revelationType,
                     ayahs: s.ayahs.map(function (a) { return a.text; }) };
          });
        });
    });
  }

  function boot() {
    Promise.all([
      fetchQuran(),
      fetch('assets/data/reciters.json').then(function (r) { return r.json(); })
    ]).then(function (res) {
      QURAN = res[0];
      RECITERS = res[1];
      RECITERS.forEach(function (r) { BYN[r.id] = r; });
      applyTheme();
      render();
    }).catch(function (e) {
      $('#view').innerHTML = '<div class="loading">تعذّر تحميل بيانات المصحف.<br><small>' + esc(e.message) + '</small></div>';
    });
  }

  function surah(n) { return QURAN[n - 1]; }
  function reciter(id) { return BYN[id] || RECITERS[1] || RECITERS[0]; }
  function ayahText(s, a) { var su = surah(s); return su && su.ayahs[a - 1] ? su.ayahs[a - 1] : ''; }
  function audioURL(s, a) {
    var r = reciter(S.settings.reciter);
    return AUDIO_BASE + r.folder + '/' + String(s).padStart(3, '0') + String(a).padStart(3, '0') + '.mp3';
  }

  /* ---------- الثيم ---------- */
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', S.settings.theme === 'dark' ? 'dark' : 'light');
  }

  /* ---------- توست ---------- */
  var toastT;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.hidden = true; }, 2400);
  }

  /* ---------- شيت ---------- */
  function sheet(html) {
    $('#sheet-body').innerHTML = html;
    $('#sheet').hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeSheet() {
    $('#sheet').hidden = true;
    $('#sheet-body').innerHTML = '';
    document.body.style.overflow = '';
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-close-sheet]')) closeSheet();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });

  /* ---------- الراوتر ---------- */
  var route = { name: 'home', params: {} };
  function go(hash) { location.hash = hash; }
  function parseHash() {
    var h = (location.hash || '#/home').replace(/^#\/?/, '');
    var parts = h.split('?');
    var seg = parts[0].split('/');
    var q = {};
    (parts[1] || '').split('&').forEach(function (kv) {
      if (!kv) return; var p = kv.split('='); q[p[0]] = decodeURIComponent(p[1] || '');
    });
    route = { name: seg[0] || 'home', params: q, seg: seg };
  }
  window.addEventListener('hashchange', function () { parseHash(); render(); });

  /* ---------- شريط التبويبات ---------- */
  var TABS = [
    { id: 'home', label: 'الرئيسية', icon: 'home' },
    { id: 'setup', label: 'حلقة', icon: 'play' },
    { id: 'library', label: 'مكتبتي', icon: 'book' },
    { id: 'progress', label: 'تقدّمي', icon: 'chart' },
    { id: 'settings', label: 'إعدادات', icon: 'gear' }
  ];
  function renderTabs(active) {
    var bar = $('#tabbar');
    if (!active) { bar.hidden = true; return; }
    bar.hidden = false;
    bar.innerHTML = TABS.map(function (t) {
      return '<button data-tab="' + t.id + '" class="' + (t.id === active ? 'on' : '') + '" aria-current="' + (t.id === active ? 'page' : 'false') + '">' +
        ic(t.icon, 22) + '<span>' + t.label + '</span></button>';
    }).join('');
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tab]');
    if (b) go('#/' + b.dataset.tab);
  });

  /* ---------- الحفظ والتقدّم ---------- */
  function markDone(s, a) {
    var k = String(s);
    if (!S.done[k]) S.done[k] = [];
    if (S.done[k].indexOf(a) < 0) S.done[k].push(a);
  }
  function isDone(s, a) { return (S.done[String(s)] || []).indexOf(a) >= 0; }
  function doneCount(s) { return (S.done[String(s)] || []).length; }
  function touchStreak() {
    var t = todayISO();
    if (S.streak.last === t) return;
    var days = S.streak.days || [];
    if (days.indexOf(t) < 0) days.push(t);
    days.sort();
    S.streak.days = days.slice(-90);
    S.streak.last = t;
  }
  function streakLen() {
    var days = (S.streak.days || []).slice().sort();
    if (!days.length) return 0;
    var n = 1, cur = days[days.length - 1];
    if (daysBetween(cur, todayISO()) > 1) return 0;
    for (var i = days.length - 2; i >= 0; i--) {
      if (daysBetween(days[i], cur) === 1) { n++; cur = days[i]; } else break;
    }
    return n;
  }
  function totalDone() {
    return Object.keys(S.done).reduce(function (sum, k) { return sum + S.done[k].length; }, 0);
  }
  function totalMinutes() {
    return Math.round(S.sessions.reduce(function (s, x) { return s + (x.seconds || 0); }, 0) / 60);
  }
  function badges() {
    var b = [];
    if (S.sessions.length >= 1) b.push({ icon: 'star', t: 'أول حلقة', d: 'بدأت رحلتك' });
    if (totalDone() >= 10) b.push({ icon: 'check', t: '١٠ آيات', d: 'عشرة آيات محفوظة' });
    if (streakLen() >= 3) b.push({ icon: 'flame', t: '٣ أيام', d: 'ثلاثة أيام متواصلة' });
    if (totalDone() >= 50) b.push({ icon: 'star', t: '٥٠ آية', d: 'نص الطريق لمئة' });
    if (S.sessions.length >= 10) b.push({ icon: 'star', t: '١٠ حلقات', d: 'عشر حلقات كاملة' });
    return b;
  }

  /* ---------- حلقة النهاردة ---------- */
  var DAILY = [
    { s: 55, from: 1, to: 4 }, { s: 67, from: 1, to: 4 }, { s: 36, from: 1, to: 5 },
    { s: 2, from: 1, to: 5 }, { s: 112, from: 1, to: 4 }, { s: 18, from: 1, to: 5 },
    { s: 78, from: 1, to: 6 }, { s: 3, from: 1, to: 4 }, { s: 20, from: 1, to: 5 },
    { s: 9, from: 1, to: 4 }, { s: 59, from: 22, to: 24 }, { s: 2, from: 255, to: 257 }
  ];
  function dailyPlan() {
    var d = new Date();
    var seed = Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);
    var p = DAILY[seed % DAILY.length];
    var su = surah(p.s);
    if (su) p.to = Math.min(p.to, su.ayahs.length);
    return p;
  }

  window.HIFZ = {
    BRAND: BRAND, S: S, ar: ar, pct: pct, ayahWord: ayahWord, todayISO: todayISO, streakLen: streakLen, totalDone: totalDone
  };
  window.HIFZ.save = save;
  window.HIFZ.state = function () { return S; };

  /* نقطة البداية */
  document.addEventListener('DOMContentLoaded', function () {
    parseHash();
    boot();
  });
  if (document.readyState !== 'loading') { parseHash(); boot(); }

  /* ---------- الرسم ---------- */
  function render() {
    if (!QURAN) { $('#view').innerHTML = '<div class="loading"><div class="skel" style="width:120px"></div>بنحمّل المصحف…</div>'; return; }
    var v = $('#view');
    var r = route.name;
    var V = window.HIFZ.views || {};
    var fn = V[r] || V.home;
    v.innerHTML = fn ? fn(route.params) : '';
    var withTabs = ['home', 'library', 'progress', 'settings', 'setup'].indexOf(r) >= 0;
    v.className = 'view' + (withTabs ? '' : ' no-tabs');
    renderTabs(withTabs ? r : null);
    if (window.HIFZ.afterRender) window.HIFZ.afterRender(r);
  }

  /* ما تحتاجه الواجهات */
  Object.assign(window.HIFZ, {
    ic: ic, el: el, esc: esc, go: go, toast: toast, sheet: sheet, closeSheet: closeSheet,
    route: function () { return route; }, render: render, save: save,
    surah: surah, reciter: reciter, ayahText: ayahText, audioURL: audioURL, applyTheme: applyTheme,
    markDone: markDone, isDone: isDone, doneCount: doneCount, touchStreak: touchStreak,
    totalMinutes: totalMinutes, badges: badges, dailyPlan: dailyPlan,
    reciters: function () { return RECITERS; }, quran: function () { return QURAN; },
    streakLen: streakLen, totalDone: totalDone
  });
})();

/* ==========================================================================
   الواجهات: الرئيسية + حلقة جديدة
   ========================================================================== */
(function () {
  'use strict';
  var H = window.HIFZ, V = (H.views = H.views || {});
  var ic = H.ic, ar = H.ar, esc = H.esc;

  function topbar(right) {
    var S = H.state();
    return '<div class="top"><div class="logo">' + esc(H.BRAND.monogram) + '</div>' +
      '<div class="brand"><b>' + esc(H.BRAND.name) + '</b><small>' + esc(H.BRAND.tagline) + '</small></div>' +
      (right || '') +
      '<button class="icon-btn" data-act="toggle-theme" aria-label="تبديل الوضع">' +
      (S.settings.theme === 'dark' ? ic('sun', 20) : ic('moon', 20)) + '</button></div>';
  }
  H.topbar = topbar;

  V.home = function () {
    var S = H.state();
    var plan = H.dailyPlan();
    var su = H.surah(plan.s);
    var total = plan.to - plan.from + 1;
    var doneInRange = 0;
    for (var a = plan.from; a <= plan.to; a++) if (H.isDone(plan.s, a)) doneInRange++;
    var p = H.pct(doneInRange, total);
    var streak = H.streakLen();

    var html = topbar('<button class="icon-btn" data-act="account" aria-label="حسابي">' + ic('user', 20) + '</button>');
    html += '<div class="pad"><h1>أهلاً بيك</h1><p class="sub">' +
      (streak > 0 ? 'أنت على ' + ar(streak) + ' يوم متواصل. كمّل النهاردة كمان.' : 'حلقة النهاردة جاهزة، ومحتاجة دقايق بس.') +
      '</p></div>';

    html += '<div class="hero">' +
      '<div class="kicker">حلقة النهاردة</div>' +
      '<h2>' + H.ayahWord(total) + ' من سورة ' + esc(su.name) + '</h2>' +
      '<p>من الآية ' + ar(plan.from) + ' لـ ' + ar(plan.to) + ' · بصوت ' + esc(H.reciter(S.settings.reciter).name.replace('الشيخ ', '')) + '</p>' +
      '<div class="cta"><button class="btn-white" data-act="start-daily">' + ic('play', 17) + ' ابدأ الحلقة</button>' +
      '<span class="ghost">≈ ' + ar(Math.max(2, Math.round(total * 1.5))) + ' دقايق</span></div>' +
      '<div class="bar"><i style="width:' + p + '%"></i></div>' +
      '<div class="meta"><span>خلصت ' + ar(doneInRange) + ' من ' + ar(total) + '</span><span>' + ar(p) + '٪</span></div>' +
      '</div>';

    if (S.last) {
      html += '<div class="cont card" data-act="resume"><div class="play">' + ic('play', 18) + '</div>' +
        '<div><b>كمّل من آخر موضع</b><span>سورة ' + esc(H.surah(S.last.s).name) + ' · الآية ' + ar(S.last.a) + '</span></div>' +
        '<div class="go">افتح</div></div>';
    }

    html += '<h3 class="sec">إزاي تحب تذاكر؟</h3><div class="grid">' +
      tile('t1', 'head', 'استماع', 'اسمع المقطع بهدوء وردّده مع القارئ.', 'listen') +
      tile('t2', 'mic', 'تلقين', 'آية آية، وبعدها مهلة تردّد فيها.', 'talqeen') +
      tile('t3', 'repeat', 'تثبيت', 'تكرار مركّز لحد ما الآية تثبت.', 'repeat') +
      tile('t4', 'eye', 'اختبار ذاتي', 'تخفي النص وتختبر نفسك بنفسك.', 'test') +
      '</div>';

    var bms = (S.bookmarks || []).slice(-6).reverse();
    html += '<h3 class="sec">محفوظاتي <small>على الجهاز ده</small></h3>';
    if (bms.length) {
      html += '<div class="chips">' + bms.map(function (b) {
        return '<button class="chip" data-act="open-bookmark" data-s="' + b.s + '" data-a="' + b.a + '">' +
          ic('mark', 13) + esc(H.surah(b.s).name) + ' ' + ar(b.a) + '</button>';
      }).join('') + '</div>';
    } else {
      html += '<div class="empty">لسه مفيش علامات. وأنت بتذاكر، اضغط على علامة جنب أي آية وهتلاقيها هنا.</div>';
    }

    html += '<h3 class="sec">حسابك</h3>' +
      '<button class="cont card" data-act="account" style="width:calc(100% - 40px)">' +
      '<div class="play">' + ic('user', 18) + '</div>' +
      '<div><b>سجّل حسابك — اختياري</b><span>عشان تلاقي علاماتك على أي جهاز. من غير حساب كل حاجة شغالة عادي.</span></div>' +
      '<div class="go">' + ic('chev', 16) + '</div></button>';

    html += '<div class="note">' + ic('lock', 13) +
      ' سجلك وعلاماتك محفوظين على المتصفح ده بس. بنسألك قبل أي مسح، وتقدر تنزّل نسخة بملف من الإعدادات.</div>';
    return html;
  };

  function tile(cls, icon, title, desc, mode) {
    return '<button class="tile ' + cls + '" data-act="open-setup" data-mode="' + mode + '">' +
      '<div class="em">' + ic(icon, 20) + '</div><b>' + title + '</b><p>' + desc + '</p></button>';
  }

  V.setup = function (q) {
    var S = H.state();
    var plan = H.dailyPlan();
    var s = +(q.s || plan.s), from = +(q.from || plan.from), to = +(q.to || plan.to);
    var su = H.surah(s);
    if (to > su.ayahs.length) to = su.ayahs.length;
    var mode = q.mode || 'talqeen';
    var count = to - from + 1;

    var modes = [['listen', 'استماع'], ['talqeen', 'تلقين'], ['repeat', 'تثبيت'], ['test', 'اختبار']];
    var html = '<div class="sess-top"><button class="back" data-act="back">' + ic('back', 18) + '</button>' +
      '<div class="ttl">حلقة جديدة<small>كل حاجة على جهازك</small></div>' +
      '<div class="pill">بدون حساب</div></div>';
    html += '<div class="pad"><h1>اختار مذاكرتك</h1><p class="sub">اضبط المقطع وطريقة المذاكرة، وابدأ في ثانية.</p></div>';

    html += '<button class="field" data-act="surah-pick"><div><span class="lbl">السورة</span><b>سورة ' + esc(su.name) + '</b></div>' +
      '<div class="ch">تغيير</div></button>';

    html += '<div class="field"><div><span class="lbl">من الآية</span><div class="stepper">' +
      '<button class="num" data-act="range" data-field="from" data-delta="-1">' + ic('minus', 15) + '</button>' +
      '<b>' + ar(from) + '</b>' +
      '<button class="num" data-act="range" data-field="from" data-delta="1">' + ic('plus', 15) + '</button>' +
      '</div></div><div style="margin-inline-start:auto"><span class="lbl">إلى الآية</span><div class="stepper">' +
      '<button class="num" data-act="range" data-field="to" data-delta="-1">' + ic('minus', 15) + '</button>' +
      '<b>' + ar(to) + '</b>' +
      '<button class="num" data-act="range" data-field="to" data-delta="1">' + ic('plus', 15) + '</button>' +
      '</div></div></div>';

    html += '<button class="field" data-act="reciter-pick"><div><span class="lbl">القارئ</span><b>' +
      esc(H.reciter(S.settings.reciter).name) + '</b></div><div class="ch">تغيير</div></button>';

    html += '<div class="pad" style="margin-top:16px"><span class="lbl" style="font-size:12px;color:var(--mut)">طريقة المذاكرة</span></div>';
    html += '<div class="seg">' + modes.map(function (m) {
      return '<button data-act="mode" data-mode="' + m[0] + '" class="' + (mode === m[0] ? 'on' : '') + '">' + m[1] + '</button>';
    }).join('') + '</div>';

    html += '<div class="preview"><div class="ph"><span>اللي هتذاكره</span><span>' + ar(count) + ' آيات</span></div>' +
      '<p class="ayah" style="font-size:19px;line-height:1.95;margin:6px 0 0;padding:0">' +
      esc(H.ayahText(s, from)) + ' <span class="n">' + ar(from) + '</span>' +
      (count > 1 ? ' ' + esc(H.ayahText(s, from + 1)) + ' <span class="n">' + ar(from + 1) + '</span>' : '') +
      '</p></div>';

    html += '<div class="facts"><div><b>' + ar(Math.max(2, Math.round(count * 1.5))) + '</b><span>دقايق متوقعة</span></div>' +
      '<div><b>' + ar(S.settings.repeats) + '</b><span>تكرارات</span></div>' +
      '<div><b>' + ar(count) + '</b><span>آيات</span></div></div>';

    html += '<button class="bigcta" data-act="start" data-s="' + s + '" data-from="' + from + '" data-to="' + to + '" data-mode="' + mode + '">' +
      ic('play', 17) + ' يلا نبدأ</button>';
    html += '<div class="hint">' + ic('lock', 12) + ' مفيش تسجيل ولا حساب — المقطع بيتحفظ على جهازك.</div>';
    return html;
  };
})();

/* ==========================================================================
   الجلسة: مشغّل الصوت + شاشة المذاكرة
   ========================================================================== */
(function () {
  'use strict';
  var H = window.HIFZ, V = (H.views = H.views || {});
  var ic = H.ic, ar = H.ar, esc = H.esc;

  var SS = null;             // حالة الجلسة الحالية
  var audio = null;
  var pauseTimer = null;
  var finished = false;

  function audioEl() { if (!audio) audio = document.getElementById('audio'); return audio; }

  V.session = function (q) {
    var s = +(q.s || 55), from = +(q.from || 1), to = +(q.to || 1), mode = q.mode || 'talqeen';
    var su = H.surah(s);
    if (to > su.ayahs.length) to = su.ayahs.length;
    SS = { s: s, from: from, to: to, mode: mode, idx: 0, rep: 0, playing: false, startedAt: Date.now(), touches: 0, badgesBefore: H.badges().map(function (x) { return x.t; }) };
    finished = false;
    setTimeout(initSession, 0);

    var ayahs = '';
    for (var a = from; a <= to; a++) {
      ayahs += '<p class="ayah" data-act="sess-ayah" data-i="' + (a - from) + '">' +
        '<span class="t">' + esc(H.ayahText(s, a)) + '</span> <span class="n">' + ar(a) + '</span></p>';
    }

    var label = { listen: 'استماع', talqeen: 'تلقين', repeat: 'تثبيت', test: 'اختبار ذاتي' }[mode] || 'تلقين';
    var html = '<div class="sess-top"><button class="back" data-act="sess-close">' + ic('back', 18) + '</button>' +
      '<div class="ttl">سورة ' + esc(su.name) + '<small>الآيات ' + ar(from) + ' – ' + ar(to) + ' · ' + label + '</small></div>' +
      '<div class="pill">' + ic('lock', 11) + ' على الجهاز</div></div>';

    html += '<div class="progwrap"><div class="row"><span id="sessPos">الآية ' + ar(from) + ' من ' + ar(to) + '</span>' +
      '<span id="sessPct">٠٪</span></div><div class="prog"><i id="sessBar" style="width:0%"></i></div></div>';

    html += '<div class="qcard" id="qcard"><div class="head"><span>سورة ' + esc(su.name) + '</span>' +
      '<span>' + ar(H.state().settings.repeats) + ' مرات · مهلة ' + ar(H.state().settings.pause) + ' ثواني</span></div>' +
      ayahs +
      '<div class="qfoot"><span>' + ic('mic', 13) + ' ' + esc(H.reciter(H.state().settings.reciter).name) + '</span>' +
      '<span id="sessHint">دوس على أي آية تبدأ منها</span></div></div>';

    html += '<div class="dock"><div class="toprow">' +
      '<div class="mini">تكرار <b id="sessRep">١ / ' + ar(H.state().settings.repeats) + '</b></div>' +
      '<div class="mini">سرعة <b id="sessSpeed">' + speedLabel(H.state().settings.speed) + '</b></div>' +
      '<div class="mini">مهلة <b>' + ar(H.state().settings.pause) + ' ث</b></div></div>' +
      '<div class="controls">' +
      '<button class="rnd" data-act="sess-replay" aria-label="أعد الآية">' + ic('replay', 18) + '</button>' +
      '<button class="big" data-act="sess-toggle" aria-label="تشغيل">' + ic('play', 26) + '</button>' +
      '<button class="rnd" data-act="sess-next" aria-label="الآية التالية">' + ic('repeat', 18) + '</button>' +
      '</div>' +
      '<div class="hintline" style="text-align:center;margin-top:12px;font-size:12px;color:var(--mut)">' +
      '<button data-act="sess-bookmark" style="color:var(--brand);font-weight:700">' + ic('mark', 16) + ' علامة على الآية الحالية</button></div>' +
      '</div>';
    return html;
  };

  function speedLabel(v) {
    if (v === 0.75) return '٠٫٧٥×';
    if (v === 0.85) return '٠٫٨٥×';
    if (v === 1) return '١×';
    if (v === 1.15) return '١٫١٥×';
    return '١٫٢٥×';
  }

  function initSession() {
    if (!SS) return;
    var a = audioEl();
    a.pause();
    a.onended = onEnded;
    a.onerror = function () { H.toast('الصوت مش وصل — اتأكد من النت'); setPlaying(false); };
    highlight();
    if (SS.mode === 'test') hideAll();
  }

  function ayahNodes() { return Array.prototype.slice.call(document.querySelectorAll('#qcard .ayah')); }

  function highlight() {
    ayahNodes().forEach(function (n, i) {
      n.classList.toggle('now', i === SS.idx);
      if (SS.mode === 'test' && i !== SS.idx) n.classList.add('hidden');
    });
    var pos = document.getElementById('sessPos');
    if (pos) pos.textContent = 'الآية ' + ar(SS.from + SS.idx) + ' من ' + ar(SS.to);
    var p = H.pct(SS.idx, SS.to - SS.from + 1);
    var bar = document.getElementById('sessBar'); if (bar) bar.style.width = p + '%';
    var pc = document.getElementById('sessPct'); if (pc) pc.textContent = ar(p) + '٪';
    var rep = document.getElementById('sessRep');
    if (rep) rep.textContent = ar(Math.min(SS.rep + 1, H.state().settings.repeats)) + ' / ' + ar(H.state().settings.repeats);
  }

  function hideAll() { ayahNodes().forEach(function (n) { n.classList.add('hidden'); }); }

  function setPlaying(on) {
    SS.playing = on;
    var b = document.querySelector('[data-act="sess-toggle"]');
    if (b) b.innerHTML = ic(on ? 'pause' : 'play', 26);
  }

  function playIndex(i) {
    if (!SS) return;
    clearTimeout(pauseTimer);
    SS.idx = Math.max(0, Math.min(i, SS.to - SS.from));
    SS.rep = 0;
    highlight();
    var a = audioEl();
    a.src = H.audioURL(SS.s, SS.from + SS.idx);
    a.playbackRate = H.state().settings.speed;
    var pr = a.play();
    if (pr && pr.catch) pr.catch(function () { setPlaying(false); });
    setPlaying(true);
    // تحميل الآية اللي بعدها في الخلفية
    if (SS.idx + 1 <= SS.to - SS.from) {
      var pre = new Image(); pre.src = '';
      try { var nx = new Audio(); nx.preload = 'auto'; nx.src = H.audioURL(SS.s, SS.from + SS.idx + 1); } catch (e) { }
    }
  }

  function onEnded() {
    if (!SS) return;
    var st = H.state().settings;
    SS.rep++;
    var target = SS.mode === 'listen' ? 1 : st.repeats;
    if (SS.rep < target) { playIndex(SS.idx); return; }
    // مهلة الترديد في وضع التلقين
    if (SS.mode === 'talqeen' && st.pause > 0) {
      setPlaying(false);
      var hint = document.getElementById('sessHint');
      if (hint) hint.textContent = 'ردّد دلوقتي…';
      pauseTimer = setTimeout(function () {
        if (hint) hint.textContent = 'دوس على أي آية تبدأ منها';
        advance();
      }, st.pause * 1000);
      return;
    }
    advance();
  }

  function advance() {
    if (!SS) return;
    if (SS.idx >= SS.to - SS.from) { finish(); return; }
    playIndex(SS.idx + 1);
  }

  function finish() {
    if (finished) return;
    finished = true;
    var st = H.state();
    var secs = Math.round((Date.now() - SS.startedAt) / 1000);
    for (var a = SS.from; a <= SS.to; a++) H.markDone(SS.s, a);
    H.touchStreak();
    st.sessions.push({ s: SS.s, from: SS.from, to: SS.to, mode: SS.mode, seconds: secs, ts: new Date().toISOString() });
    st.sessions = st.sessions.slice(-200);
    st.last = { s: SS.s, a: SS.to };
    H.save();
    setPlaying(false);
    confetti();
    var count = SS.to - SS.from + 1;
    var mm = Math.floor(secs / 60), ss2 = secs % 60;
    var after = H.badges();
    var earned = after.filter(function (x) { return SS.badgesBefore.indexOf(x.t) < 0; })[0];
    document.getElementById('view').innerHTML =
      '<div class="sess-top"><button class="back" data-act="sess-close">' + ic('close', 18) + '</button>' +
      '<div class="ttl">خلصت الحلقة<small>سورة ' + esc(H.surah(SS.s).name) + ' · ' + ar(SS.from) + '–' + ar(SS.to) + '</small></div></div>' +
      '<div style="min-height:calc(100vh - 270px);display:flex;flex-direction:column;justify-content:center;padding-bottom:16px"><div class="center"><div class="medal">' + ic('star', 54, 1.4) + '</div>' +
      '<h1 style="font-size:26px;margin:22px 0 8px">تسلم إيدك!</h1>' +
      '<p class="sub" style="font-size:14px;max-width:290px">خلصت ' + H.ayahWord(count) + ' من سورة ' + esc(H.surah(SS.s).name) + ' النهاردة.</p>' +
      '<div class="stats" style="display:flex;gap:10px;margin-top:22px;width:100%">' +
      '<div class="stat"><b>' + ar(count) + '</b><span>' + (count === 1 ? 'آية' : count === 2 ? 'آيتين' : count <= 10 ? 'آيات' : 'آية') + '</span></div>' +
      '<div class="stat"><b>' + ar(mm) + ':' + ar(String(ss2).padStart(2, '0')) + '</b><span>دقايق</span></div>' +
      '<div class="stat"><b>' + ar(H.streakLen()) + '</b><span>أيام متواصلة</span></div></div></div></div>' +
      (earned ? '<div class="badge"><div class="b">' + ic('star', 22) + '</div><div><b>شارة: ' + esc(earned.t) + '</b><span>' + esc(earned.d) + '</span></div></div>' : '') +
      '<button class="bigcta" data-act="go-home" style="margin-bottom:20px">حلقة تانية</button>';
    H.renderTabs && H.renderTabs(null);
    document.getElementById('tabbar').hidden = true;
    document.getElementById('view').className = 'view no-tabs';
  }

  function confetti() {
    var c = document.createElement('div');
    c.className = 'conf';
    var colors = ['#FFC24B', '#FF7A59', '#8E5CFF', '#25C08B', '#6C4AE0'];
    for (var i = 0; i < 26; i++) {
      var p = document.createElement('i');
      p.style.background = colors[i % colors.length];
      p.style.left = Math.round(Math.random() * 92) + '%';
      p.style.top = '-12px';
      p.style.animationDelay = (Math.random() * 0.5).toFixed(2) + 's';
      if (i % 3 === 0) p.style.borderRadius = '50%';
      c.appendChild(p);
    }
    document.body.appendChild(c);
    setTimeout(function () { c.remove(); }, 2600);
  }

  /* واجهة التحكم */
  H.sessionCtl = {
    toggle: function () {
      if (!SS) return;
      var a = audioEl();
      if (SS.playing) { a.pause(); setPlaying(false); return; }
      if (a.src && a.currentTime > 0 && a.paused && !finished) {
        a.play(); setPlaying(true); return;
      }
      playIndex(SS.idx);
    },
    next: function () { if (!SS) return; if (SS.idx >= SS.to - SS.from) { finish(); return; } playIndex(SS.idx + 1); },
    prev: function () { if (!SS) return; playIndex(Math.max(0, SS.idx - 1)); },
    replay: function () { if (!SS) return; playIndex(SS.idx); },
    pick: function (i) {
      if (!SS) return;
      if (SS.mode === 'test') {
        var n = ayahNodes()[i];
        if (n) { n.classList.remove('hidden'); }
      }
      playIndex(i);
    },
    current: function () { return SS ? { s: SS.s, a: SS.from + SS.idx } : null; },
    stop: function () { clearTimeout(pauseTimer); if (audio) { audio.pause(); audio.onended = null; } SS = null; }
  };
})();

/* ==========================================================================
   المكتبة + التقدّم + الإعدادات + الأحداث
   ========================================================================== */
(function () {
  'use strict';
  var H = window.HIFZ, V = (H.views = H.views || {});
  var ic = H.ic, ar = H.ar, esc = H.esc;
  var libTab = 'marks';

  /* ---------- مكتبتي ---------- */
  V.library = function () {
    var S = H.state();
    var html = H.topbar('');
    html += '<div class="pad"><h1>مكتبتي</h1><p class="sub">علاماتك وحلقاتك، كلها على الجهاز ده.</p></div>';
    html += '<div class="seg" style="margin-top:14px">' +
      '<button data-act="lib-tab" data-tab="marks" class="' + (libTab === 'marks' ? 'on' : '') + '">علاماتي</button>' +
      '<button data-act="lib-tab" data-tab="sessions" class="' + (libTab === 'sessions' ? 'on' : '') + '">حلقاتي</button>' +
      '</div>';

    if (libTab === 'marks') {
      var bms = (S.bookmarks || []).slice().reverse();
      html += '<h3 class="sec">علاماتي <small>' + ar(bms.length) + '</small></h3>';
      if (!bms.length) {
        html += '<div class="empty">لسه مفيش علامات.<br>أثناء المذاكرة، اضغط «علامة على الآية الحالية» وهتلاقيها هنا.</div>';
      } else {
        html += bms.map(function (b, i) {
          return '<div class="bk"><div class="bic">' + ic('mark', 18) + '</div>' +
            '<div style="min-width:0"><b>سورة ' + esc(H.surah(b.s).name) + ' · آية ' + ar(b.a) + '</b>' +
            '<span>' + esc(H.ayahText(b.s, b.a).slice(0, 60)) + '…</span>' +
            '<small>' + when(b.ts) + '</small></div>' +
            '<div class="go"><button data-act="open-bookmark" data-s="' + b.s + '" data-a="' + b.a + '" aria-label="افتح">' + ic('chev', 16) + '</button>' +
            '<button data-act="del-bookmark" data-i="' + b.s + ':' + b.a + '" aria-label="احذف">' + ic('trash', 16) + '</button></div></div>';
        }).join('');
      }
    } else {
      var ss = (S.sessions || []).slice().reverse();
      html += '<h3 class="sec">حلقاتي <small>' + ar(ss.length) + '</small></h3>';
      if (!ss.length) {
        html += '<div class="empty">لسه مخلصتش حلقة.<br>ابدأ حلقة من الرئيسية وهتلاقي سجلك هنا.</div>';
      } else {
        html += ss.map(function (x) {
          var mode = { listen: 'استماع', talqeen: 'تلقين', repeat: 'تثبيت', test: 'اختبار' }[x.mode] || '';
          return '<div class="bk"><div class="bic" style="background:var(--mintSoft);color:#12A876">' + ic('check', 18) + '</div>' +
            '<div><b>سورة ' + esc(H.surah(x.s).name) + ' · ' + ar(x.from) + '–' + ar(x.to) + '</b>' +
            '<span style="font-family:Rubik;font-size:11.5px">' + mode + ' · ' + ar(Math.max(1, Math.round(x.seconds / 60))) + ' دقيقة</span>' +
            '<small>' + when(x.ts) + '</small></div></div>';
        }).join('');
      }
    }
    html += '<div class="note">' + ic('lock', 13) + ' مفيش سيرفر ومفيش حساب — لو مسحت بيانات المتصفح هتروح. نزّل نسخة من الإعدادات.</div>';
    return html;
  };

  function when(ts) {
    try {
      var d = new Date(ts), t = H.todayISO();
      var diff = Math.round((new Date(t) - new Date(H.todayISO(d))) / 86400000);
      var time = d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
      if (diff === 0) return 'النهاردة · ' + time;
      if (diff === 1) return 'امبارح · ' + time;
      return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }) + ' · ' + time;
    } catch (e) { return ''; }
  }

  /* ---------- تقدّمي ---------- */
  V.progress = function () {
    var S = H.state();
    var days = (S.streak.days || []).slice().sort();
    var week = [];
    for (var i = 6; i >= 0; i--) {
      var d = new Date(); d.setDate(d.getDate() - i);
      week.push({ iso: H.todayISO(d), label: ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'][d.getDay()] });
    }
    var html = H.topbar('');
    html += '<div class="pad"><h1>تقدّمي</h1><p class="sub">كل حاجة محسوبة من الجهاز ده.</p></div>';
    html += '<div class="streak"><div class="row"><b>' + ic('flame', 16) + ' ' + ar(H.streakLen()) + ' أيام متواصلة</b>' +
      '<span>' + (H.totalDone() ? 'كمّل كده' : 'ابدأ النهاردة') + '</span></div><div class="days">' +
      week.map(function (w, i) {
        var done = days.indexOf(w.iso) >= 0;
        var isToday = w.iso === H.todayISO();
        return '<div class="day"><div class="d ' + (isToday ? 'on' : done ? 'done' : '') + '">' +
          (done ? ic('check', 15) : ar(i === 6 ? new Date().getDate() : new Date(w.iso).getDate())) + '</div><small>' + w.label + '</small></div>';
      }).join('') + '</div></div>';

    html += '<div class="cards3">' +
      '<div class="stat"><b>' + ar(H.totalDone()) + '</b><span>آية محفوظة</span></div>' +
      '<div class="stat"><b>' + ar(H.totalMinutes()) + '</b><span>دقيقة تدريب</span></div>' +
      '<div class="stat"><b>' + ar(H.badges().length) + '</b><span>شارات</span></div></div>';

    var keys = Object.keys(S.done).filter(function (k) { return S.done[k].length; })
      .sort(function (a, b) { return S.done[b].length - S.done[a].length; });
    html += '<h3 class="sec">خريطة الحفظ</h3>';
    if (!keys.length) {
      html += '<div class="empty">أول ما تخلص حلقة، هتلاقي هنا خريطة السور اللي حفظتها.</div>';
    } else {
      html += keys.map(function (k) {
        var su = H.surah(+k), n = S.done[k].length, tot = su.ayahs.length;
        var col = n === tot ? 'linear-gradient(90deg,#25C08B,#12A876)' : 'linear-gradient(90deg,#8E5CFF,#6C4AE0)';
        return '<div class="surah"><div class="t"><b>سورة ' + esc(su.name) + '</b><span>' + ar(n) + ' / ' + ar(tot) + (n === tot ? ' ✓' : '') + '</span></div>' +
          '<div class="sbar"><i style="width:' + H.pct(n, tot) + '%;background:' + col + '"></i></div></div>';
      }).join('');
    }

    var b = H.badges();
    html += '<h3 class="sec">شاراتي <small>' + ar(b.length) + '</small></h3>';
    if (b.length) {
      html += '<div class="chips">' + b.map(function (x) {
        return '<span class="chip">' + ic(x.icon, 13) + esc(x.t) + '</span>';
      }).join('') + '</div>';
    } else {
      html += '<div class="empty">خلص أول حلقة وهتاخد أول شارة.</div>';
    }
    html += '<div class="note">' + ic('lock', 13) + ' الأرقام دي محسوبة من جهازك بس، مفيش مقارنة بحد ولا حساب.</div>';
    return html;
  };

  /* ---------- الإعدادات ---------- */
  V.settings = function () {
    var S = H.state(), st = S.settings;
    var html = H.topbar('');
    html += '<div class="pad"><h1>إعدادات</h1><p class="sub">كل حاجة بتتظبط على الجهاز ده.</p></div>';

    html += '<h3 class="sec">الشكل</h3>';
    html += '<div class="rowline"><span>' + (st.theme === 'dark' ? ic('moon', 16) : ic('sun', 16)) + ' الوضع الليلي</span>' +
      '<button class="switch ' + (st.theme === 'dark' ? 'on' : '') + '" data-act="toggle-theme" aria-label="الوضع الليلي"></button></div>';

    html += '<h3 class="sec">المذاكرة</h3>';
    html += '<button class="field" data-act="reciter-pick"><div><span class="lbl">القارئ</span><b>' + esc(H.reciter(st.reciter).name) + '</b></div><div class="ch">تغيير</div></button>';
    html += '<div class="rowline"><span>التكرار لكل آية</span><div class="stepper" style="margin-inline-start:auto">' +
      '<button class="num" data-act="set" data-k="repeats" data-delta="-1">' + ic('minus', 15) + '</button><b>' + ar(st.repeats) + '</b>' +
      '<button class="num" data-act="set" data-k="repeats" data-delta="1">' + ic('plus', 15) + '</button></div></div>';
    html += '<div class="rowline"><span>مهلة الترديد (ثواني)</span><div class="stepper" style="margin-inline-start:auto">' +
      '<button class="num" data-act="set" data-k="pause" data-delta="-1">' + ic('minus', 15) + '</button><b>' + ar(st.pause) + '</b>' +
      '<button class="num" data-act="set" data-k="pause" data-delta="1">' + ic('plus', 15) + '</button></div></div>';
    html += '<div class="rowline"><span>السرعة</span><div class="stepper" style="margin-inline-start:auto">' +
      '<button class="num" data-act="set" data-k="speed" data-delta="-1">' + ic('minus', 15) + '</button><b>' + speedTxt(st.speed) + '</b>' +
      '<button class="num" data-act="set" data-k="speed" data-delta="1">' + ic('plus', 15) + '</button></div></div>';

    html += '<h3 class="sec">سجلك</h3>';
    html += '<button class="field" data-act="export"><div><span class="lbl">نسخة احتياطية</span><b>نزّل سجلك كملف</b></div><div class="ch">' + ic('download', 16) + '</div></button>';
    html += '<button class="field" data-act="import"><div><span class="lbl">استرجاع</span><b>ارجع سجل من ملف</b></div><div class="ch">' + ic('chev', 16) + '</div></button>';
    html += '<button class="field" data-act="reset" style="border-color:color-mix(in srgb,var(--danger) 30%,var(--line))"><div><span class="lbl">مسح</span><b style="color:var(--danger)">امسح كل حاجة على الجهاز</b></div></button>';

    html += '<h3 class="sec">الحساب</h3>';
    html += '<button class="field" data-act="account"><div><span class="lbl">اختياري تمامًا</span><b>سجّل حسابك</b></div><div class="ch">' + ic('chev', 16) + '</div></button>';

    html += '<div class="note">' + ic('info', 13) + ' ' + esc(H.BRAND.name) + ' مش بيسأل عن رقم ولا بريد عشان يشتغل. الحساب موجود لو حبيت تلاقي سجلك على جهاز تاني.</div>';
    html += '<div style="height:20px"></div>';
    return html;
  };

  function speedTxt(v) {
    return ({ 0.75: '٠٫٧٥×', 0.85: '٠٫٨٥×', 1: '١×', 1.15: '١٫١٥×', 1.25: '١٫٢٥×' })[v] || '١×';
  }

  /* ---------- شيتات ---------- */
  function surahSheet() {
    var list = H.quran().map(function (s) {
      return '<button class="opt" data-act="pick-surah" data-n="' + s.n + '"><b>سورة ' + esc(s.name) + '</b>' +
        '<small>' + ar(s.ayahs.length) + ' آية · ' + (s.type === 'Meccan' ? 'مكية' : 'مدنية') + '</small></button>';
    }).join('');
    H.sheet('<h3>اختار السورة</h3><div class="search">' + ic('search', 18) +
      '<input id="surahSearch" placeholder="ابحث باسم السورة" autocomplete="off"></div><div id="surahList">' + list + '</div>');
    var inp = document.getElementById('surahSearch');
    inp.addEventListener('input', function () {
      var q = inp.value.trim();
      var items = H.quran().filter(function (s) { return !q || s.name.indexOf(q) >= 0; });
      document.getElementById('surahList').innerHTML = items.map(function (s) {
        return '<button class="opt" data-act="pick-surah" data-n="' + s.n + '"><b>سورة ' + esc(s.name) + '</b>' +
          '<small>' + ar(s.ayahs.length) + ' آية · ' + (s.type === 'Meccan' ? 'مكية' : 'مدنية') + '</small></button>';
      }).join('') || '<div class="empty">مفيش سورة بالاسم ده.</div>';
    });
    setTimeout(function () { inp && inp.focus(); }, 120);
  }

  function reciterSheet() {
    var cur = H.state().settings.reciter;
    H.sheet('<h3>اختار القارئ</h3>' + H.reciters().map(function (r) {
      return '<button class="opt ' + (r.id === cur ? 'on' : '') + '" data-act="pick-reciter" data-id="' + r.id + '">' +
        '<b>' + esc(r.name) + '</b><small>' + esc(r.style) + '</small>' +
        (r.id === cur ? '<span class="tick">' + ic('check', 18) + '</span>' : '') + '</button>';
    }).join(''));
  }

  function accountSheet() {
    var S = H.state();
    H.sheet('<h3>حسابك — اختياري</h3>' +
      '<div style="padding:0 20px 8px;font-size:13px;line-height:1.8;color:var(--ink2)">' +
      'كل حاجة في ' + esc(H.BRAND.name) + ' شغالة من غير حساب: الحلقات، العلامات، والتقدّم، كلها على الجهاز ده.<br><br>' +
      'الحساب بيفيدك في حاجة واحدة: تلاقي نفس السجل على أي جهاز تاني، ولو الجهاز ده اتغير متخسرش حاجة.' +
      '</div>' +
      '<div class="facts" style="margin:10px 20px 0"><div><b>' + ar(H.totalDone()) + '</b><span>آية على الجهاز</span></div>' +
      '<div><b>' + ar((S.bookmarks || []).length) + '</b><span>علامة</span></div>' +
      '<div><b>' + ar(S.sessions.length) + '</b><span>حلقة</span></div></div>' +
      '<div class="note" style="margin-top:16px">' + ic('info', 13) +
      ' إنشاء الحساب لسه مش مفعّل في النسخة دي — بنجهّزه. سجلك الحالي محفوظ زي ما هو، ومش هيتغير لما يتفعّل.</div>' +
      '<button class="bigcta" data-act="account-soon" style="margin-bottom:8px">قولّي لما يشتغل</button>' +
      '<div class="hint">مش محتاج تعمل حاجة دلوقتي.</div>');
  }

  /* ---------- الأحداث ---------- */
  var setup = { s: null, from: null, to: null, mode: 'talqeen' };

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var act = b.dataset.act;
    var S = H.state();

    switch (act) {
      case 'toggle-theme':
        S.settings.theme = S.settings.theme === 'dark' ? 'light' : 'dark';
        H.save(); H.applyTheme(); H.render();
        break;
      case 'account': accountSheet(); break;
      case 'account-soon': H.toast('تمام — هقولك أول ما الحساب يشتغل'); H.closeSheet(); break;
      case 'open-setup': {
        var p = H.dailyPlan();
        H.go('#/setup?mode=' + (b.dataset.mode || 'talqeen') + '&s=' + p.s + '&from=' + p.from + '&to=' + p.to);
        break;
      }
      case 'start-daily': {
        var d = H.dailyPlan();
        H.go('#/session?s=' + d.s + '&from=' + d.from + '&to=' + d.to + '&mode=talqeen');
        break;
      }
      case 'resume': {
        var l = S.last;
        if (l) H.go('#/session?s=' + l.s + '&from=' + Math.max(1, l.a - 1) + '&to=' + l.a + '&mode=talqeen');
        break;
      }
      case 'open-bookmark':
        H.go('#/session?s=' + b.dataset.s + '&from=' + b.dataset.a + '&to=' + b.dataset.a + '&mode=listen');
        break;
      case 'surah-pick': surahSheet(); break;
      case 'reciter-pick': reciterSheet(); break;
      case 'pick-surah': {
        var n = +b.dataset.n;
        var r = H.route();
        var to = H.surah(n).ayahs.length;
        H.closeSheet();
        H.go('#/setup?mode=' + (r.params.mode || 'talqeen') + '&s=' + n + '&from=1&to=' + Math.min(to, 5));
        break;
      }
      case 'pick-reciter':
        S.settings.reciter = b.dataset.id; H.save(); H.closeSheet(); H.render();
        break;
      case 'mode': {
        var r2 = H.route();
        H.go('#/setup?mode=' + b.dataset.mode + '&s=' + r2.params.s + '&from=' + r2.params.from + '&to=' + r2.params.to);
        break;
      }
      case 'range': {
        var r3 = H.route();
        var s3 = +r3.params.s, f3 = +r3.params.from, t3 = +r3.params.to;
        var delta = +b.dataset.delta, field = b.dataset.field;
        var maxA = H.surah(s3).ayahs.length;
        if (field === 'from') { f3 = Math.min(Math.max(1, f3 + delta), t3); }
        else { t3 = Math.max(Math.min(maxA, t3 + delta), f3); }
        H.go('#/setup?mode=' + r3.params.mode + '&s=' + s3 + '&from=' + f3 + '&to=' + t3);
        break;
      }
      case 'start': {
        var ds = b.dataset;
        H.go('#/session?s=' + ds.s + '&from=' + ds.from + '&to=' + ds.to + '&mode=' + ds.mode);
        break;
      }
      case 'back': history.length > 1 ? history.back() : H.go('#/home'); break;
      case 'go-home': H.go('#/home'); break;
      case 'sess-toggle': H.sessionCtl.toggle(); break;
      case 'sess-next': H.sessionCtl.next(); break;
      case 'sess-replay': H.sessionCtl.replay(); break;
      case 'sess-ayah': H.sessionCtl.pick(+b.dataset.i); break;
      case 'sess-close': H.sessionCtl.stop(); H.go('#/home'); break;
      case 'sess-bookmark': {
        var rr = H.route();
        var cur = (H.sessionCtl && H.sessionCtl.current) ? H.sessionCtl.current() : null;
        var sa = cur || { s: +rr.params.s, a: +rr.params.from };
        addBookmark(sa.s, sa.a);
        break;
      }
      case 'del-bookmark': {
        var key = b.dataset.i.split(':');
        S.bookmarks = (S.bookmarks || []).filter(function (x) { return !(x.s == key[0] && x.a == key[1]); });
        H.save(); H.render(); H.toast('اتشالت');
        break;
      }
      case 'lib-tab': libTab = b.dataset.tab; H.render(); break;
      case 'set': {
        var k = b.dataset.k, dl = +b.dataset.delta;
        if (k === 'repeats') S.settings.repeats = Math.min(10, Math.max(1, S.settings.repeats + dl));
        if (k === 'pause') S.settings.pause = Math.min(15, Math.max(0, S.settings.pause + dl));
        if (k === 'speed') {
          var steps = [0.75, 0.85, 1, 1.15, 1.25];
          var i2 = steps.indexOf(S.settings.speed); if (i2 < 0) i2 = 2;
          S.settings.speed = steps[Math.min(steps.length - 1, Math.max(0, i2 + dl))];
        }
        H.save(); H.render();
        break;
      }
      case 'export': exportData(); break;
      case 'import': importData(); break;
      case 'reset':
        if (confirm('هتمسح كل العلامات والحلقات والتقدّم من الجهاز ده. متأكد؟')) {
          localStorage.removeItem('hifz.portal.v1');
          location.reload();
        }
        break;
    }
  });

  function addBookmark(s, a) {
    var S = H.state();
    S.bookmarks = S.bookmarks || [];
    var has = S.bookmarks.some(function (x) { return x.s == s && x.a == a; });
    if (has) { H.toast('الآية دي معمول عليها علامة بالفعل'); return; }
    S.bookmarks.push({ s: +s, a: +a, ts: new Date().toISOString() });
    H.save();
    H.toast('اتحطت علامة على ' + H.surah(+s).name + ' ' + ar(+a));
  }

  function exportData() {
    var blob = new Blob([JSON.stringify(H.state(), null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'hifz-backup-' + H.todayISO() + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    H.toast('النسخة اتنزلت');
  }

  function importData() {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'application/json';
    inp.onchange = function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        try {
          var data = JSON.parse(fr.result);
          if (!data || !data.settings) throw new Error('ملف غير متوقع');
          if (!confirm('هيتم استبدال السجل الحالي بالملف. نكمل؟')) return;
          localStorage.setItem('hifz.portal.v1', JSON.stringify(data));
          location.reload();
        } catch (err) { H.toast('الملف مش صالح'); }
      };
      fr.readAsText(f);
    };
    inp.click();
  }

  H.afterRender = function (r) {
    if (r === 'session') { /* الجلسة بتبدأ من نفسها */ }
  };
})();
