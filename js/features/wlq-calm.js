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

  function snap() {
    try {
      var k = Object.keys(localStorage).filter(function (x) { return /snapshot/.test(x); })[0];
      var d = JSON.parse(localStorage.getItem(k) || '{}');
      return (d && d.snapshot) || d || {};
    } catch (e) { return {}; }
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
    var d = snap(), today = isoDay(new Date());
    var all = Array.isArray(d.sessions) ? d.sessions : [];
    var todaySes = all.filter(function (x) {
      return String(x && (x.sessionDate || x.date || '')).slice(0, 10) === today;
    });
    var students = domNum('stTotal');
    var present = domNum('stToday');
    var absent = domNum('stAbsent');
    if (students === null) students = Array.isArray(d.students) ? d.students.length : 0;
    if (present === null) present = todaySes.filter(function (x) { return x.status !== 'غاب'; }).length;
    if (absent === null) absent = todaySes.filter(function (x) { return x.status === 'غاب'; }).length;
    setNum('cNumToday', present);
    setNum('cNumStudents', students);
    setNum('cNumAbsent', absent);
    var el = document.getElementById('cTodayNote');
    if (el) {
      var n = todaySes.length || present;
      var txt = n ? (n === 1 ? 'حصة واحدة اليوم' : toArabic(n) + ' حصص اليوم') : 'لا حصص اليوم بعد';
      if (el.textContent !== txt) el.textContent = txt;
    }
  }

  function polishStudents() {
    var si = document.getElementById('searchIn');
    if (si) {
      var st = si.style;
      st.setProperty('background', '#fff', 'important');
      st.setProperty('border', '0', 'important');
      st.setProperty('border-radius', '14px', 'important');
      st.setProperty('height', '46px', 'important');
      st.setProperty('padding', '0 42px 0 15px', 'important');
      st.setProperty('box-shadow', '0 6px 18px -14px rgba(18,37,28,.5)', 'important');
      st.setProperty('font-family', "'IBM Plex Sans Arabic',system-ui,sans-serif", 'important');
      st.setProperty('font-size', '13.5px', 'important');
    }
    ['filterLevel', 'filterGroup'].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      el.style.setProperty('background', '#fff', 'important');
      el.style.setProperty('border', '0', 'important');
      el.style.setProperty('border-radius', '14px', 'important');
      el.style.setProperty('height', '46px', 'important');
      el.style.setProperty('box-shadow', '0 6px 18px -14px rgba(18,37,28,.5)', 'important');
      el.style.setProperty('font-family', "'IBM Plex Sans Arabic',system-ui,sans-serif", 'important');
    });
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
  var ERE = new RegExp('(' + EKEYS.join('|') + ')\uFE0F?', 'g');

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
    });
  }

  function polishIcons() {
    var btns = document.querySelectorAll('#stList .v9-icon-btn, #pg-students .v9-icon-btn');
    Array.prototype.forEach.call(btns, function (b, i) {
      if (b.querySelector('svg')) return;
      b.appendChild(iconNode(i === 0 ? 'i-play' : 'i-edit'));
    });
    var bar = document.querySelector('#pg-checkin .ci-done-bar');
    if (bar && bar.getBoundingClientRect().height < 6) bar.style.setProperty('display', 'none', 'important');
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
    try {
      var k = Object.keys(localStorage).filter(function (x) { return /snapshot/.test(x); })[0];
      var d = JSON.parse(localStorage.getItem(k) || '{}');
      var nm = (d.snapshot && d.snapshot.settings && (d.snapshot.settings.teacherName || d.snapshot.settings.name)) || '';
      if (nm) el.textContent = nm;
    } catch (e) {}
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
      if (el && el.classList.contains('on')) { arabize(el); iconize(el); }
    });
    hideLegacyHome();
    numbers();
    polishStudents();
    polishIcons();
  }

  var pending = false;
  function schedule() { if (pending) return; pending = true; setTimeout(function () { pending = false; tick(); }, 140); }

  function start() {
    greet(); tick();
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
