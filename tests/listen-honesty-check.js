'use strict';
/* listen.html: تنزيل صادق (done مش urls.length)، صفحة بداية من آخر موضع مش ٢٨٧، والنطاق من حالة الواجهة مش الرابط. */
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'listen.html'), 'utf8');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('FAIL ' + m); } else console.log('ok   ' + m); };

// 1) التنزيل: الرسالة النهائية مبنية على done/failed مش على عدد الطلبات
ok(!/dlState\('محفوظ أوفلاين · '\+ar\(urls\.length\)/.test(html), 'مفيش «محفوظ أوفلاين» بعدد الطلبات');
ok(/var done=0,failed=0;/.test(html), 'فيه عدّاد نجاح وعدّاد فشل');
ok(/if\(!done\)\{dlState\('الحفظ فشل/.test(html), 'لما ولا آية تنجح بيقول فشل');
ok(/محفوظ '\+ar\(done\)\+' من '\+ar\(urls\.length\)/.test(html), 'النجاح الجزئي بيقول done من الكل');
ok(/dlState\('محفوظ أوفلاين · '\+ar\(done\)\+' آية'\)/.test(html), 'الرسالة الكاملة بتستخدم done');
ok(/if\(!r\|\|!r\.ok\)\{miss\(\);return;\}/.test(html), 'الرد غير الناجح بيتحسب فشل مش نجاح');

// 2) صفحة البداية: مفيش ٢٨٧ كافتراضي
ok(!/\|\|287/.test(html), 'مفيش ||287 في listen.html');
ok(/resumePos\(\)/.test(html) && /startPage=\(_lastPos&&_lastPos\.p\)\?Number\(_lastPos\.p\):1/.test(html), 'البداية من آخر موضع قراءة وإلا أول صفحة');
ok(/if\(!\(startPage>=1&&startPage<=604\)\)startPage=1;/.test(html), 'حدود الصفحة مضبوطة');

// 3) النطاق من حالة الواجهة
ok(/var s0=Number\(curSurah\)\|\|Number\(qs\('surah'\)/.test(html), 'السورة من curSurah أولًا');
ok(/var curA=\(typeof pageAyahs==='function'&&typeof AYIDX!=='undefined'\)/.test(html), 'الآية من الموضع المعروض');

console.log(fails ? `\n${fails} فشل` : '\nكل اختبارات listen نجحت');
process.exit(fails ? 1 : 0);
