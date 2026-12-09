'use strict';
const fs=require('fs'),vm=require('vm');
const read=f=>fs.readFileSync(f,'utf8');const ok=(v,m)=>{if(!v)throw new Error(m)};
const index=read('index.html'),app=read('app.js'),feature=read('js/features/assignment-audio-share.js'),css=read('css/platform/assignment-audio-rc17.css'),sw=read('sw.js');
new vm.Script(feature);new vm.Script(app);
for(const kind of ['new','rec','far','surah','juz','hizb','rub']){
  ok(index.includes(`data-audio-kind="${kind}"`),`missing voice-assignment button for ${kind}`);
  ok(index.includes(`data-audio-kind="${kind}" onclick="shareAssignmentAudio('${kind}')"`),`voice button for ${kind} must call shareAssignmentAudio('${kind}')`);
}
ok((index.match(/class="btn btn-out btn-xs assignment-audio-quick"/g)||[]).length===7,'exactly seven voice-assignment buttons (new, near, far, surah, juz, hizb, rub)');
ok((index.match(/id="teacherAssignmentAudioBtn"/g)||[]).length===1,'the original single audio panel button must stay singular');
ok(index.indexOf("data-audio-kind=\"new\"")>index.indexOf("ia27OpenAssignmentText('new')"),'the new-memorization voice button sits after the text button');
ok(index.indexOf("data-audio-kind=\"surah\"")>index.indexOf("ia27OpenReviewListText('surah')"),'the surah voice button sits after the surah text button');
ok(index.indexOf("data-audio-kind=\"juz\"")>index.indexOf("ia27OpenReviewListText('juz')"),'the juz voice button sits after the juz text button');
ok(index.indexOf("data-audio-kind=\"hizb\"")>index.indexOf("reviewKindOpenText('hizb')"),'the hizb voice button sits after the hizb text button');
ok(index.indexOf("data-audio-kind=\"rub\"")>index.indexOf("reviewKindOpenText('rub')"),'the rub voice button sits after the rub text button');
ok(app.includes('function shareAssignmentAudio(kind)'),'app.js must expose shareAssignmentAudio(kind)');
ok(app.includes('ImamTeacherAssignmentAudio?.shareSection'),'app.js must delegate to the section-aware implementation');
ok(feature.includes('shareSection:share'),'feature must expose shareSection');
ok(feature.includes("surah:{heading:'تكليف السورة'"),'the surah assignment kind must be defined');
ok(feature.includes('function resolveSection(kind)')&&feature.includes('function kindOf(item)'),'feature must resolve a section per assignment kind');
ok(feature.includes('currentSignature()!==sectionAtStart'),'the range guard must stay in place');
ok(feature.includes('$(`${key}-f`)')&&feature.includes('$(`${key}-t`)'),'range inputs must be read per kind');
ok(feature.includes('kind:key'),'each queued voice item must record its assignment kind');
ok(css.includes('.assignment-audio-quick'),'voice-assignment button styles missing');
ok(sw.includes("'-audio-quick-portals-rc1'"),'service worker cache must be bumped for the new shell');
console.log('assignment audio kinds: ok');
