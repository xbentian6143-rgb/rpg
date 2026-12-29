'use strict';
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const root=process.argv[2];
if(!root)throw Error('Supply built output');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const game=read('game.js');
assert.ok(game.includes("giftaleOfficialXHome()+pioneerMugenHome()+v2AnalyticsLinks()"));
assert.doesNotMatch(game,/starBetaLink\(|pioneerHomeCard\(/);
assert.ok(game.includes('void starRefresh();await pioneerOnCloudReady()'));
assert.ok(game.includes('function giftaleDawnEligible(){return false}'));
assert.ok(read('core/titles.js').includes('const giftaleBetaTravelerEnabled=false;'));
const ctx=vm.createContext({window:{addEventListener(){}},document:{getElementById(){return null}},assert});
const deps=['core/release','data/definitions','core/learning','core/endgame','core/wardrobe-slots','core/story-wardrobe',
 'core/store','core/pioneer','ui/gear-light','ui/portrait-art','ui/aura-art','ui/academy','ui/avatars','ui/horizon','core/titles','core/wardrobe-collection'];
for(const file of deps)vm.runInContext(read(file+'.js'),ctx,{filename:file+'.js'});
async function checkStar(assert){
 const hero=storyWardrobeDefault(avatarData(527));
 let anonymous=true,failure=false,block=null,draws=0;
 const uid='guest',initial={claimed:[],days:1,x:false,mugen:false,first:false,second:false,active:true};
 const mock={...initial,claimed:[]};
 const cloud={
  auth:{async getSession(){return {data:{session:{user:{id:uid,is_anonymous:anonymous}}}}}},
  async rpc(name,args){
   if(name==='giftale_v2_perks')return {data:{traveler:true,dawn:true,glow:true,claimed:['lower','hat','aura']}};
   assert.equal(name,'giftale_v2_star_campaign');
   const {op,item}=args;
   if(failure)throw Error('network');
   if(block)await new Promise(resolve=>block=resolve);
   if(op==='x'||op==='mugen')mock[op]=true;
   if(op==='claim'&&!mock.claimed.includes(item)){
    if(!mock.active)throw Error('campaign_closed');
    mock.claimed.push(item);
   }
   return {data:{...mock,claimed:[...mock.claimed]}};
  }
 };
 Object.assign(globalThis,{
  p:{avatarAppearance:hero,titleUnlocked:[],titleSchemaVersion:5},screen:'home',
  giftaleCloudUser:uid,giftaleCloudReady:true,giftalePlaySession:'session',giftaleCloudClient:cloud,
  giftaleResetting:false,giftaleCloudConflict:false,giftaleRestorePending:()=>false,
  giftaleAccountOwner:()=>uid,playerAvatar:()=>p.avatarAppearance,roster:()=>[],
  wardrobeTransfer:()=>true,save(){},render(){draws++},esc:x=>x
 });
 globalThis.accountSave={activeCharacterId:'hero',characters:{hero:{progress:p}}};
 const home=giftaleOfficialXHome()+pioneerMugenHome();
 assert.ok(home.indexOf('https://x.com/GiftaleGames')<home.indexOf('https://freegame-mugen.jp/browser/game_16761.html'));
 assert.ok(home.includes('starVisit(&quot;x&quot;)')&&home.includes('starVisit(&quot;mugen&quot;)'));
 await pioneerRefresh();
 await starRefresh();
 assert.ok(!pioneerVerified()&&!pioneerOwned('hat',9001));
 assert.ok(starHomeCard().includes('リリースキャンペーン')&&starPage().includes('レビュー投稿は任意'));
 assert.ok(!starReady(starState(),'aura')&&!starReady(starState(),'outfit'));
 await Promise.all([starRefresh('status'),starRefresh('x'),starRefresh('mugen')]);
 for(const key of ['hat','footwear','held','outfit','cape','aura']){
  if(key==='held')mock.first=true;
  if(key==='outfit')mock.days=3;
  if(key==='cape')mock.second=true;
  await starRefresh();
  assert.ok(starReady(starState(),key),key);
  assert.ok(!p.titleUnlocked.includes('release-star'));
  await starRefresh('claim',key);
  assert.ok(!starReady(starState(),key));
 }
 assert.ok(starReady({...initial,days:7},'cape'));
 assert.equal(p.titleUnlocked.join(','),'release-star');
 assert.equal(titleEntry('release-star').name,'配達人');
 assert.equal(wardrobeCollectionSeries('limited').find(x=>x.key==='release').parts.filter(a=>a.count).length,6);
 assert.ok(starParts.every(([k,v])=>pioneerOwned(k,v)));
 screen='appearance';starEquipSet();
 assert.ok(starParts.every(([k,v])=>storyWardrobeNormalize(playerAvatar())[k]===v));
 failure=true;await starRefresh();
 assert.equal(starState().claimed.length,6);
 failure=false;mock.active=false;await starRefresh();
 assert.equal(starState().claimed.length,6);
 assert.ok(!starHomeCard().includes('starOpen')&&!starPage().includes('starClaim('));
 anonymous=false;await pioneerRefresh();
 assert.equal(pioneerCount(),3);
 assert.ok(pioneerOwned('hat',9001)&&pioneerOwned('footwear','#524136')&&starOwned('hat',9201));
 assert.ok(p.titleUnlocked.includes('beta-dawn-pioneer')&&p.titleUnlocked.includes('tutorial-original-traveler'));
 assert.equal(p.titleUnlocked.filter(t=>t==='release-star').length,1);
 block=true;const late=starRefresh();
 for(let i=0;i<20&&block===true;i++)await Promise.resolve();
 assert.equal(typeof block,'function');
 giftalePlaySession='other';block();await late;
 assert.ok(!starState()&&!starOwned('hat',9201));
 for(let hair=0;hair<12;hair++){
  const a=starPreview({...hero,hair});
  for(const small of [true,false]){
   const svg=avatarSVG(a,small);
   assert.ok(!/NaN|undefined|Infinity/.test(svg));
   for(const [k,v] of starParts){
    const part=giftaleCostume.part(a,k,v);
    assert.ok(svg.includes(part.svg)&&part.svg.includes('data-gear="'+k+'"'),k);
    assert.ok(wardrobePartSVG(a,k,v).includes('data-gear="'+k+'"'));
   }
  }
 }
 assert.ok(draws>0);
 return 'PASS: release visits, guest rewards, title, restore, offline, closure, beta isolation, late result, 12 hair styles';
}
vm.runInContext('('+checkStar.toString()+')(assert)',ctx).then(console.log).catch(e=>{console.error(e);process.exitCode=1});
