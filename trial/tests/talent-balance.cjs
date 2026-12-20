const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({assert,console});
for(const f of ['data/learning-catalog','core/learning','core/learning-tuning','core/learning-performance','core/renewal','core/growth','core/learning-battle','core/party-journey','core/analysis-spell-names','core/save-analysis'])vm.runInContext(fs.readFileSync('dist/'+f+'.js','utf8'),ctx,{filename:f});
vm.runInContext(`
let count=0,all={melee:0,ranged:0,aura:0},weighted=0,oldWeighted=0,openingFailures=0,secondFailures=0;
for(let seed=0;seed<300;seed++){
 const old=learningCreate(seed),s=learningCreate(seed,false,3,2);
 assert.deepEqual(s.active,old.active,'preserve chosen cores');
 assert(s.active.every(id=>learningMean(s.talents[id])>=45));
 assert(s.active.some(id=>s.talents[id].some(v=>v>=90)));
 assert.equal(s.arts.length,old.arts.length);
 assert.equal(new Set(s.arts).size,s.arts.length);
 assert.equal(s.arts.filter(id=>giftalePromotedArts.includes(id)).length,1);
 assert(s.arts.every(id=>!learningRetiredArts.has(id)));
 const privateScore=state=>learningMean(state.arts.filter(id=>!['@heal','@mana'].includes(id)).map(id=>learningArtAptitude(state,learningArts.find(a=>a.id===id))));
 weighted+=privateScore(s);oldWeighted+=privateScore(old);
 const start=learningPerformance(s,s.spells[0]);
 if(start.range<2||start.damage<30||start.mp>32)openingFailures++;
 learningAdvance(s,2);const secondary=s.spells.find(x=>x.core===s.renewalSecondary);
 if(!secondary||learningPerformance(s,secondary).range<2)secondFailures++;
 learningAdvance(s,20);
 for(const spell of s.spells){
  const c=learningPerformance(s,spell),legacy=learningLegacyPerformance(s,spell);
  if(!c.attack)continue;
  if(spell.form==='basic'){
   assert(['melee','ranged'].includes(spell.reach));
   all[spell.reach]++;
   if(spell.reach==='melee'){assert.equal(c.range,1);assert.equal(spell.stats.range,0);assert(!learningTuneFields(spell).includes('range'));assert.throws(()=>learningTunePreview(spell,{delta:{range:1,strength:-1}}));assert.equal(c.damage,Math.round(legacy.damage*1.35))}
   else{assert(c.range>=2);assert(learningTuneFields(spell).includes('range'));assert.equal(c.damage,Math.round(legacy.damage*.85))}
  }else if(spell.form==='aura'){all.aura++;assert.equal(c.damage,Math.round(legacy.damage*1.30))}
  else assert.equal(c.damage,legacy.damage);
  assert.equal(c.mp,legacy.mp);assert.deepEqual(c.special,legacy.special);
 }
 if(seed<30){
  const before=learningCreate(seed);learningAdvance(before,10);
  const snapshot=JSON.parse(JSON.stringify(before));learningEnableBalance(before);learningAdvance(before,20);
  learningAdvance(snapshot,20);
  const strip=x=>x.spells.map(({reach,...v})=>v);
  assert.deepEqual(strip(before),strip(snapshot),'legacy spell order/IDs/stats preserved');
  assert.deepEqual(before.talents,snapshot.talents);assert.deepEqual(before.arts,snapshot.arts);
 }
 count++;
}
// Existing range exchanges remain legal and cannot be converted into a melee bonus.
const legacy=learningCreate(53);learningAdvance(legacy,20);
const ranged=legacy.spells.find(x=>!x.core.startsWith('@')&&x.form==='basic'&&x.stats.range>0);
const patch={delta:{range:-1,strength:1}};assert(learningStoredPatch(ranged,patch));
learningTuneSave(legacy,ranged.id,patch);
const saved=JSON.stringify(legacy.tuning);
learningEnableBalance(legacy);
assert.equal(ranged.reach,'ranged');assert.equal(JSON.stringify(legacy.tuning),saved);
assert.equal(learningEffectiveSpell(legacy,ranged.id).stats.range,ranged.stats.range-1);
assert(learningPerformance(legacy,learningEffectiveSpell(legacy,ranged.id)).range>=2);
const hero={level:1};learningInitCharacter(hero,53);assert.equal(hero.learning.talentRules,3);
assert.equal(hero.learning.balanceVersion,2);
const original=JSON.stringify(hero.learning);learningInitCharacter(hero,999);assert.equal(JSON.stringify(hero.learning),original);
const owner={seed:53,renewalCandidateVersion:3,talentRules:2,uses:{},spellUses:{}};
const rebuilt=analysisCompanion(owner,{level:20,records:{'grass-cave':{}}});
const expected=learningCreate(53,false,3,2);learningAdvance(expected,20);retireEffectBuff({learning:expected});
assert.deepEqual(rebuilt.learning.spells,expected.spells);
assert.deepEqual(rebuilt.learning.talents,expected.talents);
assert.deepEqual(rebuilt.learning.arts,expected.arts);
assert(weighted>oldWeighted,'talent correlation');
assert(all.melee>0&&all.ranged>0&&all.aura>0);
assert.equal(openingFailures,0);assert.equal(secondFailures,0);
console.log({count,all,oldAverage:oldWeighted/count,newAverage:weighted/count,openingFailures,secondFailures});
`,ctx);
