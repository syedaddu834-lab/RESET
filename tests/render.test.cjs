const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
let env={console,Date,Math,structuredClone,crypto:globalThis.crypto,setTimeout,clearTimeout,navigator:{},location:{hash:''},matchMedia:()=>({matches:false}),document:{querySelector:()=>({addEventListener:()=>{}}),addEventListener:()=>{}},window:{addEventListener:()=>{}},ResetDB:{},ResetPush:{url:()=>''}};
env.globalThis=env;vm.createContext(env);vm.runInContext(fs.readFileSync(__dirname+'/../web/core.js','utf8'),env);
let app=fs.readFileSync(__dirname+'/../web/app.js','utf8').split('(async()=>{try{S=await D.read();')[0];
// Exercise view functions in isolation without pretending to run a browser.
vm.runInContext(app+'\nS=C.initial();S.ui.theme="classic";',env);
for(let view of ['today','timers','habits','stats','settings']){let html=vm.runInContext(view+'()',env);assert(html.includes('<h1>'));assert(html.includes('class="card'));assert(!html.includes('undefined'))}
vm.runInContext('S.ui.theme="blush";C.wake(S);C.getDay(S).pain=4;C.manual(S,"study","<script>bad</script>",60);S.habits.push({id:"abc",name:"<img src=x>",avoid:true,entries:{}});',env);
let html=vm.runInContext('timers()',env);assert(html.includes('&lt;script&gt;'));assert(!html.includes('<script>bad'));
html=vm.runInContext('habits()',env);assert(html.includes('&lt;img'));assert(!html.includes('<img src=x>'));
assert(vm.runInContext('stats()',env).includes('4.0/10'));
assert(vm.runInContext('themeOptions(true)',env).includes('Female'));
console.log('View smoke tests passed: all five screens, theme labels, escaped user content and average pain.');
