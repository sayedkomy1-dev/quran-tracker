const fs=require('fs');
const vm=require('node:vm');
const path=require('path');
function assert(ok,msg){if(!ok)throw new Error(msg);}
const read=p=>fs.readFileSync(p,'utf8');

const js=read('js/features/tajweed-lessons.js');
const css=read('tajweed-lessons.css');
const html=read('index.html');
const sw=read('sw.js');
const curriculum=JSON.parse(read('data/tajweed/curriculum.json'));
const hadith=JSON.parse(read('data/tajweed/hadith-bank.json'));

/* ── المحتوى ─────────────────────────────────────────── */
assert(curriculum.levels.length===6,'curriculum must ship 6 levels');
const lessons=curriculum.levels.flatMap(l=>l.lessons);
assert(lessons.length===44,`curriculum must ship 44 lessons, got ${lessons.length}`);
const questions=lessons.flatMap(l=>l.questions||[]);
assert(questions.length===220,`curriculum must ship 220 questions, got ${questions.length}`);
assert(lessons.every(l=>l.id&&l.title&&(l.examples||[]).length>0),'every lesson needs id, title and examples');
assert(questions.every(q=>Array.isArray(q.options)&&Number.isInteger(q.answer_index)&&q.answer_index>=0&&q.answer_index<q.options.length),'every question needs options and a valid answer_index');
assert(hadith.hadiths.length===45,`hadith bank must ship 45 hadiths, got ${hadith.hadiths.length}`);
const highlighted=lessons.flatMap(l=>l.examples||[]).filter(ex=>ex.highlight&&String(ex.text).includes(ex.highlight));
assert(highlighted.length>=250,`examples whose highlight sits inside the ayah text: ${highlighted.length}`);

/* ── الربط ───────────────────────────────────────────── */
assert(html.includes('js/features/tajweed-lessons.js?v='),'module must be wired into index.html');
assert(html.includes('tajweed-lessons.css?v='),'stylesheet must be wired into index.html');
assert(sw.includes("'./js/features/tajweed-lessons.js?v=")&&sw.includes("'./tajweed-lessons.css?v="),'module and css must be precached');
assert(sw.includes("'./data/tajweed/curriculum.json'")&&sw.includes("'./data/tajweed/hadith-bank.json'"),'curriculum must be precached');
assert(js.includes("data/tajweed/curriculum.json"),'module must load the static curriculum');
assert(!/supabase|\.from\(|rpc\(/i.test(js),'module must not touch the database');
assert(js.includes('indexedDB')&&js.includes('mergeLedger'),'module must keep a local ledger and merge it');
assert(!js.includes('localStorage.removeItem'),'module must never clear stored state');

/* ── السلوك (حفظ/دمج) بيتأكد في المتصفح على ٣٩٠: tests/manual/tajweed-harness.html ── */
console.log('tajweed-lessons-check: PASS (content 6/44/220/45, wiring, SW precache, no database access)');
