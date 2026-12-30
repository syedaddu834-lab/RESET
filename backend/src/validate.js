const MIN=60000,DAY=1440*MIN,types=new Set(['move','rehabAM','rehabPM','med','test']);
export function sanitize(input,now=Date.now()){
 if(!input||!Number.isSafeInteger(input.revision)||input.revision<0||!Array.isArray(input.jobs)||input.jobs.length>48)throw Error('Invalid schedule');
 const sub=input.subscription;
 if(!sub||typeof sub.endpoint!=='string'||sub.endpoint.length>2048||typeof sub.keys?.p256dh!=='string'||typeof sub.keys?.auth!=='string'||!/^[A-Za-z0-9_-]{80,100}$/.test(sub.keys.p256dh)||!/^[A-Za-z0-9_-]{20,30}$/.test(sub.keys.auth))throw Error('Invalid subscription');
 const u=new URL(sub.endpoint);
 const allowed=u.hostname==='fcm.googleapis.com'||u.hostname==='updates.push.services.mozilla.com'||u.hostname==='web.push.apple.com'||u.hostname.endsWith('.push.apple.com')||u.hostname.endsWith('.notify.windows.com');
 if(!allowed||u.protocol!=='https:'||u.port||u.username||u.password)throw Error('Unsupported push endpoint');
 let ids=new Set(),jobs=[];
 for(let j of input.jobs){
  if(!j||!types.has(j.kind)||typeof j.id!=='string'||!/^[a-zA-Z0-9-]{1,80}$/.test(j.id)||ids.has(j.id)||!Number.isSafeInteger(j.at)||!Number.isSafeInteger(j.cutoff)||j.cutoff<=j.at||j.at>now+60*DAY||j.cutoff>now+61*DAY||j.at<now-5*MIN)continue;
  let job={id:j.id,kind:j.kind,at:j.at,cutoff:j.cutoff};
  if(j.kind==='move'){if(!Number.isSafeInteger(j.dueAt)||!Number.isSafeInteger(j.fireAt)||j.fireAt<j.dueAt||j.fireAt>j.at||!Number.isInteger(j.minutes)||j.minutes<1||j.minutes>1440)continue;Object.assign(job,{dueAt:j.dueAt,fireAt:j.fireAt,minutes:j.minutes})}
  if(j.kind==='med'){if(!Number.isInteger(j.slot)||j.slot<1||j.slot>8)continue;job.slot=j.slot}
  ids.add(j.id);jobs.push(job);
 }
 return {revision:input.revision,subscription:{endpoint:sub.endpoint,keys:{p256dh:sub.keys.p256dh,auth:sub.keys.auth}},jobs};
}
