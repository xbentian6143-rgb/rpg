// Run the assembled client in the offline Google fixture. No real cloud access.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
function browserAt(dist){
 const id=require.resolve('./google-flow.cjs'),argv=process.argv;
 try{
  process.argv=[argv[0],__filename,dist,...argv.slice(3)];
  delete require.cache[id];
  return require(id);
 }finally{process.argv=argv}
}
async function party(dist,{clears=5,level=clears>=11?20:clears>=6?13:6,manual=false}={}){
 const {browser}=browserAt(dist),x=browser(),page=await x.boot();
 await x.draw(page);
 const {run}=page;
 const client=fs.readFileSync(path.join(dist,'core/coop-online.js'),'utf8');
 // Expose only this module-private helper to the test, without changing the app API.
 const src=client.slice(client.indexOf('const coopOnline=')).replace('const coopOnline=','const getLoanActors=')
  .replace('function loanActors(){','return loanActors;\n function loanActors(){');
 assert(src.includes('return loanActors;'));
 run(src);
 run(`(()=>{
  p.giftaleIntro='done';p.tutorialCompleteV2=true;p.avatarName='旅人';p.returnMap={};
  p.guideSeen={home:true,dungeon:true,book:true};p.postClearGuideSeen={home:true};accountSave.officialXPromptV1=true;
  guideQueue.length=0;guideOpen=false;screen='home';
  const reach=n=>p.records=Object.fromEntries(dungeonIds.slice(0,n).map(k=>[k,{count:1,turn:6,level:p.level}]));
  const recruit=(ch,role)=>({...companionCandidates()[0],joined:p.level,joinedChapter:ch,journeyRole:role,runs:0,clears:{}});
  giftaleUnlockSecond(p);p.level=3;learningAdvance(p.learning,p.level);reach(2);
  p.companion=recruit(1,'apprentice');
  p.level=${level};rebuildBaseStats(p,learningRandom(17));learningAdvance(p.learning,p.level);
  if(${clears}>=6){reach(6);p.extraCompanions=[recruit(3,'veteran')]}
  reach(${clears});
  if(${clears}>=11){giftaleAllyAwaken();delete p.companion.awakeningPending}
  p.titleUnlocked=['release-star'];p.titleEquipped='release-star';
  p.companion.titleUnlocked=['v4-intro-guard'];p.companion.titleEquipped='v4-intro-guard';
  if(${!!manual})for(const owner of [p,...roster()]){
   const c=owner===p?p:companionBuild(owner.seed,p.level),l=c.learning;
   const s=l.spells.find(x=>renewalOptions(l,x).length>1),patch=renewalOptions(l,s)[1].patch;
   const deck=[s.id,l.spells.find(x=>x.id!==s.id).id];
   if(owner===p){p.learningDeck=deck;renewalApplyTuning(l,s,patch)}
   else{owner.manualDeck=deck;owner.magicAuto=false;owner.magicTuning={[s.id]:patch}}
   owner.spellUses={[s.id]:33};owner.uses={[s.core]:47};
  }
  save();
 })()`);
 await run('giftaleCloudFlush()');
 return {run,x};
}
async function fixture(dist,options){
 const {run}=await party(dist,options);
 return JSON.parse(run('JSON.stringify({progress:p,actors:getLoanActors()})'));
}
module.exports={fixture};

if(require.main===module)(async()=>{
 const dist=process.argv[2];if(!dist)throw Error('Usage: node renewal/tests/loan-actors.cjs <dist>');
 for(const [clears,manual] of [[5,false],[9,true],[11,false]]){
  const {run,x}=await party(dist,{clears,manual});
  // Make the absence of legacy fields observable. A normal companionBuild
  // initializes counters on the original owner; the loan copy must not.
  run(`
   delete p.companion.achievementStats;
   if(!p.companion.magicTuning){delete p.companion.uses;delete p.companion.spellUses}
   p.learning.hiddenInfo='test-hidden';p.avatarAppearance.hiddenInfo='test-hidden';
   p.learning.spells[0].hiddenInfo='test-hidden';p.companion.secret='test-hidden';
   p.companion.appearance.hiddenInfo='test-hidden';p.companion.appearance.earring=2;
  `);
  const state=run('JSON.stringify(accountSave)'),writes=x.writes.length;
  const actual=JSON.parse(run('JSON.stringify(getLoanActors())'));
  assert.equal(run('JSON.stringify(accountSave)'),state);
  assert.equal(x.writes.length,writes);
  assert.equal(actual.length,clears===5?2:3);
  assert.equal(actual[0].title,'配達人');assert.equal(actual[1].title,'守護者');
  assert.equal(actual[1].build.avatarAppearance.earring,2);
  assert(!JSON.stringify(actual).match(/test-hidden|"(?:seed|memberId|titleUnlocked|artVariants|achievementStats|palaceSpell|storyRead|manualDeck|returnMap|records|companionCandidates)"/));
  assert.equal(actual[1].build.learning.active.length,clears>=11?2:1);
  for(const [i,actor] of actual.entries()){
   const {deck,build}=actor,l=build.learning;
   assert.equal(actor.slot,i);
   assert.equal(deck.length>0&&deck.length<=6,true);
   assert.deepEqual(l.spells.map(s=>s.id),deck);
   assert.deepEqual(Object.keys(l.talents).sort(),[...new Set(l.spells.map(s=>s.core))].sort());
   assert(Object.keys(l.formTalents).every(core=>l.active.includes(core)));
   assert(!Object.keys(l.tuning).some(id=>!deck.includes(id)));
   assert.deepEqual(Object.keys(build.spellUses),deck);
   if(manual){
    assert.equal(deck.length,2);
    assert.equal(build.spellUses[deck[0]],33);
    assert(l.tuning[deck[0]]);
   }
  }
  // Against actual equipment, check the projected spellbook, normalization at the
  // same level and ATK/MP/range/tiles/secondary effects after applying tuning.
  const check=run(`(()=>{
   const replicas=getLoanActors();
   return replicas.map(({slot,build,deck})=>{
    const c=slot?companionBuild(roster()[slot-1].seed,p.level):p;
    const clone=coopOnline.normalize({...build,learningDeck:deck,appearance:build.avatarAppearance},p.level);
    const describe=actor=>deck.map(id=>learningPerformance(actor.learning,learningEffectiveSpell(actor.learning,id),actor));
    return JSON.stringify(c.learningDeck)===JSON.stringify(deck)
     &&JSON.stringify(describe(c))===JSON.stringify(describe(build))
     &&JSON.stringify(describe(c))===JSON.stringify(describe(clone));
   })
  })()`);
  assert.deepEqual([...check],actual.map(()=>true));
  run(`p.titleEquipped='beta-dawn-pioneer';p.learningDeck=['missing'];p.avatarName='変更';`);
  const edited=JSON.parse(run('JSON.stringify(getLoanActors())'));
  assert.equal(edited[0].titleId,'');assert.equal(edited[0].title,'');
  assert.equal(edited[0].name,'変更');assert.equal(edited[0].deck.length,0);
  assert.deepEqual(edited.slice(1),actual.slice(1));
 }
 console.log('PASS: equipped-only loans, manual and automatic companions, awakening, appearance, title checks, spell parity, isolated saves');
})().catch(error=>{console.error(error);process.exitCode=1});
