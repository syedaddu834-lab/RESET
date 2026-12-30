/* RESET shared local model. Compatible with Android v1.1 JSON records. */
((g)=>{
'use strict';
const MIN=60000, DEFAULT=25;
const key=(v=Date.now())=>{let d=new Date(v);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fromKey=k=>{let m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(k||'');if(!m)return null;let d=new Date(+m[1],+m[2]-1,+m[3]);return key(d)===k?d:null};
const addDays=(v,n)=>{let d=new Date(v);d.setDate(d.getDate()+n);return d};
const midnight=v=>{let d=new Date(v);d.setHours(24,0,0,0);return +d};
const at=(v,h,m)=>{let d=new Date(v);d.setHours(h,m,0,0);return +d};
const time=v=>new Date(v).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
const dateLabel=v=>new Date(v).toLocaleDateString([],{weekday:'short',month:'short',day:'numeric'});
const duration=ms=>{let m=Math.max(0,Math.floor((Number(ms)||0)/MIN));return Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m'};
const countdown=ms=>{let s=Math.max(0,Math.ceil(ms/1000));return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(x=>String(x).padStart(2,'0')).join(':')};
const hhmm=v=>{let d=new Date(v);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
const parseTime=s=>{let m=/^(\d{1,2}):(\d{2})$/.exec(s||'');return m&&+m[1]<24&&+m[2]<60?+m[1]*60+ +m[2]:null};
const interval=n=>Number.isInteger(Number(n))&&Number(n)>=1&&Number(n)<=1440?Number(n):DEFAULT;
const uuid=()=>globalThis.crypto?.randomUUID?.()||String(Date.now())+'-'+Math.random().toString(36).slice(2);
function initial(){return {schema:1,started:key(),movementEnabled:true,routineEnabled:true,movementModelV2:true,movementMinutes:DEFAULT,days:{},alerts:[],habits:[],med:{taken:{}},ui:{theme:null},push:{enabled:false,revision:0},movementCycle:null,timer:null}}
function getDay(s,k=key()){return s.days[k]||(s.days[k]={})}
function active(p,now=Date.now()){return !!(p?.wakeAt&&p?.dueAt&&key(p.wakeAt)===key(now))}
function overdue(p,now=Date.now()){return active(p,now)&&now>=p.dueAt}
function target(p,now=Date.now()){if(!active(p,now)||p.notifiedAt||p.dueAt>=midnight(p.wakeAt))return null;let t=Math.max(p.dueAt,p.snoozeUntil||0);return t<midnight(p.wakeAt)?t:null}
function alert(s,due){let a=s.alerts.find(a=>a.id===due);if(!a){a={id:due,time:due,status:'pending'};s.alerts.push(a)}return a}
function retire(s,now=Date.now()){let p=s.movementCycle;if(p&&!active(p,now)&&p.dueAt<now&&p.dueAt<midnight(p.wakeAt)){let a=alert(s,p.dueAt);if(a.status!=='done')a.status='missed'}for(let a of s.alerts)if(key(a.time)<key(now)&&['pending','snoozed'].includes(a.status))a.status='missed';if(p&&!active(p,now))s.movementCycle=null}
function wake(s,now=Date.now()){if(active(s.movementCycle,now))return false;retire(s,now);let m=interval(s.movementMinutes);s.movementCycle={wakeAt:now,dueAt:now+m*MIN,snoozeUntil:0,notifiedAt:0,cycleMinutes:m};let d=getDay(s,key(now));d.wakeLoggedAt=now;d.wake??=hhmm(now);return true}
function walk(s,now=Date.now(),expected){let p=s.movementCycle;if(!active(p,now)||(expected!=null&&p.dueAt!==expected))return false;if(overdue(p,now)){let a=alert(s,p.dueAt);a.status='done';a.response=now}else{let d=getDay(s,key(now));d.manualBreaks=(d.manualBreaks||0)+1}getDay(s,key(now)).lastWalkAt=now;let m=interval(s.movementMinutes);s.movementCycle={wakeAt:p.wakeAt,dueAt:now+m*MIN,snoozeUntil:0,notifiedAt:0,cycleMinutes:m};return true}
function snooze(s,now=Date.now(),expected){let p=s.movementCycle;if(!s.movementEnabled||!overdue(p,now)||(expected!=null&&p.dueAt!==expected))return false;let a=alert(s,p.dueAt);a.status='snoozed';a.snoozes=(a.snoozes||0)+1;p.snoozeUntil=Math.min(midnight(p.wakeAt),now+5*MIN);p.notifiedAt=0;return true}
function post(s,now=Date.now(),expected,fire){let p=s.movementCycle;if(!s.movementEnabled||!overdue(p,now)||p.snoozeUntil>now||(expected!=null&&p.dueAt!==expected)||(fire!=null&&Math.max(p.dueAt,p.snoozeUntil||0)!==fire)||p.notifiedAt)return false;p.notifiedAt=now;alert(s,p.dueAt).status='pending';return true}
function stats(s,k=key(),now=Date.now()){let o={done:0,missed:0,pending:0};for(let a of s.alerts)if(key(a.time)===k){if(a.status==='done')o.done++;else if(a.status==='missed'||k<key(now))o.missed++;else o.pending++}let p=s.movementCycle;if(overdue(p,now)&&key(p.dueAt)===k&&!s.alerts.some(a=>a.id===p.dueAt))o.pending++;return o}
function sleep(s,bed,wakeTime,now=Date.now()){let a=parseTime(bed),b=parseTime(wakeTime);if(a==null||b==null||a===b)return false;Object.assign(getDay(s,key(now)),{bed,wake:wakeTime,sleepMs:((b-a+1440)%1440)*MIN});wake(s,now);return true}
function startTimer(s,type,label,now=Date.now()){if(s.timer||!['study','exercise'].includes(type))return false;s.timer={type,label:label.trim()||type,start:now,elapsed:0,segments:[]};return true}
function toggleTimer(s,now=Date.now()){let t=s.timer;if(!t)return false;if(t.start){if(now>t.start){t.segments.push({start:t.start,end:now});t.elapsed+=now-t.start}t.start=0}else t.start=now;return true}
function record(s,type,start,end,label){for(let p=start;p<end;){let stop=Math.min(end,midnight(p));if(stop<=p)break;let d=getDay(s,key(p)),k=type+'Ms';d[k]=(d[k]||0)+stop-p;(d.sessions??=[]).push({uuid:uuid(),type,label,start:p,end:stop});p=stop}}
function stopTimer(s,now=Date.now()){let t=s.timer;if(!t)return false;if(t.start&&now>t.start)t.segments.push({start:t.start,end:now});for(let p of t.segments)record(s,t.type,p.start,p.end,t.label);s.timer=null;return true}
function manual(s,type,label,m,now=Date.now()){if(!['study','exercise'].includes(type)||!Number.isInteger(m)||m<1||m>1440)return false;let d=getDay(s,key(now)),k=type+'Ms';d[k]=(d[k]||0)+m*MIN;(d.sessions??=[]).push({uuid:uuid(),type,label:label.trim()||type,start:now,end:now,manual:true,durationMs:m*MIN});return true}
function rehabDay(s,v=Date.now()){let d=fromKey(s.started)||new Date(v);return Math.round((Date.UTC(new Date(v).getFullYear(),new Date(v).getMonth(),new Date(v).getDate())-Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()))/86400000)+1}
function streak(h,now=Date.now()){let n=0;for(let i=0;i<3660;i++){let e=h.entries?.[key(addDays(now,-i))];if(e?.done&&(!h.avoid||!(e.relapses>0)))n++;else if(i||h.avoid&&e?.relapses>0)break}return n}
function exportData(s){let {push,ui,...data}=structuredClone(s);return data}
function importData(raw,old){if(!raw||raw.schema!==1||!fromKey(raw.started)||!raw.days||typeof raw.days!=='object'||Array.isArray(raw.days)||!Array.isArray(raw.alerts)||!Array.isArray(raw.habits)||!raw.med||typeof raw.med!=='object')throw Error('Not a compatible RESET backup');for(let [k,d] of Object.entries(raw.days)){if(!fromKey(k)||!d||typeof d!=='object'||Array.isArray(d))throw Error('Invalid day record');if(d.sessions&&!Array.isArray(d.sessions))throw Error('Invalid sessions')}
for(let h of raw.habits)if(!h||typeof h.id!=='string'||typeof h.name!=='string'||!h.entries||typeof h.entries!=='object')throw Error('Invalid habit record');for(let a of raw.alerts)if(!a||!Number.isFinite(a.id)||!Number.isFinite(a.time)||!['pending','done','missed','snoozed'].includes(a.status))throw Error('Invalid movement record')
let s={...initial(),...raw,ui:old.ui,push:old.push,movementCycle:null,timer:null,movementMinutes:interval(raw.movementMinutes)};delete s.scheduledTest;delete s.nextMovement;delete s.pauseUntil;for(let a of s.alerts)if(['pending','snoozed'].includes(a.status))a.status='missed';return s}
function routineDue(s,now=Date.now()){
 let k=key(now),d=s.days[k]||{},out=[];
 if(!s.routineEnabled)return out;
 let r=rehabDay(s,now);
 if(r>=1&&r<=60){for(let [kind,h,m] of [['rehabAM',11,15],['rehabPM',21,30]]){let t=at(now,h,m);if(now>=t&&now<t+60*MIN&&!d[kind]&&!d[kind+'Reminded'])out.push({id:'rehab-'+k+'-'+(kind==='rehabAM'?'am':'pm'),kind,at:t,cutoff:midnight(now)})}}
 let f=fromKey(s.med.first);if(f)for(let i=0;i<8;i++){if(key(addDays(f,i*7))===k&&now>=at(now,12,0)&&now<at(now,13,0)&&!s.med.taken?.[i]&&!d.medReminded)out.push({id:'med-'+s.med.first+'-'+i,kind:'med',slot:i+1,at:at(now,12,0),cutoff:midnight(now)})}
 return out
}
function routineValid(s,j,now=Date.now()){
 if(!s.routineEnabled||now>=j.cutoff||j.at>now||key(j.at)!==key(now))return false;
 let d=s.days[key(now)]||{};
 if(j.kind==='med'){let f=fromKey(s.med.first);return !!f&&j.id==='med-'+s.med.first+'-'+(j.slot-1)&&key(addDays(f,(j.slot-1)*7))===key(now)&&!s.med.taken?.[j.slot-1]&&!d.medReminded}
 let r=rehabDay(s,now);return ['rehabAM','rehabPM'].includes(j.kind)&&r>=1&&r<=60&&!d[j.kind]&&!d[j.kind+'Reminded']
}
function markRoutine(s,j,now=Date.now()){if(!routineValid(s,j,now))return false;getDay(s,key(now))[j.kind==='med'?'medReminded':j.kind+'Reminded']=true;return true}
function jobs(s,now=Date.now()){let out=[],p=s.movementCycle,t=target(p,now);if(s.movementEnabled&&t!=null)out.push({id:'move-'+p.dueAt+'-'+t,kind:'move',at:Math.max(t,now+1000),dueAt:p.dueAt,fireAt:t,cutoff:midnight(p.wakeAt),minutes:p.cycleMinutes});
if(s.routineEnabled){for(let i=0;i<14;i++){let date=addDays(now,i),k=key(date),d=s.days[k]||{};if(rehabDay(s,date)<1||rehabDay(s,date)>60)continue;for(let [morning,h,m] of [[true,11,15],[false,21,30]]){let v=at(date,h,m);if(v>now&&!d[morning?'rehabAM':'rehabPM']&&!d[(morning?'rehabAM':'rehabPM')+'Reminded'])out.push({id:'rehab-'+k+'-'+(morning?'am':'pm'),kind:morning?'rehabAM':'rehabPM',at:v,cutoff:midnight(date)})}}
let f=fromKey(s.med.first);if(f)for(let i=0;i<8;i++){let d=addDays(f,i*7),v=at(d,12,0);if(v>now&&!s.med.taken?.[i]&&!s.days[key(d)]?.medReminded)out.push({id:'med-'+s.med.first+'-'+i,kind:'med',at:v,cutoff:midnight(d),slot:i+1})}}
if(s.push.testAt&&s.push.testAt>now-120000)out.push({id:'test-'+s.push.testAt,kind:'test',at:Math.max(s.push.testAt,now+1000),cutoff:s.push.testAt+120000});
return out.filter(j=>j.at<j.cutoff).sort((a,b)=>a.at-b.at).slice(0,48)}
g.ResetCore={MIN,DEFAULT,key,fromKey,addDays,midnight,at,time,dateLabel,duration,countdown,hhmm,parseTime,interval,uuid,initial,getDay,active,overdue,target,alert,retire,wake,walk,snooze,post,stats,sleep,startTimer,toggleTimer,record,stopTimer,manual,rehabDay,streak,exportData,importData,jobs,routineDue,routineValid,markRoutine};
})(globalThis);
