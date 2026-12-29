// Run from the project root: node tests/awake-journey.cjs
// Exercise the actual reward, persistence and scene-selection code without booting the game.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const load=file=>fs.readFileSync('dist/'+file+'.js','utf8');
const game=load('game'),rt=vm.createContext({assert});
for(const file of [
 'core/spell-icons','data/definitions','data/learning-catalog','core/learning','core/learning-tuning',
 'core/geometry','core/battle','core/endgame','core/effects','core/learning-effects','core/enemy-ai',
 'core/turn-flow','core/first-journey','core/onboarding',
 'core/learning-performance','core/renewal','core/growth','core/learning-battle',
 'core/presentation','core/spell-ui','ui/awake-stage','ui/awake-journey','ui/awake-examples'
]) vm.runInContext(load(file),rt,{filename:file+'.js'});
const gameLines=game.split('\n').filter(line=>
 /^(D\[0\]=|const (need|learnEffectNames|effectName|learnShapeNames|learnForms|learnSpecialPrefixes|singleNames|areaNames)=|function (learnDef|learnIcon|learnMeta|learnName|learnBaseName|end|xp|awardBattleKill|rememberEnemyResistance|tickEffects|mainCompanion|roster|giftalePlayerName|giftalePersonality|queueGuide)\()/.test(line)
);
const start=game.indexOf('function giftaleRecruitScene('),stop=game.indexOf('\n// Beta dawn campaign',start);
const capture=game.indexOf('function giftaleCaptureResume('),restoreEnd=game.indexOf('function giftaleReloadResumePage(',capture);
assert(start>=0&&stop>start&&capture>=0&&restoreEnd>capture);
vm.runInContext([...gameLines,game.slice(start,stop),game.slice(capture,restoreEnd)].join('\n'),rt,{filename:'game-selected.js'});
vm.runInContext(`
Math.random=learningRandom(99);
let p,b,screen,snapshot,lastTap,storyChapter,recruitChapter;
const noop=()=>{},giftaleAudio={effect:noop},achievementAdd=noop,achievementMax=noop,styleCast=noop,styleDamage=noop;
const api={save:()=>save(),awardKill:awardBattleKill,tick:tickEffects,rememberResistance:rememberEnemyResistance,
 awaken:giftaleCaveAwaken,end:win=>finishBattle(p,b,win)};
const guideQueue=[],guideOpen=false,giftaleFlowActive=false;
const accountSave={activeCharacterId:'test'},giftaleRestorePending=()=>false;
const render=()=>{},showNextGuide=()=>{},giftaleAnalyticsEvent=()=>{};
const save=()=>{snapshot=JSON.stringify(p)},partyManagementUnlocked=()=>false;
const fresh=seed=>{
 const learning=learningCreate(seed);
 const hero={level:1,xp:0,learning,seen:{},records:{},uses:{},spellUses:{},learningDeck:learning.spells.map(s=>s.id)};
 retireEffectBuff(hero);
 return rebuildBaseStats(hero,learningRandom(seed+100));
};
const ids=learningAttributes.filter(a=>a.tier!=='basic'&&a.id!=='space').map(a=>a.id);
assert.equal(ids.length,14);
for(const id of ids){
 guideQueue.length=0;
 p=fresh(awExamples[id].seed);
 b={tutorial:true};
 assert.equal(giftaleSecondSpell(p),undefined);
 giftaleAwakeResume();
 assert.equal(guideQueue.length,0);
 // Slime victory must lead to the solo story. No automatic spell, mana or level reward.
 end(true);
 assert.equal(snapshot,JSON.stringify(p));
 assert.equal(screen,'story');assert.equal(storyChapter,1);assert.equal(recruitChapter,0);
 assert.equal(p.roadBegun,true);assert.equal(p.level,1);assert.equal(p.xp,0);
 assert.equal(p.learning.spells.length,3);assert.equal(giftaleSecondSpell(p),undefined);
 assert.equal(guideQueue.length,0);
 const baseline=learningCreate(awExamples[id].seed);
 learningAdvance(baseline,2);
 const expected=giftaleSecondSpell({learning:baseline});
 const mana=baseline.spells.find(s=>s.core==='@mana');
 // Earn normal XP on the first two floors. The golem has the only blocking ward.
 screen='battle';
 b={id:0,deck:giftaleCaveDeck(),hp:p.hp,mp:0,hpSacrifice:0,log:[],turn:0,startLevel:1};
 for(b.floor=0;b.floor<2;b.floor++){
  initializeBattleFloor(p,b);giftaleCaveFloor();
  giftaleCaveBlock(b.enemies[0],p.learning.renewalPrimary,0);
  assert.ok(!b.blockedByWard);
  for(const foe of b.enemies)awardBattleKill(foe);
 }
 assert.equal(p.level,1);assert.ok(p.xp>0&&p.xp<need());
 initializeBattleFloor(p,b);giftaleCaveFloor();
 const boss=b.enemies[0];assert.equal(boss.id,'golem');
 for(const element of learningAttributes)assert.equal(resistance(boss,element.id),element.tier==='basic'?0:1);
 // Cast the actual basic spell, including the zero-damage pause and the awakening.
 b.pos.y=4;b.phase='magic';b.aim={x:boss.x,y:boss.y};
 const primary=p.learning.renewalPrimary;
 const cast=[...learningPlayerCast(p,b,b.selected,api)];
 assert.ok(cast.includes(1300));assert.equal(p.resistanceKnowledge.golem[primary],0);
 assert.equal(boss.hp,boss.max);assert.equal(b.turn,1);
 assert.equal(b.awakeMoment,true);assert.equal(b.mp,p.mp);assert.equal(b.busy,false);
 assert.equal(p.level,1);assert.deepEqual(giftaleSecondSpell(p),expected);
 assert.equal(b.selected,expected.id);assert.equal(b.phase,'magic');
 assert.equal(p.learning.spells.length,4);assert.equal(p.learningDeck.length,4);
 assert.ok(!p.learning.spells.some(s=>s.core==='@mana'));
 assert.equal(giftaleCaveAwaken(),false);
 assert.equal(guideQueue.length,1);
 assert.equal(guideQueue[0][0],'第二属性の覚醒');
 assert.ok(guideQueue[0][1].awakening&&guideQueue[0][1].boss);
 // Recreate the post-turn checkpoint. Reopening the scene cannot grant a reward.
 const checkpoint=JSON.stringify({p,resume:giftaleCaptureResume()});
 for(let reload=0;reload<2;reload++){
  guideQueue.length=0;b=null;({p,resume:accountSave.resume}=JSON.parse(checkpoint));
  if(reload===0)accountSave.resume.battle.enemies[0].range=1; // prior-version floor
  giftaleRestoreResume();assert.equal(screen,'battle');assert.equal(b.awakeMoment,true);
  assert.equal(b.enemies[0].range,2);
  giftaleResumeCaveMoment();
  assert.equal(guideQueue.length,1);assert.equal(guideQueue[0][1].boss,true);
  assert.deepEqual({p,resume:giftaleCaptureResume()},JSON.parse(checkpoint));
 }
 guideQueue.shift()[1].onFinish();
 assert.ok(!b.awakeMoment);giftaleResumeCaveMoment();assert.equal(guideQueue.length,0);
 assert.equal(b.enemies[0].hp,boss.max,'the player still needs to cast');
 // Recalculate the aim after moving, never move or fire automatically.
 const previous=JSON.stringify(b);
 b.aim={x:0,y:0};
 giftaleCaveAimAfterMove();
 assert.equal(JSON.stringify(b),previous);
 // Cast manually. A second cast may be needed for the lower damage rolls.
 for(let i=0;!b.done&&i<2;i++){
  assert.equal(p.level,1);assert.ok(b.deck.includes(expected.id));
  b.phase='magic';b.aim=giftaleFindAim(p,b,expected,b.enemies[0]);
  assert.ok(b.aim,id);
  Array.from(learningPlayerCast(p,b,expected.id,api));
 }
 assert.equal(b.win,true,id);
 assert.equal(p.resistanceKnowledge.golem[id],100);
 assert.equal(p.level,2);assert.equal(p.xp,0);assert.equal(p.seen.golem.kills,1);
 assert.equal(p.learning.nextSpellSerial,baseline.nextSpellSerial);
 assert.equal(p.learning.spells.length,5);assert.equal(new Set(p.learningDeck).size,5);
 for(const s of [expected,mana]){
  assert.deepEqual(p.learning.spells.filter(o=>o.core===s.core),[s]);
  assert.equal(p.learningDeck.filter(key=>key===s.id).length,1);
 }
 assert.deepEqual(giftaleSpellWorkshopCreate(p,1).spellIds,[expected.id]);
 assert.equal(guideQueue.length,0,'no extra ordinary level-up or awakening');
 assert.equal(p.awakeArrival,undefined);
 save();p=JSON.parse(snapshot);b=null;
 giftaleAwakeResume();assert.equal(guideQueue.length,0);
 giftaleAwakeRecall();
 assert.deepEqual(guideQueue,[['覚醒の記憶',{awakening:true,replay:true}]]);
 assert.equal(JSON.stringify(p),snapshot);
 guideQueue.length=0;
 xp(need());learningAdvance(baseline,3);
 assert.equal(p.level,3);assert.equal(p.awakeArrival,undefined);
 assert.equal(guideQueue[0][0],'レベルアップ！ Lv.2 → 3');
 assert.ok(!guideQueue.some(([,body])=>body.awakening));
 assert.deepEqual(p.learning.spells.filter(s=>s.level===3),baseline.spells.filter(s=>s.level===3));
 assert.equal(p.learning.spells.filter(s=>s.level===2).length,2);

 // Every speaking style has two stable memories using actual catalog names.
 const a=learnDef(p.learning.spells[0]).name,other=learnDef(giftaleSecondSpell(p)).name;
 const memories=new Set();
 for(const personality of ['明るく','穏やか','几帳面','口数'])for(const seed of [0,1]){
  const member={seed,personality};
  const line=giftaleAwakeMemory(member,p.learning);
  assert.ok(line.includes(a)&&line.includes(other),line);
  assert.doesNotMatch(line,/undefined|null|NaN/);
  assert.equal(giftaleAwakeMemory(member,p.learning),line);
  memories.add(line);
 }
 assert.equal(memories.size,8);
}
// A pre-v7 hero keeps the old level-up and pending scene across reloads.
p=fresh(awExamples.crystal.seed);b=null;guideQueue.length=0;
xp(need());
assert.equal(p.level,2);assert.equal(guideQueue.length,1);
const [notice]=guideQueue;
assert.equal(notice[0],'第二属性の覚醒');
assert.equal(notice[1].delta.reduce((a,b)=>a+b,0),12);
save();p=JSON.parse(snapshot);guideQueue.length=0;
giftaleAwakeResume();assert.deepEqual(guideQueue,[notice]);
assert.equal(JSON.stringify(p),snapshot);
delete p.awakeArrival;guideQueue.length=0;
giftaleAwakeResume();assert.equal(guideQueue.length,0);
// Historical three-recruit saves can replay all old scenes. New party timing is tested separately.
const members=['crystal','gravity','ice'].map((id,i)=>({
 seed:awExamples[id].seed,personality:['口数','明るく','几帳面'][i],name:['リゼ','ノア','ルーク'][i]
}));
function companionBuild(seed,level){
 const hero=fresh(seed);
 learningAdvance(hero.learning,level);
 return hero;
}
p.companion=members[0];p.extraCompanions=members.slice(1);
for(const [i,c] of members.entries()){
 const expected=giftaleAwakeMemory(c,companionBuild(c.seed,p.level).learning);
 for(const replay of [false,true]){
  guideQueue.length=0;
  giftaleRecruitScene(i+1,replay);
  assert.equal(guideQueue.length,1);
  const [,body]=guideQueue[0];
  assert.equal(body.replay,replay);
  assert.deepEqual(body.rows.at(-1),[i,expected]);
 }
}
const fallback=giftaleAwakeMemory(members[0],{active:['water','ice'],spells:[]});
assert.ok(fallback.includes('水')&&fallback.includes('氷'));
`,rt,{filename:'awake-journey-checks.js'});
console.log('PASS: slime to 1-1, ward, replay and manual boss victory for 14 elements, Lv.2 mana, Lv.3 progression, 112 memories and legacy scenes');
