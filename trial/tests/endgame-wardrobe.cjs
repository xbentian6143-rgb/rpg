// Exercise tower records and raid inventories without the shop, browser or save loader.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ctx=vm.createContext({assert,console});
for (const file of ['data/definitions','core/endgame']) {
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../dist',file+'.js'),'utf8'),ctx,{filename:file+'.js'});
}
vm.runInContext(`
const p={records:{}},esc=x=>x;
let preview;
function playerAvatar(){return {accessory:101,earring:104}}
function avatarSVG(a){preview=a;return ''}
const stageFor=key=>endgameStage(dungeonIds.indexOf(key));
const noRoll=()=>{throw Error('Unexpected random draw')};
assert.equal(endgameLootSets.length,7);
for(const set of endgameLootSets){
 const kinds=set.parts.map(x=>x.kind);
 assert.equal(kinds.length,6);
 assert.equal(new Set(kinds).size,6);
 assert(!kinds.includes('legColor')&&!kinds.includes('shoeColor'));
 assert.equal(kinds.includes('earring'),set.key==='raid-wind');
 assert.equal(kinds.includes('accessory'),set.key!=='raid-wind');
 const foot=set.parts.find(part=>part.kind==='footwear');
 assert.equal(foot.id,set.key+'-footwear');
 assert.equal(foot.v,set.legacyDark||set.dark);
 assert.equal(endgamePart('footwear',foot.v),foot);
 assert.equal(endgameEquipmentColor('legColor',foot.v),set.color);
 assert.equal(endgameEquipmentColor('shoeColor',foot.v),set.dark);
 if(set.key.startsWith('tower-')){
  const mode=set.key.slice(6),forty=stageFor(set.key+'-040'),eighty=stageFor(set.key+'-080');
  assert.equal(endgameEquipmentColor('legColor',set.legacyColor),set.color);
  assert.equal(endgameTowerReward(mode,40),foot);
  assert.equal(endgameTowerReward(mode,80),undefined);
  assert.deepEqual(set.parts.map(x=>x.floor),[10,30,40,60,70,90]);
  p.records={};
  assert.equal(endgameLootOwned(p,foot),false);
  assert.equal(endgameRewardPreview(eighty),'');
  p.records[forty.key]={count:1};
  assert.equal(endgameLootOwned(p,foot),true);
  assert.deepEqual(endgameReward(p,forty.id,noRoll),[foot.name+' を獲得！']);
  assert(endgameRewardPreview(forty).includes(foot.name));
  p.records[forty.key].count++;
  assert.deepEqual(endgameReward(p,forty.id,noRoll),[]);
  p.records[eighty.key]={count:1};
  assert.deepEqual(endgameReward(p,eighty.id,noRoll),[]);
  assert.equal(endgameRewardPreview(eighty),'');
  assert.deepEqual(endgameOwnedParts('footwear',p),[foot]);
  delete p.records[forty.key];
  assert.equal(endgameLootOwned(p,foot),true);
  assert.deepEqual(endgameOwnedParts('footwear',p),[foot]);
  p.records[forty.key]={count:1};
  assert.deepEqual(endgameReward(p,forty.id,noRoll),[]);
  continue;
 }
 const stage=stageFor(set.key);
 p.records={[set.key]:{count:1}};
 const oldIDs=['hat','outfit','cape','held','accessory','shoeColor'].map(slot=>set.key+'-'+slot);
 p.endgameLoot=Object.freeze(oldIDs);
 assert(set.parts.every(part=>endgameLootOwned(p,part)));
 assert.deepEqual(endgameReward(p,stage.id,noRoll),['限定装備は全種類入手済みです。']);
 assert(endgameRewardPreview(stage).includes('6/6'));
 assert.equal(preview.footwear,foot.v);
 assert.equal(preview.earring,set.key==='raid-wind'?104:0);
 if(set.key==='raid-wind'){
  assert.equal(preview.accessory,0);
  const draw=a=>{const marks=[];endgameAvatarGear(a,(...r)=>marks.push(r),()=>{});return marks};
  const earrings=draw({earring:104});
  assert(earrings.length>0);
  assert.deepEqual(draw({accessory:104,earring:0}),earrings);
  assert.deepEqual(draw({accessory:104}),earrings);
  assert.equal(endgamePart('earring',104).id,'raid-wind-earring');
  assert.equal(endgamePart('accessory',104),undefined);
  assert.deepEqual(endgameOwnedParts('earring',p),[endgamePart('earring',104)]);
 }
 // Rescue mixed old/new inventories, without re-rolling an already owned slot.
 for(const part of set.parts.filter(item=>item.legacyId)){
  p.endgameLoot=oldIDs.filter(id=>id!==part.legacyId);
  assert(!endgameLootOwned(p,part));
  assert(endgameReward(p,stage.id,()=>0)[0].includes('コンプリート'));
  assert.equal(p.endgameLoot.at(-1),part.id);
  assert(set.parts.every(item=>endgameLootOwned(p,item)));
  assert.deepEqual(endgameReward(p,stage.id,noRoll),['限定装備は全種類入手済みです。']);
 }
}
console.log('PASS: 40F and legacy 80F ownership, tower previews, raid drops, footwear and earring keys');
`,ctx);
