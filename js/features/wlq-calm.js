/* طبقة «هدوء» — عرض فقط: تحية، رقم اليوم، أرقام عربية هندية، وحركة خفيفة */
(function () {
  if (window.__wlqCalm) return;
  window.__wlqCalm = true;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var AR = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
  var PAGES = ['pg-home','pg-tools','pg-students','pg-checkin','pg-reports','pg-settings'];
  var SKIP = /^(SCRIPT|STYLE|INPUT|TEXTAREA|SELECT|OPTION|CANVAS)$/;

  function toArabic(str) {
    return String(str).replace(/[0-9]/g, function (d) { return AR[+d]; });
  }

  function arabize(root) {
    if (!root) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var node;
    while ((node = walker.nextNode())) {
      var p = node.parentNode;
      if (!p || SKIP.test(p.nodeName)) continue;
      if (/[0-9]/.test(node.nodeValue)) node.nodeValue = toArabic(node.nodeValue);
    }
  }

  function scopeKey() {
    try {
      var sc = (typeof storageScopeUserId !== 'undefined') ? String(storageScopeUserId || '') : '';
      if (sc) return 'wlq.account.' + sc + '.snapshot.v2';
    } catch (e) {}
    return '';
  }
  function readSnap() {
    var best = null, bestScore = -1, pref = scopeKey();
    try {
      Object.keys(localStorage).filter(function (k) { return /snapshot/.test(k); }).forEach(function (k) {
        try {
          var d = JSON.parse(localStorage.getItem(k) || '{}');
          var s = (d && d.snapshot) || d || {};
          var score = ((s.students || []).length * 10) + (s.sessions || []).length;
          if (k === pref) score += 1;
          if (score > bestScore) { bestScore = score; best = s; }
        } catch (e) {}
      });
    } catch (e) {}
    return best || {};
  }
  function isoDay(d) {
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function setNum(id, n) {
    var t = document.getElementById(id);
    if (!t) return;
    var v = toArabic(n);
    if (t.textContent !== v) t.textContent = v;
  }
  function domNum(id) {
    var el = document.getElementById(id);
    if (!el) return null;
    var raw = String(el.textContent || '').replace(/[^0-9\u0660-\u0669]/g, '');
    if (!raw) return null;
    var n = parseInt(raw.replace(/[\u0660-\u0669]/g, function (d) { return AR.indexOf(d); }), 10);
    return isNaN(n) ? null : n;
  }
  function numbers() {
    var d = readSnap(), today = isoDay(new Date());
    var all = Array.isArray(d.sessions) ? d.sessions : [];
    var students = Array.isArray(d.students) ? d.students.length : 0;
    var todaySes = all.filter(function (x) {
      return String(x && (x.sessionDate || x.date || '')).slice(0, 10) === today;
    });
    var present = todaySes.filter(function (x) { return x.status !== 'غاب'; }).length;
    var absent = todaySes.filter(function (x) { return x.status === 'غاب'; }).length;
    if (!students && !all.length) {
      var dt = domNum('stTotal'), dp = domNum('stToday'), da = domNum('stAbsent');
      if (dt !== null) students = dt;
      if (dp !== null) present = dp;
      if (da !== null) absent = da;
    }
    setNum('cNumToday', todaySes.length || present);
    setNum('cNumStudents', students);
    setNum('cNumAbsent', absent);
    var el = document.getElementById('cTodayNote');
    if (el) {
      var n = todaySes.length || present;
      var txt = !n ? 'لا حصص اليوم بعد'
        : n === 1 ? 'حصة واحدة اليوم'
        : n === 2 ? 'حصتان اليوم'
        : n <= 10 ? toArabic(n) + ' حصص اليوم'
        : toArabic(n) + ' حصة اليوم';
      if (el.textContent !== txt) el.textContent = txt;
    }
  }
  var EMO = {
    '✅':'i-check','☑':'i-check','✔':'i-check','❌':'i-x','✖':'i-x','✕':'i-x',
    '🌙':'i-moon','📅':'i-calendar','📆':'i-calendar','🗓':'i-calendar',
    '✏':'i-edit','🖊':'i-edit','🖋':'i-edit','📝':'i-edit',
    '🎯':'i-target','🔗':'i-link','📖':'i-book','📕':'i-book','📗':'i-book','📚':'i-book','📿':'i-bookmark',
    '📋':'i-tasks','👤':'i-users','👥':'i-users','🧑':'i-users','📊':'i-chart','📈':'i-chart','📉':'i-chart',
    '🖨':'i-print','📥':'i-down','📤':'i-send','🏅':'i-award','🎓':'i-award','🏆':'i-award',
    '⚙':'i-cog','🧰':'i-cog','🏠':'i-grid','🏫':'i-grid','➕':'i-plus','✉':'i-msg','💬':'i-msg','🔔':'i-msg',
    '▶':'i-play','⏱':'i-clock','⏰':'i-clock','🕐':'i-clock','🔍':'i-search','🔎':'i-search','ℹ':'i-book'
  };
  var EKEYS = Object.keys(EMO).map(function (k) { return k.replace(/\uFE0F/g, ''); });
  var ERE = new RegExp('(' + EKEYS.join('|') + ')\\uFE0F?', 'g');

  function iconNode(id) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'c-emo');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.7');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#' + id);
    svg.appendChild(use);
    return svg;
  }

  function iconize(root) {
    if (!root) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var nodes = [], n;
    while ((n = walker.nextNode())) {
      var p = n.parentNode;
      if (!p || !p.nodeName || /^(SCRIPT|STYLE|INPUT|TEXTAREA|SELECT|OPTION|TITLE)$/.test(p.nodeName)) continue;
      if (p.closest && p.closest('svg')) continue;
      ERE.lastIndex = 0;
      if (ERE.test(n.nodeValue)) nodes.push(n);
    }
    nodes.forEach(function (node) {
      try {
      var txt = node.nodeValue, frag = document.createDocumentFragment(), last = 0, m;
      ERE.lastIndex = 0;
      while ((m = ERE.exec(txt))) {
        var key = m[1].replace(/\uFE0F/g, '');
        if (m.index > last) frag.appendChild(document.createTextNode(txt.slice(last, m.index)));
        var id = EMO[key] || EMO[m[1]];
        if (id) frag.appendChild(iconNode(id));
        else frag.appendChild(document.createTextNode(m[0]));
        last = m.index + m[0].length;
      }
      if (last < txt.length) frag.appendChild(document.createTextNode(txt.slice(last)));
      if (node.parentNode) node.parentNode.replaceChild(frag, node);
      } catch (e) {}
    });
  }

  var homeTemplate = null;
  function captureHome() {
    if (homeTemplate) return;
    var mine = document.querySelector('#pg-home > .c-home');
    if (mine) homeTemplate = mine.cloneNode(true);
  }
  function ensureHome() {
    var home = document.getElementById('pg-home');
    if (!home || !homeTemplate) return;
    if (home.querySelector(':scope > .c-home')) return;
    home.insertBefore(homeTemplate.cloneNode(true), home.firstChild);
  }
  function hideLegacyHome() {
    var home = document.getElementById('pg-home');
    if (!home) return;
    var mine = home.querySelector(':scope > .c-home');
    if (!mine) return;
    Array.prototype.forEach.call(home.children, function (el) {
      if (el === mine) return;
      if (el.style.getPropertyValue('display') !== 'none') el.style.setProperty('display', 'none', 'important');
    });
  }
  function greet() {
    var el = document.getElementById('cName');
    if (!el) return;
    var d = readSnap();
    var st = d.settings || {};
    var nm = String(st.name || st.teacherName || '').trim();
    if (nm && el.textContent !== nm) el.textContent = nm;
  }
  var lastPage = null;
  function tick() {
    var active = null;
    for (var i = 0; i < PAGES.length; i++) {
      var el = document.getElementById(PAGES[i]);
      if (el && el.classList.contains('on')) { active = el; break; }
    }
    var calm = !!active;
    document.body.classList.toggle('calm-mode', calm);
    ['hdr', 'mainNav', 'uxPageStrip'].forEach(function (id) {
      var el = id === 'hdr' ? document.querySelector('.hdr') : document.getElementById(id);
      if (!el) return;
      if (calm) el.style.setProperty('display', 'none', 'important');
      else el.style.removeProperty('display');
    });
    if (active && active !== lastPage) {
      lastPage = active;
      if (!reduce) {
        active.setAttribute('data-c-enter', '1');
        setTimeout(function () { active.removeAttribute('data-c-enter'); }, 280);
      }
    }
    PAGES.forEach(function (id) {
      var el = document.getElementById(id);
      if (el && el.classList.contains('on')) { try { arabize(el); } catch (e) {} try { iconize(el); } catch (e) {} }
    });
    try { ensureHome(); } catch (e) {}
    try { hideLegacyHome(); } catch (e) {}
    try { numbers(); } catch (e) {}
    try { greet(); } catch (e) {}
    try { polishStudents(); } catch (e) {}
    try { polishAttendance(); } catch (e) {}
    try { polishIcons(); } catch (e) {}
    try { polishArc(); } catch (e) {}
  }

  var pending = false;
  function schedule() { if (pending) return; pending = true; setTimeout(function () { pending = false; tick(); }, 140); }

  function start() {
    captureHome(); greet(); tick();
    [600, 1500, 3500, 7000, 12000].forEach(function (t) { setTimeout(tick, t); });
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
