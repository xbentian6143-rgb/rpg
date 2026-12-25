const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=process.argv[2];assert(root,'pass compiled v48 output');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const funnel=read('core/funnel.js'),ga4=read('core/ga4.js');
const C='?utm_source=x&utm_medium=cpc&utm_campaign=ad-pay',D='?utm_source=x&utm_medium=cpc&utm_campaign=ad-frontier';
const none={utm_source:null,utm_medium:null,utm_campaign:null};
const json=x=>JSON.parse(JSON.stringify(x));
function fixture(search,hash='',allowed=true){
 const calls=[]; const accountSave={};
 const win={addEventListener(){}};const doc={referrer:'',addEventListener(){},getElementById(){return {src:'https://giftale.games/game.js?v=test'}}};
 const loc=new URL('https://giftale.games/'+search+hash);
 const client={auth:{getSession:async()=>({data:{session:{user:{id:'fixture'}}}})},from(table){return {upsert:async (data,opts)=>{calls.push({table,data:json(data),opts:json(opts)});return {error:null}}}}};
 const ctx=vm.createContext({window:win,document:doc,location:loc,URL,URLSearchParams,console,Date,navigator:{onLine:true},giftaleBetaTrackingAllowed:()=>allowed,giftaleRestorePending:()=>false,giftaleResetting:false,giftaleCloudConflict:false,giftaleCloudUser:'fixture',accountSave,giftaleAuthClient:()=>client});
 vm.runInContext(funnel,ctx);
 return {calls,ctx,tag:json(vm.runInContext('giftaleFunnelAdAtEntry',ctx)),send:async()=>vm.runInContext(`giftaleFunnelPending={account:accountSave,point:{last_stage:'intro:reveal',stage_rank:3},stages:['reveal'],key:'test'};giftaleFunnelFlush()`,ctx)};
}
function gaFixture(search,selection='yes'){
 const win={addEventListener(){},dispatchEvent(){}};const scripts=[];const doc={referrer:'',readyState:'complete',createElement(){return {style:{},append(){},setAttribute(){}}},getElementById(){return null},body:{append(){}},head:{append(x){scripts.push(x)}}};
 const ctx={window:win,document:doc,location:new URL('https://giftale.games/'+search),URL,URLSearchParams,Date,localStorage:{getItem:()=>selection},Event:class{}};
 vm.runInNewContext(ga4,ctx);
 return {scripts,events:Array.from(win.dataLayer||[]).map(x=>Array.from(x))};
}
(async()=>{
 for(const [search,c] of [[C,'ad-pay'],[D,'ad-frontier'],[C+'&twclid=opaque-click-id','ad-pay']]){
   const f=fixture(search);assert.deepEqual(f.tag,{utm_source:'x',utm_medium:'cpc',utm_campaign:c});await f.send();assert.equal(f.calls.length,1);assert.equal(f.calls[0].data.utm_campaign,c);assert.equal(f.calls[0].data.source,'x');assert(!JSON.stringify(f.calls).includes('opaque-click-id'));
   const g=gaFixture(search);assert.equal(g.scripts.length,1);const p=g.events.find(x=>x[1]==='page_view')[2];assert.equal(p.page_location,'https://giftale.games/?utm_source=x&utm_medium=cpc&utm_campaign='+c);assert(!JSON.stringify(g.events).includes('opaque-click-id'));
 }
 for(const search of ['', '?utm_source=x&utm_medium=social&utm_campaign=ad-pay','?utm_source=y&utm_medium=cpc&utm_campaign=ad-pay','?utm_source=x&utm_medium=cpc&utm_campaign=arbitrary',C+'&utm_campaign=ad-frontier',C+'&code=secret'])assert.deepEqual(fixture(search).tag,none,search);
 assert.deepEqual(fixture(C,'#access_token=secret').tag,none);const denied=fixture(C,'',false);await denied.send();assert.equal(denied.calls.length,0);
 assert.equal(gaFixture(C,'no').scripts.length,0);assert.equal(gaFixture(C+'&code=secret').scripts.length,0);
 console.log('X ad attribution: exact C/D, invalid/duplicate/auth URL rejection, consent, sanitized GA4, real funnel upsert passed');
})().catch(e=>{console.error(e);process.exitCode=1});
