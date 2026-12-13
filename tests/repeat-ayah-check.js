'use strict';
/* تكرار الآية ٣/٥/١٠ مع وقفة بين التكرارات، وإيقاف بضغطة واحدة. */
const fs=require('fs'),path=require('path');
const txt=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.error('FAIL '+m);}else console.log('ok   '+m);};
const html=txt('maqraa.html'),reader=txt('js/features/guardian-tahfeez.js'),chooser=txt('js/features/guest-chooser.js'),css=txt('css/platform/guest-chooser.css'),sw=txt('sw.js');
ok(/id="gcAyahRepeat"/.test(html)&&/data-rep="3"/.test(html)&&/data-rep="5"/.test(html)&&/data-rep="10"/.test(html),'أزرار ٣ و٥ و١٠ داخل خيارات');
ok(/id="gcAyahPause"/.test(html)&&/data-pause="4"/.test(html),'وقفة بين التكرارات');
ok(/id="tahfeezAyahRepeat"/.test(html)&&/id="tahfeezAyahPause"/.test(html),'القارئ يقرأ العدد والوقفة');
ok(/const ayahRepeat=clamp\(\$\('tahfeezAyahRepeat'\)\?\.value,1,20,1\)/.test(reader),'التكرار يطبَّق على الآية نفسها');
ok(/ayahRepeat>1\?clamp\(\$\('tahfeezAyahPause'\)\?\.value,1,30,4\)\*1000:150/.test(reader),'الوقفة قبل إعادة الآية');
ok(/wlq:guest:repeat:v1/.test(chooser),'الاختيار محفوظ على الجهاز');
ok(/id="gcStopBar"/.test(html)&&/tahfeezStop/.test(chooser),'إيقاف بضغطة واحدة');
ok(/\.gc-stopbar\{position:fixed/.test(css),'شريط الإيقاف ظاهر فوق كل شيء');
ok(sw.includes('beta29-rc18')&&sw.includes('-apk3'),'جيل الكاش وإصدار القارئ تغيّرا');
if(fails){console.error('repeat-ayah: '+fails+' فشل');process.exit(1);}
console.log('PASS repeat-ayah: ٣/٥/١٠ مع وقفة، وإيقاف بضغطة');
