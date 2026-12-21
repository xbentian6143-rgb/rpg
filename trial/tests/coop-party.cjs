// node tests/coop-party.cjs — play the local party flow without a real DOM, network or saved account.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync('dist/'+f+'.js','utf8');
const game=read('game'),ctx=vm.createContext({assert,console});
for(const file of ['data/definitions','core/endgame','core/spell-icons','data/learning-catalog','core/learning',
 'core/learning-tuning','core/learning-performance','core/renewal','core/growth','core/party-journey',
 'core/geometry','core/battle','core/learning-effects','core/turn-flow','core/onboarding','core/first-journey',
 'core/spell-ui','ui/talent-discovery','ui/spell-notes','core/friends','core/coop-online','core/coop-guild',
 'core/coop','ui/coop-party'])vm.runInContext(read(file),ctx,{filename:file+'.js'});
const load=game.split('\n').filter(line=>/^(const (esc|learnShapeNames|learnForms|learnSpecialPrefixes|singleNames|areaNames|partyKeys)=|function (start|startBattleWithParty|battleOwners|freePartyMin|chapterSize|chapterAvailable|partyManagementUnlocked|partyUnlocked|partyMember|partyStore|partyLoad|partyFloor|partySelect|floor|roster|giftalePlayerName|playerAvatar|companionBuild|renewalMagicManagement|learningAutoDeck|giftaleRunCount|learnDef|learnName|learnBaseName|learnMeta|learnIcon|learnRecovery|giftaleBondRecord|openHelp)\()/.test(line));
const saved=game.slice(game.indexOf('function giftaleCaptureResume('),game.indexOf('function giftaleTeleportDialog('));
const avatar=read('ui/avatars').split('\n').filter(l=>/^const avatarPalettes=|^function avatarData\(/.test(l));
vm.runInContext([...load,...avatar,saved].join('\n'),ctx);
vm.runInContext(String.raw`
const app={scrollTop:0},document={getElementById:()=>app},avatarSVG=()=>'<svg></svg>';
const storyWardrobeItem=()=>false,cosmeticParts=()=>[],giftaleAnalyticsEvent=()=>{},giftaleRestorePending=()=>false;
const guides=[],queueGuide=(...args)=>guides.push(args);
let screen='dungeon',b,lastTap,target,giftaleFlowActive=false,html='';
const accountSave={activeCharacterId:'test'};
function save(){accountSave.resume=giftaleCaptureResume()}
function render(){if(screen==='friendParty')html=coopPartyPage(friendParty)}
function reload(){
 save();friendParty=null;b=null;screen='home';
 giftaleRestoreResume();giftaleReloadResumePage();
}
const member=(seed,name,journeyRole)=>({seed,memberId:name,name,journeyRole,renewalCandidateVersion:3,
 talentRules:4,fixedArtForms:true,appearance:avatarData(seed)});
const p={level:11,hp:130,mp:125,power:130,defense:135,seen:{},uses:{},spellUses:{},giftaleIntro:'done',
 tutorialCompleteV2:true,records:{'flame-ruins':{},'deep-sea-temple':{}},companion:member(123,'ルク','apprentice'),
 learning:learningCreate(9342,false,3,4,true)};
learningAdvance(p.learning,p.level);
p.learningDeck=p.learning.spells.slice(0,6).map(s=>s.id);
const trial=dungeonIds.indexOf('guild-trial-swarm'),solo=dungeonIds.indexOf('tower-solo-003'),
 tower=dungeonIds.indexOf('tower-party-003');
assert(trial>=0&&solo>=0&&tower>=0);
(async()=>{
 assert.equal(coopOnline.enabled(),false);
 start(trial);
 assert.equal(screen,'dungeon');
 p.records['sky-tower']={count:1};
 const records=JSON.stringify(p.records);
 endgameTab='trial';start(trial);
 assert.equal(screen,'friendParty');
 assert.match(html,/ほかの冒険者と共闘しよう/);
 coopIntroDone();
 assert(p.guideSeen.coopIntro);
 assert.match(html,/2 \/ 3人/);
 assert.equal(friendParty.options.filter(o=>o.kind==='guild').length,4);
 assert.equal(coopPartyValid(friendParty),false);
 await coopPartyStart();assert.equal(screen,'friendParty');
 coopToggle(0);assert.deepEqual(friendParty.selected,[0,1]);
 const index=friendParty.options.findIndex(o=>o.uid==='guild:wind-line');
 assert(index>=0);
 app.scrollTop=210;coopToggle(index);
 assert.equal(friendParty.detail,index);
 assert.match(html,/得意な魔法を確認しよう/);
 assert.match(html,/直線上の敵をまとめて攻撃/);
 assert.match(html,/この冒険者を誘う/);
 assert.equal((html.match(/class="coop-spell"/g)||[]).length,friendParty.options[index].character.learningDeck.length);
 coopDetailClose();assert.equal(app.scrollTop,210);
 coopDetail(index);assert.doesNotMatch(html,/得意な魔法を確認しよう/);
 coopToggle(index);assert(coopPartyValid(friendParty));
 const drawn=[...friendParty.guild],team=friendParty.selected.map(i=>coopKey(friendParty.options[i]));
 reload();
 assert.equal(screen,'friendParty');
 assert.equal(friendParty.guide,'');
 assert.deepEqual(friendParty.guild,drawn);
 assert.deepEqual(friendParty.selected.map(i=>coopKey(friendParty.options[i])),team);
 assert(!accountSave.resume.context.options);
 openHelp();assert.match(html,/ほかの冒険者と共闘しよう/);coopIntroDone();
 await coopPartyStart();
 assert.equal(screen,'battle');
 assert.equal(friendParty,null);
 assert.equal(b.party.length,3);assert.equal(b.id,trial);assert(b.enemies.length>0);
 assert.equal(b.party[2].friendUid,'guild:wind-line');
 assert.deepEqual(battleOwners(),[p,p.companion]);assert(!b.coopRun);
 assert.equal(JSON.stringify(p.records),records);assert(!p.storyRead);
 coopTurnGuide();partySelect(1);coopTurnGuide();assert.equal(guides.length,0);
 partySelect(2);coopTurnGuide();
 assert.equal(guides.length,1);assert.match(guides[0][1],/トア/);
 b.hp-=7;b.mp-=3;
 const checkpoint=[b.hp,b.mp,b.actor,b.party[2].friendUid,b.party[2].deck];
 reload();
 assert.equal(screen,'battle');
 assert.deepEqual([b.hp,b.mp,b.actor,b.party[2].friendUid,b.party[2].deck],checkpoint);
 assert.equal(b.party[0].character,p);assert.equal(b.party[1].companion,p.companion);
 coopTurnGuide();assert.equal(guides.length,1);
 const msg={};
 coopOutcome(b,'clears',msg);giftaleBondRecord();
 assert(!msg.coop&&!accountSave.coopPending);assert.deepEqual(p.bondAchievements.friends,{});
 const savedTeam=b.party;
 b=null;screen='dungeon';
 for(const blocked of [4,solo]){
  assert(chapterAvailable(blocked));
  coopOpen(blocked);assert.equal(screen,'dungeon');
  startBattleWithParty(blocked,[savedTeam[2]]);assert.equal(b,null);
  startBattleWithParty(blocked,savedTeam,null,true);assert.equal(b,null);
 }
 assert(!coopMembersValid(trial,[savedTeam[0],savedTeam[2],savedTeam[2]],null));
 assert(!coopMembersValid(trial,savedTeam.slice(1),null));
 const second=coopGuildOption(coopGuild.find(n=>n.id==='wind-ranger'));
 const outsider={...partyMember(second.character,second.name,4),friendUid:second.uid,coopKind:'guild'};
 assert(coopMembersValid(trial,[savedTeam[0],savedTeam[2],outsider],null));
 assert(!coopMembersValid(trial,[savedTeam[1],savedTeam[2],outsider],null));
 // The party tower allows two participants before the story finale.
 p.records[dungeonIds[7]]={count:1};p.extraCompanions=[member(831,'マリ','guide')];
 assert(!partyManagementUnlocked());start(tower);
 assert.equal(screen,'friendParty');coopToggle(2);coopToggle(1);
 assert(!coopPartyValid(friendParty));
 const guild=friendParty.options.findIndex(o=>o.kind==='guild');
 coopDetail(guild);coopToggle(guild);
 assert.equal(friendParty.selected.length,2);assert(coopPartyValid(friendParty));
 await coopPartyStart();assert.equal(screen,'battle');assert.equal(b.party.length,2);
 assert.equal(b.id,tower);assert(!b.coopRun);assert.equal(b.party[1].coopKind,'guild');
 assert.equal(b.party[0].character,p);
 p.records[dungeonIds[endgameStoryCount-1]]={count:1};
 assert(partyManagementUnlocked());b=null;screen='dungeon';
 startBattleWithParty(4,[savedTeam[0],savedTeam[2]],null,true);assert.equal(b,null);
 startBattleWithParty(solo,[savedTeam[2]],null,true);assert.equal(b,null);
 b={id:trial};
 // Synthetic remote identities exercise only local result handling; no requests are sent.
 const visitor={friendUid:'visitor-1',coopKind:'visitor',name:'訪問者'};
 const friend={friendUid:'friend-1',coopKind:'friend',coopBond:'bond-1',name:'フレンド'};
 b.party=[savedTeam[0],friend,visitor];b.coopRun='test-run';
 giftaleBondRecord();assert.deepEqual(p.bondAchievements.friends,{'bond-1':1});
 coopOutcome(b,'clears',msg);coopOutcome(b,'clears',msg);
 assert.equal(accountSave.coopPending.length,1);
 assert.deepEqual(msg.coop.visitors.map(v=>v.uid),['visitor-1']);
 console.log('Co-op party, tutorial, checkpoints, restrictions, tower and visitor results OK.');
})()
`,ctx).catch(error=>{console.error(error);process.exitCode=1});
