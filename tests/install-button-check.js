'use strict';
/* زر تثبيت التطبيق: يظهر لمن لم يثبّت، ويختفي نهائيًا بعد التثبيت، وشرح يدوي بدل زر معطّل. */
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f));
const txt=f=>read(f).toString('utf8');
let fails=0;
const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};

const html=txt('maqraa.html'), js=txt('js/features/install-app.js'), css=txt('css/platform/install-app.css'), sw=txt('sw.js');
const man=JSON.parse(txt('maqraa.webmanifest'));

// 1) البيان صحيح قبل أي زر
ok(man.name&&man.short_name,'الاسم والاسم القصير');
ok(man.start_url&&man.start_url.indexOf('maqraa.html')>-1,'start_url يفتح المقرأة نفسها');
ok(man.display==='standalone'&&man.scope,'display standalone ونطاق');
ok(/^#[0-9a-f]{6}$/i.test(man.theme_color)&&/^#[0-9a-f]{6}$/i.test(man.background_color),'لونا الواجهة والخلفية');
ok(man.lang==='ar'&&man.dir==='rtl','اللغة والاتجاه');
const sizes=(man.icons||[]).map(i=>i.sizes);
ok(sizes.includes('192x192')&&sizes.includes('512x512'),'أيقونتان ١٩٢ و٥١٢');
const dims=f=>{const b=read(f);return b.readUInt32BE(16)+'x'+b.readUInt32BE(20);};
const big=(man.icons||[]).find(i=>i.sizes==='512x512'), mid=(man.icons||[]).find(i=>i.sizes==='192x192');
ok(big&&dims(big.src.replace('./',''))===big.sizes,'أيقونة ٥١٢ بمقاسها الحقيقي');
ok(mid&&dims(mid.src.replace('./',''))===mid.sizes,'أيقونة ١٩٢ بمقاسها الحقيقي');

// 2) الزر وربطه بالحدث
ok(/data-install-slot/.test(html),'مكان الزر موجود في الصفحة');
ok(/beforeinstallprompt/.test(js)&&/e\.preventDefault\(\)/.test(js)&&/deferred\.prompt\(\)/.test(js),'يلتقط الحدث ويستدعي prompt');
ok(/appinstalled/.test(js),'يستمع لحدث التثبيت');
ok(/navigator\.standalone===true/.test(js),'آيفون: navigator.standalone');
ok(/\(display-mode: standalone\)/.test(js)&&/\(display-mode: minimal-ui\)/.test(js),'وضع التطبيق من matchMedia');
ok(/\(display-mode: standalone\),\(display-mode: minimal-ui\),\(display-mode: fullscreen\)/.test(css),'وضع التطبيق في CSS يخفيه أيضًا');
ok(/wlq:install:done:v1/.test(js),'يتذكر من ثبّت فلا يراه مرة أخرى');
ok(/إضافة إلى الشاشة الرئيسية/.test(js)&&/زر المشاركة/.test(js),'شرح آيفون اليدوي بالعربية الفصحى');
ok(/تثبيت التطبيق/.test(js),'شرح أندرويد اليدوي');
ok(/setTimeout\(\(\)=>\{if\(!shown&&!deferred&&!isStandalone\(\)\)mount\(\);\},2000\)/.test(js),'لا زر ميت: بعد ثانيتين يُعرض الشرح إن لم يأتِ الحدث');
ok(!/position:fixed/.test(css),'لا شريط عائم يغطي المحتوى');

// 3) الأصول في ذاكرة التطبيق
ok(sw.includes("'./js/features/install-app.js?v=install-app1'")&&sw.includes("'./css/platform/install-app.css?v=install-app1'"),'الملفان داخل sw.js');
ok(sw.includes('-install-app1'),'جيل الكاش تغيّر');

if(fails){console.error('install-button: '+fails+' فشل');process.exit(1);}
console.log('PASS install-button: بيان صحيح، زر يظهر ويتخفى بعد التثبيت، وشرح عربي بدل زر معطّل');
