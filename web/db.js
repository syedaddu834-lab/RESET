/* Atomic shared store for app and service worker. */
((g)=>{
let promise;
function open(){return promise??=new Promise((ok,no)=>{const req=indexedDB.open('reset-universal-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('data');req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error)})}
async function read(){let db=await open();return new Promise((ok,no)=>{let r=db.transaction('data','readonly').objectStore('data').get('state');r.onsuccess=()=>ok(r.result||ResetCore.initial());r.onerror=()=>no(r.error)})}
async function change(fn,{reschedule=false}={}){let db=await open();return new Promise((ok,no)=>{let tx=db.transaction('data','readwrite'),store=tx.objectStore('data'),r=store.get('state'),result; r.onsuccess=()=>{try{let s=r.result||ResetCore.initial(),replacement=fn(s);if(replacement&&typeof replacement==='object'&&replacement.schema===1)s=replacement;if(reschedule){s.push??={enabled:false,revision:0};s.push.revision=Math.max(Date.now(),(s.push.revision||0)+1)}result=s;store.put(s,'state')}catch(e){tx.abort();no(e)}};tx.oncomplete=()=>ok(result);tx.onerror=()=>no(tx.error);tx.onabort=()=>no(tx.error||Error('Storage transaction aborted'))})}
g.ResetDB={read,change};
})(globalThis);
