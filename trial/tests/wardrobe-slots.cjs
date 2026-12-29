// Use in-memory saves and the same catalogues and controls as the game.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(__dirname+'/../dist/'+file,'utf8');
const rt=vm.createContext({assert,window:{addEventListener(){}},location:{search:'?save=map'},console,URLSearchParams});
for(const [,file] of read('equipment.html').matchAll(/<script src="([\w/-]+\.js)/g)){
 if(file==='ui/equipment.js')break;
 vm.runInContext(read(file),rt,{filename:file});
}
for(const f of ['storage/account.js','core/wardrobe-collection.js','data/renewal-store-catalog.js','core/friends.js']){
 vm.runInContext(read(f),rt,{filename:f});
}
const code=read('game.js');
const methods=code.split('\n').filter(l=>/^(const (esc|wardrobeGearKinds)=|function (roster|playerAvatar|giftalePlayerName|wardrobeExclusive|wardrobeTarget|wardrobeOtherOwner|wardrobeTransfer|companionAppearanceConfirm)\()/.test(l));
vm.runInContext(methods.join('\n')+'\n'+code.slice(code.indexOf('function wardrobeChange('),code.indexOf('function appearancePage('))+'\n'+code.slice(code.indexOf('function giftaleCaptureResume('),code.indexOf('function giftaleReloadResumePage(')),rt);
vm.runInContext(String.raw`
const original=avatarData(18),starter=wardrobeSlots.starter;
const legacy=(legColor=starter,shoeColor=starter,accessory=0)=>{
 const a={...original,legColor,shoeColor,accessory};
 delete a.footwear;delete a.earring;return a;
};
const old=(ids,avatar)=>({level:1,xp:0,hp:100,mp:100,power:100,g:[1,1,1],t:{},active:[],spells:[],history:[],uses:{},records:{},seen:{},
 giftaleIntro:'done',learning:{seed:18},avatarAppearance:avatar,storyWardrobeVersion:3,storyWardrobeLoot:ids});
const bank=new Map(),store={getItem:k=>bank.get(k)??null,setItem:(k,v)=>bank.set(k,v)};
let p,accountSave,screen='appearance',companionAppearanceDraft,allow=true,requests=0,saves=0;
const giftaleCloudUser='test',render=()=>{},save=()=>{saves++;writeAccount(store,accountSave)},confirm=()=>{requests++;return allow},
 giftaleRestorePending=()=>false,partyManagementUnlocked=()=>true,giftaleAuraIds=()=>[0],btn=()=>'',panel=x=>x,go=s=>{screen=s};
const open=hero=>{
 accountSave=newAccount(hero,'test');
 writeAccount(store,accountSave);
 accountSave=readAccount(store,()=>assert.fail('unexpected fresh character'));
 p=accountSave.characters.test.progress;
 storyWardrobeMigrate();
 const once=JSON.stringify(p),n=saves;
 accountSave=readAccount(store,()=>assert.fail('should be persisted'));
 p=accountSave.characters.test.progress;
 storyWardrobeMigrate();
 assert.equal(JSON.stringify(p),once);assert.equal(saves,n);
 assert.equal(p.storyWardrobeVersion,4);
};
assert.equal(ACCOUNT_SAVE_KEY,'giftale-map-save-v1');
for(const [i,set] of storyWardrobeSeries.entries()){
 const pair=storyWardrobeCatalog.find(x=>x.chapter===i&&x.kind==='footwear');
 const {legColor,shoeColor}=wardrobeSlots.colors(pair.v);
 for(const side of ['legColor','shoeColor']){
  open(old(['story-'+i+'-'+side],side==='legColor'?legacy(legColor):legacy(starter,shoeColor)));
  assert.equal(storyWardrobeCount(pair),1,set.name);
  assert.equal(playerAvatar().footwear,pair.v);
  assert.equal(wardrobeCollectionSeries('adventure')[0].parts.filter(x=>x.count).length,1);
  assert(!('legColor' in playerAvatar())&&!('shoeColor' in playerAvatar()));
 }
 open(old(['story-'+i+'-legColor','story-'+i+'-shoeColor'],legacy(legColor,shoeColor)));
 assert.equal(storyWardrobeCount(pair),1);
 open(old(['story-'+i+'-legColor','story-'+i+'-legColor','story-'+i+'-shoeColor'],legacy()));
 assert.equal(storyWardrobeCount(pair),2);
 const stage=i*3+2;
 const drops=Array.from({length:5},(_,j)=>storyWardrobeGrant(p,stage,true,()=>j/5)[0]);
 assert.equal(new Set(drops.map(x=>x.kind)).size,5);
 assert.equal(drops.filter(x=>x.kind==='footwear').length,1);
 storyWardrobeEquipSet(i);
 assert.equal(playerAvatar().footwear,pair.v);
}
const leg='story-1-legColor',shoe='story-1-shoeColor',white='#ded9cb';
open(old([leg,'story-1-accessory','story-3-accessory','story-0-shoeColor'],legacy(white,starter,2)));
assert.equal(playerAvatar().earring,2);assert.equal(playerAvatar().accessory,0);
wardrobeTab=3;
const html=wardrobeControls(playerAvatar());
assert.deepEqual([...html.split('wardrobe-items')[0].matchAll(/<button [^>]+>([^<]+)<\/button>/g)].map(m=>m[1]),['セット','頭','上衣','足元','背中','耳飾り','装飾','持ち物','オーラ','ショップへ']);
assert.ok(html.includes('白の巡礼者の足元')&&html.includes('見習い魔道士の足元'));
wardrobeChange('accessory',1);
assert.equal(playerAvatar().earring,2);assert.equal(playerAvatar().accessory,1);
wardrobeChange('earring',0);
assert.equal(playerAvatar().earring,0);assert.equal(playerAvatar().accessory,1);
wardrobeChange('earring',2);
wardrobeChange('accessory',0);
assert.equal(playerAvatar().earring,2);assert.equal(playerAvatar().accessory,0);
wardrobeChange('earring',3);wardrobeChange('footwear','#35313f');
assert.equal(playerAvatar().earring,2);assert.equal(playerAvatar().footwear,white);
for(const [j,tab] of [[3,3],[4,3],[5,4]]){
 accountSave.resume={version:1,characterId:'test',screen:'appearance',context:{wardrobeTab:j}};
 giftaleRestoreResume();assert.equal(wardrobeTab,tab);
 wardrobeTab=5;accountSave.resume=giftaleCaptureResume();
 giftaleRestoreResume();assert.equal(wardrobeTab,5);
}
open(old([leg,'story-0-shoeColor'],legacy(white,'#b58b53')));
assert.equal(playerAvatar().footwear,'#b58b53');assert.equal(wardrobeCollectionSeries('adventure').length,2);
open(old(['story-3-legColor'],legacy('#b58b53')));
assert.equal(playerAvatar().footwear,'#8c7650');
const other={name:'仲間',seed:23,appearance:legacy(starter,white)};
open({...old([leg,shoe],legacy(white)),companion:other});
assert.equal(storyWardrobeCount(storyWardrobeItem('footwear',white)),2);
assert.equal(storyWardrobeUsers('footwear',white).length,2);
open({...old([shoe],legacy()),companion:other});allow=false;
wardrobeChange('footwear',white);assert.equal(playerAvatar().footwear,starter);
allow=true;wardrobeChange('footwear',white);assert.equal(playerAvatar().footwear,white);
assert.equal(p.companion.appearance.footwear,starter);assert.equal(requests,2);
screen='companionAppearance';
companionAppearanceDraft={i:0,seed:23,next:{...p.companion.appearance}};
wardrobeChange('footwear',white);assert.equal(p.companion.appearance.footwear,starter);
assert.equal(companionAppearanceDraft.next.footwear,white);
companionAppearanceConfirm();assert.equal(p.companion.appearance.footwear,white);assert.equal(playerAvatar().footwear,starter);
screen='appearance';companionAppearanceDraft=null;
storeOwner=giftaleCloudUser;
for(const set of cosmeticSets){
 const id=cosmeticPartProductId(set,'footwear');
 const v=Object.fromEntries(set.parts).footwear;
 for(const which of ['legColor','shoeColor']){
  storeSummary={owned:[set.id+'-'+which]};
  assert(cosmeticAllowed('footwear',v));
  const rows=storeWardrobeCatalog(renewalStoreCatalog);
  const bundle=rows.find(x=>x.kind==='bundle'&&x.asset===set.id);
  assert.equal(bundle.parts.filter(x=>x.owned).length,1);assert.equal(bundle.missing,set.parts.length-1);
  assert(rows.find(x=>x.id===id).owned);
  storeSummary.owned.push(...set.parts.filter(([k])=>k!=='footwear').map(([k])=>cosmeticPartProductId(set,k)));
  assert(cosmeticSetOwned(set),set.name);
 }
}
storeSummary=null;
const gear=[...cosmeticSets,...storyWardrobeSeries,...endgameLootSets.map(s=>({parts:s.parts.map(x=>[x.kind,x.v])}))].flatMap(s=>s.parts);
for(const [,earring] of gear.filter(x=>x[0]==='earring'))for(const [,accessory] of gear.filter(x=>x[0]==='accessory')){
 const wearer={...original,earring,accessory},svg=avatarSVG(wearer);
 assert(svg.includes('data-gear="earring"')&&svg.includes('data-gear="accessory"'));
 const loan=friendSafeAvatar(friendLendPayload({appearance:wearer}).appearance);
 assert.equal(loan.earring,earring);assert.equal(loan.accessory,accessory);
}
const pairs=gear.filter(x=>x[0]==='earring').length*gear.filter(x=>x[0]==='accessory').length;
console.log('PASS: map save reload, story conversion, stock and transfers, 10 tabs,',cosmeticSets.length,'shops,',pairs,'accessory pairs');
`,rt,{filename:'wardrobe-tests'});
