const {browser,SAVE}=require('./google-flow.cjs'),vm=require('vm'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{
const x=browser(),y=browser(),g=await x.boot();await x.draw(g);
const raw=g.run(`p.giftaleIntro='done';p.level=27;learningAdvance(p.learning,27);p.records['silver-city']={count:1,level:26,turn:32};p.companion={name:'テスト甲',seed:123,joined:3,journeyRole:'apprentice',renewalCandidateVersion:3,uses:{},spellUses:{}};p.extraCompanions=[{name:'テスト乙',seed:321,joined:23,renewalCandidateVersion:3,uses:{},spellUses:{}}];JSON.stringify(newAccount(p))`);
x.local.setItem('giftale-story-trial-v1',raw);y.local.setItem(SAVE,'protected');
const s='https://giftale-spellbook-v6.poeticanvil18.chatgpt.site',d='https://giftale-v2-check.poeticanvil18.chatgpt.site';
function page(store,origin,path){
 const nodes={},get=id=>nodes[id]??={};
 const ctx=vm.createContext({URL,Blob,crypto:require('node:crypto').webcrypto,localStorage:store.local,sessionStorage:store.tab,location:{origin,replace(){}},document:{getElementById:get,querySelector:get},window:{addEventListener(t,f){this[t]=f}}});
 const run=file=>vm.runInContext(fs.readFileSync(file,'utf8'),ctx);
 if(origin===d)run(process.argv[2]+'/storage/account.js');
 vm.runInContext(fs.readFileSync(path,'utf8').split('<script>')[1].split('</script>')[0],ctx);
 return {nodes,w:ctx.window}
}
const a=page(x,s,'trial/dist/transfer.html'),b=page(y,d,process.argv[2]+'/journey.html');
a.w.open=()=>b.w;b.w.opener=a.w;b.w.postMessage=(data,to)=>{assert.equal(to,d);b.w.message({origin:s,source:a.w,data})};
a.nodes.go.onclick();a.w.message({origin:d,source:b.w,data:'journey-ready'});
console.log(b.nodes.info);b.nodes.start.onclick();
const slot=y.local.getItem('giftale-v2-dev-active-slot');assert(slot);
const z=await y.boot();z.run('giftaleNext()');console.log(z.run('[p.level,p.companion.name,p.extraCompanions[0].name,screen,giftaleCloudReady]'));
assert.equal(z.run('p.level'),27);assert.equal(z.run('p.learning.seed'),g.run('p.learning.seed'));assert.equal(z.run('p.extraCompanions[0].name'),'テスト乙');
assert.equal(y.local.getItem(SAVE),'protected');assert.equal(x.local.getItem('giftale-story-trial-v1'),raw);
const key='giftale-v2-dev-slot-'+slot+':'+SAVE,after=y.local.getItem(key);
b.nodes.start.onclick();assert.equal(y.local.getItem('giftale-v2-dev-active-slot'),slot);assert.equal(y.local.getItem(key),after);
console.log('PASS');
})();
