// مزامنة المصحف — موديول خارجي بيتحمّل بعد التطبيق، ومستقل تمامًا عنه
// - مفيش أي طلب للسيرفر قبل ما المستخدم يفعّل المزامنة بنفسه
// - أي فشل هنا ما بيمنعش التطبيق من العمل، والحفظ المحلي ما بيتلمسش
import { syncSafe, status as syncStatus, register, recover, DEFAULT_BASE, LS_KEY } from './src/sync2/sync2.js';
import { createAdapters, makeIdb, exportData, importData, ensurePersisted, takeWarnings } from './src/sync2/adapters.js';

const MAP_URL = './assets/kfgqpc/ayah-page-map.json';
const INTERVAL_MS = 5 * 60 * 1000;
const FIRST_DELAY_MS = 4000;

let mapPromise = null;
function loadMap() {
  if (!mapPromise) {
    mapPromise = fetch(MAP_URL, { cache: 'force-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
  }
  return mapPromise;
}

const enabled = () => !!syncStatus(window.localStorage).code;

let busy = false;
let last = { at: 0, ok: null, result: null };

function adaptersFor(map) {
  return createAdapters({ storage: window.localStorage, idb: makeIdb(), map });
}

async function run(reason) {
  if (!enabled()) return { skipped: true };
  if (busy) return last;
  busy = true;
  try {
    const map = await loadMap();
    const r = await syncSafe({ base: DEFAULT_BASE, adapters: adaptersFor(map), storage: window.localStorage });
    last = { at: Date.now(), ok: !!r.ok, result: r, reason };
    const warns = takeWarnings();
    if (warns.length) {
      last.warnings = warns;
      try { console.warn('[mushaf-sync2] تم وقف كتابة لحماية العلامات:', warns); } catch {}
    }
    if (r.ok && (r.pushed || r.wrote || r.deleted)) {
      ensurePersisted();                       // بعد أول حفظ/مزامنة ناجحة
    }
    render();
  } catch (e) {
    last = { at: Date.now(), ok: false, result: { ok: false, error: String((e && e.message) || e) }, reason };
  } finally {
    busy = false;
  }
  return last;
}

function status() {
  return { ...syncStatus(window.localStorage), last, enabled: enabled() };
}

/* ---------- واجهة صغيرة مستقلة ---------- */

const CSS = `
#m2chip{position:fixed;inset-inline-start:12px;bottom:76px;z-index:9998;display:flex;align-items:center;gap:6px;
  padding:8px 12px;border:0;border-radius:999px;font:600 13px/1 system-ui,sans-serif;cursor:pointer;
  background:#0f3d2e;color:#fff;box-shadow:0 4px 14px rgba(0,0,0,.25)}
#m2chip .dot{width:8px;height:8px;border-radius:50%;background:#8a8a8a}
#m2chip.on .dot{background:#38d39f}
#m2panel{position:fixed;inset:0;z-index:9999;display:none;align-items:flex-end;justify-content:center;
  background:rgba(0,0,0,.45);font:14px/1.7 system-ui,sans-serif}
#m2panel.open{display:flex}
#m2panel .box{background:#fff;color:#12211b;width:min(420px,94vw);max-height:86vh;overflow:auto;
  border-radius:18px 18px 0 0;padding:18px 16px 22px;direction:rtl}
#m2panel h3{margin:0 0 6px;font-size:16px}
#m2panel p{margin:6px 0;font-size:13px;color:#41544c}
#m2panel .row{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
#m2panel button{flex:1 1 auto;padding:10px 12px;border-radius:12px;border:1px solid #0f3d2e;
  background:#fff;color:#0f3d2e;font:600 13px system-ui,sans-serif;cursor:pointer}
#m2panel button.primary{background:#0f3d2e;color:#fff}
#m2panel button.ghost{border-color:#c9d6d0;color:#41544c}
#m2panel code{display:block;background:#f1f6f3;border:1px dashed #b9cdc4;border-radius:10px;
  padding:8px;margin:6px 0;font:600 13px/1.5 ui-monospace,monospace;direction:ltr;text-align:center;word-break:break-all}
#m2panel input[type=text]{width:100%;padding:10px;border:1px solid #c9d6d0;border-radius:10px;
  font:14px ui-monospace,monospace;direction:ltr;text-align:center}
#m2panel .close{position:absolute;inset-inline-end:14px;top:10px;background:transparent;border:0;font-size:20px;flex:0}
#m2panel .ok{color:#0b7a53}
#m2panel .bad{color:#b3261e}
`;

let panelEl = null;
let chipEl = null;

function fmtTime(ts) {
  if (!ts) return 'لسه';
  const d = new Date(ts);
  return d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
}

const SHOW_CHIP = false; // rc18 — الزر العائم مخفي مؤقتًا (كان واقف فوق سطر الصدقة) لحد ما يتحدد مكانه

function buildUI() {
  if (panelEl) return;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  if (SHOW_CHIP) {
    chipEl = document.createElement('button');
    chipEl.id = 'm2chip';
    chipEl.type = 'button';
    chipEl.innerHTML = '<span class="dot"></span><span>مزامنة</span>';
    chipEl.addEventListener('click', () => { panelEl.classList.add('open'); render(); });
    document.body.appendChild(chipEl);
  }

  panelEl = document.createElement('div');
  panelEl.id = 'm2panel';
  panelEl.addEventListener('click', (e) => { if (e.target === panelEl) panelEl.classList.remove('open'); });
  document.body.appendChild(panelEl);
}

/* rc18 — مدخل المزامنة في صفحة «المزيد» بدل الزر العائم */
function mountMoreEntry() {
  try {
    if (!/^#\/more/.test(location.hash || '')) return;
    const view = document.querySelector('.b-v-more .b-wrap.b-stack');
    if (!view || view.querySelector('#m2more')) return;
    const sec = document.createElement('section');
    sec.id = 'm2more';
    sec.innerHTML = '<div class="b-list">'
      + '<div class="b-row set stack plain"><span class="b-txt"><b>المزامنة بين أجهزتك</b></span>'
      + '<p style="margin:6px 0 0;opacity:.75;font-size:13px;line-height:1.7">فعّل المزامنة عشان موضع القراءة والعلامات والورد والختمة والمحفوظ يمشوا معاك على أي جهاز. متوقفة افتراضيًا، ومفيش أي طلب للسيرفر قبل ما تفعّلها بنفسك.</p></div>'
      + '<div class="b-row"><button type="button" id="m2morebtn" style="width:100%;padding:12px 14px;border-radius:12px;border:1px solid currentColor;background:transparent;font:inherit;color:inherit;cursor:pointer">فتح المزامنة</button></div>'
      + '</div>';
    view.appendChild(sec);
    const btn = sec.querySelector('#m2morebtn');
    if (btn) btn.addEventListener('click', () => { panelEl.classList.add('open'); render(); });
  } catch (_) { /* المدخل الإضافي ما يعطّلش التطبيق لو الصفحة اتغيرت */ }
}
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('hashchange', () => setTimeout(mountMoreEntry, 400));
  setTimeout(mountMoreEntry, 1500);
}

function close() { panelEl.classList.remove('open'); }

async function enable() {
  try {
    const code = await register(DEFAULT_BASE, window.localStorage);
    await run('enable');
    const st = JSON.parse(window.localStorage.getItem(LS_KEY) || '{}');
    render({ showRecovery: st.recovery || null, code });
  } catch (e) {
    render({ error: 'مش قادر أفعّل المزامنة دلوقتي — جرّب تاني.' });
  }
}

async function join(code) {
  const clean = String(code || '').trim();
  if (clean.length < 8) { render({ error: 'الكود قصير — انسخه من الجهاز التاني كامل.' }); return; }
  const st = JSON.parse(window.localStorage.getItem(LS_KEY) || '{}');
  st.code = clean; st.seq = 0; st.items = {};
  window.localStorage.setItem(LS_KEY, JSON.stringify(st));
  await run('join');
  render({ notice: 'تم الربط — بيانات الجهاز التاني هتنزل هنا.' });
}

async function recoverWith(rec) {
  try {
    await recover(DEFAULT_BASE, window.localStorage, String(rec || '').trim());
    await run('recover');
    render({ notice: 'تم استرجاع الحساب بكود الاسترداد.' });
  } catch { render({ error: 'كود الاسترداد مش صح.' }); }
}

async function doExport() {
  const map = await loadMap();
  const data = await exportData({ storage: window.localStorage, idb: makeIdb(), now: () => Date.now() });
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'mushaf-data-' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  render({ notice: 'نزّل ملف بياناتك (' + (data.hifz.length + (data.settings.bookmarks || []).length) + ' عنصر).' });
}

async function doImport(file) {
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    const map = await loadMap();
    const res = await importData(data, { storage: window.localStorage, idb: makeIdb(), map });
    await run('import');
    render({ notice: 'اتضاف: ' + res.hifz + ' محفوظ، ' + res.bookmarks + ' علامة، ' + res.wirdDays + ' يوم ورد.' });
  } catch (e) {
    render({ error: 'الملف مش مقروء أو مش من تصدير المصحف.' });
  }
}

function stopHere() {
  const st = JSON.parse(window.localStorage.getItem(LS_KEY) || '{}');
  st.code = null;
  window.localStorage.setItem(LS_KEY, JSON.stringify(st));
  render({ notice: 'المزامنة اتوقفت على الجهاز ده. بياناتك المحلية زي ما هي.' });
}

function render(extra = {}) {
  if (!panelEl) return;
  const st = syncStatus(window.localStorage);
  const on = !!st.code;
  const l = last;
  if (chipEl) chipEl.classList.toggle('on', on);

  if (!on) {
    panelEl.innerHTML = `
      <div class="box">
        <button class="close" type="button" data-act="close">×</button>
        <h3>المزامنة بين أجهزتك</h3>
        <p>فعّل المزامنة عشان موضع القراءة والعلامات والورد والختمة والمحفوظ يمشوا معاك على أي جهاز.</p>
        <p>مفيش أي حاجة بتتبعت للسيرفر قبل ما تفعّل بنفسك.</p>
        <div class="row"><button class="primary" type="button" data-act="enable">فعّل على هذا الجهاز</button></div>
        <div class="row"><input id="m2code" type="text" placeholder="عندك كود من جهاز تاني؟" autocomplete="off"></div>
        <div class="row"><button type="button" data-act="join">اربط بالكود</button></div>
        ${extra.error ? `<p class="bad">${extra.error}</p>` : ''}
        ${extra.notice ? `<p class="ok">${extra.notice}</p>` : ''}
      </div>`;
  } else {
    panelEl.innerHTML = `
      <div class="box">
        <button class="close" type="button" data-act="close">×</button>
        <h3>المزامنة مفعّلة</h3>
        <p>كود جهازك (استخدمه على جهاز تاني):</p>
        <code id="m2mycode">${st.code}</code>
        <div class="row"><button type="button" data-act="copy">انسخ الكود</button><button class="primary" type="button" data-act="sync">زامن الآن</button></div>
        ${extra.showRecovery ? `<p>احفظ كود الاسترداد ده في مكان آمن — بيظهر مرة واحدة:</p><code>${extra.showRecovery}</code>` : ''}
        <p>آخر مزامنة: ${fmtTime(l.at)} ${l.ok === null ? '' : (l.ok ? '· نجحت' : '· فشلت')}${l.result && l.result.pushed ? ' · دفعت ' + l.result.pushed : ''}${l.result && l.result.wrote ? ' · نزلت ' + l.result.wrote : ''}</p>
        <div class="row"><button type="button" data-act="export">صدّر بياناتي</button><button type="button" data-act="import">استورد ملف</button></div>
        <div class="row"><input id="m2rec" type="text" placeholder="كود الاسترداد" autocomplete="off"></div>
        <div class="row"><button class="ghost" type="button" data-act="recover">استرجع بكود الاسترداد</button></div>
        <div class="row"><button class="ghost" type="button" data-act="stop">أوقف المزامنة على الجهاز ده</button></div>
        ${extra.error ? `<p class="bad">${extra.error}</p>` : ''}
        ${extra.notice ? `<p class="ok">${extra.notice}</p>` : ''}
        <input id="m2file" type="file" accept="application/json" hidden>
      </div>`;
  }

  panelEl.querySelectorAll('[data-act]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const act = btn.dataset.act;
      if (act === 'close') return close();
      if (act === 'enable') { btn.disabled = true; btn.textContent = 'بيتفعّل…'; return enable(); }
      if (act === 'join') return join(panelEl.querySelector('#m2code').value);
      if (act === 'sync') { btn.disabled = true; btn.textContent = 'بيزامن…'; await run('manual'); return render(); }
      if (act === 'copy') {
        try { await navigator.clipboard.writeText(st.code); render({ notice: 'اتنسخ.' }); } catch { render({ error: 'انسخه يدويًا.' }); }
        return;
      }
      if (act === 'export') return doExport();
      if (act === 'import') return panelEl.querySelector('#m2file').click();
      if (act === 'recover') return recoverWith(panelEl.querySelector('#m2rec').value);
      if (act === 'stop') return stopHere();
    });
  });
  const file = panelEl.querySelector('#m2file');
  if (file) file.addEventListener('change', () => { if (file.files && file.files[0]) doImport(file.files[0]); });
}

function start() {
  buildUI();
  render();
  setTimeout(() => { run('boot'); }, FIRST_DELAY_MS);
  setInterval(() => { run('interval'); }, INTERVAL_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') run('visible');
  });
  window.addEventListener('pagehide', () => { run('pagehide'); });
  window.addEventListener('online', () => { run('online'); });
}

try {
  window.__mushafSync2 = { run, status, enable, exportData: doExport, panel: () => { panelEl.classList.add('open'); render(); } };
  if (document.readyState === 'complete' || document.readyState === 'interactive') start();
  else window.addEventListener('DOMContentLoaded', start, { once: true });
} catch (e) {
  // مفيش أي أثر على التطبيق لو المزامنة وقعت
}
