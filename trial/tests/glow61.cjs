// Run from the project root with node tests/glow61.cjs dist
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const read=filename=>fs.readFileSync(path.join(process.argv[2]||'dist',filename),'utf8');
const art=read('ui/avatars.js'),game=read('game.js'),defs=read('data/definitions.js');
const line=(source,prefix)=>{
 const row=source.split('\n').find(s=>s.startsWith(prefix));
 if(!row)throw Error('Missing '+prefix);
 return row;
};
const a=game.indexOf('function giftaleSoloAuraEligible(');
const z=game.indexOf('/* Resume checkpoints:',a);
assert(a>0&&z>a);
const env=vm.createContext({assert,window:{addEventListener(){}}});
const runtime=[
 line(defs,'const dungeonIds='),line(defs,'const D='),
 line(read('core/battle.js'),'function finishBattle('),read('core/first-journey.js'),read('core/party-journey.js'),read('core/road-story.js'),
 line(game,'function roster('),line(game,'function end('),line(game,'function giftalePlayerName('),
 line(art,'const giftaleAuraElements='),line(art,'function giftaleAuraMeta('),line(art,'function giftaleAuraCatalog('),
 line(game,'function companionWardrobeUnlocked('),line(game,'function autoCompanionDecorations('),game.slice(a,z),read('core/release.js'),read('ui/journey-polish.js')
].join('\n');
vm.runInContext(runtime,env);
vm.runInContext(`
const noop=()=>{},none=()=>[],pioneerID=2026,pioneerOwned=()=>false,endgameStoryCount=15;
const endgameAuraData=[{id:70,name:'試験用個人オーラ',mode:'solo',floor:20}],endgameAuraUnlocked=none;
const endgameStage=noop,endgameReward=none,partyManagementUnlocked=()=>false;
const titleBest=noop,titleDiscover=none,storyWardrobeMigrate=noop,storyWardrobeGrant=none,storyWardrobeReward=noop;
const giftaleFirstAdventure=()=>false,giftaleSpellWorkshopCreate=noop,renewalRecordFirstClear=noop,giftaleAnalyticsEvent=noop;
const battleOwners=none,styleFinish=noop,friendRecordOutcome=noop,friendDrain=noop,giftaleBondRecord=noop;
const document={getElementById:()=>({})},pendingRecruit=()=>0,giftaleLinkMilestone=noop,giftaleDungeonResult=()=>({});
giftaleOfficialXPromptCheck=noop;
let popups=[],saves=0,screen='appearance',b=null;
const member=(name,seed)=>({name,seed,clears:{},appearance:{aura:0}});
const fresh=()=>({records:{},avatarAppearance:{aura:0,hat:2},companion:member('リゼ',1),extraCompanions:[]});
// The apprentice's spell rolls are tested separately in party-journey.cjs.
const companionBuild=()=>({learning:{renewalSecondary:'crystal',spells:[{core:'crystal',id:'learn-2-4'}]}});
let p=fresh();p.companion=null;p.level=2;
const playerAvatar=()=>p.avatarAppearance,avatarSVG=a=>'preview:'+a.aura+' hat:'+a.hat;
const save=()=>{saves++},render=()=>{giftaleMigrateAuraOwnership();autoCompanionDecorations()};
const queueGuide=(title,content)=>popups.push([title,content]),giftaleCelebration=queueGuide;
const btn=label=>label;
const wardrobeRow=(label,key,ids,names)=>'['+names.join(',')+']';
const finish=(id,win=true)=>{
 popups=[];b={turn:4,id,startLevel:3,hp:10};
 if(id>=2)b.party=[{hp:10},...roster().slice(0,id<6?1:2).map(companion=>({companion,hp:10}))];
 end(win);
 assert.equal(b.win,win);
};
const enabled=c=>giftaleAuraIds(c).includes(24);
const check=(c,acquired)=>{
 assert.equal(enabled(c),acquired);
 assert.equal((c.auraUnlocked||[]).filter(v=>v===24).length,acquired?1:0);
};
const checkAll=acquired=>[p,...roster()].forEach(c=>check(c,acquired));
const noGlowMessage=()=>assert(!JSON.stringify(popups).includes('冒険者の輝き'));
render();
for(const id of [0,0,1,2,3,4]){
 finish(id);
 checkAll(false);noGlowMessage();
 if(id<2)assert.equal(roster().length,0);
 if(id===1){p.companion={...member('リゼ',1),journeyRole:'apprentice'};render();checkAll(false)}
 if(id===2)assert.match(giftaleAuraWardrobe(),/白銀の廃都/);
 if(id===3){
  const ally=popups.find(([title])=>title==='仲間の覚醒');
  assert.equal(ally,undefined);checkAll(false);noGlowMessage();
 }
}
finish(5);checkAll(false);noGlowMessage();
p.extraCompanions.push({...member('ノア',2),journeyRole:'veteran'});render();checkAll(false);
for(const id of [6,7,8]){finish(id);checkAll(false);noGlowMessage()}
finish(9,false);checkAll(false);noGlowMessage();
p.avatarAppearance.aura=1;p.uses={fire:120};p.auraAuto=false;
finish(9);checkAll(true);
const first=popups.find(([label])=>label==='冒険の記念')[1];
assert.equal(first.length,1);assert.equal(first[0].name,'冒険者の輝き');
assert.match(first[0].sub,/オーラ/);
assert.equal(popups.filter(([,content])=>JSON.stringify(content).includes('冒険者の輝き')).length,1);
const art=giftaleMilestoneArt(first[0]);
assert.match(art,/preview:0 hat:2.*オーラなし.*preview:24 hat:2.*オーラあり/);
assert(giftaleAuraPreview().includes(art));
assert(giftaleAuraPreview().includes(first[0].description));
assert.match(first[0].description,/着せ替え.*オーラ.*仲間.*衣装.*称号/);
assert.equal(giftaleSharePayload('冒険の記念',first[0],art).art,'preview:24 hat:2');
assert.equal(p.avatarAppearance.aura,1);
assert.equal(p.avatarAppearance.hat,2);
assert.equal(p.companion.appearance.aura,24);
assert.equal(p.extraCompanions[0].appearance.aura,24);
assert.match(giftaleAuraWardrobe(),/冒険者の輝き/);
assert.doesNotMatch(giftaleAuraWardrobe(),/白銀の廃都/);
assert(popups.some(([label,content])=>label==='新しいオーラ'&&content.includes('火の加護')));
finish(9);checkAll(true);noGlowMessage();
// Legacy: only the first companion had this in the middle of chapter 1.
p=fresh();p.records['grass-cave']={count:1};
Object.assign(p.companion,{auraOwnershipVersion:2,auraUnlocked:[24],appearance:{aura:24}});
render();check(p,false);check(p.companion,true);assert.equal(p.companion.appearance.aura,24);
finish(0);check(p,false);check(p.companion,true);noGlowMessage();
finish(9);checkAll(true);
// Legacy: one record has ownership but no version, another has equipped-only evidence.
p=fresh();p.records['flame-ruins']={count:1};
p.auraUnlocked=[24];p.companion.appearance.aura=24;p.extraCompanions.push(member('ノア',2));
render();check(p,true);check(p.companion,true);check(p.extraCompanions[0],false);
p.extraCompanions.push(member('ルーク',3));finish(9);checkAll(true);
assert.equal(p.extraCompanions[1].appearance.aura,24);
// Legacy: second chapter clear with no persisted glow grants and a stale solo reward.
p=fresh();p.records['silver-city']={count:1};
Object.assign(p.companion,{auraOwnershipVersion:2,auraUnlocked:[70]});
render();checkAll(true);
assert(!giftaleAuraIds(p.companion).includes(70));
const writes=saves;render();assert.equal(saves,writes);
assert.equal(giftaleDiscoverAuras().length,0);
`,env);
console.log('PASS: no glow on solo floors or apprentice awakening, 4-1 party glow, defeat, wardrobe, single notification, veteran and legacy saves');
