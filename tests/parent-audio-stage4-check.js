'use strict';
const fs=require('fs'),vm=require('vm');
const read=f=>fs.readFileSync(f,'utf8');const ok=(v,m)=>{if(!v)throw new Error(m)};
const portal=read('guardian-portal.html'),login=read('guardian-login.html'),view=read('js/features/guardian-portal-view.js'),audio=read('js/features/guardian-audio-assist.js'),exporter=read('js/features/quran-audio-export.js'),experience=read('js/features/guardian-portal-experience.js'),teacher=read('js/features/assignment-audio-share.js'),index=read('index.html'),sw=read('sw.js'),css=read('guardian-portal.css'),tcss=read('guardian-tahfeez.css');
[new vm.Script(view),new vm.Script(audio),new vm.Script(exporter),new vm.Script(experience),new vm.Script(teacher)];
const manifest=JSON.parse(read('guardian-manifest.json'));
ok(manifest.id==='./guardian-portal-app'&&/guardian-login\.html/.test(manifest.start_url)&&manifest.display==='standalone','guardian PWA manifest invalid');
ok(portal.includes('guardian-manifest.json?v=11.2.0-s4')&&login.includes('guardian-manifest.json?v=11.2.0-s4'),'guardian manifest not linked');
ok(portal.includes('portal-quick-nav')&&portal.includes('portalAudioAssist')&&portal.includes('portalAudioReciter'),'guardian portal quick navigation/audio card missing');
ok(portal.includes('data-portal-theme-btn="light"')&&portal.includes('data-portal-theme-btn="dark"')&&portal.includes('data-portal-theme-btn="kids"'),'guardian theme controls missing');
ok(experience.includes('beforeinstallprompt')&&experience.includes('wlq_guardian_theme_v1'),'install/theme persistence missing');
ok(css.includes('data-portal-theme="kids"')&&css.includes('.portal-quick-nav')&&css.includes('.portal-audio-assist'),'portal Stage 4 styles missing');
ok(tcss.includes('child-friendly Tahfeez themes')&&tcss.includes('data-portal-theme="dark"'),'Tahfeez themes missing');
for(const token of ['Alafasy_128kbps','Husary_128kbps','MaherAlMuaiqly128kbps'])ok(exporter.includes(token),`missing audio reciter ${token}`);
ok(exporter.includes('new File')&&exporter.includes('ImamTemporaryMedia.share')&&read('js/features/temporary-media-share.js').includes('navigator.share')&&exporter.includes('audio/mpeg'),'assignment MP3 export/share missing');
ok(audio.includes('Alafasy_128kbps')&&audio.includes('quran-timings-api')&&audio.includes('تعذر قص الكلمة بدقة'),'Mishary correction-word audio/fallback missing');
ok(view.includes('data-pronounce-row')&&view.includes('portalShowCorrections')&&view.includes('ImamGuardianAudio?.setContext'),'guardian correction audio/collapse bridge missing');
ok(index.includes('teacherAssignmentAudioReciter')&&index.includes('shareCurrentAssignmentAudio()'),'teacher assignment audio action missing');
ok(sw.includes('quran-pwa-v11.2.0-parent-audio4')&&sw.includes("'./guardian-manifest.json?v=11.2.0-s4'")&&sw.includes("'./js/features/guardian-audio-assist.js?v=11.2.0-s4'"),'Stage 4 offline shell missing');
ok(view.includes('رمز PIN نفسه يظل صالحًا حتى يغيّره المحفظ'),'PIN/session wording not clarified');

ok(teacher.includes('function assignmentText(item)')&&teacher.includes('رابط الاستماع والتنزيل'),'WhatsApp file share must carry the listen/download link when available');
ok(teacher.includes('await shareFile(item.id)')&&teacher.includes('data-taa-file')&&teacher.includes('إرسال الفويس'),'new assignment action must open the native MP3 share flow');
ok(teacher.includes('g.navigator?.onLine===false')&&teacher.includes('await shareFile(item.id);return;'),'offline assignment audio must remain shareable from local storage');
ok(teacher.includes('فتح واتساب بالرابط')&&teacher.includes('data-taa-open'),'direct guardian chat with the signed listen/download link must remain available');
ok(teacher.includes('رفع رابط الاستماع')&&teacher.includes('data-taa-retry'),'queued offline audio must retain a manual upload retry');

console.log('PASS parent-audio-stage4-check');
