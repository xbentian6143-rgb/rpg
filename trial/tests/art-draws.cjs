// Reproduce the 100 seeds on /arts.html, including late learning and save replay.
// No live storage, application accounts or browser are used.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const files=['data/learning-catalog','core/learning','core/learning-performance',
 'core/learning-tuning','core/renewal','core/learning-battle'];
const {learningInitCharacter,learningAdvance,learningPerformance,learningCreate,learningArtPool,
 learningArtUnlockLevel,learningNewArtForms,learningArts,learningDrawArtTalents,learningEffectiveSpell,
 learningTunePreview,learningStoredPatch,renewalOptions,renewalApplyTuning,renewalValidPatch}=
 Function(files.map(f=>fs.readFileSync('dist/'+f+'.js','utf8')).join('\n')+
 ';return {learningInitCharacter,learningAdvance,learningPerformance,learningCreate,learningArtPool,'+
 'learningArtUnlockLevel,learningNewArtForms,learningArts,learningDrawArtTalents,learningEffectiveSpell,'+
 'learningTunePreview,learningStoredPatch,renewalOptions,renewalApplyTuning,renewalValidPatch}')();
const count={},size={},first=[],past={},earliest={},sums={},highest={},minUtility=[],elements=new Set();
const inc=(o,k)=>o[k]=(o[k]||0)+1;
const valid=n=>Number.isInteger(n)&&n>=0&&n<=100;
const basic=new Set(['@heal','@mana']);
const rank=art=>Math.max(...art.order.map(k=>art.forms[k].strength??-1));
const hpCosts=[];
for(let seed=0;seed<100;seed++){
 const hero={level:1},s=learningInitCharacter(hero,seed);
 const original=learningCreate(seed,false,3,3);
 assert.equal(s.talentRules,4);
 assert.deepEqual(s.active,original.active);
 assert.deepEqual(s.formTalents,original.formTalents);
 assert(s.spells.some(sp=>sp.core==='@heal'));
 const ids=s.arts.filter(id=>!basic.has(id));
 assert.deepEqual(Object.keys(s.artTalents).sort(),ids.slice().sort());
 assert.equal(ids.length,new Set(ids).size);
 assert(Object.values(s.artTalents).some(art=>rank(art)>=90));
 const raw={seed,talents:{}};
 learningDrawArtTalents(raw);
 const natural=ids.some(id=>rank(raw.artTalents[id])>=90);
 inc(count,natural?'natural':'boosted');
 let changes=0;
 for(const id of ids){
  inc(count,'eligible');
  const art=s.artTalents[id],def=learningArts.find(a=>a.id===id);
  assert(!def.retired);
  const methods=learningArtPool(def),keys=art.order;
  assert.deepEqual(Object.keys(art.forms),keys);
  assert.deepEqual(keys,raw.artTalents[id].order);
  assert(keys.length>=2&&keys.length<=methods.length&&keys.every(k=>methods.includes(k)));
  assert(keys[0]==='basic'||id==='@dash');
  assert(!['basic','self'].includes(keys[1]));
  assert(!keys.includes('self')||def.target==='ally');
  const utility=s.talents[id].slice(1);
  assert(utility.every(valid));
  const mean=utility.reduce((sum,x)=>sum+x,0)/3;
  minUtility.push(mean);assert(mean>=30);
  inc(size,keys.length);
  if(keys.length===5)inc(count,'fiveFormArts');
  if(rank(art)>=90)inc(count,'peakArts');
  for(const k of keys){
   const v=art.forms[k].strength;
   if(['@dash','@clean'].includes(id)){assert.equal(art.metric,null);assert.equal(v,null)}
   else{
    assert(valid(v));
    assert.equal(art.metric,['@block','@root','@seal'].includes(id)?'duration':'strength');
    if(v!==raw.artTalents[id].forms[k].strength){
     assert(!natural&&v>=90&&v<=94);changes++;
    }
   }
  }
 }
 assert.equal(changes,natural?0:1);
 if(ids.some(id=>s.artTalents[id].order.length===5))inc(count,'fiveFormHeroes');
 for(const id of basic)assert(Math.max(s.talents[id][0],s.talents[id][3])>=50);
 const firstPeak=[];
 for(const level of [2,7,9,10,15,20,30,38,54,70,100]){
  const before=s.processedLevel;
  learningAdvance(s,level);
  assert(s.spells.some(sp=>sp.core==='@mana'));
  const learned=s.spells.filter(sp=>sp.artVariants);
  assert.equal(new Set(learned.map(sp=>sp.core)).size,learned.length);
  assert.equal(s.spells.filter(sp=>sp.core.startsWith('@')&&!basic.has(sp.core)).length,learned.length);
  const unlocked=learningNewArtForms(s,before);
  let usable=false;
  for(const sp of learned){
   const art=s.artTalents[sp.core],keys=Object.keys(sp.artVariants);
   const expected=art.order.filter((k,i)=>sp.level+3*Math.max(0,i-1)<=level);
   assert.deepEqual(keys,expected);
   assert.deepEqual(unlocked.find(e=>e.spell.id===sp.id)?.keys??[],keys.filter((k,i)=>learningArtUnlockLevel(sp,i)>before));
   if(art.metric){
    inc(sums,level);
    if(keys.some(k=>art.forms[k].strength===rank(art)))inc(highest,level);
   }
   for(const k of art.order.slice(keys.length)){
    assert(!learningStoredPatch(sp,{artForm:k}));
    assert(!renewalValidPatch(s,sp,{artForm:k}));
   }
   for(const key of keys){
    if(art.forms[key].strength>=90){
     usable=true;
     firstPeak.push(learningArtUnlockLevel(sp,art.order.indexOf(key)));
    }
    if(level!==20&&level!==100)continue;
    const option=learningTunePreview(sp,{artForm:key});
    assert.equal(option.id,sp.id);assert.equal(option.artForm,key);
    const v=learningPerformance(s,option,{hp:100});
    assert([v.hpCost,v.mp,v.range,v.tiles,v.strength,v.duration].every(n=>Number.isFinite(n)&&n>=0));
    assert(v.hpCost<=40&&v.mp<=Math.min(110,48+sp.level*1.5));
    if(level===20){
     inc(count,'forms20');
     if(v.hpCost>0)hpCosts.push(v.hpCost);
     if(v.includeCaster)inc(count,'allyEmissions');
    }
    if(level===100){elements.add(sp.core);inc(count,'allForms')}
   }
   if(level===20){
    const key=keys.at(-1),patch=renewalOptions(s,sp,key).at(-1).patch;
    const copy=JSON.parse(JSON.stringify(s));
    const x=copy.spells.find(x=>x.id===sp.id);
    assert(renewalValidPatch(copy,x,patch));renewalApplyTuning(copy,x,patch);
    assert.deepEqual(learningEffectiveSpell(JSON.parse(JSON.stringify(copy)),sp.id),learningTunePreview(sp,patch));
   }
  }
  if(level===20){
   assert.equal(learned.length,2);
   assert.equal(s.spells.filter(x=>!x.core.startsWith('@')).length,10);
   if(!usable)inc(count,'stillWaiting20');
  }
  if(level===100)assert.equal(learned.length,ids.length);
  if(usable)inc(past,level);
 }
 assert(firstPeak.length);
 const start=Math.min(...firstPeak);first.push(start);inc(earliest,start);
 const replay=learningCreate(seed,false,3,4);
 learningAdvance(replay,100);
 assert.deepEqual(replay.spells,s.spells);
}
assert.equal(count.natural+count.boosted,100);
assert.equal(past[100],100);
console.log(JSON.stringify({seeds:'0..99',count,size,unlocked90:past,bestUnlocked:highest,scalable:sums,
 minUtility:Math.min(...minUtility),first:earliest,last:Math.max(...first),coverage:elements.size,
 hpCostingAt20:hpCosts.length,maxHPCostAt20:Math.max(...hpCosts)}));
