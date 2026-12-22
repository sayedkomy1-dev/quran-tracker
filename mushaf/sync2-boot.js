// مزامنة المصحف — موديول خارجي بيتحمّل بعد التطبيق، ومستقل تمامًا عنه
// مبدأ الأمان: أي فشل هنا ما بيمنعش التطبيق من العمل، والحفظ المحلي ما بيتلمسش
import { syncSafe, status as syncStatus, DEFAULT_BASE } from './src/sync2/sync2.js';
import { createAdapters, makeIdb } from './src/sync2/adapters.js';

const MAP_URL = './assets/kfgqpc/ayah-page-map.json';
const INTERVAL_MS = 5 * 60 * 1000;   // مزامنة كل ٥ دقايق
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

let busy = false;
let last = { at: 0, ok: null, result: null };

async function run(reason) {
  if (busy) return last;
  busy = true;
  try {
    const map = await loadMap();
    const adapters = createAdapters({
      storage: window.localStorage,
      idb: makeIdb(),
      map
    });
    const r = await syncSafe({ base: DEFAULT_BASE, adapters, storage: window.localStorage });
    last = { at: Date.now(), ok: !!r.ok, result: r, reason };
  } catch (e) {
    last = { at: Date.now(), ok: false, result: { ok: false, error: String((e && e.message) || e) }, reason };
  } finally {
    busy = false;
  }
  return last;
}

function status() {
  return { ...syncStatus(window.localStorage), last };
}

// التشغيل: أول تحميل، رجوع للتبويب، خروج، وكل ٥ دقايق
function start() {
  setTimeout(() => { run('boot'); }, FIRST_DELAY_MS);
  setInterval(() => { run('interval'); }, INTERVAL_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') run('visible');
  });
  window.addEventListener('pagehide', () => { run('pagehide'); });
  window.addEventListener('online', () => { run('online'); });
}

try {
  window.__mushafSync2 = { run, status };
  if (document.readyState === 'complete' || document.readyState === 'interactive') start();
  else window.addEventListener('DOMContentLoaded', start, { once: true });
} catch (e) {
  // مفيش أي أثر على التطبيق لو المزامنة وقعت
}
