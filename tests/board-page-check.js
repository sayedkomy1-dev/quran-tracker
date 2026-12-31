'use strict';
/* صفحة السبورة المستقلة /board.html: مستند منفصل عن التطبيق، لا يلمس أي شاشة موجودة،
   وsw.js لا يستبدلها بصفحة التطبيق عند الفتح. */
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};

const html=read('board.html');
ok(/<html lang="ar" dir="rtl">/.test(html),'الصفحة عربية من اليمين لليسار');
ok(/name="robots" content="noindex,nofollow"/.test(html),'خارج فهرسة البحث');
ok(html.includes('id="root"'),'نقطة تركيب واحدة للصفحة');

const js=(html.match(/src="([^"]+\.js)"/)||[])[1]||'';
const css=(html.match(/href="([^"]+\.css)"/)||[])[1]||'';
ok(/^\/board-assets\/board-[\w-]+\.js$/.test(js),'حزمة JS مبنية في board-assets');
ok(/^\/board-assets\/board-[\w-]+\.css$/.test(css),'ملف CSS مبنى في board-assets');
ok(fs.existsSync(path.join(root,js.replace(/^\//,''))),'الحزمة موجودة فعلًا: '+js);
ok(fs.existsSync(path.join(root,css.replace(/^\//,''))),'ملف الأنماط موجود فعلًا: '+css);
ok(!/<script[^>]+src="(?!\/board-assets\/)/.test(html),'لا تحميل لأي سكربت من التطبيق');

const src=read('board-src/App.tsx');
ok(!/from '@instinct\/files'/.test(src)&&!/from '@instinct\/files'/.test(read('board-src/main.tsx')),'الصفحة لا تعتمد على حزمة المعاينة');
ok(!/localStorage\.setItem/.test(src),'السبورة لا تكتب في مساحة التخزين المحلية للتطبيق');

const sw=read('sw.js');
ok(sw.includes('const SHELL_PAGES=['),'قائمة صفحات التطبيق معرّفة في عامل الخدمة');
const shellLine=(sw.match(/const SHELL_PAGES=\[[^\]]*\]/)||[''])[0];
ok(shellLine&&!shellLine.includes('/board.html'),'board.html ليست صفحة تطبيق (لا تُستبدل بـindex.html)');
const start=sw.indexOf('const standaloneNav=');
ok(start>0,'فرع الصفحات المستقلة موجود');
const block=sw.slice(start,start+900);
ok(/fetchWithTimeout\(req,6000,\{cache:'no-store'\}\)/.test(block),'الصفحة من الشبكة أولًا');
ok(block.indexOf("'./index.html'")===-1,'لا رجوع لصفحة التطبيق داخل الفرع');
ok(sw.includes("-board-page1"),'جيل الكاش تغيّر حتى يصل التحديث للأجهزة المثبّتة');

const pkg=JSON.parse(read('package.json'));
ok(pkg.scripts.test.includes('tests/board-page-check.js'),'الفحص مربوط بسلسلة npm test');

if(fails){console.error('board-page: '+fails+' فشل');process.exit(1);}
console.log('PASS board-page: صفحة مستقلة معزولة، وsw.js لا يستبدلها بصفحة التطبيق');
