/* فحص إطارات الصفحة: اسم السورة يمين، الجزء شمال، رقم الصفحة تحت */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.error('FAIL ' + msg); } else { console.log('ok   ' + msg); } };

const frames = read('mushaf/page-frames.js');
const app = read('mushaf/app.html');
const sw = read('mushaf/sw.js');

ok(fs.existsSync(path.join(root, 'mushaf/page-frames.js')), 'ملف page-frames.js موجود');
ok(app.includes('page-frames.js'), 'محمّل في mushaf/app.html');
ok(app.indexOf('data-cdn.js') < app.indexOf('page-frames.js'), 'بيتحمّل بعد الشيم');
ok(/page-frames\.js",revision:"[a-f0-9]{32}"/.test(sw), 'داخل precache عامل الخدمة ببصمة');

ok(/data-fallback/.test(frames), 'بيقرأ data-fallback (اسم السورة والجزء)');
ok(/split\(\/\[،,\]\/\)/.test(frames), 'اسم السورة الأول بس لما الصفحة فيها أكتر من سورة');
ok(/[٠-٩]/.test(frames), 'رقم الصفحة بالأرقام العربية');
ok(/page-head/.test(frames) && /page-foot/.test(frames), 'بيقرأ رأس الصفحة وتذييلها');
ok(!/\.ink|\.line\.text|text-block/.test(frames), 'مابيلمسش نص الصفحة ولا تخطيطها');
ok(/z-index:2147483000/.test(frames), 'الطبقة فوق زخرفة الإطار');
ok(/pointer-events:none/.test(frames), 'الطبقة ماتعترضش اللمس');
ok(/Amiri/.test(frames), 'نفس خط الإطار (Amiri)');
ok(/clamp|Math\.max\(9/.test(frames), 'حجم صغير ومحدود');

if (fails) { console.error('page frames: ' + fails + ' FAIL'); process.exit(1); }
console.log('PASS page frames: السورة يمين، الجزء شمال، الصفحة تحت');
