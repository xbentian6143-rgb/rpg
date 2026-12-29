const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'monetization-funnel.js'),'utf8');
let now=Date.UTC(2026,11,27), guard=true;
const account={characters:{hero:{progress:{level:20,inventory:['owned'],records:{a:1}}}},analyticsV1:{screens:{shop:7},engagementV1:{return_view:1}}};
const ctx={Date:class extends Date{static now(){return now}},accountSave:account,p:{level:20,giftaleIntro:'done'},giftaleCloudUser:'u1',giftaleBetaTrackingAllowed:()=>guard,giftaleReading:false,giftaleResetting:false,giftaleCloudConflict:false,giftalePlayPaused:false,giftaleRestorePending:()=>false,cosmeticSets:[],save(){throw Error('no analytics save permitted')},fetch(){throw Error('no analytics network permitted')}};
ctx.window=ctx;vm.createContext(ctx);vm.runInContext(src+';globalThis.m=window.giftaleMonetization;',ctx);
const m=ctx.m, events=()=>ctx.accountSave.analyticsV1.monetizationV1.events, names=()=>Array.from(events(),e=>e.event);
const before=JSON.stringify(account.characters),old=JSON.stringify(account.analyticsV1.screens);
const item={id:'set-sage',kind:'bundle',asset:'sage'};
m.screenView('home','outfit');m.screenView('shop','outfit');m.screenView('shop','outfit');m.detail(item);m.trial(item,'single');m.product('shop_buy_click',item,{quantity:2});m.product('shop_checkout_redirect',item,{order:'order-id'});
assert.deepEqual(names(),['shop_view','shop_detail','shop_try_view','shop_try_action','shop_buy_click','shop_checkout_redirect']);
assert.equal(events()[1].series,'sage');assert.equal(events()[4].quantity,2);assert.equal(events()[5].order,'order-id');
m.screenView('home','outfit');m.recordView(false);m.locked('attribute','party');m.screenView('shop','membership');m.passClick();m.passCheckout();
assert.deepEqual(names().slice(-6),['record_view','record_locked_tap','shop_view','pass_view','pass_join_click','pass_checkout_redirect']);assert.equal(events().at(-1).source,'record');assert.equal(events().at(-1).topic,'attribute');
m.screenView('home','outfit');m.rankView();m.otherParty();m.screenView('appearance','outfit');m.screenView('home','outfit');m.screenView('shop','outfit');assert(names().includes('ranking_to_wardrobe'));assert(names().includes('ranking_to_shop'));
now+=11*60000;m.screenView('home','outfit');m.screenView('appearance','outfit');assert.equal(names().filter(x=>x==='ranking_to_wardrobe').length,1);
guard=false;let n=events().length;m.recordView(false);assert.equal(events().length,n);guard=true;
ctx.giftaleCloudConflict=true;m.recordView(false);assert.equal(events().length,n);ctx.giftaleCloudConflict=false;
assert.equal(JSON.stringify(account.characters),before);assert.equal(JSON.stringify(account.analyticsV1.screens),old);
m.locked('damage','party');ctx.accountSave={characters:{}};ctx.giftaleCloudUser='u2';m.screenView('shop','membership');assert.equal(events().at(-1).source,'other');
for(let i=0;i<300;i++)m.rankView();assert.equal(events().length,256);assert(ctx.accountSave.analyticsV1.monetizationV1.dropped>0);
now+=31*86400000;m.rankView();assert.equal(events().length,1);
m.emit('unknown');assert.equal(events().length,1);
if(process.argv[2]){
 const root=process.argv[2],read=f=>fs.readFileSync(path.join(root,f),'utf8'),html=read('index.html');
 const pairs=[['game-dialogs-20261226-v1.js','game-monetization-20261227-v1.js'],['core/store-dialogs-20261226-v1.js','core/store-monetization-20261227-v1.js'],['ui/detail-analysis.js','ui/detail-analysis-monetization-20261227-v1.js'],['ui/guild-ranking.js','ui/guild-ranking-monetization-20261227-v1.js']];
 for(const [original,patched] of pairs){assert(html.includes('src="'+(patched==='game-monetization-20261227-v1.js'?'game-tutorial-20261227-v1.js':patched==='ui/guild-ranking-monetization-20261227-v1.js'?'ui/guild-ranking-loading-20261227-v1.js':patched)+'?v='));assert(read(original).length>0);new vm.Script(read(patched));}
 assert(html.indexOf('core/monetization-funnel-20261227-v1.js')<html.indexOf('game-tutorial-20261227-v1.js'));
 // All original protected paths must remain unchanged other than additive hooks.
 const original=read(pairs[0][0]),patched=read(pairs[0][1]);
 assert.equal(patched.replace("\n window.giftaleMonetization?.screenView(screen,typeof storeFilter==='undefined'?'':storeFilter);",""),original);
 const store=read(pairs[1][1]),orig=read(pairs[1][0]);
 for(const name of ['storeStripeCall','storeStripeRedirect','storePurchaseComplete','storeStripeReturn','storeMembershipActive','storeMembershipReturn','storeMembershipPortal','storeRedeemSeries']){
   const get=(s,n)=>{const match=s.match(new RegExp('(?:async )?function '+n+'\\('));const start=match.index;const next=s.slice(start+match[0].length).search(/\n(?:async )?function |\n(?:let|var|const) /);return s.slice(start,start+match[0].length+next)};
   assert.equal(get(store,name),get(orig,name),name+' unchanged');
 }
 assert(read('release-version.json').includes(html.match(/name="giftale-release-version" content="([^"]+)"/)[1]));
}
console.log('Telemetry event sequencing, account isolation, bounded retention, no save or network side effects, old cache compatibility, protected checkout paths passed.');
