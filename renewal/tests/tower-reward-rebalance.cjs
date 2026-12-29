'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(process.argv[2]||path.join(__dirname,'../dist'),p),'utf8');
const game=read('game.js'),end=read('core/endgame.js');
const slice=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)+1));
const p={memberId:'p',records:{},avatarAppearance:{outfit:13,footwear:'#355779',aura:70},auraUnlocked:[67,70,9301],soloTowerBest:20};
const ally={memberId:'a',appearance:{earring:101,accessory:101,aura:70},auraUnlocked:[70,71]};
const ctx=vm.createContext({p,roster:()=>[ally],D:Array(15).fill([]),dungeonIds:Array.from({length:15},(_,i)=>'story-'+i),rewards:Array(16).fill(0),pioneerID:9000,starID:9201,starOwned:()=>true,pioneerOwned:()=>true,giftaleTreeCleared:()=>true,partyWardrobeIdentity:c=>c.memberId});
vm.runInContext(end+'\n'+slice('function giftaleSoloAuraEligible(','// The story clear rewards')+slice('function giftaleAuraPersonalAllowed(','// Chapter 2 unlocks')+slice('function giftaleTowerRewardReconcile(','function giftaleMigrateAuraOwnership()')+'\nglobalThis.api={endgameAuraData,endgameLootSets,endgameStages,endgameTowerReward,endgameAuraUnlocked,endgameLootOwned,endgameReward,endgamePart,endgameTowerAppearance,giftaleAuraPersonalAllowed,giftaleTowerRewardReconcile};',ctx);
const a=ctx.api,arr=x=>JSON.parse(JSON.stringify(x));
const expected={10:'hat',20:'outfit',30:'footwear',40:'cape',60:'accessory',70:'earring',90:'held'};
for(const mode of ['solo','party']){
 const set=a.endgameLootSets.find(s=>s.key==='tower-'+mode);
 assert.deepEqual(Object.fromEntries(set.parts.map(x=>[x.floor,x.kind])),expected);
 const aura=a.endgameAuraData.filter(x=>x.mode===mode);
 assert.deepEqual(arr(aura.map(x=>[x.floor,x.name.split('・')[1]])),[[50,'挑戦者'],[80,'探求者'],[100,'踏破者']]);
 assert.deepEqual(arr(aura.map(x=>x.id)),mode==='solo'?[67,68,69]:[70,71,72]);
 const rec={records:{}};
 for(let i=10;i<=100;i+=10){
  const key='tower-'+mode+'-'+String(i).padStart(3,'0'),m=[...a.endgameStages.values()].find(v=>v.key===key);
  rec.records[key]={count:1};
  const messages=a.endgameReward(rec,m.id);
  assert.equal(messages.length,1);
  assert(messages[0].includes(expected[i]?set.parts.find(x=>x.floor===i).name:aura.find(x=>x.floor===i).name));
  rec.records[key].count=2;assert.equal(a.endgameReward(rec,m.id).length,0);
 }
 assert.equal(a.endgamePart('earring',mode==='solo'?100:101).floor,70);
 assert.equal(a.endgamePart('accessory',mode==='solo'?100:101).floor,60);
 assert.equal(a.endgamePart('earring',mode==='solo'?100:101).legacyId,undefined);
}
// 20F clear now unlocks the outfit and no aura; old equipment is taken off only if its new floor is not cleared.
p.records['tower-party-010']={count:1};p.records['tower-party-020']={count:1};
p.records['tower-solo-010']={count:1};p.records['tower-solo-020']={count:1};
assert(a.endgameLootOwned(p,a.endgamePart('outfit',13)));
assert(a.giftaleTowerRewardReconcile());
assert.equal(p.avatarAppearance.outfit,13);assert.equal(p.avatarAppearance.footwear,'#344c78');
assert.equal(p.avatarAppearance.aura,0);assert.equal(ally.appearance.aura,0);
assert.equal(ally.appearance.earring,0);assert.equal(ally.appearance.accessory,0);
assert.deepEqual(arr(p.auraUnlocked),[9301]);assert.deepEqual(arr(ally.auraUnlocked),[]);
assert(!a.giftaleTowerRewardReconcile());
// Party is shared, solo is specific to each character.
p.records['tower-party-050']={count:1};p.records['tower-solo-050']={count:1};p.soloTowerBest=50;
assert(a.giftaleAuraPersonalAllowed(p,67));assert(!a.giftaleAuraPersonalAllowed(ally,67));
assert(a.giftaleAuraPersonalAllowed(p,70));assert(a.giftaleAuraPersonalAllowed(ally,70));
assert(!a.giftaleAuraPersonalAllowed(p,71));assert(!a.giftaleAuraPersonalAllowed(ally,71));
p.records['tower-party-070']={count:1};assert(a.endgameLootOwned(p,a.endgamePart('earring',101)));
p.records['tower-party-080']={count:1};assert(a.giftaleAuraPersonalAllowed(ally,71));
console.log('Both towers: 10 distinct boss rewards, stable aura IDs, independent earrings, new ownership gates and stale gear removal: OK');
// Draw through the production pixel brush. No medal pixels should appear at waist level.
vm.runInContext(read('ui/gear-light.js')+'\nglobalThis.earTest=(mode)=>{const set=endgameLootSets.find(s=>s.key==="tower-"+mode);const b=pixelBrush();drawPixelHats(b,"earring",mode==="solo"?100:101,set);return [...b.cells].map(([i,c])=>[i%128-32,Math.floor(i/128)-16,c])}',ctx);
const solo=arr(ctx.earTest('solo')),party=arr(ctx.earTest('party'));
assert(solo.length>15&&party.length>15);
assert(solo.every(([x,y])=>(x<=13||x>=34)&&y>=24&&y<=34));
assert.notDeepEqual(solo,party);
console.log('Both original pixel earring variants render at ear anchors in different colors.');
