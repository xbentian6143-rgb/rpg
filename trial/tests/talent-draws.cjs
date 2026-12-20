// Reproduce the 100 draws on talents.html from the actual character initializer.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const files=['data/learning-catalog','core/learning','core/learning-performance','core/learning-tuning',
 'core/renewal','core/learning-battle'];
const {learningInitCharacter,learningAdvance,learningPerformance,learningFormKey,learningAttributes,
 learningAllowedForms,learningRandom,renewalHash,learningUtilityFloor,learningDrawFormTalents}=
 Function(files.map(f=>fs.readFileSync('dist/'+f+'.js','utf8')).join('\n')+
 ';return {learningInitCharacter,learningAdvance,learningPerformance,learningFormKey,learningAttributes,'+
 'learningAllowedForms,learningRandom,renewalHash,learningUtilityFloor,learningDrawFormTalents}')();
const stats={attributes:0,natural:0,assisted:0,atLeast95:0,perfectForm:0,perfectAny:0,multiple:0,
 utilityAdjusted:0,minUtilityMean:100,sameSinglePower:0,effectOnly:0};
const levels=[2,10,20,30],learned=Object.fromEntries(levels.map(l=>[l,[0,0,0]]));
const sum=a=>a.reduce((v,n)=>v+n,0);
const valid=n=>Number.isInteger(n)&&n>=0&&n<=100;
const values=forms=>Object.values(forms).flatMap(row=>[row.power,row.effect]).filter(x=>x!==null);
const matches=row=>row.power>=90||row.effect>=90;
const tier=id=>learningAttributes.find(a=>a.id===id).tier;
assert.deepEqual(learningUtilityFloor([0,0,0],()=>0),[30,30,30]);
assert.deepEqual(learningUtilityFloor([0,0,100],()=>0),[0,0,100]);
assert.deepEqual(learningUtilityFloor([0,1,87],()=>.5),[0,2,88]);
for(const a of learningAttributes){
 const low=learningDrawFormTalents(a,()=>0),high=learningDrawFormTalents(a,()=>.99999);
 assert.deepEqual(values(low.forms).filter(n=>n!==0),[90]);
 assert(values(high.forms).every(n=>n===100));
 assert.deepEqual(high.shared,[100,100,100,100]);
}
for(let seed=0;seed<100;seed++){
 const hero={level:1},s=learningInitCharacter(hero,seed,3);
 assert.equal(s.talentRules,3);
 assert.deepEqual(s.active,[s.renewalPrimary,s.renewalSecondary]);
 assert.equal(tier(s.renewalPrimary),'basic');
 assert(['advanced','rare'].includes(tier(s.renewalSecondary)));
 for(const id of ['@heal','@mana']){
  const t=s.talents[id];
  assert(s.arts.includes(id)&&Math.max(t[0],t[3])>=50);
 }
 for(const id of s.active){
  const forms=s.formTalents[id],utility=s.talents[id].slice(1),v=values(forms);
  const core=learningAttributes.find(a=>a.id===id);
  const methods=learningAllowedForms(core,1).flatMap(f=>f==='basic'?['melee','ranged']:[f]);
  assert.deepEqual(Object.keys(forms),methods);
  if(!core.effect||core.effect==='root')assert(Object.values(forms).every(x=>x.effect===null));
  if(['push','pull'].includes(core.effect))assert(forms.melee.effect===null&&forms.ranged.effect===null);
  assert([...utility,...v].every(valid));
  assert(v.some(x=>x>=90)&&sum(utility)>=90);
  // Replay only the raw rolls. A boost must never fabricate a 95+ or lower an existing talent.
  const rng=learningRandom(seed^renewalHash('v3:element:'+id)),roll=()=>Math.floor(rng()*101);
  const raw=v.map(roll),original=utility.map(roll);
  if(raw.some(x=>x>=90)){
   assert.deepEqual(v,raw);stats.natural++;
  }else{
   const changes=v.filter((x,i)=>x!==raw[i]);
   assert(changes.length===1&&changes[0]>=90&&changes[0]<=94);
   stats.assisted++;
  }
  const delta=utility.map((x,i)=>x-original[i]);
  assert(Math.min(...delta)>=0&&Math.max(...delta)-Math.min(...delta)<=1);
  assert.equal(sum(utility),Math.max(90,sum(original)));
  stats.utilityAdjusted+=Number(sum(original)<90);
  stats.minUtilityMean=Math.min(stats.minUtilityMean,sum(utility)/3);
  stats.multiple+=Number(v.filter(n=>n>=90).length>1);
  stats.atLeast95+=Number(v.some(n=>n>=95));
  stats.perfectForm+=Number(v.includes(100));
  stats.perfectAny+=Number(v.includes(100)||utility.includes(100));
  stats.sameSinglePower+=Number(forms.melee.power===forms.ranged.power);
  stats.effectOnly+=Number(!Object.values(forms).some(row=>row.power>=90));
  stats.attributes++;
 }
 const main=learningPerformance(s,s.spells[0]),side=learningPerformance(s,s.spells[1]);
 assert(main.range>=2&&main.damage>=30&&main.mp<=32);
 assert(side.tiles>=2&&side.damage>=13&&side.mp<=39);
 assert(s.spells.some(x=>x.core==='@heal'));
 learningAdvance(s,2);
 assert(s.spells.some(x=>x.core==='@mana'));
 const second=learningPerformance(s,s.spells.find(x=>x.core===s.renewalSecondary));
 assert(second.range>=2&&second.damage>=25&&second.mp<=40);
 for(const level of levels){
  learningAdvance(s,level);
  const seen=s.active.filter(id=>s.spells.some(x=>x.core===id&&matches(s.formTalents[id][learningFormKey(x)])));
  learned[level][seen.length]++;
  for(const x of s.spells){
   const c=learningPerformance(s,x);
   assert([c.mp,c.range,c.damage,c.tiles,c.strength].every(n=>Number.isFinite(n)&&n>=0));
   if(x.reach==='melee')assert.equal(c.range,1);
   if(x.reach==='ranged')assert(c.range>=2&&c.range<=6);
  }
 }
}
assert.equal(stats.attributes,200);
assert.equal(stats.natural+stats.assisted,200);
console.log({seeds:'0..99',stats,learnedZeroOneBoth:learned});
