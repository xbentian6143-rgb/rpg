// Run the shipped client in the same offline browser as the account-flow tests.
// Only the V2 campaign RPC is substituted. Real links and accounts are never used.
'use strict';
const assert=require('node:assert/strict');
const {browser,session,MAIN,GUEST,USER,violations}=require('./google-flow.cjs');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const parts={hat:9201,outfit:9201,footwear:'#325d83',cape:9201,held:9201,aura:9201};
const xUrl='https://x.com/GiftaleGames',mugenUrl='https://freegame-mugen.jp/browser/game_16761.html';
function server(){
 const state={claimed:[],days:1,x:false,mugen:false,first:false,second:false,active:true};
 const calls=[];
 const api={state,calls,async rpc({op='status',item=null}={}){
  calls.push([op,item]);
  if(api.offline)throw Error('offline');
  if(api.reply)return api.reply();
  if(op==='claim'&&!state.claimed.includes(item)){
   if(!state.active)return {error:Error('campaign_closed')};
   const eligible={hat:state.x,outfit:state.days>=3,footwear:state.mugen,held:state.first,
    cape:state.days>=7||state.second,aura:Object.keys(parts).slice(0,5).every(k=>state.claimed.includes(k))};
   if(eligible[item]!==true)return {error:Error('not_eligible')};
   state.claimed.push(item);
  }else if(state.active&&['x','mugen'].includes(op))state[op]=true;
  return {data:structuredClone(state)};
 }};
 return api;
}
function connect(page,api){
 const sdk=page.run('supabase'),create=sdk.createClient;
 function attach(client){
  const rpc=client.rpc;
  client.rpc=(name,args)=>name==='giftale_v2_star_campaign'?api.rpc(args):rpc(name,args);
  return client;
 }
 sdk.createClient=(...args)=>attach(create(...args));
 const current=page.run('giftaleCloudClient');
 if(current)attach(current);
}
function link(html,url){
 const a=html.match(/<a\b[^>]*>/g)?.find(tag=>tag.includes('href="'+url+'"'));
 assert(a,'Missing '+url);
 assert.match(a,/target="_blank"/);
 assert.match(a,/rel="[^"]*noopener/);
 const action=a.match(/onclick="([^"]+)"/)?.[1];
 assert(action,'No visit callback for '+url);
 return action.replaceAll('&quot;','"');
}
async function start(api,perks=false){
 const device=browser({perks});
 if(perks)device.put(MAIN,session(USER));
 const page=await device.boot();
 connect(page,api);
 await device.draw(page);
 await tick();
 page.run('p.giftaleIntro="done";screen="home";render()');
 assert.equal(page.run('giftaleCloudUser'),perks?USER:GUEST);
 assert(api.calls.some(([op])=>op==='status'),'A play day counts even without opening the panel');
 return {...page,device};
}
(async()=>{
 const api=server(),{state}=api;
 const {app,run,device}=await start(api);
 const refresh=async(op='status',item=null)=>{
  await run('starRefresh('+JSON.stringify(op)+','+JSON.stringify(item)+')');
  await tick();
 };
 const claim=async item=>{
  const button='starClaim("'+item+'")';
  assert(run('starPage()').replaceAll('&quot;','"').includes(button),'No active claim button for '+item);
  run(button);
  await tick();
 };
 const owned=k=>run('starOwned('+JSON.stringify(k)+','+JSON.stringify(parts[k])+')');
 const snapshot=()=>Array.from(run('starState().claimed'));
 assert.deepEqual({...run('Object.fromEntries(starParts)')},parts);
 assert.match(app.innerHTML,/リリースキャンペーン/);
 assert(app.innerHTML.indexOf(xUrl)>=0&&app.innerHTML.indexOf(xUrl)<app.innerHTML.indexOf(mugenUrl));
 assert(!app.innerHTML.slice(app.innerHTML.indexOf(xUrl),app.innerHTML.indexOf(mugenUrl)).includes('β版セーブ'));
 const panel=run('starPage()');
 for(const url of [xUrl,mugenUrl])link(panel,url);
 assert.match(panel,/町の配達員/);
 assert.match(panel,/任意/);
 assert.doesNotMatch(panel,/原初の旅人|黎明の開拓者|始まりの星光|原初の灯火/);
 for(const k of Object.keys(parts))assert(!owned(k));
 assert(!run("giftaleAuraIds(p).includes(9201)"));
 const beforeTitles=run('JSON.stringify(p.titleUnlocked||[])');
 assert.equal(run('giftaleFinishWorkshop()'),null);
 assert.equal(run('JSON.stringify(p.titleUnlocked||[])'),beforeTitles);
 run("screen='home';render()");
 assert(!panel.includes('starClaim(&quot;aura&quot;)'));
 await refresh('claim','aura');
 assert.deepEqual(snapshot(),[]);
 for(const [url,flag,key] of [[xUrl,'x','hat'],[mugenUrl,'mugen','footwear']]){
  // Execute just the in-game visit handler, never navigate to the external site.
  run(link(app.innerHTML,url));
  await tick();
  assert.equal(state[flag],true);
  assert(!owned(key));
  await claim(key);
  assert(owned(key));
 }
 run('starOpen()');
 await tick();
 assert.equal(run('screen'),'starCampaign');
 assert.match(app.innerHTML,/町の配達員/);
 assert.equal((app.innerHTML.match(/class="star-done"/g)||[]).length,2);
 state.first=true;
 await refresh();await claim('held');
 state.days=3;
 await refresh();await claim('outfit');
 assert(!owned('cape'));
 state.second=true;
 await refresh();await claim('cape');
 assert.equal(snapshot().length,5);
 assert(!owned('aura'));
 assert(!run("p.titleUnlocked?.includes('release-star')"));
 await claim('aura');
 await refresh();
 assert.deepEqual(new Set(snapshot()),new Set(Object.keys(parts)));
 for(const k of Object.keys(parts))assert(owned(k),k);
 assert.equal(run("p.titleUnlocked.filter(t=>t==='release-star').length"),1);
 assert.match(run("titleEntry('release-star').name"),/配達人/);
 assert(run("titleWear(p,'release-star')"));
 assert.equal(run('titleName(p)'),'配達人');
 assert(run('giftaleAuraIds(p).includes(9201)'));
 assert(!run(`(()=>{
  p.tutorialCompleteV2=true;p.records['world-tree']={count:1};
  const granted=giftaleGrantBetaTraveler(p)||giftaleDawnGrant(p);
  delete p.records['world-tree'];return granted;
 })()`));
 assert(!run("p.titleUnlocked.some(t=>['tutorial-original-traveler','beta-dawn-pioneer'].includes(t))"));
 assert(!run('giftaleAuraIds(p).some(id=>[100,9001].includes(id))'));
 assert.equal(run('pioneerCount()'),0);
 assert(run("wardrobeCollectionSeries('limited').some(s=>s.parts.length===6&&s.parts.every(a=>a.count===1))"));
 run("screen='appearance';starEquipSet()");
 assert(run('starParts.every(([k,v])=>playerAvatar()[k]===v)'));
 assert(run('starParts.every(([k,v])=>storyWardrobeNormalize(playerAvatar())[k]===v)'));
 api.offline=true;
 await refresh();
 assert.equal(snapshot().length,6);
 assert(run('starParts.every(([k,v])=>playerAvatar()[k]===v)'));
 api.offline=false;
 state.active=false;
 await refresh();
 assert.equal(run('starState().active'),false);
 assert.equal(snapshot().length,6);
 assert.doesNotMatch(run('starHomeCard()'),/starOpen/);
 assert.doesNotMatch(run('starPage()'),/starClaim\(/);
 // Local restoration starts before the RPC returns. It must keep the outfit
 // while offline, then accept a past award even if the campaign is closed.
 await run("screen='home';save();giftaleCloudFlush()");
 const restored=await device.boot();
 assert(restored.run('starParts.every(([k,v])=>playerAvatar()[k]===v)'));
 connect(restored,api);
 await restored.run('starRefresh()');
 assert.equal(restored.run('starState().active'),false);
 assert(restored.run('starParts.every(([k,v])=>starOwned(k,v)&&playerAvatar()[k]===v)'));
 assert.equal(restored.run("p.titleUnlocked.filter(t=>t==='release-star').length"),1);
 // An outstanding successful request cannot transfer ownership to the next account.
 let finish;
 api.reply=()=>new Promise(resolve=>{finish=resolve});
 const late=run('starRefresh()');
 await tick();
 assert(finish);
 run('giftaleCloudUser='+JSON.stringify(USER));
 assert(!owned('hat'));
 finish({data:structuredClone(state)});
 await late;
 assert(!run('starState()'));
 const closed=server();
 closed.state.active=false;
 const beta=await start(closed,{traveler:true,dawn:true,claimed:['hat','lower','aura']});
 assert(beta.run("pioneerOwned('hat',9001)&&pioneerOwned('aura',9001)"));
 assert(beta.run("p.titleUnlocked.includes('tutorial-original-traveler')&&p.titleUnlocked.includes('beta-dawn-pioneer')"));
 assert(!beta.run("starOwned('hat',9201)||p.titleUnlocked.includes('release-star')"));
 await beta.run("starRefresh('claim','hat')");
 assert.deepEqual(closed.state.claimed,[]);
 assert(!beta.run("starOwned('hat',9201)"));
 // A linked beta player who returns on seven different days can earn the cape
 // without a chapter 2 clear. A malformed final-award reply must do nothing.
 const veteran=server();
 veteran.state.days=7;
 const linked=await start(veteran,{traveler:true,dawn:false,claimed:['cape']});
 assert(linked.run("starReady(starState(),'cape')"));
 linked.run("starClaim('cape');starClaim('cape')");
 await tick();
 assert.equal(veteran.calls.filter(([op,item])=>op==='claim'&&item==='cape').length,1);
 assert(linked.run("starOwned('cape',9201)&&pioneerOwned('cape',9001)"));
 veteran.reply=()=>({data:{...veteran.state,claimed:['aura']}});
 await linked.run('starRefresh()');
 assert(linked.run("starOwned('cape',9201)&&!starOwned('aura',9201)&&!p.titleUnlocked.includes('release-star')"));
 assert.equal(linked.run('pioneerCount()'),1);
 assert.deepEqual(violations,[]);
 console.log('PASS: release campaign guest claims, home links, final title and aura, equipment, stale session, closure and beta isolation');
})().catch(error=>{console.error(error);process.exitCode=1});
