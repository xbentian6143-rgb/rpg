const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const path=require('node:path');const read=f=>fs.readFileSync(path.join(process.argv[2]||'dist',f),'utf8');
const base=read('core/endgame-wardrobe-drop-20261228-v1.js'),newer=read('core/endgame-raid-levels-20261229-v1.js');
const def=read('data/definitions.js');
function ctx(e,renewal){const c=vm.createContext({window:{},console});let a=renewal.indexOf('const renewalStoryScale='),b=renewal.indexOf('\n}',renewal.indexOf('function renewalStoryEncounters('));vm.runInContext(def+'\n'+e+'\n'+renewal.slice(a,b+2),c);return c}
const a=ctx(base,read('core/renewal-tower-balance-20261227-v1.js')),b=ctx(newer,read('core/renewal-raid-levels-20261229-v1.js'));
const json=(c,code)=>JSON.parse(vm.runInContext('JSON.stringify('+code+')',c));
const old=json(a,'{D,dungeonIds,rewards,encounters:D.map((d,id)=>d[2].map((f,i)=>renewalStoryEncounters(id,i,f)))}');
const now=json(b,'{D,dungeonIds,rewards,encounters:D.map((d,id)=>d[2].map((f,i)=>renewalStoryEncounters(id,i,f)))}');
for(const k of Object.keys(old))assert.deepEqual(now[k].slice(0,old[k].length),old[k],k+' old content preserved');
assert.equal(now.D.length,old.D.length+10);
vm.runInContext(`
this.owner={records:{[dungeonIds[14]]:{count:1}},endgameLoot:[]};
this.s1=endgameRaidStage('fire',1);this.s2=endgameRaidStage('fire',2);this.s3=endgameRaidStage('fire',3);
this.run=(m,r=()=>.999)=>{const rec=owner.records[m.key]??={count:0};rec.count++;return endgameReward(owner,m.id,r)};
`,b);
function run(x){return vm.runInContext(x,b)}
assert.equal(run('endgameAvailable(s1.id,owner)'),true);assert.equal(run('endgameAvailable(s2.id,owner)'),false);assert.equal(run('endgameAvailable(s3.id,owner)'),false);
assert.match(run('run(s1)[0]'),/獲得/);assert.equal(run('endgameAvailable(s2.id,owner)'),true);
assert.equal(run('endgameAvailable(s3.id,owner)'),false);assert.match(run('run(s2)[0]'),/獲得/);assert.equal(run('endgameAvailable(s3.id,owner)'),true);
assert.match(run('run(s3)[0]'),/獲得/);assert.equal(run('owner.endgameLoot.every(id=>id.startsWith("raid-fire-"))'),true);
for(const [n,p] of [[1,.15],[2,.30],[3,.50]]){
 const m='s'+n;
 assert.match(run('run('+m+',()=>'+p+')[0]'),/なし/);
 assert.match(run('run('+m+',()=>'+(p-.001)+')[0]'),/獲得/);
 for(let i=0;i<4;i++)assert.match(run('run('+m+')[0]'),/なし/);
 assert.match(run('run('+m+')[0]'),/獲得/);
}
run('for(let i=0;i<20;i++)run(s3,()=>0)');assert.equal(run('endgameLootSets.find(s=>s.key==="raid-fire").parts.every(p=>endgameLootQuantity(owner,p)>=3)'),true);
assert.equal(run('owner.records[s1.key].raidDropMissesV1'),0);assert.equal(run('owner.records[s2.key].raidDropMissesV1'),0);
run('this.qa={records:{[dungeonIds[14]]:{count:1}}};window.giftaleRaidLocalQA=true');assert.equal(run('endgameAvailable(s3.id,qa)'),false);run('window.giftaleRaidLocalQA=false');assert.equal(run('endgameAvailable(s3.id,qa)'),false);
for(const stage of json(b,'[...endgameStages.values()].filter(m=>m.raidLevel>1)')){
 const enc=now.encounters[stage.id];assert.equal(enc.length,3);assert.deepEqual(enc.map(f=>f.length),[6,6,6]);
 const [hp,atk]=json(b,'endgameRaidBossStats["'+stage.raid+'"]['+(stage.raidLevel-2)+']');assert.equal(enc[2][0][1],hp);assert.equal(enc[2][0][2],atk);
}
// Validate the actual combat ATK, including ranged species correction and
// all six monsters per floor. Lv1, tower, story, HP and reward data stay unchanged.
const combat=read('core/battle-tower-drop-20261227-v1.js').split('\n').filter(x=>x.startsWith('function enemyRange(')||x.startsWith('function enemyAttack(')).join('\n');
vm.runInContext(combat,b);
const oldBossAttack={fire:[385,481],water:[344,430],wind:[371,464],earth:[400,500],thunder:[392,490]};
const combatMinimum={'スライム':[66,114],'ゴブリン':[77,132],'狼':[83,144],'大蜘蛛':[77,126]};
const rawMinimum={'スライム':[60,95],'ゴブリン':[88,138],'狼':[75,120],'大蜘蛛':[70,105]};
for(const stage of json(b,'[...endgameStages.values()].filter(m=>m.raidLevel>1)')){
 const lv=stage.raidLevel,idx=lv-2,boost=lv===3?1.25:1.15;
 const baseStage=json(b,'endgameRaidStage('+JSON.stringify(stage.raid)+',1)');
 for(let f=0;f<3;f++){
  let original=now.encounters[baseStage.id][f],adjusted=now.encounters[stage.id][f];
  for(let i=0;i<original.length;i++){
   const [name,hp,atk,pattern]=original[i],target=adjusted[i];
   assert.equal(target[0],name);assert.equal(target[3],pattern);
   if(f===2&&i===0){
    assert.equal(target[2],Math.round(oldBossAttack[stage.raid][idx]*boost));
   }else{
    const h=(f===2?1.8:1.4)*(lv===3?1.7:1);
    const a=(f===2?1.3:1.2)*(lv===3?1.25:1);
    assert.equal(target[1],Math.round(hp*h));
    assert.equal(target[2],Math.round(Math.max(Math.round(Math.round(atk*a)*boost),rawMinimum[name]?.[idx]??0)*(lv===3?1.2:1.1)));
    if(combatMinimum[name]){
     const actual=run('enemyAttack('+JSON.stringify(name)+','+target[2]+')');
     assert(actual>=combatMinimum[name][idx],name+' Lv'+lv+' combat ATK floor');
    }
   }
  }
 }
}
assert.equal(run('enemyAttack("スライム",95)'),95);
assert.equal(Math.round(95*100/234),41);
console.log('PASS: 10 new stages; existing encounter IDs, stats and rewards unchanged; unlocks, first drop/rates/pity, shared three-copy stock; no QA bypass');
