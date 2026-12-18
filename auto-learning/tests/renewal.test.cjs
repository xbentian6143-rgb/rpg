const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=fs.existsSync(path.join(__dirname,'../dist'))?path.join(__dirname,'../dist'):path.join(__dirname,'..');
const c=vm.createContext({console,Math,JSON,Set,Map});
for(const f of ['data/definitions.js','core/geometry.js','data/learning-catalog.js','core/learning.js','core/learning-tuning.js','core/learning-performance.js','core/renewal.js','core/battle.js','core/turn-flow.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),c,{filename:f});
const result=vm.runInContext(`(()=>{
 let primaries=new Set(),counts={},minDamage=Infinity,maxMp=0,minRange=Infinity,tuneCounts={},advanced=0,awakened={},rare=0,maxAwakeningMp=0,minAwakeningDamage=Infinity;
 const check=(v,msg)=>{if(!v)throw Error(msg)};
 for(let seed=1;seed<=300;seed++){
  const s=learningCreate(seed),again=learningCreate(seed);check(JSON.stringify(s)===JSON.stringify(again),'determinism '+seed);
  check(s.spells.length===3,'opening count');check(s.spells[0].core===s.spells[1].core&&s.spells[2].core==='@heal','one attribute + heal');
  primaries.add(s.renewalPrimary);counts[s.renewalPrimary]=(counts[s.renewalPrimary]||0)+1;
  let p=learningPerformance(s,s.spells[0]),q=learningPerformance(s,s.spells[1]);
  minDamage=Math.min(minDamage,p.damage);maxMp=Math.max(maxMp,p.mp);minRange=Math.min(minRange,p.range);
  check(p.attack&&p.range>=2&&p.damage>=25&&p.mp<=40,'primary viability '+seed+' '+JSON.stringify(p));check(q.attack&&q.tiles>1&&q.mp<=45,'secondary viability '+seed+' '+JSON.stringify(q));
  const os=renewalOptions(s,s.spells[0]);tuneCounts[os.length-1]=(tuneCounts[os.length-1]||0)+1;
  check(os.length>=2&&os.length<=4,'options count '+seed);
  check(JSON.stringify(os)===JSON.stringify(renewalOptions(s,s.spells[0])),'fixed options');
  for(const option of os){let v=learningTunePreview(s.spells[0],option.patch);check(renewalValidPatch(s,s.spells[0],option.patch),'validator');renewalApplyTuning(s,s.spells[0],option.patch);check(learningEffectiveSpell(s,s.spells[0].id).stats.strength===v.stats.strength,'apply')}
  renewalApplyTuning(s,s.spells[0],{});check(!s.tuning?.[s.spells[0].id],'reset');
  const learnt=learningAdvance(s,2),awaken=learnt.find(x=>!x.core.startsWith('@'));
  check(learnt.length===2&&learnt.some(x=>x.core==='@mana')&&awaken?.core===s.renewalSecondary,'new lvl2 spell');
  const def=learningAttributes.find(a=>a.id===awaken.core),value=learningPerformance(s,awaken);
  check(def.tier!=='basic'&&def.id!=='space'&&value.attack&&value.effect&&value.range>=2&&value.mp<=40&&value.damage>=25,'viable special awakening '+seed);
  awakened[def.id]=(awakened[def.id]||0)+1;rare+=def.tier==='rare';maxAwakeningMp=Math.max(maxAwakeningMp,value.mp);minAwakeningDamage=Math.min(minAwakeningDamage,value.damage);
  check(new Set(s.spells.map(x=>x.id)).size===s.spells.length,'unique ids');learningAdvance(s,8);check(s.processedLevel===8,'level progression');advanced++;
 }
 return {generated:300,attributes:primaries.size,counts,minDamage,maxMp,minRange,tuneCounts,advanced,awakened,rare,maxAwakeningMp,minAwakeningDamage};
})()`,c);
console.log(result);assert.equal(result.generated,300);assert.equal(result.attributes,5);assert.ok(Object.keys(result.awakened).length>=8);assert.ok(result.rare>0);

assert.equal(vm.runInContext("(()=>{let won=false;clearFloor({tutorial:true,id:0,floor:0},{end(v){won=v}});return won})()",c),true);

// V3: the two attributes are fixed permanently, learn levels are deterministic,
// and shared survival arts plus unique, eligible speciality arts remain available.
const progress=vm.runInContext(`(()=>{
 const check=(v,msg)=>{if(!v)throw Error(msg)};
 const scheduled=[1,2,3,4,5,7,9,11,13,15,18,21,24,27,30,34,38,42,46,50];
 const valid=new Set(scheduled);let totals=[],arts=[],misses=0,migrations=0,early=0;
 for(let seed=1;seed<=120;seed++){
  const s=learningCreate(seed),pair=s.active.join(',');
  check(s.active.length===2&&new Set(s.active).size===2,'two cores '+seed);
  check(learningAttributes.find(a=>a.id===s.renewalPrimary).tier==='basic','basic initial '+seed);
  check(learningAttributes.find(a=>a.id===s.renewalSecondary).tier!=='basic','special second '+seed);
  check(s.spells.filter(v=>v.core==='@heal').length===1,'heal');
  learningAdvance(s,2);check(s.spells.filter(v=>v.core==='@mana').length===1,'mana');check(s.spells.some(v=>v.core===s.renewalSecondary),'second core');
  const again=learningCreate(seed);for(let lv=2;lv<=50;lv++){let before=again.spells.length;learningAdvance(again,lv);let n=again.spells.length-before;if(lv===2)check(n===2,'level 2 '+seed);else if(!valid.has(lv))check(n===0,'unexpected acquisition '+seed+' '+lv);else {check(n<=1,'too many '+seed+' '+lv);if(!n)misses++;}}
  learningAdvance(s,30);totals.push(s.spells.length);arts.push(s.spells.filter(v=>v.core.startsWith('@')).length);
  learningAdvance(s,50);check(JSON.stringify(s)===JSON.stringify(again),'chunked advancement mismatch '+seed);
  check(s.active.join(',')===pair,'immutable core pair');
  check(s.spells.every(v=>valid.has(v.level)&& (v.core.startsWith('@')?s.arts.includes(v.core):s.active.includes(v.core))),'invalid core/level '+seed);
  check(new Set(s.spells.map(v=>v.id)).size===s.spells.length,'unique ids '+seed);
  check(new Set(s.spells.filter(v=>v.core.startsWith('@')).map(v=>v.core)).size===s.spells.filter(v=>v.core.startsWith('@')).length,'duplicate art');
  if(s.spells.some(v=>v.level<=5&&v.core.startsWith('@')&&!['@heal','@mana'].includes(v.core)))early++;
  const legacy=learningCreate(seed);learningAdvance(legacy,2);
  const first=JSON.stringify(legacy.spells);legacy.renewalVersion=1;legacy.active=learningAttributes.map(v=>v.id);legacy.spells.push({id:'learn-3-5',level:3,core:'space'});legacy.processedLevel=3;
  let ch={learning:legacy,level:3,spellUses:{'learn-1-0':8,'learn-3-5':10},learningDeck:['learn-1-0','learn-3-5'],companion:{seed:300,manualDeck:['learn-1-0','learn-3-5']}};
  check(renewalUpgradeCharacter(ch),'upgrade');check(JSON.stringify(ch.learning.spells.filter(v=>v.level<=2))===first,'preserve opening');check(ch.learning.active.join(',')===pair,'preserve pair');check(ch.spellUses['learn-1-0']===8&&!ch.spellUses['learn-3-5'],'preserve safe proficiency');check(ch.learningDeck.every(id=>ch.learning.spells.some(s=>s.id===id)),'deck integrity');check(!renewalUpgradeCharacter(ch),'idempotent migration');migrations++;
 }
 return {seeds:120,level:50,misses,migrations,earlySpecialArt:early,at30:{spells:[Math.min(...totals),Math.max(...totals)],arts:[Math.min(...arts),Math.max(...arts)]}};
})()`,c);
console.log(progress);assert.equal(progress.seeds,120);
assert.equal(progress.migrations,120);
// Test the actual candidate generator and management gate, not a separate copy.
const game=fs.readFileSync(path.join(root,'game.js'),'utf8');
const selection=game.slice(game.indexOf('function renewalCandidateCompatible('),game.indexOf('function renewalCandidateCard('));
const gate=game.match(/function renewalMagicManagement\(\)\{[^\n]+\}/)[0];
vm.runInContext('let p; function roster(){return [p.companion,...(p.extraCompanions||[])].filter(Boolean)}'+selection+gate,c);
const companions=vm.runInContext(`(()=>{
 for(let seed=1;seed<=100;seed++){
  p={learning:learningCreate(seed),records:{}};let out=[];
  for(let i=0;i<3;i++){let s=renewalCompanionSeed(i,out);if(!renewalCandidateCompatible(s))throw Error('overlap '+seed);out.push({seed:s})}
  p.companion=out[0];if(renewalMagicManagement())throw Error('early unlock');
  p.records['grass-cave']={count:1};if(!renewalMagicManagement())throw Error('missing unlock');
  let after=[];for(let i=0;i<3;i++){const s=renewalCompanionSeed(i,after);if(!renewalCandidateCompatible(s))throw Error('later overlap');after.push({seed:s})}
 }
 return 600;
})()`,c);
console.log({compatibleCandidates:companions});assert.equal(companions,600);
assert.ok(!game.includes('この属性の得意分野'));
const card=game.slice(game.indexOf('function renewalCandidateCard('),game.indexOf('function renewalOpeningCard('));
assert.ok(!card.includes('learningPerformance')&&!card.includes('renewalSpellCard')&&!card.includes('属性'));

const compatibility=vm.runInContext(`(()=>{for(let seed=1;seed<=120;seed++){
 const s=learningCreate(seed,false,2),old=JSON.stringify(s);
 if(s.renewalOpeningVersion===3||learningAttributes.find(a=>a.id===s.renewalPrimary).tier==='basic'||learningAttributes.find(a=>a.id===s.renewalSecondary).tier!=='basic')throw Error('legacy opening changed '+seed);
 const ch={learning:s,level:1};
 if(renewalUpgradeCharacter(ch)||JSON.stringify(ch.learning)!==old)throw Error('existing save changed');
 learningAdvance(s,8);const again=learningCreate(seed,false,2);learningAdvance(again,8);
 if(JSON.stringify(s)!==JSON.stringify(again))throw Error('old generation unstable');
 }return 120})()`,c);
console.log({legacyV2:compatibility});assert.equal(compatibility,120);

const party=vm.runInContext(`(()=>{
 const q={giftaleIntro:'done',records:{}};
 const phases=[renewalPendingRecruit(q,0)];
 q.renewalIntroTune=true;phases.push(renewalPendingRecruit(q,0),renewalPendingRecruit(q,1));
 q.records['flame-ruins']={count:1};phases.push(renewalPendingRecruit(q,1),renewalPendingRecruit(q,2));
 q.records['demon-castle']={count:1};phases.push(renewalPendingRecruit(q,2),renewalPendingRecruit(q,3));
 const sizes=Array.from({length:15},(_,i)=>renewalStoryPartySize(i));
 for(let i=0;i<15;i++)for(let f=0;f<D[i][2].length;f++){
  const source=D[i][2][f],before=JSON.stringify(source),next=renewalStoryEncounters(i,f,source);
  if(JSON.stringify(source)!==before||next.length<source.length||next.some(e=>e[1]<=0))throw Error('encounter integrity');
  if((i===0||i>8)&&JSON.stringify(next)!==before)throw Error('unexpected scaling');
 }
 return {phases,sizes};
})()`,c);
assert.deepEqual(Array.from(party.phases),[0,1,0,2,0,3,0]);
assert.deepEqual(Array.from(party.sizes),[2,2,2,3,3,3,4,4,4,4,4,4,4,4,4]);console.log(party);
