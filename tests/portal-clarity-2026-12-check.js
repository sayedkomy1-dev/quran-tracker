'use strict';
const fs=require('fs'),vm=require('vm');
const read=f=>fs.readFileSync(f,'utf8');const ok=(v,m)=>{if(!v)throw new Error(m)};
const css=read('css/platform/portal-clarity-2026-12.css'),js=read('js/features/portal-clarity.js'),sw=read('sw.js');
const pages=['guardian-portal.html','maqraa.html','guest-practice.html','academy-portals.html'];
new vm.Script(js);
for(const page of pages){
  const html=read(page);
  ok(html.includes('css/platform/portal-clarity-2026-12.css?v=portal-clarity-rc1'),`${page} must load the portal clarity styles`);
  ok(html.includes('js/features/portal-clarity.js?v=portal-clarity-rc1'),`${page} must load the portal clarity layer`);
}
for(const token of ['.pc-hero','.pc-hero-actions','.pc-guide','.pc-steps','.pc-font-toggle','body.pc-large','@media (prefers-reduced-motion:reduce)']){
  ok(css.includes(token),`clarity styles missing ${token}`);
}
for(const token of ["'بوابة الأسرة'","'مساحة مفتوحة للجميع'","كيف تستخدم هذه الصفحة في ٣ خطوات","wlq_portal_font_v1","guardianGoTo","openGuardianTahfeez"]){
  ok(js.includes(token),`clarity layer missing ${token}`);
}
ok(!/fetch\(|supabase|\.students\b/.test(js),'clarity layer must not touch data or network');
ok(js.includes('function enhanceHero')&&js.includes('insertAdjacentElement')&&js.includes('pc-reveal'),'hero enhancement, insertion and reveal must be present');
ok(!js.includes('pc-banner'),'the clarity layer must restyle the existing hero instead of adding a second banner block');
ok(js.includes("d.readyState==='loading'")&&js.includes('PortalClarity'),'clarity layer must boot defensively and expose itself');
ok(sw.includes("'./js/features/portal-clarity.js?v=portal-clarity-rc1'")&&sw.includes("'./css/platform/portal-clarity-2026-12.css?v=portal-clarity-rc1'"),'service worker must precache the clarity layer');
ok(sw.includes("'-audio-quick-portals-rc1'"),'service worker cache must carry the rc31 release marker');
console.log('portal clarity layer: ok');
