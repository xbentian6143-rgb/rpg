// Run from the project root with node tests/coop-trials.cjs.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({assert,console});
const read=file=>fs.readFileSync('dist/'+file+'.js','utf8');
for(const file of ['data/definitions','core/endgame','core/renewal','core/battle','core/growth']){
 vm.runInContext(read(file),ctx,{filename:file+'.js'});
}
const game=read('game');
vm.runInContext(game.split('\n').filter(line=>/^function (awardBattleKill|chapterSize|chapterAvailable)\(/.test(line)).join('\n'),ctx);
vm.runInContext(`
const p={records:{},learningDeck:['test'],seen:{},level:1,xp:0,hp:100,mp:100,power:100,defense:100,g:[.25,.25,.25,.25],baseGrowthVersion:3};
const giftaleAudio={effect(){}},achievementAdd=()=>{},render=()=>{},esc=x=>x;
const monsterArt=()=>"",giftaleDungeonCard=(r,available,html)=>html,btn=(label,call,locked)=>locked?'[locked]':call;
let earned=0,b;
function xp(n){earned+=n;grantExperience(p,n)}
const trials=[...endgameStages.values()].filter(m=>m.type==='trial');
assert.deepEqual(trials.map(t=>t.key),['guild-trial-swarm','guild-trial-reach','guild-trial-endurance']);
assert.deepEqual(trials.map(t=>t.id),[100,101,102]);
assert.equal(new Set(dungeonIds).size,dungeonIds.length);
assert.equal(dungeonIds[95],'raid-fire');
assert.equal(dungeonIds[99],'raid-thunder');
assert.equal(dungeonIds[14],'world-tree');
const before=D.length;endgameInstall();assert.equal(D.length,before);
assert(trials.every(t=>t.retired&&!endgameAvailable(t.id)));
assert.doesNotMatch(endgameNav(),/試練/);
const tower=dungeonIds.indexOf('tower-party-003'),solo=dungeonIds.indexOf('tower-solo-003');
assert(!endgameAvailable(tower)&&!endgameAvailable(solo));
for(let i=0;i<5;i++){
 p.records[dungeonIds[i]]={count:1};
 grantExperience(p,rewards[D[i][1]-1]);
 if(i<4)assert(!endgameAvailable(tower));
}
assert.equal(p.level,11);
assert.equal(experienceNeeded(p)-p.xp,58);
assert(endgameAvailable(tower)&&endgameAvailable(solo));
endgameTabSet('party');
assert.match(endgameExploration(),/2-2クリアで解放/);
assert.doesNotMatch(endgameExploration(),/群れを散らせ|間合いの攻防|持久の試練/);
assert(trials.every(m=>!chapterAvailable(m.id)));
assert.deepEqual([0,1,2,3].map(n=>endgamePartyValid(tower,n)),[false,false,true,false]);
const storyBefore=JSON.stringify(Object.entries(p.records)),baseXp=[300,450,650];
for(let [i,m] of trials.entries()){
 assert.equal(m.mode,'trial');assert.equal(m.partyMax,3);
 assert.equal(chapterAvailable(m.id),false);
 assert.equal(endgameRewardPreview(m),'');
 assert.deepEqual([0,1,2,3].map(n=>endgamePartyValid(m.id,n)),[false,false,true,false]);
 assert.equal(rewards[D[m.id][1]-1],baseXp[i]);
 assert.equal(D[m.id][2].length,3);
 const run=(floors,clear)=>{
  earned=0;b={id:m.id,turn:18,startLevel:p.level};
  for(let f=0;f<floors;f++){
   b.floor=f;
   const pack=renewalStoryEncounters(m.id,f,D[m.id][2][f]);
   assert.equal(pack.length,6);
   b.enemies=pack.map(([name])=>({id:monsterId(name),name}));
   for(let e of b.enemies){
    assert.ok(monsterDefinitions[e.id]);
    for(let k of ['fire','water','wind','earth','thunder'])assert.ok(resistance(e,k)>0);
    p.seen[e.id]??={kills:0};awardBattleKill(e);
   }
   assert.equal(earned,baseXp[i]*[.2,.5,1][f]);
  }
  finishBattle(p,b,clear);
  assert.deepEqual(endgameReward(p,m.id,()=>{throw Error('unexpected drop roll')}),[]);
  assert.equal(p.endgameLoot,undefined);
  assert.equal(earned,baseXp[i]*[.2,.5,1][floors-1]);
 };
 run(3,true);
 if(i===0)assert.equal(p.level,12);
 assert.equal(p.records[m.key].count,1);
 run(3,true);
 if(i===0)assert.equal(p.level,13);
 assert.equal(p.records[m.key].count,2);
 run(1,false);
 assert.equal(p.records[m.key].count,2);
 assert.equal(p.records[m.key].raidV2,undefined);
 assert.equal(endgameAvailable(95),false);
 assert.equal(endgameAvailable(55),true);
 assert.equal(JSON.stringify(Object.entries(p.records).slice(0,5)),storyBefore);
}
assert.equal(Object.keys(p.records).length,8);
assert.ok(trials.every(m=>!endgameAvailable(m.id)));
console.log('PASS: retired trial IDs, legacy rewards, tower unlock, party requirements and isolation');
`,ctx);
