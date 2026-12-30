import webPush from 'web-push';
import {sanitize} from './validate.js';
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
const DAY=86400000;
function cors(r,origin){if(!origin)return r;let h=new Headers(r.headers);h.set('access-control-allow-origin',origin);h.set('vary','Origin');h.set('access-control-allow-methods','GET, POST, OPTIONS');h.set('access-control-allow-headers','content-type, authorization');h.set('access-control-max-age','600');return new Response(r.body,{status:r.status,headers:h})}
export default {async fetch(request,env){
 const origin=request.headers.get('origin'),allowed=env.ALLOWED_ORIGIN;
 if(origin!==allowed)return json({error:'Origin not allowed'},403);
 const path=new URL(request.url).pathname;
 if(request.method==='OPTIONS')return cors(new Response(null,{status:204}),allowed);
 if(path==='/public-key'&&request.method==='GET')return cors(env.VAPID_PUBLIC_KEY?json({publicKey:env.VAPID_PUBLIC_KEY}):json({error:'VAPID is not configured'},503),allowed);
 if(path!=='/schedule'||request.method!=='POST')return cors(json({error:'Not found'},404),allowed);
 if(!env.VAPID_PUBLIC_KEY||!env.VAPID_PRIVATE_KEY)return cors(json({error:'VAPID is not configured'},503),allowed);
 let auth=/^Bearer ([a-f0-9]{64})$/.exec(request.headers.get('authorization')||'');
 if(!auth)return cors(json({error:'Authorization required'},401),allowed);
 try{
  let text=await request.text();if(text.length>40000)return cors(json({error:'Schedule too large'},413),allowed);
  let schedule=sanitize(JSON.parse(text)),id=env.REMINDERS.idFromName(auth[1]),stub=env.REMINDERS.get(id);
  return cors(await stub.fetch('https://queue.internal/schedule',{method:'POST',body:JSON.stringify(schedule)}),allowed);
 }catch(e){return cors(json({error:'Invalid schedule or temporary backend error'},400),allowed)}
}};
export class ReminderQueue{
 constructor(ctx,env){this.ctx=ctx;this.env=env;this.tail=Promise.resolve()}
 serial(fn){let run=this.tail.then(fn,fn);this.tail=run.catch(()=>{});return run}
 async fetch(req){return this.serial(async()=>{
  let p=await req.json(),now=Date.now(),old=await this.ctx.storage.get('queue');
  if(old&&old.revision>=p.revision)return json({ok:true,revision:old.revision});
  let sent=old?.sent||{};for(let id in sent)if(sent[id]<now-3*DAY)delete sent[id];
  let q={...p,sent,updated:now,jobs:p.jobs.filter(j=>!sent[j.id]&&j.cutoff>now)};
  await this.ctx.storage.put('queue',q);await this.arm(q);return json({ok:true,revision:q.revision,scheduled:q.jobs.length})
 })}
 async arm(q){let earliest=q.jobs.reduce((v,j)=>Math.min(v,j.at),Infinity);await this.ctx.storage.setAlarm(Number.isFinite(earliest)?Math.max(Date.now()+10,earliest):Math.max(Date.now()+60000,q.updated+60*DAY))}
 async alarm(){return this.serial(async()=>{
  let q=await this.ctx.storage.get('queue');if(!q)return;let now=Date.now();
  if(!q.jobs.length&&now>=q.updated+60*DAY){await this.ctx.storage.deleteAll();await this.ctx.storage.deleteAlarm();return}
  q.jobs=q.jobs.filter(j=>j.cutoff>now);let ready=q.jobs.filter(j=>j.at<=now).sort((a,b)=>a.at-b.at).slice(0,4);
  for(let job of ready){
   let status=0;
   try{
    let options={TTL:Math.max(1,Math.min(3600,Math.floor((job.cutoff-Date.now())/1000))),urgency:'high',vapidDetails:{subject:this.env.VAPID_SUBJECT,publicKey:this.env.VAPID_PUBLIC_KEY,privateKey:this.env.VAPID_PRIVATE_KEY}};
    let generated=webPush.generateRequestDetails(q.subscription,JSON.stringify(job),options);
    const res=await fetch(generated.endpoint,{method:generated.method,headers:generated.headers,body:generated.body,redirect:'error',signal:AbortSignal.timeout(10000)});status=res.status;await res.body?.cancel();
   }catch{/* retry until cutoff */}
   if(status===404||status===410){q.jobs=[];break}
   if(status>=200&&status<300){q.sent[job.id]=Date.now();q.jobs=q.jobs.filter(j=>j.id!==job.id)}
   else{let delay=status===429?180000:60000;job.at=Date.now()+delay;if(job.at>=job.cutoff||status>=400&&status<500&&status!==429)q.jobs=q.jobs.filter(j=>j.id!==job.id)}
   await this.ctx.storage.put('queue',q)
  }
  await this.ctx.storage.put('queue',q);await this.arm(q)
 })}
}
