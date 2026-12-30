((g)=>{
const url=()=>String(g.RESET_CONFIG?.backendUrl||'').trim().replace(/\/$/,'');
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
function decode(s){s=s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=');return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
async function call(route,opts){if(!url())throw Error('Push backend not configured');let r=await fetch(url()+route,{cache:'no-store',...opts});if(!r.ok)throw Error('Push server returned '+r.status);return r.json()}
async function info(){return call('/public-key')}
async function sync(){
 let s=await ResetDB.read(),p=s.push||{};if(!url()||!p.token||!p.subscription)return {configured:!!url(),synced:false};
 let revision=p.revision||0;
 const body={revision,subscription:p.subscription,jobs:p.enabled?ResetCore.jobs(s):[]};
 try{
  let reply=await call('/schedule',{method:'POST',headers:{'content-type':'application/json','authorization':'Bearer '+p.token},body:JSON.stringify(body)});
  await ResetDB.change(x=>{if(x.push.revision===revision){x.push.syncAt=Date.now();x.push.syncError=null}});return {configured:true,synced:true,reply};
 }catch(e){await ResetDB.change(x=>{if(x.push.revision===revision)x.push.syncError=e.message});return {configured:true,synced:false,error:e.message}}
}
async function enable(reg,publicKey){
 if(!reg?.pushManager)throw Error('Web Push is unavailable. On iPhone install RESET to Home Screen and open it from its icon.');
 const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decode(publicKey)});
 await ResetDB.change(s=>{s.push={...s.push,enabled:true,token:s.push.token||token(),subscription:sub.toJSON(),syncError:null};if(s.movementCycle&&ResetCore.overdue(s.movementCycle))s.movementCycle.notifiedAt=0},{reschedule:true});
 return sync()
}
async function disable(reg){await ResetDB.change(s=>{s.push.enabled=false},{reschedule:true});let result=await sync();let sub=await reg?.pushManager?.getSubscription();if(sub)await sub.unsubscribe();if(!result.synced&&result.configured)await ResetDB.change(s=>{s.push.syncError='Server cancellation could not be confirmed; unsubscribing blocks future deliveries on this device.'});return result}
g.ResetPush={url,info,sync,enable,disable};
})(globalThis);
