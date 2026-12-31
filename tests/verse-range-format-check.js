'use strict';
/* نطاق الآيات في أي نص بيطلع للمستخدم: «من ١ إلى ٧» — مش «(1-7)».
   الأقواس مع أرقام عربية-هندية بتعكس ترتيب الطرفين في العرض (bidi)، وده اللي سيد شافه في «مواضع الإمامة». */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');

const app=read('app.js');
const board=read('js/features/imam-smart-board.js');
const cycle=read('js/features/session-cycle.js');

/* أي نطاق مكتوب بين قوسين وبشرطة جوه نص عربي = ممنوع */
const PAREN_RANGE=/\(\$\{[^}`]{0,60}\.from\}-\$\{[^}`]{0,60}\.to\}\)/;
assert(!PAREN_RANGE.test(app),'app.js: verse ranges must not be written as (from-to) in user-facing text');
assert(!/\(\$\{[^}`]{0,60}\.from\}-\$\{[^}`]{0,60}\.to\}\)/.test(cycle),'session-cycle: no (from-to) ranges');

/* الصيغة المطلوبة موجودة فعلاً في بنّاءات الملخص */
assert(app.includes(' من ${sec.from} إلى ${sec.to}'),'app.js: summary builders must read «من X إلى Y»');
assert(app.includes('تسميع فعلي: ${ses.actualRecitation.new.surah} من '),'app.js: actual recitation line must read «من X إلى Y»');

/* التقرير بيحول أي بقايا أقواس لكلام */
assert(cycle.includes('plainRange'),'session-cycle must normalise ranges');
assert(/من \$\{a\} إلى \$\{b\}/.test(cycle),'session-cycle must rewrite (a-b) into «من a إلى b»');

/* اسم ملف التصدير مش نص للمستخدم — مسموح يفضل بالشرطة */
assert(/a\.download=`imam-board-/.test(board),'board export filename stays machine-friendly');

/* مفيش فاصل نقطي «·» في نص التقرير */
assert(!/done\.join\(' · '\)/.test(cycle),'report must not join with a middle dot');

console.log('PASS verse ranges: no (from-to) in user-facing text, «من X إلى Y» in summaries, report normalises leftovers, filenames untouched');
