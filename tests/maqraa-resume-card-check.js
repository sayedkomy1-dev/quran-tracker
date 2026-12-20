'use strict';
// Run from the repository root: node tests/maqraa-resume-card-check.js
// Uses only synthetic guest records. No storage writes or network access.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'maqraa.html'), 'utf8');
const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const script = scripts.find(s => s.includes('MAQRAA_RESUME_CARD: read-only'));
assert.ok(script, 'resume-card controller is present');
for (const s of scripts) new vm.Script(s);
assert.match(html, /id="gcContinueBtn" disabled aria-disabled="true"/);
assert.match(html, /id="gcContinue" class="gc-continue" data-empty="1"/);
assert.match(html, /#gcContinueBtn\{min-height:44px/);
assert.match(html, /@media\(max-width:480px\)\{html\[data-maqraa\] #gcContinueBtn\{width:100%/);
// The desktop-only resume-card width cap must not disappear.
assert.match(html, /@media\s*\(\s*min-width\s*:\s*1024px\s*\)\s*\{\s*html\[data-maqraa\]\s+#gcContinue\s*\{[^{}]*\bmax-width\s*:\s*560px\s*(?:;|\})/, 'desktop resume card must be capped at 560px from 1024px');
// Day colors must survive missing guest-chooser custom properties.
assert.match(html, /#gcContinue\[data-empty="1"\]\{background:var\(--gc-card,#fff\);border-color:var\(--gc-line,#e2e7df\)\}/);
assert.match(html, /#gcContinue\[data-empty="1"\] span\{color:var\(--gc-ink,#17251d\)\}/);
assert.match(html, /#gcContinueBtn:disabled\{background:var\(--gc-card,#fff\);color:var\(--gc-mut,#6f7d73\);border:1px solid var\(--gc-line,#e2e7df\)/);
for (const phrase of ['حدد المقدار', 'اختر طريقة التعلم', 'اضغط أي آية', 'ابدأ التحفيظ', 'أكمل من آخر موضع']) assert.ok(html.includes(phrase), phrase);

function harness(initial) {
  const pending = new Set();
  const watches = [];
  const events = {};
  const nodes = {};
  let record = initial, reads = 0, clickCount = 0;
  const notify = (el, key) => {
    for (const w of watches) {
      if (w.el === el && (key === 'hidden' ? w.opts.attributeFilter?.includes(key) : w.opts.childList)) {
        pending.add(w.callback);
      }
    }
  };
  for (const id of ['gcContinue', 'gcContinueText', 'gcContinueSub', 'gcContinueBtn', 'guestLast']) {
    let text = '', hidden = false;
    const attrs = new Map();
    nodes[id] = {
      get textContent() { return text; },
      set textContent(v) { text = String(v); notify(this, 'text'); },
      get hidden() { return hidden; },
      set hidden(v) { hidden = !!v; notify(this, 'hidden'); },
      disabled: id === 'gcContinueBtn',
      setAttribute(k, v) { attrs.set(k, String(v)); },
      removeAttribute(k) { attrs.delete(k); },
      getAttribute(k) { return attrs.get(k) ?? null; },
      click() { if (!this.disabled) clickCount++; }
    };
  }
  function flush() {
    let rounds = 0;
    while (pending.size) {
      assert.ok(++rounds < 8, 'observer must converge without a mutation loop');
      const batch = [...pending];
      pending.clear();
      batch.forEach(fn => fn());
    }
  }
  function on(name, fn) { (events[name] ||= []).push(fn); }
  const guest = {read() { reads++; if (record instanceof Error) throw record; return {last: record}; }};
  const win = {
    GuestTahfeez: guest,
    ImamGuestChooser: {surahName: n => n === 18 ? 'الكهف' : ''},
    ImamGuardianTahfeez: {ayahCount: n => n === 18 ? 110 : 7},
    addEventListener: on,
  };
  const forbid = () => { throw new Error('unexpected write or network request'); };
  const context = {
    window: win,
    document: {getElementById: id => nodes[id], addEventListener: on},
    MutationObserver: class {
      constructor(callback) { this.callback = callback; }
      observe(el, opts) { watches.push({el, opts, callback: this.callback}); }
    },
    localStorage: {setItem: forbid, removeItem: forbid, clear: forbid},
    fetch: forbid
  };
  vm.runInNewContext(script, context);
  flush();
  return {
    win, nodes, guest, flush,
    get reads() { return reads; }, get clicks() { return clickCount; },
    set(v) { record = v; },
    fire(name) { (events[name] || []).forEach(fn => fn()); flush(); }
  };
}

const r = harness(null);
const {gcContinue: card, gcContinueText: label, gcContinueSub: sub, gcContinueBtn: btn, guestLast} = r.nodes;
function empty() {
  assert.equal(card.hidden, false);
  assert.equal(card.getAttribute('data-empty'), '1');
  assert.equal(label.textContent, 'لم تبدأ أي جلسة بعد');
  assert.equal(sub.textContent, '');
  assert.equal(btn.disabled, true);
  assert.equal(btn.getAttribute('aria-disabled'), 'true');
  const clicks = r.clicks;
  btn.click();
  assert.equal(r.clicks, clicks, 'disabled button cannot invoke resume');
}
function saved() {
  assert.equal(card.hidden, false);
  assert.equal(card.getAttribute('data-empty'), null);
  assert.equal(btn.disabled, false);
  assert.equal(btn.getAttribute('aria-disabled'), null);
}
empty();
for (const name of ['DOMContentLoaded', 'pageshow', 'wlq:guest-position']) {
  r.fire(name); empty();
}
card.hidden = true; label.textContent = 'stale'; sub.textContent = 'stale';
r.flush(); empty();
const last = {chapter: 18, ayah: 42, from: 1, to: 110, practiceMode: 'tutor'};
const original = JSON.stringify(last);
r.set(last); r.fire('wlq:guest-position'); saved();
assert.equal(label.textContent, 'سورة الكهف — الآية ٤٢');
assert.equal(sub.textContent, 'آخر جلسة كانت تلقينًا');
btn.click(); assert.equal(r.clicks, 1);
assert.equal(JSON.stringify(last), original, 'saved record is unchanged');
for (const [practiceMode, translation] of Object.entries({listen:'استماعًا', tutor:'تلقينًا', stabilize:'تثبيتًا', test:'اختبارًا ذاتيًا', hifz:'حفظًا'})) {
  r.set({...last, practiceMode}); r.fire('wlq:guest-position');
  assert.equal(sub.textContent, 'آخر جلسة كانت ' + translation);
  // The old chooser may paint a generic mode; reconcile from the saved record.
  sub.textContent = 'آخر جلسة كانت استماعًا'; r.flush();
  assert.equal(sub.textContent, 'آخر جلسة كانت ' + translation);
}
r.set({...last, practiceMode:'unknown'}); r.fire('pageshow'); saved(); assert.equal(sub.textContent, '');
r.set({...last, ayah: 43}); guestLast.textContent = 'changed after local save or cloud restore'; r.flush();
assert.equal(label.textContent, 'سورة الكهف — الآية ٤٣');
for (const invalid of [null, {}, {...last, chapter:0}, {...last, chapter:115}, {...last, ayah:0}, {...last, ayah:111}, {...last, ayah:1.5}, new Error('read failure')]) {
  r.set(invalid); r.fire('pageshow'); empty();
}
r.set(last); delete r.win.GuestTahfeez; r.fire('pageshow'); empty();
r.win.GuestTahfeez = r.guest; r.fire('DOMContentLoaded'); saved();
r.win.ImamGuestChooser.surahName = () => { throw new Error('names not ready'); };
r.fire('pageshow'); saved(); assert.equal(label.textContent, 'سورة رقم ١٨ — الآية ٤٢');
assert.ok(r.reads > 0);
console.log('PASS: inline JavaScript syntax, initial/empty state, native disabled markup, real saved state, modes, stale chooser repaint, position changes, invalid/missing data, observer convergence, unchanged synthetic record, responsive CSS and day-color fallback guards.');
console.log('CSS guards verify rules, not actual browser rendering.');

// Optional isolated browser test (requires an already-installed Playwright
// and Chromium). No application endpoints, accounts, or storage are accessed.
// Run: node tests/maqraa-resume-card-check.js --browser
async function browserCheck() {
  const {chromium} = require('playwright');
  const chooserCSS = fs.readFileSync(path.join(__dirname, '..', 'css/platform/guest-chooser.css'), 'utf8');
  const inlineCSS = [...html.matchAll(/<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n');
  const cardHTML = html.match(/<section id="gcContinue"[\s\S]*?<\/section>/)[0];
  const browser = await chromium.launch();
  try {
    for (const [width,height] of [[320,640],[390,844],[768,1024],[1440,900]]) {
      const page = await browser.newPage({viewport:{width,height}});
      try {
        for (const theme of ['light','dark']) {
          // Actual card markup, inline controller and styles, isolated from
          // the rest of the portal; no production network activity.
          await page.setContent(`<!doctype html><html lang="ar" dir="rtl" data-maqraa="1" data-portal-theme="${theme}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;font-family:Tahoma,Arial,sans-serif}${chooserCSS}\n${inlineCSS}</style></head><body><main class="gc-shell">${cardHTML}<p id="guestLast" hidden></p></main><script>window.GuestTahfeez={read:()=>({last:window.fixtureLast})};window.ImamGuestChooser={surahName:()=> 'الكهف'};window.ImamGuardianTahfeez={ayahCount:()=>110};</script><script>${script}</script></body></html>`);
          const button = page.locator('#gcContinueBtn');
          assert.ok(await button.isDisabled());
          const expectedColors = theme === 'light'
            ? ['rgb(255, 255, 255)', 'rgb(226, 231, 223)', 'rgb(23, 37, 29)', 'rgb(23, 37, 29)', 'rgb(255, 255, 255)', 'rgb(111, 125, 115)', 'rgb(226, 231, 223)']
            : ['rgb(15, 39, 27)', 'rgb(52, 84, 67)', 'rgb(231, 240, 232)', 'rgb(231, 240, 232)', 'rgb(21, 49, 37)', 'rgb(190, 210, 195)', 'rgb(55, 87, 71)'];
          for (const missingTokens of [false, true]) {
            const colors = await page.evaluate(missing => {
              for (const token of ['--gc-card', '--gc-line', '--gc-ink', '--gc-mut']) {
                if (missing) document.documentElement.style.setProperty(token, 'initial');
                else document.documentElement.style.removeProperty(token);
              }
              const style = selector => getComputedStyle(document.querySelector(selector));
              const card = style('#gcContinue'), btn = style('#gcContinueBtn');
              return [card.backgroundColor, card.borderTopColor, style('#gcContinue b').color,
                style('#gcContinue span').color, btn.backgroundColor, btn.color, btn.borderTopColor];
            }, missingTokens);
            assert.deepEqual(colors, expectedColors, `${theme}, missing tokens: ${missingTokens}`);
          }
          await page.evaluate(() => {
            for (const token of ['--gc-card', '--gc-line', '--gc-ink', '--gc-mut']) {
              document.documentElement.style.removeProperty(token);
            }
          });
          for (const last of [null,{chapter:18,ayah:42,practiceMode:'tutor'}]) {
            await page.evaluate(value => {
              window.fixtureLast = value;
              window.dispatchEvent(new Event('wlq:guest-position'));
            },last);
            assert.equal(await button.isDisabled(), !last);
            const result = await page.evaluate(() => {
              const card = document.getElementById('gcContinue').getBoundingClientRect();
              const button = document.getElementById('gcContinueBtn').getBoundingClientRect();
              const shell = document.querySelector('.gc-shell').getBoundingClientRect();
              return {height:button.height, within:button.left>=card.left && button.right<=card.right && button.bottom<=card.bottom, overflow:document.documentElement.scrollWidth>innerWidth, cardWidth:card.width, centerOffset:Math.abs((card.left+card.right-shell.left-shell.right)/2)};
            });
            assert.ok(result.height>=44 && result.within && !result.overflow, JSON.stringify({width,height,theme,result}));
            if (width === 1440) assert.ok(result.cardWidth <= 560 && result.centerOffset <= 1, 'desktop resume card width/centering: ' + JSON.stringify({width,height,theme,result}));
          }
          console.log(`PASS isolated browser card: ${width}x${height}, ${theme}, empty and saved`);
        }
      } finally { await page.close(); }
    }
  } finally { await browser.close(); }
}
if (process.argv.includes('--browser')) browserCheck().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
