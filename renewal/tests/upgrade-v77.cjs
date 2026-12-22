// node renewal/tests/upgrade-v77.cjs <old-dist> <new-dist> [origin]
// Both clients run offline with fake auth, cloud and browser storage.
'use strict';
const assert=require('node:assert/strict');
const [oldDist,newDist,origin]=process.argv.slice(2);
if(!oldDist||!newDist)throw Error('Supply the previous and current builds');

// The Google test harness compiles the scripts from process.argv at import time.
function client(dist){
 const argv=process.argv,id=require.resolve('./google-flow.cjs');
 try{
  process.argv=[...argv.slice(0,2),dist,...(origin?[origin]:[])];
  delete require.cache[id];
  return require(id);
 }finally{process.argv=argv}
}
const old=client(oldDist),next=client(newDist);
// Simulate the old confirmation tab only for the pre-upgrade client.
// The new client must work in a fresh tab with no opt-in flag.
const previousBrowser=old.browser;
old.browser=opts=>{
 const x=previousBrowser(opts);
 x.tab.setItem('giftale-v2-google-test','ready');
 return x;
};
const {USER,GUEST,MAIN,SAVE,MARKER}=old;
const perks={traveler:true,dawn:true,claimed:['hat']};

function upgrade(before,uid){
 const x=next.browser({perks});
 for(const key of [MAIN,SAVE,MARKER])x.local.setItem(key,before.local.getItem(key));
 x.rows.set(uid,structuredClone(before.rows.get(uid)));
 return x;
}

function books(page){
 return JSON.parse(page.run(`JSON.stringify([p,...roster().map(c=>companionBuild(c.seed,p.level))].map(c=>({
  learning:c.learning,deck:c.learningDeck,uses:c.spellUses
 })))`));
}
async function party(build){
 const x=build.browser({perks});
 x.put(build.MAIN,build.session(USER));
 const page=await x.boot();
 await x.draw(page);
 page.run(`(()=>{
  p.giftaleIntro='done';screen='home';
  p.level=3;learningAdvance(p.learning,p.level);
  p.records={'grass-cave':{},'pack-forest':{}};
  p.companion={...companionCandidates()[0],joined:3,journeyRole:'apprentice'};
  p.level=9;learningAdvance(p.learning,p.level);
  p.records['demon-castle']={};p.records['deep-sea-temple']={};p.records['twin-fort']={};p.records['union-sanctuary']={};
  p.extraCompanions=[{...companionCandidates()[1],joined:9,journeyRole:'veteran'}];
  for(const member of [null,...roster()]){
   const c=member?companionBuild(member.seed,p.level):p;
   const state=c.learning;
   const spell=state.spells.find(s=>renewalOptions(state,s).length>1);
   const patch=renewalOptions(state,spell)[1].patch;
   const deck=[spell.id,state.spells.find(s=>s.id!==spell.id).id];
   if(member){
    member.manualDeck=deck;member.magicTuning={[spell.id]:patch};
   }else{
    p.learningDeck=deck;renewalApplyTuning(state,spell,patch);
   }
   c.spellUses[spell.id]=5;
  }
  save();
 })()`);
 await page.run('giftaleCloudFlush()');
 return {x,page};
}

async function resumeBattle(){
 const guest=old.browser(),start=await guest.boot();
 await guest.draw(start);
 start.run('startGiftaleTutorial();moveGrid(0,-2)');
 await start.run('giftaleCloudFlush()');
 const prior=guest.rows.get(GUEST).payload,checkpoint=prior.resume.battle;
 assert(checkpoint.tutorial);
 assert.equal(checkpoint.phase,'magic');
 assert.deepEqual(checkpoint.pos,{x:3,y:3});
 const x=upgrade(guest,GUEST),resumed=await x.boot();
 assert.equal(resumed.run('screen'),'battle');
 assert.deepEqual(JSON.parse(resumed.run('JSON.stringify(giftaleCaptureResume().battle)')),checkpoint);
 resumed.run('waitAfterMove()');
 await new Promise(resolve=>setImmediate(resolve));
 assert(resumed.run("!b.busy && b.phase==='move' && b.tutorial && b.turn===1"));
 await resumed.run('giftaleCloudFlush()');
 const saved=x.rows.get(GUEST).payload;
 assert.equal(saved.account.id,GUEST);
 assert.equal(saved.activeCharacterId,prior.activeCharacterId);
 assert.equal(saved.resume.battle.turn,1);
 assert.deepEqual(saved.resume.battle.pos,checkpoint.pos);
 assert(saved.resume.battle.hp<checkpoint.hp);
 const priorBooks=books(start);
 if(priorBooks[0].learning.talentRules>=3&&priorBooks[0].learning.attackFormsVersion!==2)priorBooks[0].learning.legacyPlacementThrough=priorBooks[0].learning.processedLevel;
 assert.deepEqual(books(resumed),priorBooks);
}

(async()=>{
 await resumeBattle();
 const {x:before,page}=await party(old);
 const prior=books(page),row=before.rows.get(USER);
 assert.equal(prior.length,3);
 for(const {learning,deck} of prior){
  assert(learning.talentRules>=2);
  assert(learning.tuning[deck[0]]);
 }
 assert.deepEqual(before.get(SAVE),row.payload);
 const x=upgrade(before,USER);
 for(let i=1;i<=2;i++){
  const upgraded=await x.boot();
  assert(upgraded.run('giftaleCloudReady && !giftaleCloudConflict'));
  const expected=structuredClone(prior);
  if(expected[0].learning.talentRules>=3&&expected[0].learning.attackFormsVersion!==2)for(const {learning} of expected)if(learning.attackFormsVersion!==2)learning.legacyPlacementThrough=learning.processedLevel;
  assert.deepEqual(books(upgraded),expected);
  assert.match(upgraded.run('pioneerHomeCard()'),/引き継ぎ済み 4 件/);
  await upgraded.run('giftaleCloudFlush()');
  const current=x.rows.get(USER),save=current.payload;
  assert.equal(current.revision,row.revision+i);
  assert.equal(save.account.id,USER);
  assert.equal(save.activeCharacterId,row.payload.activeCharacterId);
  assert.deepEqual(x.get(SAVE),save);
  assert.deepEqual(x.get(MARKER),{user:USER,revision:current.revision});
 }
 const fresh=await party(next),rolled=books(fresh.page);
 assert.equal(rolled.length,3);
 for(const {learning} of rolled){
  assert.equal(learning.talentRules,4);
  for(const id of learning.active){
   const f=learning.formTalents[id];
   assert(f.melee&&f.ranged);
  }
  assert(Object.values(learning.artTalents).some(a=>Object.values(a.forms).some(f=>f.strength>=90)));
 }
 assert.deepEqual(books(await fresh.x.boot()),rolled);
 assert.deepEqual([...old.violations,...next.violations],[]);
 console.log('PASS: previous-to-current guest battle resumed, linked party, talents, tuning, decks, spell uses, beta perks and owner retained across two cloud saves; fresh party retained its new talents');
})().catch(e=>{console.error(e);process.exitCode=1});
