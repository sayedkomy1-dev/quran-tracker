export const PANEL_HTML = String.raw`<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow, noarchive">
<title>لوحة طلبات الدعاء</title>
<style>
  :root{
    --cream:#f3ead6; --paper:#fbf6ea; --leather:#11265a; --ink:#1f1d1f;
    --gold:#b98b34; --gold-soft:#e4c47d; --line:#e0d3b6; --muted:#6b6355;
    --ok:#1c6b4a; --bad:#9b2c2c; --warn:#8a6a1f;
    font-size:16px;
  }
  *{box-sizing:border-box}
  body{
    margin:0; background:var(--cream); color:var(--ink);
    font-family:"Amiri","Noto Naskh Arabic","Segoe UI",Tahoma,sans-serif;
    line-height:1.7; -webkit-text-size-adjust:100%;
  }
  header.top{
    background:var(--leather); color:#f7efdc; padding:14px 18px;
    display:flex; gap:12px; align-items:center; justify-content:space-between; flex-wrap:wrap;
    border-bottom:3px solid var(--gold-soft);
  }
  header.top h1{font-size:1.15rem; margin:0; font-weight:700; letter-spacing:.2px}
  .badge{font-size:.78rem; background:rgba(255,255,255,.12); border:1px solid rgba(228,196,125,.5); padding:2px 10px; border-radius:999px}
  main{max-width:960px; margin:0 auto; padding:16px}
  .card{background:var(--paper); border:1px solid var(--line); border-radius:14px; padding:16px; margin-bottom:14px; box-shadow:0 1px 0 rgba(0,0,0,.03)}
  h2{font-size:1.02rem; margin:0 0 10px}
  label{display:block; font-size:.85rem; color:var(--muted); margin:8px 0 4px}
  input[type=text], input[type=password], textarea{
    width:100%; padding:10px 12px; border:1px solid var(--line); border-radius:10px;
    background:#fff; font:inherit; color:inherit;
  }
  textarea{min-height:88px; resize:vertical}
  button{
    font:inherit; cursor:pointer; border-radius:10px; border:1px solid var(--line);
    background:#fff; color:var(--ink); padding:8px 14px;
  }
  button.primary{background:var(--leather); color:#f7efdc; border-color:var(--leather)}
  button.gold{background:var(--gold-soft); border-color:var(--gold); color:#2b2312}
  button.ok{color:var(--ok); border-color:#bcd7c9}
  button.bad{color:var(--bad); border-color:#e3c2c2}
  button.ghost{background:transparent}
  .row{display:flex; gap:8px; flex-wrap:wrap; align-items:center}
  .stats{display:grid; grid-template-columns:repeat(auto-fit,minmax(96px,1fr)); gap:8px}
  .stat{background:#fff; border:1px solid var(--line); border-radius:12px; padding:8px 10px; text-align:center}
  .stat b{display:block; font-size:1.25rem; color:var(--leather)}
  .stat span{font-size:.76rem; color:var(--muted)}
  .tabs{display:flex; gap:6px; flex-wrap:wrap; margin:6px 0 12px}
  .tabs button[aria-pressed=true]{background:var(--leather); color:#f7efdc; border-color:var(--leather)}
  .item{border:1px solid var(--line); background:#fff; border-radius:12px; padding:12px; margin-bottom:10px}
  .item .who{display:flex; justify-content:space-between; gap:10px; align-items:baseline; flex-wrap:wrap}
  .item .name{font-weight:700; color:var(--leather)}
  .item .meta{font-size:.76rem; color:var(--muted)}
  .item p.body{margin:6px 0 10px; white-space:pre-wrap}
  .pill{font-size:.72rem; padding:2px 8px; border-radius:999px; border:1px solid var(--line); background:#f6f1e3}
  .pill.pending{color:var(--warn); border-color:#e7d6a8}
  .pill.approved{color:var(--ok); border-color:#bcd7c9}
  .pill.rejected{color:var(--bad); border-color:#e3c2c2}
  .pill.hidden{color:#555; }
  .count{font-size:.8rem; color:var(--leather); background:#f6f1e3; border:1px solid var(--line); border-radius:999px; padding:2px 9px}
  .toast{position:fixed; inset-inline:0; bottom:14px; margin:auto; width:max-content; max-width:90%;
    background:var(--leather); color:#f7efdc; padding:8px 16px; border-radius:999px; opacity:0; transition:opacity .2s; pointer-events:none; z-index:50}
  .toast.show{opacity:1}
  .hidden{display:none !important}
  .hint{font-size:.8rem; color:var(--muted)}
  .switch{display:flex; align-items:center; gap:8px; font-size:.9rem}
  .switch input{width:44px; height:24px; appearance:none; background:#cfc4a8; border-radius:999px; position:relative; cursor:pointer; transition:.15s}
  .switch input:checked{background:var(--ok)}
  .switch input:before{content:""; position:absolute; top:3px; inset-inline-start:3px; width:18px; height:18px; border-radius:50%; background:#fff; transition:.15s}
  .switch input:checked:before{inset-inline-start:23px}
  .edit-area{margin-top:8px}
  @media (max-width:520px){
    main{padding:10px}
    header.top{padding:10px 12px}
    .card{padding:12px; border-radius:12px}
  }
</style>
</head>
<body>

<section id="login" class="hidden">
  <header class="top"><h1>لوحة طلبات الدعاء</h1><span class="badge">مخفية</span></header>
  <main>
    <div class="card" style="max-width:420px;margin:40px auto">
      <h2>الدخول</h2>
      <p class="hint">هذه اللوحة لصاحب الموقع وحده. لا رابط لها من الموقع العام.</p>
      <label for="pw">كلمة السر</label>
      <input id="pw" type="password" autocomplete="current-password" inputmode="text">
      <div class="row" style="margin-top:12px">
        <button class="primary" id="loginBtn">دخول</button>
        <span class="hint" id="loginMsg"></span>
      </div>
    </div>
  </main>
</section>

<section id="setup" class="hidden">
  <header class="top"><h1>ضبط كلمة السر</h1><span class="badge">مرة واحدة</span></header>
  <main>
    <div class="card" style="max-width:460px;margin:40px auto">
      <h2>كلمة سر لوحة طلبات الدعاء</h2>
      <p class="hint">تُضبط مرة واحدة. اكتب كلمة السر (١٠ أحرف على الأقل) واحفظها في مدير كلماتك.</p>
      <label for="newPwSetup">كلمة السر</label>
      <input id="newPwSetup" type="password" autocomplete="new-password">
      <div class="row" style="margin-top:12px">
        <button class="primary" id="setupBtn">احفظ</button>
        <span class="hint" id="setupMsg"></span>
      </div>
    </div>
  </main>
</section>

<section id="app" class="hidden">
  <header class="top">
    <h1>طلبات الدعاء <span class="badge" id="todayBadge"></span></h1>
    <div class="row">
      <label class="switch" title="إيقاف/تشغيل الميزة كلها">
        <input type="checkbox" id="featureToggle">
        <span id="featureLabel">الميزة مفعّلة</span>
      </label>
      <button class="ghost" id="logoutBtn" style="color:#f7efdc;border-color:rgba(255,255,255,.35)">خروج</button>
    </div>
  </header>
  <main>
    <div class="card">
      <div class="stats" id="stats"></div>
    </div>

    <div class="card">
      <h2>إضافة طلب بنفسك</h2>
      <label for="addName">الاسم الأول</label>
      <input id="addName" type="text" maxlength="25" placeholder="مثال: أحمد">
      <label for="addBody">نص الطلب</label>
      <textarea id="addBody" maxlength="300" placeholder="اكتب الدعاء هنا"></textarea>
      <div class="row" style="margin-top:10px">
        <button class="primary" id="addBtn">أضف</button>
        <label class="switch" style="font-size:.85rem">
          <input type="checkbox" id="addPublish" checked>
          <span>انشرها فورًا في اليوم</span>
        </label>
      </div>
    </div>

    <div class="card" style="border-color:#e7d6a8;background:#fdf6e4">
      <p style="margin:0;font-size:.86rem;color:#7a5c15;line-height:1.75">قبل الموافقة: لو الطلب فيه اسم كامل، أو رقم، أو عنوان، أو تفاصيل مرض شخص بعينه — عدّل الصياغة أو ارفض الطلب. كل ما توافق عليه يظهر للقراء.</p>
    </div>

    <div class="tabs" id="tabs">
      <button data-filter="pending" aria-pressed="true">بانتظار الموافقة</button>
      <button data-filter="today" aria-pressed="false">اليوم</button>
      <button data-filter="approved" aria-pressed="false">المنشورة</button>
      <button data-filter="all" aria-pressed="false">الكل</button>
    </div>

    <div id="list"></div>

    <div class="card">
      <h2>أدوات</h2>
      <div class="row">
        <button id="exportBtn">تصدير كل الطلبات (ملف JSON)</button>
        <button class="bad" id="deleteAllBtn">حذف كل الطلبات نهائيًا</button>
      </div>
      <h2 style="margin-top:18px">تغيير كلمة السر</h2>
      <div class="row">
        <input id="curPw" type="password" placeholder="كلمة السر الحالية" style="max-width:220px">
        <input id="newPw" type="password" placeholder="الجديدة (١٠ أحرف على الأقل)" style="max-width:260px">
        <button id="pwBtn">تغيير</button>
      </div>
      <p class="hint" style="margin-top:10px">الطلبات تُحذف تلقائيًا بعد ٣٠ يومًا. الميزة تُوقف بزر واحد من أعلى الصفحة.</p>
    </div>
  </main>
</section>

<div class="toast" id="toast"></div>

<script>
(function () {
  var KEY = 'dua_admin_token';
  var token = localStorage.getItem(KEY) || '';
  var state = { filter: 'pending', data: null };

  var el = function (id) { return document.getElementById(id); };
  function toast(msg) {
    var t = el('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  function ar(n) { return String(n == null ? 0 : n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function api(path, opts) {
    opts = opts || {};
    var headers = { 'content-type': 'application/json' };
    if (token) headers.authorization = 'Bearer ' + token;
    return fetch(path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store'
    }).then(function (r) {
      if (r.status === 401 && path !== '/api/admin/login') { logout(); throw new Error('انتهت الجلسة، ادخل من جديد'); }
      return r.json().then(function (j) { if (!r.ok || j.ok === false) throw new Error(j.error || ('خطأ ' + r.status)); return j; });
    });
  }

  function show(view) {
    el('login').classList.toggle('hidden', view !== 'login');
    el('app').classList.toggle('hidden', view !== 'app');
  }

  function login() {
    var pw = el('pw').value;
    if (!pw) return;
    el('loginMsg').textContent = 'جارٍ الدخول…';
    api('/api/admin/login', { method: 'POST', body: { password: pw } })
      .then(function (j) {
        token = j.token; localStorage.setItem(KEY, token);
        el('loginMsg').textContent = ''; el('pw').value = '';
        show('app'); load();
      })
      .catch(function (e) {
        el('loginMsg').textContent = e.message === 'wrong_password' ? 'كلمة السر غير صحيحة' :
          e.message === 'too_many_tries' ? 'محاولات كثيرة، انتظر ربع ساعة' : e.message;
      });
  }

  function logout() {
    token = ''; localStorage.removeItem(KEY); show('login');
  }

  function statBox(n, label) { return '<div class="stat"><b>' + ar(n) + '</b><span>' + label + '</span></div>'; }

  function render() {
    var d = state.data; if (!d) return;
    el('todayBadge').textContent = d.today;
    el('featureToggle').checked = d.enabled;
    el('featureLabel').textContent = d.enabled ? 'الميزة مفعّلة' : 'الميزة موقوفة';
    el('stats').innerHTML =
      statBox(d.stats.pending, 'بانتظار الموافقة') +
      statBox(d.stats.today, 'منشورة اليوم') +
      statBox(d.stats.approved, 'منشورة كلها') +
      statBox(d.stats.rejected, 'مرفوضة') +
      statBox(d.stats.hidden, 'مخفية') +
      statBox(d.stats.duas, 'دعوات القراء');

    var rows = d.requests;
    if (state.filter === 'pending') rows = rows.filter(function (r) { return r.status === 'pending'; });
    else if (state.filter === 'today') rows = rows.filter(function (r) { return r.status === 'approved' && r.day === d.today; });
    else if (state.filter === 'approved') rows = rows.filter(function (r) { return r.status === 'approved'; });

    if (!rows.length) { el('list').innerHTML = '<div class="card hint">لا شيء هنا الآن.</div>'; return; }

    el('list').innerHTML = rows.map(function (r) {
      var when = r.approved_at ? ('نُشر ' + r.approved_at.slice(0, 16).replace('T', ' ')) : ('أُرسل ' + r.created_at.slice(0, 16));
      var statusAr = { pending: 'بانتظار', approved: 'منشور', rejected: 'مرفوض', hidden: 'مخفي' }[r.status] || r.status;
      return '<div class="item" data-id="' + r.id + '">' +
        '<div class="who"><span class="name">' + esc(r.name) + '</span>' +
        '<span class="meta"><span class="pill ' + r.status + '">' + statusAr + '</span> · ' + esc(when) + ' · <span class="count">دعوت له: ' + ar(r.count || 0) + '</span></span></div>' +
        '<p class="body">' + esc(r.body) + '</p>' +
        '<div class="row">' +
        (r.status !== 'approved' ? '<button class="ok" data-act="approve">موافقة ونشر</button>' : '') +
        (r.status === 'approved' ? '<button data-act="hide">إخفاء</button>' : '') +
        (r.status !== 'rejected' ? '<button class="bad" data-act="reject">رفض</button>' : '') +
        '<button data-act="edit">تعديل الصياغة</button>' +
        '<button class="bad" data-act="delete">حذف</button>' +
        '</div>' +
        '<div class="edit-area hidden">' +
        '<input type="text" class="e-name" maxlength="25" value="' + esc(r.name) + '">' +
        '<textarea class="e-body" maxlength="300" style="margin-top:6px">' + esc(r.body) + '</textarea>' +
        '<div class="row" style="margin-top:8px"><button class="primary" data-act="save">حفظ</button><button data-act="cancel">إلغاء</button></div>' +
        '</div></div>';
    }).join('');
  }

  function load() {
    return api('/api/admin/list').then(function (d) { state.data = d; render(); })
      .catch(function (e) { toast(e.message); });
  }

  el('list').addEventListener('click', function (ev) {
    var btn = ev.target.closest('button'); if (!btn) return;
    var item = btn.closest('.item'); var id = Number(item.getAttribute('data-id'));
    var act = btn.getAttribute('data-act');
    if (act === 'edit') { item.querySelector('.edit-area').classList.toggle('hidden'); return; }
    if (act === 'cancel') { item.querySelector('.edit-area').classList.add('hidden'); return; }
    if (act === 'save') {
      api('/api/admin/edit', { method: 'POST', body: {
        id: id,
        name: item.querySelector('.e-name').value,
        body: item.querySelector('.e-body').value
      } }).then(function () { toast('تم الحفظ'); return load(); }).catch(function (e) { toast(e.message); });
      return;
    }
    if (act === 'delete') {
      if (!confirm('حذف هذا الطلب نهائيًا؟')) return;
      api('/api/admin/action', { method: 'POST', body: { id: id, action: 'delete' } })
        .then(function () { toast('تم الحذف'); return load(); }).catch(function (e) { toast(e.message); });
      return;
    }
    api('/api/admin/action', { method: 'POST', body: { id: id, action: act } })
      .then(function () { toast('تم'); return load(); }).catch(function (e) { toast(e.message); });
  });

  el('tabs').addEventListener('click', function (ev) {
    var btn = ev.target.closest('button'); if (!btn) return;
    state.filter = btn.getAttribute('data-filter');
    Array.prototype.forEach.call(el('tabs').children, function (b) {
      b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
    });
    render();
  });

  el('featureToggle').addEventListener('change', function () {
    var on = el('featureToggle').checked;
    api('/api/admin/settings', { method: 'POST', body: { enabled: on } })
      .then(function (j) { el('featureLabel').textContent = j.enabled ? 'الميزة مفعّلة' : 'الميزة موقوفة'; toast(j.enabled ? 'الميزة اشتغلت' : 'الميزة اتوقفت'); })
      .catch(function (e) { toast(e.message); el('featureToggle').checked = !on; });
  });

  el('addBtn').addEventListener('click', function () {
    api('/api/admin/add', { method: 'POST', body: { name: el('addName').value, body: el('addBody').value, publish: el('addPublish').checked } })
      .then(function () { el('addName').value = ''; el('addBody').value = ''; toast('تمت الإضافة'); return load(); })
      .catch(function (e) { toast(e.message === 'too_short' ? 'الاسم أو النص قصير' : e.message); });
  });

  el('exportBtn').addEventListener('click', function () {
    fetch('/api/admin/export', { headers: { authorization: 'Bearer ' + token } })
      .then(function (r) { if (!r.ok) throw new Error('تعذّر التصدير'); return r.blob(); })
      .then(function (blob) {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'dua-requests-' + (state.data ? state.data.today : 'export') + '.json';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      }).catch(function (e) { toast(e.message); });
  });

  el('deleteAllBtn').addEventListener('click', function () {
    var typed = prompt('سيُحذف كل الطلبات نهائيًا ولا يمكن الرجوع. اكتب DELETE_ALL للتأكيد:');
    if (typed !== 'DELETE_ALL') { if (typed !== null) toast('لم يُحذف شيء'); return; }
    api('/api/admin/delete-all', { method: 'POST', body: { confirm: 'DELETE_ALL' } })
      .then(function () { toast('تم حذف كل الطلبات'); return load(); }).catch(function (e) { toast(e.message); });
  });

  el('pwBtn').addEventListener('click', function () {
    api('/api/admin/password', { method: 'POST', body: { current: el('curPw').value, next: el('newPw').value } })
      .then(function () { el('curPw').value = ''; el('newPw').value = ''; toast('تم تغيير كلمة السر'); })
      .catch(function (e) { toast(e.message === 'wrong_password' ? 'كلمة السر الحالية غلط' : e.message === 'too_short' ? 'الجديدة قصيرة' : e.message); });
  });

  el('loginBtn').addEventListener('click', login);
  el('pw').addEventListener('keydown', function (e) { if (e.key === 'Enter') login(); });
  el('logoutBtn').addEventListener('click', logout);

  var setupToken = (new URLSearchParams(location.search)).get('setup') || '';
  if (setupToken) {
    el('setup').classList.remove('hidden');
    el('login').classList.add('hidden');
    el('setupBtn').addEventListener('click', function () {
      var pw = el('newPwSetup').value;
      if (pw.length < 10) { el('setupMsg').textContent = '١٠ أحرف على الأقل'; return; }
      el('setupMsg').textContent = 'جارٍ الحفظ…';
      fetch('/api/admin/setup', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: setupToken, password: pw })
      }).then(function (r) { return r.json(); }).then(function (j) {
        if (j.ok) {
          token = j.token; localStorage.setItem(KEY, token);
          history.replaceState(null, '', location.pathname);
          el('setup').classList.add('hidden');
          show('app'); load();
        } else {
          el('setupMsg').textContent = j.error === 'already_set' ? 'كلمة السر مضبوطة بالفعل' : j.error === 'too_short' ? '١٠ أحرف على الأقل' : 'تعذّر الحفظ';
        }
      }).catch(function () { el('setupMsg').textContent = 'تعذّر الحفظ'; });
    });
    return;
  }
  if (token) { show('app'); load().catch(function () { logout(); }); } else { show('login'); }
})();
</script>
</body>
</html>`;
