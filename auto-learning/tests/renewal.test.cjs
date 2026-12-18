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
const card=game.slice(game.indexOf('function renewalCandidateCard('),game.indexOf('function renewalTuneContext('));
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
assert.deepEqual(Array.from(party.phases),[1,1,0,2,0,3,0]);
assert.deepEqual(Array.from(party.sizes),[2,2,2,3,3,3,4,4,4,4,4,4,4,4,4]);console.log(party);

// v5: only one mandatory workshop, after first real dungeon. No tune prerequisite to recruit.
vm.runInContext(fs.readFileSync(path.join(root,'core/onboarding.js'),'utf8'),c);
const workshop=vm.runInContext(`(()=>{
 for(let seed=1;seed<=100;seed++){
  const learning=learningCreate(seed);learningAdvance(learning,2);
  const q={giftaleIntro:'done',records:{},learning,learningDeck:learning.spells.map(s=>s.id)};
  if(renewalWorkshopRequired(q)||giftaleIntroEntryStep(q,'home')!=='explore'||giftaleIntroEntryStep(q,'dungeon')!=='recruit'||renewalPendingRecruit(q,0)!==1)throw Error('pre-cave flow '+seed);
  q.companion={seed:seed+1000};if(giftaleIntroEntryStep(q,'dungeon')!=='cave')throw Error('cave spotlight');
  learningAdvance(learning,3);
  q.spellWorkshopV1=giftaleSpellWorkshopCreate(q,2);
  if(!q.spellWorkshopV1?.spellIds.length)throw Error('no tune candidate '+seed);
  q.records['grass-cave']={count:1};
  if(!renewalWorkshopRequired(q))throw Error('missing mandatory guide');
  const w=giftaleSpellWorkshopState(q);w.viewed=true;
  const plan=()=>giftaleWorkshopDeckPlan(q,w,s=>learningPerformance(learning,s));
  let step=plan();
  if(step.step==='remove'){q.learningDeck=q.learningDeck.filter(id=>id!==step.ids[0]);step=plan()}
  if(step.step==='equip'){q.learningDeck.push(step.ids[0]);w.equipped=true;w.equippedId=step.ids[0];step=plan()}
  if(step.step!=='tune')throw Error('guide cannot reach tuning '+seed);
  const spell=learning.spells.find(s=>s.id===step.ids[0]);
  if(renewalOptions(learning,spell).length<2)throw Error('no actual exchange');
  renewalApplyTuning(learning,spell,renewalOptions(learning,spell)[1].patch);
  q.tutorialCompleteV2=true;w.tuned=true;
  if(renewalWorkshopRequired(q)||giftaleSpellWorkshopState(q))throw Error('guide not complete');
  q.tutorialCompleteV2=false;w.tuned=false;q.records['pack-forest']={count:1};
  if(renewalWorkshopRequired(q))throw Error('legacy advanced save blocked');
 }
 return 100;
})()`,c);
console.log({workshop});assert.equal(workshop,100);
assert.ok(!game.includes('はじまりの冒険 完結')&&!game.includes('renewalOpenFirstTune'));
const resultDialog=game.slice(game.indexOf('function giftaleDungeonResultDialog('),game.indexOf('function end(win)'));
vm.runInContext(`let guideOpen=false;let closeHandler;let chosenRoute='';let document={body:{append(){}}};
function esc(x){return String(x)}function showNextGuide(){}function giftaleWorkshopOpen(){chosenRoute='workshop'}function go(x){chosenRoute=x}
`+resultDialog,c);
const modal=vm.runInContext(`(()=>{
 const handlers={},d={innerHTML:'',querySelector(sel){return this.innerHTML.includes(sel.slice(1,-1))?{addEventListener(type,fn){handlers[sel]=fn}}:null},addEventListener(type,fn){handlers[type]=fn},showModal(){},close(){},remove(){}};
 const result={workshop:true,name:'草原の洞窟',xp:100,start:2,end:3,turn:5,knockedOut:0,learned:[]};
 giftaleDungeonResultDialog(d,'ダンジョンクリア！',result);let first=d.innerHTML;
 if(!first.includes('data-result-book')||first.includes('data-result-close')||!handlers.cancel)throw Error('skippable first result');
 handlers['[data-result-book]']();
 if(chosenRoute!=='workshop')throw Error('wrong result route');
 giftaleDungeonResultDialog(d,'ダンジョンクリア！',{...result,workshop:false});if(!d.innerHTML.includes('data-result-close'))throw Error('later result blocked');
 return true;
})()`,c);assert.equal(modal,true);

// Verify the actual save handler, including refusal to finish without a chosen trade-off.
const commitFn=game.slice(game.indexOf('function learnCommit(){'),game.indexOf('function learnResetConfirm('));
const finishFn=game.slice(game.indexOf('function giftaleFinishWorkshop(){'),game.indexOf('function giftalePwaOpen('));
vm.runInContext(`let learnEditId,learnPatch,screen='lab',learnBookMode='all',giftaleTuneReturn='book',saveCount=0,renderCount=0,celebrated=false;
function achievementAdd(){}function learnName(s){return s.id}function titleMigrate(){}function save(){saveCount++}function render(){renderCount++}function queueGuide(){}function giftaleWorkshopTrack(){}function giftaleCelebration(){celebrated=true}
`+finishFn+commitFn,c);
const completion=vm.runInContext(`(()=>{
 const learning=learningCreate(123);learningAdvance(learning,3);
 p={giftaleIntro:'done',records:{'grass-cave':{count:1}},learning,learningDeck:learning.spells.map(s=>s.id),renewalFirstClear:{title:'記録'}};
 p.spellWorkshopV1=giftaleSpellWorkshopCreate(p,2);p.spellWorkshopV1.viewed=true;learnEditId=p.spellWorkshopV1.spellIds[0];
 const spell=learning.spells.find(s=>s.id===learnEditId);learnPatch={};learnCommit();
 if(p.tutorialCompleteV2||saveCount)throw Error('base option incorrectly completed');
 learnPatch=renewalOptions(learning,spell)[1].patch;learnCommit();
 if(!p.tutorialCompleteV2||!p.spellWorkshopV1.tuned||screen!=='book'||!p.titleUnlocked.includes('tutorial-original-traveler')||!celebrated||saveCount!==1)throw Error('missing completion');
 if(renewalWorkshopRequired(p)||!p.renewalFirstClear.tune||!learning.tuning[learnEditId])throw Error('commit did not persist selection');
 return true;
})()`,c);
assert.equal(completion,true);console.log({firstClearResult:modal,completion});
