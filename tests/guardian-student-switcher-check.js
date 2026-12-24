const fs=require('fs');
const html=fs.readFileSync('guardian-portal.html','utf8');
const js=fs.readFileSync('js/features/guardian-portal-view.js','utf8');
const css=fs.readFileSync('guardian-portal.css','utf8');
function assert(ok,msg){if(!ok)throw new Error(msg)}
assert(html.includes('portalStudentChoices'),'student choices container missing');
assert(!html.includes('id="portalStudentSelect"'),'legacy native student select should be removed');
assert(js.includes('data-student-index'),'student choice data index missing');
assert(js.includes("addEventListener('click'"),'student choice click handler missing');
assert(js.includes('(onPick||selectSessionStudent)(btn.dataset.studentIndex)'),'student switching handler is not wired');
assert(css.includes('.portal-student-choice.active'),'active student button styling missing');
console.log('guardian-student-switcher-check: PASS');

// Exercise the actual public portal controller with synthetic session snapshots.
const vm=require('node:vm');
async function sessionUX(){
  const token='aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
  const key='wlq_guardian_portal_session_v1';
  function fixture(){
    const els=new Map(),pending=[],storage=new Map(),timers=new Map(),redirects=[];
    let seq=0;
    const el=id=>{
      if(!els.has(id))els.set(id,{hidden:true,disabled:false,textContent:'',innerHTML:'',style:{},querySelectorAll:()=>[],addEventListener(){}});
      return els.get(id);
    };
    const location={hash:'#s='+token,pathname:'/guardian-portal.html',search:'',replace:x=>redirects.push(x)};
    const navigator={onLine:true};
    const context={console,URLSearchParams,AbortController,location,navigator,
      document:{getElementById:el},
      sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
      localStorage:{setItem(){throw Error('session must not use persistent storage');}},
      history:{replaceState(_a,_b,url){location.hash=url.slice(url.indexOf('#'));}},
      setTimeout:fn=>{timers.set(++seq,fn);return seq;},clearTimeout:i=>timers.delete(i),
      fetch:(url,opts)=>new Promise((resolve,reject)=>pending.push({url,opts,resolve:data=>resolve({ok:true,json:async()=>data}),reject}))
    };
    vm.createContext(context);vm.runInContext(js,context);
    return {context,el,pending,storage,location,navigator,redirects,timeout:()=>[...timers.values()].forEach(f=>f())};
  }
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  const row=(name,ref)=>({student_ref:ref,snapshot:{v:1,academy:{name:'اختبار'},student:{name},metrics:{},visibility:{finance:false}}});
  const a=row('طالب أ','a'),b=row('طالب ب','b');
  const f=fixture();
  assert(f.pending.length===1&&f.el('portalRefreshBtn').disabled&&f.el('portalSessionWait').hidden===false,'initial session must show loading even before content');
  assert(f.storage.get(key)===token&&f.location.hash==='#guardian','session fragment must be removed after capture');
  f.pending[0].resolve({students:[a,b]});await flush();
  assert(f.el('portalStudent').textContent==='طالب أ'&&!f.el('portalRefreshBtn').disabled,'valid session must open');
  f.context.portalSelectStudent(1);
  assert(f.el('portalStudent').textContent==='طالب ب','student switch failed');
  const refresh=f.context.portalRefresh();await f.context.portalRefresh();
  assert(f.pending.length===2,'overlapping refresh must not duplicate request');
  f.pending[1].resolve({students:[b,a]});await refresh;
  assert(f.el('portalStudent').textContent==='طالب ب','refresh must preserve selected student by reference, not index');
  f.navigator.onLine=false;await f.context.portalRefresh();
  assert(f.pending.length===2&&f.storage.get(key)===token&&!f.el('portalRetrySession').hidden&&f.el('portalContent').hidden,'temporary offline error must retain session, offer retry and hide data');
  f.navigator.onLine=true;
  const timeout=f.context.portalRefresh();f.timeout();await timeout;
  assert(f.pending[2].opts.signal.aborted&&f.storage.get(key)===token&&!f.el('portalRetrySession').hidden&&!f.el('portalRefreshBtn').disabled,'timeout must retain retryable session');
  const retry=f.context.portalRefresh();f.pending[3].resolve({students:[a,b]});await retry;
  assert(f.el('portalStudent').textContent==='طالب ب'&&!f.el('portalContent').hidden,'retry should restore selected student');
  const inflight=f.context.portalRefresh();const logout=f.context.portalLogout();
  assert(!f.storage.has(key)&&f.el('portalContent').hidden,'logout must clear local session before waiting');
  f.pending[4].resolve({students:[a,b]});await inflight;
  assert(f.el('portalContent').hidden&&!f.storage.has(key),'late session response must not reopen logged-out content or restore token');
  f.pending[5].resolve({ok:true});await logout;assert(f.redirects[0]==='guardian-login.html','logout redirect missing');
  const expired=fixture();expired.pending[0].resolve({students:[]});await flush();
  assert(!expired.storage.has(key)&&!expired.el('portalLoginAgain').hidden&&expired.el('portalRetrySession').hidden,'expired session must request login, not retry stale token');
  console.log('guardian session continuity PASS: selection, offline retry, timeout, logout race, expiry');
}
sessionUX().catch(err=>{console.error(err);process.exitCode=1;});
