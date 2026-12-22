/* إطارات الصفحة: اسم السورة يمين، الجزء شمال، ورقم الصفحة تحت في النص — زي مصحف المدينة */
(() => {
  const STYLE_ID = 'x-frames-style';
  const LAYER_ID = 'x-frames-layer';
  const CSS = [
    'header.page-head .win-text{visibility:hidden !important;}',
    'footer.page-foot{font-size:0 !important;}',
    '#' + LAYER_ID + '{position:fixed;inset:0;pointer-events:none;z-index:2147483000;}',
    '#' + LAYER_ID + ' .x-lbl{position:absolute;display:flex;align-items:center;justify-content:center;',
    'font-family:Amiri,"Noto Naskh Arabic",serif;color:#1b1e1b;line-height:1;white-space:nowrap;',
    'font-size:var(--x-fs,12px);}'
  ].join('');

  const ensureStyle = () => {
    if (document.getElementById(STYLE_ID)) return;
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  };

  const ensureLayer = () => {
    let l = document.getElementById(LAYER_ID);
    if (!l) {
      l = document.createElement('div');
      l.id = LAYER_ID;
      document.body.appendChild(l);
    }
    return l;
  };

  const pageData = (page) => {
    const head = page.querySelector('header.page-head');
    const foot = page.querySelector('footer.page-foot');
    const juzEl = head && head.querySelector('.win.juz');
    const namesEl = head && head.querySelector('.win.names');
    const juz = juzEl ? (juzEl.getAttribute('data-fallback') || juzEl.getAttribute('aria-label') || '') : '';
    const rawSurah = namesEl ? (namesEl.getAttribute('data-fallback') || namesEl.getAttribute('aria-label') || '') : '';
    const surah = rawSurah.split(/[،,]/)[0].trim();
    let num = '';
    if (foot) {
      const clone = foot.cloneNode(true);
      const m = (clone.textContent || '').match(/[٠-٩]+/);
      if (m) num = m[0];
    }
    if (!num) {
      const r = (location.hash || '').match(/#\/read\/(\d+)/);
      if (r) num = String(r[1]).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);
    }
    return { juz, surah, num, head, foot };
  };

  const run = () => {
    ensureStyle();
    const layer = ensureLayer();
    const vh = window.innerHeight;
    const items = [];
    const cx = Math.round(window.innerWidth / 2);
    const cy = Math.round(Math.min(vh - 40, Math.max(60, vh * 0.45)));
    const probe = document.elementFromPoint(cx, cy);
    const active = probe ? probe.closest('article.page') : null;
    const pages = active ? [active] : [];
    pages.forEach((page) => {
      const pr = page.getBoundingClientRect();
      if (pr.width < 120) return;
      const d = pageData(page);
      const hr = d.head ? d.head.getBoundingClientRect() : null;
      const fr = d.foot ? d.foot.getBoundingClientRect() : null;
      if (!hr || hr.width < 60) return;
      const fs = Math.max(9, Math.min(15, Math.round(hr.height * 0.44 * 10) / 10));
      items.push({ d, hr, fr, fs });
    });
    layer.textContent = '';
    items.forEach((it) => {
      const { d, hr, fr, fs } = it;
      const add = (cls, text, left, width, top, height) => {
        if (!text) return;
        const el = document.createElement('span');
        el.className = 'x-lbl ' + cls;
        el.textContent = text;
        el.style.setProperty('--x-fs', fs + 'px');
        el.style.left = Math.round(left) + 'px';
        el.style.top = Math.round(top) + 'px';
        el.style.width = Math.round(width) + 'px';
        el.style.height = Math.round(height) + 'px';
        layer.appendChild(el);
      };
      add('x-juz', d.juz, hr.left + hr.width * 0.05, hr.width * 0.29, hr.top, hr.height);
      add('x-surah', d.surah, hr.right - hr.width * 0.05 - hr.width * 0.31, hr.width * 0.31, hr.top, hr.height);
      if (fr && fr.width > 60) add('x-page', d.num, fr.left + fr.width * 0.34, fr.width * 0.32, fr.top, fr.height);
    });
  };

  let queued = false;
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; try { run(); } catch (e) {} });
  };

  const boot = () => {
    run();
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
    window.addEventListener('hashchange', schedule);
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, { passive: true });
    let n = 0;
    const tick = () => { schedule(); if (++n < 90) requestAnimationFrame(tick); };
    tick();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
