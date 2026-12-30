importScripts('./core.js','./db.js','./config.js','./push-client.js');
const CACHE='reset-universal-110-v1';
const ASSETS=['./','./index.html','./style.css','./core.js','./db.js','./app.js','./config.js','./push-client.js','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('reset-universal-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{let u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.pathname.startsWith(new URL(self.registration.scope).pathname))return;
 e.respondWith((async()=>{try{let r=await fetch(e.request);if(r.ok){let cache=await caches.open(CACHE);await cache.put(e.request,r.clone())}return r}catch{let cached=await caches.match(e.request);return cached||(e.request.mode==='navigate'?await caches.match('./index.html'):Response.error())}})());
});
async function publishChange(){for(let c of await clients.matchAll({type:'window',includeUncontrolled:true}))c.postMessage({type:'reset-changed'})}
const notify=(title,body,data,actions=[],tag='reset-reminder')=>self.registration.showNotification(title,{body,tag,icon:'./icons/icon-192.png',badge:'./icons/icon-192.png',data,actions});
self.addEventListener('push',e=>{e.waitUntil((async()=>{
 let msg={};try{msg=e.data?.json()||{}}catch{}
 let s=await ResetDB.read(),now=Date.now();
 if(msg.kind==='move'){
   let p=s.movementCycle,valid=s.push.enabled&&s.movementEnabled&&ResetCore.overdue(p,now)&&p.dueAt===msg.dueAt&&Math.max(p.dueAt,p.snoozeUntil||0)===msg.fireAt&&!p.notifiedAt&&now<ResetCore.midnight(p.wakeAt);
   if(valid){let applied=false;await ResetDB.change(x=>{applied=ResetCore.post(x,now,msg.dueAt,msg.fireAt)},{reschedule:true});if(applied){await notify('Time to walk','Your movement timer is overdue. Confirm after you have moved.',{kind:'move',dueAt:msg.dueAt,fireAt:msg.fireAt},[{action:'snooze',title:'Snooze'},{action:'walked',title:'I walked'}],'reset-movement');await publishChange();await ResetPush.sync();return}}
   // Web Push subscriptions require visible notifications. A rare stale queued push is not treated as a new overdue cycle.
   await notify('RESET · reminder updated','Open RESET to view your current timer.',{kind:'info'},[],'reset-update');return
 }
 if(msg.kind==='test'&&s.push.enabled&&s.push.testAt){await ResetDB.change(x=>{x.push.lastTest=now;x.push.testAt=null},{reschedule:true});await notify('RESET background test','The push reached this device. Your movement timer is unchanged.',{kind:'test'},[],'reset-test');await publishChange();await ResetPush.sync();return}
 let valid=false;if(s.push.enabled)await ResetDB.change(x=>{valid=ResetCore.markRoutine(x,msg,now)},{reschedule:true});if(!valid){await notify('RESET · reminder updated','Open RESET to check your current routine.',{kind:'info'},[],'reset-update');return}
 let title=msg.kind==='rehabAM'?'Morning rehabilitation':msg.kind==='rehabPM'?'Evening rehabilitation':msg.kind==='med'?'Vitamin D reminder':'RESET';
 await notify(title,msg.kind==='med'?'Take only your prescribed weekly dose if due and not already taken.':'Open RESET to review your routine.',{kind:msg.kind},[],msg.id||'reset-routine');await publishChange();await ResetPush.sync();
})())});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil((async()=>{
 let d=e.notification.data||{};
 if(d.kind==='move'&&['walked','snooze'].includes(e.action)){
   let handled=false;await ResetDB.change(s=>{handled=e.action==='walked'?ResetCore.walk(s,Date.now(),d.dueAt):ResetCore.snooze(s,Date.now(),d.dueAt)},{reschedule:true});
   if(handled){await publishChange();await ResetPush.sync();return}
 }
 let list=await clients.matchAll({type:'window',includeUncontrolled:true});let c=list.find(x=>x.url.startsWith(self.registration.scope));if(c){await c.focus();c.postMessage({type:'reset-changed'})}else await clients.openWindow(self.registration.scope);
})())});
