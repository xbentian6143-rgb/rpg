'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=process.argv[2]||'dist',read=f=>fs.readFileSync(path.join(root,f),'utf8');
const e=read('core/endgame-tower-drop-20261227-v1.js'),b=read('core/battle-tower-drop-20261227-v1.js');
const ctx=vm.createContext({D:Array(15).fill([]),dungeonIds:Array.from({length:15},(_,i)=>'story-'+i),rewards:Array(16).fill(0)});
const finish=b.slice(b.indexOf('function finishBattle('),b.indexOf('function beginEnemyPhase('));
vm.runInContext(e+'\n'+finish+'\nthis.api={endgameDropRate,endgameStages,endgameLootSets,endgameAuraData,endgameReward,endgameLootOwned,endgameRewardPreview,finishBattle,endgameTowerAppearance};',ctx);
const a=ctx.api;assert.equal(a.endgameDropRate,.15);
const stages=[...a.endgameStages.values()],stage=k=>stages.find(m=>m.key===k);
const run=(owner,m,win=true,rand=()=>.149)=>{assert(a.finishBattle(owner,{id:m.id,startLevel:20,turn:3,raidLayoutVersion:2},win));return win?a.endgameReward(owner,m.id,rand):[]};
const owner=()=>({records:{},endgameLoot:[]});
for(const mode of ['solo','party']){
 const set=a.endgameLootSets.find(s=>s.key==='tower-'+mode);
 for(const item of set.parts){
  const m=stage(item.set+'-'+String(item.floor).padStart(3,'0'));
  const before=owner();before.records[m.key]={count:1,level:20,turn:4};
  assert(a.endgameLootOwned(before,item),'all pre-release clears retain equipment');
  const old=JSON.stringify(before);assert.equal(a.endgameReward(before,m.id,()=>{throw Error('already owned')} ,'').length,0);assert.equal(JSON.stringify(before),old);
  run(before,m,true,()=>{throw Error('already owned')});assert.equal(before.records[m.key].towerDropV1,undefined);assert(a.endgameLootOwned(before,item));
  const n=owner();run(n,m,false);assert.equal(n.records[m.key],undefined);
  assert.match(run(n,m,true,()=>.15)[0],/ドロップなし/);
  assert.equal(n.records[m.key].towerDropV1,true);assert(!a.endgameLootOwned(n,item));assert.equal(n.endgameLoot.length,0);
  const restored=JSON.parse(JSON.stringify(n));assert(!a.endgameLootOwned(restored,item));assert.match(run(restored,m,true,()=>.149999)[0],/を獲得/);assert(a.endgameLootOwned(restored,item));assert.equal(restored.endgameLoot.length,1);
  assert.equal(run(restored,m,true,()=>{throw Error('already owned')}).length,0);assert.equal(restored.endgameLoot.length,1);
  const first=owner();assert.match(run(first,m)[0],/を獲得/);assert(a.endgameLootOwned(first,item));
  const look={[item.kind]:item.v};assert.equal(a.endgameTowerAppearance(before,look),false);assert.equal(look[item.kind],item.v);
 }
 for(const aura of a.endgameAuraData.filter(x=>x.mode===mode)){const m=stage('tower-'+mode+'-'+String(aura.floor).padStart(3,'0'));const n=owner();assert.match(run(n,m,true,()=>{throw Error('aura guaranteed')})[0],/オーラ/);assert.equal(n.records[m.key].towerDropV1,undefined);assert.equal(run(n,m).length,0);}
}
for(const m of stages.filter(x=>x.type==='raid')){
 const n=owner();assert.match(run(n,m,true,()=>.999)[0],/を獲得/);assert.equal(n.endgameLoot.length,1);assert.match(run(n,m,true,()=>.15)[0],/ドロップなし/);assert.equal(n.endgameLoot.length,1);assert.match(run(n,m,true,()=>.1499)[0],/を獲得/);assert.equal(n.endgameLoot.length,2);assert.equal(new Set(n.endgameLoot).size,2);
}
const story=owner();run(story,{id:0},true);assert.equal(story.records['story-0'].towerDropV1,undefined);assert.deepEqual(story.endgameLoot,[]);
const html=read('index.html');assert(html.includes('core/endgame-tower-drop-20261227-v1.js?v='));assert(html.includes('core/battle-tower-drop-20261227-v1.js?v='));
console.log('Tower and raid drops: both towers, all 14 equipment and 6 auras, 15% boundary, first clear raid guaranteed, retry/no duplicates, legacy ownership/equipped gear preserved, save round-trip, story untouched.');
