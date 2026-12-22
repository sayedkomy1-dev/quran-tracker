const BASE='https://mushaf-sync.sayedkomy1.workers.dev';
const call=async(p,b,h={})=>{const r=await fetch(BASE+p,{method:b?'POST':'GET',headers:{'content-type':'application/json','user-agent':'probe/1',...h},body:b?JSON.stringify(b):undefined});let j=null;try{j=await r.json()}catch{};return {s:r.status,b:j};};
for (const n of [4,6,8,10,12,16,20,25,30,40]) {
  const reg=await call('/api/register',{}); const H={'x-sync-code':reg.b.code};
  const items=Array.from({length:n},(_,i)=>({kind:'k',item_id:'i'+i,base_rev:0,payload:'{"a":1}'}));
  const r=await call('/api/push',{protocol:2,items},H);
  console.log(String(n).padStart(4), r.s, JSON.stringify(r.b).slice(0,120));
}
