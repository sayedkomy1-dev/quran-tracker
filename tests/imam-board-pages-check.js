'use strict';
/* فحص صفحات السبورة: صفحات متعددة داخل السبورة، كل صفحة برسمها وملاحظاتها ونطاق آياتها،
   والتصدير يشمل كل الصفحات. لا يلمس سير الحصة ولا أزراره. */
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const assert=(c,m)=>{if(!c)throw new Error(m);};

const js=read('js/features/imam-smart-board.js');
const css=read('imam-smart-board.css');

assert(/pages:\[\],pageIndex:0/.test(js),'board state must carry pages');
assert(/function pageAdd\(\)/.test(js)&&/function pageGoto\(/.test(js)&&/function pageSave\(/.test(js),'page model functions required');
assert(/function renderPager\(/.test(js),'pager renderer required');
assert(/case 'pageAdd':pageAdd\(\)/.test(js),'add-page command must be wired');
assert(/case 'pagePrev':pageGoto\(b\.pageIndex-1\)/.test(js)&&/case 'pageNext':pageGoto\(b\.pageIndex\+1\)/.test(js),'arrows must be wired');
assert(/data-cmd="pageAdd"/.test(js)&&/data-cmd="pagePrev"/.test(js)&&/data-cmd="pageNext"/.test(js),'pager buttons must exist in the shell');
assert(/id="ib-page-counter"/.test(js)&&/id="ib-page-title"/.test(js),'page counter and page name field required');
assert(/pageSave\(\);const record=/.test(js),'flush must persist the active page first');
assert(/pages:b\.pages,pageIndex:b\.pageIndex/.test(js),'draft record must store pages');
assert(/pages:Array\.isArray\(p\.pages\)\?p\.pages:\[\]/.test(js),'loading a draft must restore pages');
assert(/b\.pages=\[\];b\.pageIndex=0/.test(js),'a new student or session must start from a single page');
assert(/pages\.length>=12/.test(js),'a page cap is required');
assert(/function drawingSvg\(/.test(js),'drawings must be serialisable for export');
assert(/pageHtml=pages\.map/.test(js),'export must cover every page');
assert(/pages\.length>1\?'-pages':''/.test(js),'export filename must show multi-page');
assert(/\.ib-pager\{/.test(css),'pager styles required');
assert(!/data-cmd="(save|finish|session)"[\s\S]{0,80}page/i.test(js),'pages must not hijack lesson commands');
console.log('imam-board-pages-check: ok');
