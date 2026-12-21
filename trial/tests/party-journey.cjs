// Run from the project root with node tests/party-journey.cjs.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const load=file=>fs.readFileSync('dist/'+file+'.js','utf8');
const rt=vm.createContext({assert});
const game=load('game');
for(const file of ['core/spell-icons','data/definitions','data/learning-catalog','core/learning','core/learning-tuning','core/learning-performance','core/renewal','core/growth','core/learning-battle','core/presentation','core/spell-ui','core/endgame','ui/awake-stage','ui/awake-journey','core/party-journey']){
 vm.runInContext(load(file),rt,{filename:file+'.js'});
}
const lines=game.split('\n').filter(line=>/^(const (learnShapeNames|learnForms|learnSpecialPrefixes|singleNames|areaNames)=|function (learnDef|learnIcon|learnMeta|learnName|learnBaseName|roster|giftalePlayerName|giftalePersonality|companionBuild|renewalMagicManagement|pendingRecruit|renewalFirstRecruit|chapterSize|learningAutoDeck|partyManagementUnlocked|giftaleBondRecord|battleOwners|partyMember)\()/.test(line));
const chunk=(a,z)=>game.slice(game.indexOf(a),game.indexOf(z,game.indexOf(a)));
vm.runInContext([...lines,chunk('function renewalCandidateCompatible(','function renewalCandidateCard('),chunk('function giftaleRecruitScene(','// Beta dawn campaign')].join('\n'),rt,{filename:'game-selected.js'});
vm.runInContext(`
let p,b,scene;
function queueGuide(title,body){scene=body}
assert.deepEqual(Array.from({length:15},(_,i)=>chapterSize(i)),[1,1,2,2,2,2,3,3,3,3,3,3,3,3,3]);
for(const [id,stage] of endgameStages){
 assert.equal(chapterSize(id),stage.mode==='solo'?1:3);
 assert(!endgamePartyValid(id,3));
 assert(endgamePartyValid(id,stage.mode==='solo'?0:2));
}
const coreSet=(n)=>[...new Set(n.learning.spells.map(s=>s.core).filter(id=>!id.startsWith('@')))].sort();
const equipped=(n,id)=>n.learningDeck.some(key=>n.learning.spells.find(s=>s.id===key)?.core===id);
const kinds=new Set(),seenFirst=new Set();
for(let i=0;i<24;i++){
 p={learning:learningCreate(356*i+23),level:3+i%6,giftaleIntro:'done',records:{'grass-cave':{}}};
 learningAdvance(p.learning,p.level);
 assert.equal(pendingRecruit(),0);
 p.records['pack-forest']={};
 assert.equal(pendingRecruit(),1);assert(renewalFirstRecruit());
 function generate(){
  const choices=[];
  for(let j=0;j<3;j++){
   const seed=renewalCompanionSeed(j,choices),candidate=learningCreate(seed);
   assert(renewalCandidateCompatible(seed));
   if(!roster().length&&giftaleOpeningEdge(candidate))kinds.add(giftaleOpeningEdge(candidate));
   choices.push({seed,name:'リゼ',joined:p.level,renewalCandidateVersion:3,appearance:{hat:3},personality:'几帳面'});
  }
  assert.equal(new Set(choices.map(c=>learningCreate(c.seed).renewalPrimary)).size,3);
  return choices[i%3];
 }
 const a=p.companion={...generate(),journeyRole:'apprentice',joinedChapter:1};
 assert.equal(pendingRecruit(),0);
 const atJoin=companionBuild(a.seed,p.level);
 seenFirst.add(atJoin.learning.renewalPrimary);
 assert.equal(atJoin.learning.active.length,1);
 assert(!atJoin.learning.renewalSecondary);
 assert.deepEqual(coreSet(atJoin),atJoin.learning.active);
 assert(equipped(atJoin,'@heal')&&equipped(atJoin,'@mana'));
 giftaleRecruitScene(1);
 const firstScene=JSON.stringify(scene.rows);
 assert.deepEqual(scene.rows[0],[-1,'あの、炎の遺跡の調査、一緒に行きませんか？']);
 assert.match(scene.rows[1][1],/ぜひ/);
 assert.equal(scene.rows[2][1],'私は'+a.name+'。'+giftaleIcons.name(atJoin.learning.renewalPrimary)+'属性の魔法が使えるよ。これからよろしくね！');
 assert(!firstScene.includes(giftaleIcons.name(p.learning.renewalSecondary)));
 assert.doesNotMatch(firstScene,/二つ|射程|MP|マス/);
 assert(!/undefined|NaN|null/.test(firstScene));
 assert.equal(giftaleRecruitIndex(3),-1);
 p.records['flame-ruins']={};
 p.level+=3;learningAdvance(p.learning,p.level);
 p.records['deep-sea-temple']={};
 assert.equal(giftaleAllyAwaken(),null);
 assert.equal(giftaleAllyVariation(),null);
 assert.equal(giftaleAllyAwakePending(),null);
 assert.equal(coreSet(companionBuild(a.seed,p.level)).length,1);
 p.records['demon-castle']={};
 assert.equal(pendingRecruit(),3);
 p.extraCompanions=[{...generate(),journeyRole:'veteran',joinedChapter:3}];
 assert.equal(pendingRecruit(),0);
 assert.equal(giftaleRecruitIndex(2),-1);
 assert.equal(giftaleRecruitIndex(3),1);
 const elite=companionBuild(p.extraCompanions[0].seed,p.level);
 assert.equal(giftaleTeamCores().size,6);
 for(const k of elite.learning.active)assert(equipped(elite,k));
 giftaleRecruitScene(3);
 assert.equal(scene.memberCount,2);
 assert(scene.rows.some(row=>row[1].includes(giftaleIcons.name(elite.learning.renewalSecondary))));
 p.records['union-sanctuary']={};
 p.level+=7;learningAdvance(p.learning,p.level);
 assert.equal(giftaleAllyAwaken(),null);
 const first=atJoin.learning.spells[0];
 a.uses[first.core]=53;
 a.spellUses[first.id]=33;
 const options=renewalOptions(atJoin.learning,first);
 assert(options.length>1);
 a.magicTuning={[first.id]:options[1].patch};
 const before=companionBuild(a.seed,p.level);
 assert.deepEqual(before.learning.tuning[first.id],options[1].patch);
 assert.equal(coreSet(before).length,1);
 assert.equal(giftaleAllyAwaken(),null);
 assert.equal(pendingRecruit(),0);
 const manual=i%3===1?before.learningDeck.slice(0,3):i%3===2?before.learningDeck.slice(0,6):null;
 if(manual)a.manualDeck=manual.slice();
 p.records['moon-corridor']={};
 const event=giftaleAllyAwaken();
 assert(event&&event.member===a);
 assert(event.spell.core===event.build.learning.renewalSecondary);
 assert.deepEqual(event.build.appearance,a.appearance);
 assert.equal(giftaleAllyAwaken(),null);
 assert.equal(event.spell.level,p.level);
 assert.equal(event.build.uses[first.core],53);
 assert.equal(event.build.spellUses[first.id],33);
 assert.deepEqual(event.build.learning.tuning,before.learning.tuning);
 assert.equal(giftaleTeamCores().size,6);
 assert.equal(giftaleAllyVariation(),null);
 const strength=learningPerformance(event.build.learning,event.spell,event.build);
 assert(strength.damage>=25&&strength.mp<=event.build.mp&&strength.range>=2);
 assert.equal(event.build.learning.spells.length,before.learning.spells.length+1);
 assert.deepEqual(event.build.learning.spells.slice(0,-1),before.learning.spells);
 if(manual)assert.deepEqual(a.manualDeck.slice(0,manual.length),manual);
 if(!manual||manual.length<6)assert(equipped(event.build,event.spell.core));
 p=JSON.parse(JSON.stringify(p));
 assert.deepEqual(giftaleAllyAwakePending().spell,event.spell);
 delete p.companion.awakeningPending;
 assert.equal(giftaleAllyAwakePending(),null);
 giftaleRecruitScene(1,true);
 assert.equal(JSON.stringify(scene.rows),firstScene);
 // First star-waste clear with or without a level increase.
 if(i%2===1){p.level++;learningAdvance(p.learning,p.level)}
 const preStar=companionBuild(a.seed,p.level);
 p.records['star-waste']={};
 const extra=giftaleAllyVariation();
 assert(extra&&extra.member===p.companion);
 assert.equal(giftaleAllyVariation(),null);
 assert.equal(extra.spell.core,event.spell.core);
 assert.notEqual(extra.spell.form,event.spell.form);
 assert.equal(extra.spell.level,p.level);
 assert(learningPerformance(extra.build.learning,extra.spell,extra.build).mp<=extra.build.mp);
 assert.deepEqual(extra.build.learning.spells.slice(0,-1),preStar.learning.spells);
 assert.deepEqual(extra.build.learning.tuning,before.learning.tuning);
 if(manual)assert.deepEqual(extra.build.learningDeck.slice(0,manual.length),manual);
 if(manual&&manual.length<5)assert(extra.build.learningDeck.includes(extra.spell.id));
 if(!manual)assert(equipped(extra.build,event.spell.core));
 assert(extra.build.learningDeck.length<=6);
 p=JSON.parse(JSON.stringify(p));
 assert.equal(giftaleAllyVariation(),null);
 const restored=companionBuild(a.seed,p.level);
 assert.deepEqual(restored.learning.spells,extra.build.learning.spells);
 assert.deepEqual(restored.learningDeck,extra.build.learningDeck);
 const at20=companionBuild(a.seed,20);
 assert.deepEqual(at20.learning.spells.slice(0,extra.build.learning.spells.length),extra.build.learning.spells);
 assert.deepEqual(at20.learning.spells.slice(0,before.learning.spells.length+1),event.build.learning.spells);
 assert.equal(new Set(at20.learning.spells.map(s=>s.id)).size,at20.learning.spells.length);
 p.records['world-tree']={};
 assert(partyManagementUnlocked());
 b={party:[{},...roster().map(companion=>({companion}))],id:14};
 giftaleBondRecord();
 assert([p,...roster()].every(c=>c.bondAchievements.story));
}
assert.equal(seenFirst.size,5);
assert(kinds.size>=3);
// Cover every currently eligible advanced and rare attribute, including the
// restricted form pools of life and gravity, with no XP gain at either clear.
const tested=new Set();
for(const seed of [1,2,3,4,5,6,8,9,10,12,14,16,27,70]){
 const apprentice={seed,renewalCandidateVersion:3,journeyRole:'apprentice',joined:3};
 p={companion:apprentice,records:{'grass-cave':{},'forgotten-palace':{}},level:13};
 const wake=giftaleAllyAwaken();
 tested.add(wake.spell.core);
 assert.equal(wake.spell.level,p.level);
 assert(wake.build.learningDeck.includes(wake.spell.id));
 delete apprentice.awakeningPending;
 p.records['star-waste']={};
 const next=giftaleAllyVariation();
 assert.equal(next.spell.core,wake.spell.core);
 assert.notEqual(learnBaseName(next.spell),learnBaseName(wake.spell));
 assert(equipped(next.build,next.spell.core));
 assert(next.build.learningDeck.every(id=>next.build.learning.spells.some(s=>s.id===id)));
 assert.equal(new Set(next.build.learningDeck).size,6);
}
assert.deepEqual(tested,new Set(learningAttributes.filter(a=>a.tier!=='basic'&&a.id!=='space').map(a=>a.id)));
// The current moon-corridor grant may be any innate attack style. It is
// independent of the predicted element and of the hero's ranged cave spell.
const unlockedForms=new Set(),specialties=new Set();
for(let seed=1;seed<=85;seed++){
 const state=learningCreate(seed,false,3,4,true);
 const core=learningAttributes.find(a=>a.id===state.renewalSecondary);
 const aptitude=state.formTalents[core.id];
 assert(!Object.hasOwn(aptitude,'placement'));
 const score=row=>Math.max(row.power,row.effect??0);
 const strongest=Math.max(...Object.values(aptitude).map(score));
 assert(strongest>=90);
 const spell=giftaleAllyAwakeningSpell(state,core,26,learningRandom(seed^renewalHash('forgotten-palace')));
 const key=learningFormKey(spell);
 assert.equal(score(aptitude[key]),strongest);
 unlockedForms.add(key);
 const v=learningPerformance(state,spell);
 assert(v.mp<=60&&v.damage>=25&&v.attack);
 const pos={x:3,y:3},aim=v.range?{x:3,y:2}:pos;
 assert(learningTargetCells(spell,v,pos,aim).some(cell=>cell.x!==pos.x||cell.y!==pos.y));
 if(specialties.has(core.id))continue;
 specialties.add(core.id);
 p={level:26,records:{'grass-cave':{},'moon-corridor':{},'union-sanctuary':{}},
  companion:{seed,talentRules:4,fixedArtForms:true,attackFormsVersion:2,renewalCandidateVersion:3,journeyRole:'apprentice'}};
 const event=giftaleAllyAwaken();
 assert.equal(event.spell.core,core.id);assert.equal(learningFormKey(event.spell),key);
 assert(event.build.learningDeck.includes(event.spell.id));
 p=JSON.parse(JSON.stringify(p));assert.deepEqual(giftaleAllyAwakePending().spell,event.spell);
 p.records['star-waste']={};
 const next=giftaleAllyVariation();
 assert.notEqual(next.spell.form,event.spell.form);assert.notEqual(next.spell.form,'placement');
}
assert.deepEqual(unlockedForms,new Set(['melee','ranged','aura','emission','area']));
assert.deepEqual(specialties,tested);
// v56 lava spell, already owned by a veteran who regenerates the book from seed.
const veteran={seed:5,talentRules:4,fixedArtForms:true,renewalCandidateVersion:3,journeyRole:'veteran'};
p={level:12,records:{'grass-cave':{}},learning:learningCreate(5,false,3,4,true,false),companion:veteran};
learningAdvance(p.learning,p.level);
const prior=JSON.parse(JSON.stringify(p.learning.spells));
assert(prior.some(s=>s.id==='learn-11-12'&&s.form==='placement'&&s.core==='lava'));
learningInitCharacter(p);
assert.deepEqual(companionBuild(5,12).learning.spells,prior);
p.level=70;learningInitCharacter(p);const veteranBook=companionBuild(5,p.level).learning;
for(const book of [p.learning,veteranBook]){
 assert.equal(book.legacyPlacementThrough,12);
 assert.deepEqual(book.spells.slice(0,prior.length),prior);
 assert(!book.spells.slice(prior.length).some(s=>s.form==='placement'&&!s.artForm));
 assert.deepEqual(learningRebuildMagic(book,p.level).spells,book.spells);
}
const legacy={seed:320,name:'旅人',manualDeck:['learn-1-0','learn-2-4'],renewalCandidateVersion:3,appearance:{hat:7}};
p={giftaleIntro:'done',learning:learningCreate(1),records:{'grass-cave':{},'deep-sea-temple':{},'world-tree':{}},level:9,companion:legacy,extraCompanions:[{seed:85},{seed:95}]};
assert.equal(giftaleAllyAwaken(),null);
assert.equal(roster().length,3);
assert.equal(pendingRecruit(),0);
assert(partyManagementUnlocked());
const old=companionBuild(legacy.seed,9);
assert.deepEqual(old.learningDeck,legacy.manualDeck);
assert.equal(old.learning.active.length,2);
assert.equal(legacy.appearance.hat,7);
// A previously awakened apprentice from the old temple story keeps their spell IDs.
p.companion={...legacy,journeyRole:'apprentice',secondAwakened:true,secondLevel:6};
const oldTemple=companionBuild(legacy.seed,9);
assert.deepEqual(oldTemple.learningDeck,legacy.manualDeck);
assert.equal(oldTemple.learning.active.length,2);
assert.equal(oldTemple.learning.spells.find(s=>s.core===oldTemple.learning.renewalSecondary).id,'learn-2-4');
p.records['forgotten-palace']={};
assert.equal(giftaleAllyAwaken(),null);
assert.deepEqual(companionBuild(legacy.seed,9).learning.spells,oldTemple.learning.spells);
p.records['star-waste']={};
assert.deepEqual(giftaleAllyVariation().build.learning.spells.slice(0,-1),oldTemple.learning.spells);

// Recruiting gives a brief first impression, without previewing attributes.
let recruitChapter=1;
const btn=label=>label,panel=content=>content,joinedCompanionView=()=>'';
const companionCandidates=()=>[{personality:'快活',hobby:'旅が好き',description:'長文プロフィール'}];
const companionCard=c=>c.description;
p={records:{'pack-forest':{}},giftaleIntro:'done'};
const cachedProfile={personality:'快活',hobby:'地図を描くことが得意'};
assert.equal(giftaleCandidateBlurb(cachedProfile),'快活。木彫りが得意。');
assert.equal(cachedProfile.hobby,'地図を描くことが得意');
const firstChoice=giftaleRecruitmentPage();
assert(firstChoice.includes('炎の遺跡')&&firstChoice.includes('快活。旅が好き。')&&!firstChoice.includes('長文プロフィール'));
p.companion=legacy;p.records['demon-castle']={};recruitChapter=3;
assert(giftaleRecruitmentPage().includes('聖域までの案内人'));
p.extraCompanions=[{journeyRole:'veteran'}];
assert(giftaleRecruitmentPage().includes('仲間と案内人'));
p.records['union-sanctuary']={};
assert(giftaleRecruitmentPage().includes('旅の仲間'));
`,rt,{filename:'party-journey-checks.js'});
console.log('PASS: solo/duo/trio stage limits, 24 seeded guilds, reserved affinities, 4-2 awakening (14 elements and 5 specialties), 5-1 variant, save/reload, deck preservation, replays, veteran, endgame and legacy saves');
