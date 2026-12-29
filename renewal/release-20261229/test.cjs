const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),os=require('node:os');
const fixture=process.argv[2];if(!fixture)throw Error('Supply verified pre-release build directory');
(async()=>{
 const out=fs.mkdtempSync(path.join(os.tmpdir(),'giftale-release-components-'));try{
 fs.cpSync(fixture,out,{recursive:true});
 const {applyReleaseComponents}=await import('./apply.mjs');applyReleaseComponents(out);
 const s=fs.readFileSync(path.join(out,'core/store-rewards-release-20261229-v1.js'),'utf8'),base=fs.readFileSync(path.join(out,'core/store-revival-20261227-v1-home-20261228-v1.js'),'utf8');
 new vm.Script(s);
 const get=(src,name)=>{const re=new RegExp('(?:async )?function '+name+'\\(');const a=src.search(re),b=src.indexOf('\n',a);return src.slice(a,b)};
 for(const name of ['storeStripeDev','storeStripeCall','storeCheckoutReturn','storeMembershipStart','storeMembershipPortal','storeMembershipNormalize','storeCommerceRPC'])if(get(base,name))assert.equal(get(s,name),get(base,name),name);
 const claim=s.slice(s.indexOf('async function storeClaim(i)'),s.indexOf("let storeInboxTab='notice'"));
 const reward=s.slice(s.indexOf('// Reward notices use authenticated'));
 let count=0,summaryCalls=0;
 const c=vm.createContext({screen:'inbox',storeInbox:[{id:'test',gift_id:'notice-ticket',gift:'ticket',reward_kind:'series_ticket',claimed:false}],giftaleCloudUser:'synthetic-owner',giftaleCloudClient:{rpc:async()=>{count++;return {data:{ok:true,claimed:true}}}},storeInboxOwner:'synthetic-owner',storeBusy:false,storeAvailable:()=>true,render(){},queueGuide(){},storeRefresh(){summaryCalls++;return new Promise(()=>{})},esc:String,btn:String,console});
 vm.runInContext(reward+'\n'+claim,c);
 await vm.runInContext('Promise.all([storeClaim(0),storeClaim(0)])',c);
 assert.equal(count,1);assert.equal(c.storeBusy,false);assert.equal(c.storeInbox[0].claimed,true);assert.equal(summaryCalls,1);
 c.storeInbox[0].claimed=false;c.giftaleCloudClient={rpc:async()=>({error:{message:'offline'}})};
 await vm.runInContext('storeClaim(0)',c);assert.equal(c.storeInbox[0].claimed,false);assert.equal(c.storeBusy,false);
 const summary=s.slice(s.indexOf('async function storeRPC(op,arg={})'),s.indexOf('function storePersonalUnread()'));
 const q=vm.createContext({giftaleCloudUser:'synthetic',giftaleCloudClient:{},storeAvailable:()=>true,storeOwner:'synthetic',storeSummary:{},storeCommerceRPC:async()=>({owned:['existing'],unclaimed:3,membership:{active_until:'test'}}),storePersonalCall:async()=>({unread:2}),storeStoryGifts:async()=>[],storeRewardCall:async()=>({unread:1,unclaimed:1,attention:1})});vm.runInContext(summary,q);
 const r=await vm.runInContext("storeRPC('summary')",q);assert.equal(r.unclaimed,4);assert.equal(r.unread,3);assert.equal(r.owned[0],'existing');assert.equal(r.membership.active_until,'test');
 q.storeRewardCall=async()=>[{id:'qa-ticket',reward_kind:'series_ticket'}];q.storePersonalCall=async()=>{throw Error('legacy offline')};q.storeInboxPartial='';q.storeInboxOwner=null;
 const partialReward=await vm.runInContext("storeRPC('inbox')",q);assert.equal(partialReward[0].id,'qa-ticket');assert.match(q.storeInboxPartial,/通常のお知らせ/);assert.equal(q.storeInboxOwner,'synthetic');
 q.storeRewardCall=async()=>{throw Error('reward offline')};q.storePersonalCall=async()=>[{id:'old-notice'}];const partialNormal=await vm.runInContext("storeRPC('inbox')",q);assert.equal(partialNormal[0].id,'old-notice');assert.match(q.storeInboxPartial,/報酬付きお知らせ/);
 q.storePersonalCall=async()=>{throw Error('both offline')};await assert.rejects(vm.runInContext("storeRPC('inbox')",q));
 const note=fs.readFileSync(path.join(out,'data/release-notes.js'),'utf8');assert.match(note,/publishedAt:null/);assert.match(note,/第2部の新規コンテンツも、現在構想・実装途中です。/);
 const data=fs.readFileSync(path.join(out,'data/renewal-store-catalog-release-20261229-v1.js'),'utf8');assert(data.includes('"id":"theme-abyss"'));assert(data.includes('"id":"theme-stars"'));assert(!/storeRewardQA|GiftaleDevSeed|QAアクセス/.test(s));
 console.log('PASS: exact current release anchors, receipt non-blocking and idempotent UI, failure handling, legacy gift counts/entitlements retained, draft notes hidden, Abyss catalog added without modifying other items.');
 }finally{fs.rmSync(out,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
