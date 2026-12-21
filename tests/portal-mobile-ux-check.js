'use strict';
// Static guards run in CI; optional Chromium mode renders real markup and CSS,
// with all scripts, network, accounts and storage disabled.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const maqraa=read('maqraa.html'),guardian=read('guardian-login.html');
const m=maqraa.slice(maqraa.indexOf('/* MQ-MOBILE-UX5:'),maqraa.indexOf('@media(prefers-reduced-motion:reduce)'));
const g=guardian.slice(guardian.indexOf('/* GP-MOBILE-UX5:'),guardian.indexOf('.guardian-forgot-state a{'));
assert.match(m,/@media\(max-width:480px\)/);
assert.match(m,/\.gc-top-actions button,[\s\S]*\.gc-opt-row \.gc-switch\{min-height:44px;min-width:44px\}/);
assert.match(m,/\.gc-pills\{flex-wrap:wrap\}/);
assert.match(m,/max-height:88dvh/);
assert.match(m,/safe-area-inset-bottom/);
assert.match(g,/@media\(max-width:480px\)/);
assert.match(g,/\.gp-entry-tools,\.gp-login-foot\{flex-wrap:wrap\}/);
assert.match(g,/\.pin-wrap \.pin-eye\{margin-top:0;min-height:48px;flex:none\}/);
assert.match(maqraa,/@media\(min-width:1024px\)\{html\[data-maqraa\] #gcContinue\{[^}]*max-width:560px/);
console.log('PASS mobile CSS guards (touch targets, wrapping, safe area, desktop resume rule)');

function fixture(html){
  // Preserve style cascade/order; remove executable scripts and externally loaded assets.
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
    .replace(/<link\b[^>]*>/gi,tag=>{
      if(!/rel=["']stylesheet["']/i.test(tag))return '';
      const src=tag.match(/href=["']([^"'?]+)/i)?.[1];
      return src?'<style>'+read(src)+'</style>':'';
    });
}
async function browserTest(){
  const {chromium}=require('playwright');
  const opts=process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{};
  const browser=await chromium.launch(opts);
  try{
    for(const width of [320,390,480,768,1440]){
      const page=await browser.newPage({viewport:{width,height:844}});
      await page.route('**/*',route=>route.abort());
      for(const theme of ['light','dark']){
        await page.setContent(fixture(guardian));
        await page.evaluate(t=>document.documentElement.dataset.portalTheme=t,theme);
        const login=await page.evaluate(()=>{
          const bounds=s=>[...document.querySelectorAll(s)].filter(n=>n.getClientRects().length).map(n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,h:r.height};});
          return {scroll:document.documentElement.scrollWidth,buttons:bounds('.gp-entry-tools button,.gp-login-foot button,.gp-login-foot a,.pin-eye')};
        });
        assert.ok(login.scroll<=width+1,'guardian horizontal overflow '+JSON.stringify({width,theme,login}));
        if(width<=480)for(const b of login.buttons)assert.ok(b.left>=-1&&b.right<=width+1&&b.h>=43.9,JSON.stringify({width,theme,b}));
        await page.setContent(fixture(maqraa));
        await page.evaluate(t=>{
          document.documentElement.dataset.portalTheme=t;
          const sheet=document.getElementById('gcSheetOptions');sheet.classList.add('open');sheet.setAttribute('aria-hidden','false');
        },theme);
        const result=await page.evaluate(()=>{
          const card=document.querySelector('#gcContinue').getBoundingClientRect();
          const sheet=document.querySelector('#gcSheetOptions .gc-sheet-card').getBoundingClientRect();
          const body=document.querySelector('#gcSheetOptions .gc-sheet-body');
          const buttons=[...document.querySelectorAll('#gcSheetOptions .gc-sheet-head button,#gcSheetOptions .gc-opt-row .gc-pill,#gcSheetOptions .gc-opt-row .gc-pills button,#gcSheetOptions .gc-opt-row .gc-switch')].filter(n=>n.getClientRects().length).map(n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,h:r.height,w:r.width};});
          return {scroll:document.documentElement.scrollWidth,sheetWidth:sheet.width,bodyOverflow:body.scrollWidth-body.clientWidth,cardWidth:card.width,center:Math.abs(card.left+card.width/2-innerWidth/2),buttons};
        });
        assert.ok(result.scroll<=width+1&&result.bodyOverflow<=1&&result.sheetWidth<=width+1,'maqraa overflow '+JSON.stringify({width,theme,result}));
        if(width<=480)for(const b of result.buttons)assert.ok(b.left>=-1&&b.right<=width+1&&b.h>=43.9&&b.w>=43.9,JSON.stringify({width,theme,b}));
        if(width===1440)assert.ok(result.cardWidth<=560&&result.center<=1,'desktop resume card regression');
        console.log('PASS browser',width,theme);
      }
      await page.close();
    }
  }finally{await browser.close();}
}
if(process.argv.includes('--browser'))browserTest().catch(e=>{console.error(e);process.exitCode=1;});
