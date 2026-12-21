// node tests/road-flow.cjs — real battle completion and story UI, without a browser.
// Combat itself, deck permutations and the animated film have separate tests.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync('dist/'+f+'.js','utf8');
const game=read('game');
const part=(a,z)=>{const start=game.indexOf(a),stop=game.indexOf(z,start);assert(start>=0&&stop>start);return game.slice(start,stop)};
const line=/^(const (learnShapeNames|learnForms|learnSpecialPrefixes|singleNames|areaNames|esc|chapterTitles|chapterNumbers|chapterStarts)=|function (learnDef|learnName|learnBaseName|roster|giftalePlayerName|companionBuild|renewalMagicManagement|learningAutoDeck|partyManagementUnlocked|chapterSize|partyUnlocked|chapterAvailable|pendingRecruit|renewalFirstRecruit|battleOwners)\()/;
const ctx=vm.createContext({assert,window:{},document:{body:{append(){}},getElementById(){return {}}}});
for(const f of ['core/spell-icons','data/definitions','data/learning-catalog','core/learning','core/learning-tuning','core/learning-performance','core/renewal','core/growth','core/learning-battle','core/presentation','core/spell-ui','core/endgame','core/battle','core/titles','core/first-journey','core/party-journey','core/road-honors','core/road-story','ui/awake-stage','ui/awake-journey','ui/road-book','ui/talent-discovery','ui/journey-polish']){
 vm.runInContext(read(f),ctx,{filename:f+'.js'});
}
vm.runInContext([
 ...game.split('\n').filter(l=>line.test(l)),
 part('function renewalCandidateCompatible(','function renewalCandidateCard('),
 part('function giftaleDungeonResult(','function end(win)'),
 part('function companionManageMagic(', 'function companionMagicPage('),
 part('function dungeonDisplayStars(', 'function companionCandidates('),
 part('function end(win)','const battleColors='),
 part('const chapterStories=','let storyChapter=')
].join('\n'),ctx,{filename:'game-journey.js'});

// Only button registration and the close event are relevant to dialogue flow.
class Dialog{
 handlers={};open=false;
 addEventListener(name,cb){this.handlers[name]=cb}
 set innerHTML(value){
  assert.doesNotMatch(value,/undefined|NaN|null/);
  this.html=value;this.buttons=[];
  for(const m of value.matchAll(/<button[^>]*data-result-(forward|book|close)/g))this.buttons.push({dataset:{['result-'+m[1]]:''},addEventListener(k,fn){this.onclick=fn}});
  for(const m of value.matchAll(/<button[^>]*data-([a-z]+)(?:="([^"]*)")?/g))this.buttons.push({dataset:{[m[1]]:m[2]||''}});
 }
 querySelectorAll(sel){return this.buttons.filter(b=>sel==='[data-'+Object.keys(b.dataset)[0]+']')}
 querySelector(sel){return this.querySelectorAll(sel)[0]}
 showModal(){this.open=true}
 close(){assert(this.open);this.open=false;this.handlers.close()}
 click(kind,value='0'){
  const button=this.buttons.find(b=>b.dataset[kind]===String(value));
  assert(button,'no '+kind+'='+value+' on '+this.html.slice(0,130));
  button.onclick();
 }
 setAttribute(){}
 focus(){}
 remove(){}
}
ctx.Dialog=Dialog;
vm.runInContext(`
const storyRead=()=>true,panel=x=>x,btn=()=>'',giftaleStoryReplayButtons=()=>'',storyWardrobePreview=()=>'';
const noop=()=>{},none=()=>[],giftaleAudio={scene:noop},playerAvatar=()=>({}),avatarSVG=()=>'<svg/>',monsterArt=name=>'<svg data-test="'+name+'"/>';
const styleFinish=noop,giftaleRunCount=noop,friendRecordOutcome=noop,giftaleBondRecord=noop,friendDrain=noop,
 storyWardrobeMigrate=noop,storyWardrobeGrant=none,storyWardrobeReward=noop,giftaleDiscoverAuras=none,
 giftaleDawnCheck=noop,giftaleAnalyticsEvent=noop,giftaleFirstAdventure=()=>false,
 giftaleSpellWorkshopCreate=noop,renewalWorkshopRequired=()=>false,renewalRecordFirstClear=noop,
 giftaleMilestoneCard=noop,giftaleOfficialXPromptCheck=noop,giftaleLinkMilestone=noop,
 render=noop,showNextGuide=noop,guideQueue=[],queueGuide=(title,body)=>guideQueue.push([title,body]);
titleDiscover=none;endgameReward=none;
let b,p,guideOpen=false,screen,raw,recruitChapter=0,storyChapter=1;
let giftaleReading=false,joinedCompanionIndex=-1,learnBookCore='water',learnBookQuery='test',learnBookMode='unread';
const companionCandidates=()=>[{appearance:{}},{appearance:{}},{appearance:{}}];
function save(){raw=JSON.stringify(p)}
function reload(){
 p=JSON.parse(raw);b=null;guideOpen=false;screen='dungeon';
 guideQueue.length=0;giftaleJourneyResume();
}
const R=giftaleRoadStory,ui=giftaleRoadBook;
function readDialog(page){
 const [title,body]=guideQueue.shift()||[];
 assert.equal(body?.roadPage,page,title);
 const d=new Dialog();
 ui.dialog(d,body);assert(d.open);return d;
}
function castMember(seed,name,role){
 return {name,seed,appearance:{},uses:{},spellUses:{},achievementStats:{},journeyRole:role,renewalCandidateVersion:3,joined:role?p.level:1};
}
function recruit(ch){
 assert.equal(pendingRecruit(),ch);
 const a=renewalCompanionSeed(0,[]);
 if(ch===1)p.companion=castMember(a,'リゼ','apprentice');
 else p.extraCompanions=[castMember(a,'ノア','veteran')];
 assert.equal(pendingRecruit(),0);
}
function conclude(id,win=true){
 assert.equal(guideQueue.length,0);assert(!guideOpen);assert(chapterAvailable(id));
 b={id,turn:5,startLevel:p.level,hp:10,party:[{hp:10},...roster().map(companion=>({hp:10,companion}))]};
 end(win);assert.equal(b.win,win);assert.equal(screen,'dungeon');
 const result=guideQueue.shift()[1];assert.equal(!!result.dungeonResult,win);
 if(result.story){
  const prior=JSON.stringify([p.records,p.level,p.returnMap.honors]);
  reload();
  const [title,page]=guideQueue.shift();
  assert.deepEqual(page,result);
  assert.equal(JSON.stringify([p.records,p.level,p.returnMap.honors]),prior);
  const d=new Dialog();giftaleDungeonResultDialog(d,title,page);
  let blocked=false;d.handlers.cancel({preventDefault(){blocked=true}});assert(blocked);
  if(id===3||id===6){
   const index=id===3?0:1,name=roster()[index].name;
   assert.match(d.html,/クリアターン.*次へ/s);
   assert.equal(d.html.match(/<button/g).length,1);
   assert.doesNotMatch(d.html,/変更可能|おまかせ|該当魔法|夜の見張りへ|魔法書へ/);
   assert(d.html.includes(id===3?'どの魔法を持っていくか':'私が持っていく魔法も'));
   const next=d.querySelector('[data-result-forward]').onclick;
   next();next();
   assert.equal(guideQueue.filter(([,item])=>item.equipPrompt).length,1);
   assert.equal(guideQueue[0][1],p.returnMap.result);
   const queued=guideQueue[0];
   if(p.seed!==102)reload();
   const prompt=guideQueue.shift();
   assert.deepEqual(prompt,queued);
   assert(!prompt[0].includes('クリア'));
   assert.equal(JSON.stringify([p.records,p.level,p.returnMap.honors]),prior);
   const guide=new Dialog();
   giftaleDungeonResultDialog(guide,...prompt);
   assert.doesNotMatch(guide.html,/クリアターン|ダンジョンクリア|map-result|最終階の成長/);
   assert.equal(guide.html.replace(/<[^>]+>/g,'').split(name+'の装備している魔法を変更可能に！').length,2);
   assert(guide.html.includes(name+'が得意な魔法'));
   assert.match(guide.html,/おまかせ.*手動.*該当魔法/s);
   if(page.forward){
    assert.equal(guide.html.match(/<button/g).length,1);
    assert.match(guide.html,/夜の見張りへ/);
    guide.click('result-forward','');
    assert.equal(guideQueue.length,1);
    assert.equal(guideQueue[0][1].roadPage,'guess');
   }else{
    assert.match(guide.html,/探索を続ける.*魔法書へ/);
    if(p.seed===101){
     guide.click('result-book','');
     assert.equal(screen,'companionMagic');assert.equal(joinedCompanionIndex,index);
     screen='dungeon';
    }else guide.click('result-close','');
   }
  }else if(id===1||id===5){
   assert(!d.querySelector('[data-result-close]'));d.click('result-forward','');
   reload();const guild=readDialog(id===1?'guild':'guild3');
   assert(guild.html.includes(id===1?'調査員２名募集':'三人以上'));
   assert(guild.html.includes(id===1?'声をかける相手を選ぶ':'案内人を探す'));
   if(id===5)assert.match(guild.html,/共闘の聖域.*双星の砦.*リゼ/);
   assert(!guild.html.includes('閉じる'));
   guild.click('action');
   assert.equal(screen,'dex');assert.equal(recruitChapter,id===1?1:3);
   screen='dungeon';recruitChapter=0;
  }else if(result.forward)d.click('result-forward','');
  else d.click('result-close','');
  assert(!p.returnMap.result);
 }
 return result;
}
function journey(seed,light,old=false){
 p={...castMember(seed,'主役'),avatarName:'主役',mapOrder:!old,records:{},level:2,giftaleIntro:'done',learning:learningCreate(seed)};
 let beforeOld;
 for(let i=0;i<15;i++){
  p.level=i+2;learningAdvance(p.learning,p.level);p.learningDeck=p.learning.spells.slice(0,6).map(s=>s.id);
  if(!old&&i<14)assert(!chapterAvailable(i+1));
  if(i===2)recruit(1);
  if(i===6)recruit(3);
  assert(explorationPage().includes('★15'));
  if(i>0)assert(ui.journey().includes(D[i][0]),'next stage '+i);
  if(i===10){
   conclude(i,false);assert(!R.passed(i));assert(!p.returnMap.pending);
   if(old)beforeOld=companionBuild(p.companion.seed,p.level).learning.spells;
  }
  const result=conclude(i);
  assert(result.story&&result.story===R.after(i));
  assert.equal(result.chapter,1+Math.floor(i/3));
  if(i===0){
   assert.match(R.before(0),/洞窟.*牧場.*ゴーレム/);
   assert.match(result.story,/荷車.*洞窟.*牧場/);
  }
  for(const [id,m] of endgameStages){if(m.type==='tower'&&!m.prev)assert.equal(endgameAvailable(id),i>=(m.mode==='solo'?2:4))}
  const copy=R.before(i)+result.story+ui.chapter(result.chapter);
  assert.doesNotMatch(copy,/地図|大鏡|印をつけた|峠を描いた|道を描い/);
  if(i===2)assert.match(result.story,/二つの属性を使うところ、初めて見た！/);
  if(i===3){assert.match(result.story,/子ども.*あなた/);assert.match(result.story,/どの魔法を持っていくか/)}
  if(i===4){assert.match(ui.chapter(2),/灯台.*魔物/);assert.match(R.before(i),/灯台.*魔物/);assert.match(result.story,/船が帰ってきた/)}
  if(i===5){assert.match(R.before(i),/黒鉄の古城/);assert.match(result.story,/おふたりの腕/)}
  if([3,4,5,7,14].includes(i)){
   const stale={...result,story:'旧版',forward:'旧版'};
   const prev=JSON.stringify(p);
   R.refreshResult(stale);
   assert.equal(stale.story,result.story);assert.equal(stale.forward,result.forward);
   assert.equal(JSON.stringify(p),prev);
  }
  assert.doesNotMatch(result.story,/undefined|NaN/);
  if(i===3){
   assert(!p.companion.secondAwakened);assert(chapterAvailable(4));
   if(old)Object.assign(p.companion,{secondAwakened:true,secondLevel:p.level});
  }
  if(i===6){
   assert.match(result.story,/私が持っていく魔法も/);
   assert.doesNotMatch(result.story,/絵葉書|白銀の都|二つの属性/);
   assert(!renewalMagicManagement());
   assert.equal(giftaleTeamCores().size,6);
   if(old){assert(!p.returnMap.pending);continue}
   reload();const choices=R.guesses(),actual=learningCreate(p.companion.seed).renewalSecondary;
   assert(choices.includes(actual));const choice=light===0?actual:choices.find(c=>c!==actual);
   const paper=readDialog('guess');
   assert.match(paper.html,/その夜.*二つの属性.*2属性め/);
   assert.doesNotMatch(paper.html,/絵葉書|白銀の都/);
   paper.click('guess',choice);
   const pair=p.returnMap.guess;assert.equal(pair[0],choice);assert.notEqual(pair[0],pair[1]);
   reload();assert.deepEqual(p.returnMap.guess,pair);
   readDialog('folded').click('action');
  }
  if(i===7){
   assert.match(result.story,/主役「じゃあ、右の壁だ/);
   assert.match(result.story,/絵葉書.*白銀の都.*おばあちゃん.*自分の目/s);
  }
  if(i===8){
   const invitation=readDialog('invite');assert.match(invitation.html,/主役「……行きたいところ/);
   invitation.click('action');reload();
   readDialog('joined').click('action');assert(!renewalMagicManagement());reload();
   giftaleReading=light===1;
   const leader=readDialog('leader');assert.match(leader.html,/道案内なら私に任せて/);
   assert.match(leader.html,/魔法の改良/);
   assert.match(leader.html,/魔法書へ.*白銀の都を目指す/);
   leader.click('action',light===2?1:0);
   if(giftaleReading){
    assert.match(leader.html,/リゼの魔法書.*map-book-preview/);
    assert.equal(screen,'dungeon');reload();
    const book=readDialog('leaderBook');assert.match(book.html,/リゼの魔法書/);
    book.click('action');assert.equal(screen,'dungeon');giftaleReading=false;
   }else if(light===0){
    assert.equal(screen,'companionMagic');assert.equal(joinedCompanionIndex,0);
    assert.equal(learnBookCore,'all');assert.equal(learnBookQuery,'');assert.equal(learnBookMode,'deck');
    reload();assert.equal(guideQueue.length,0);
   }else assert.equal(screen,'dungeon');
   assert.equal(roster().length,2);assert(renewalMagicManagement());
  }
  if(i===9){
   assert.match(R.before(i),/長く閉ざされた門.*花瓶/);
   assert.match(R.before(i),/白銀の巨人.*壊さず/s);
   assert.match(result.story,/白銀の巨人.*眠り/);
   assert.match(result.story,/おばあちゃんが見ていた景色/);
  }
  if(i===10){
   assert(p.companion.secondAwakened);
   if(old)assert.deepEqual(companionBuild(p.companion.seed,p.level).learning.spells,beforeOld);
   if(!old){
    assert(guideQueue[0][1].awakening);const spell=giftaleSecondSpell(guideQueue[0][1].ally);
    assert.equal(spell.level,p.level);
    reload();const film=guideQueue.shift()[1];assert(film.awakening);
    assert.deepEqual(giftaleSecondSpell(film.ally),spell);
    film.onFinish();assert(!p.companion.awakeningPending);reload();
    const answer=readDialog('answer');assert(answer.html.includes(giftaleIcons.name(p.returnMap.guess[0])));
    answer.click('action');
   }
   assert.deepEqual(roster().map(c=>companionBuild(c.seed,p.level).learning.active.length),[2,2]);
  }
  if(i===11){
   assert(p.companion.secondAwakened);
   assert.match(result.story,/世界樹の結晶/);assert.match(result.story,/人々は少しずつ都を離れていった/);
   reload();const quest=readDialog('crystalQuest');
   assert.match(quest.html,/港の灯台/);assert.match(quest.html,/主役「だったら、もう一度灯そう/);
   quest.click('action');
  }
  if(i===12){
   assert(result.variation);
   assert.equal(result.variation.core,companionBuild(p.companion.seed,p.level).learning.renewalSecondary);
  }
  if(i===13){
   assert.match(R.before(6),/ノア「合図で魔力を込めて。いち、にの、さん！/);
   assert.match(result.story,/主役「いくよ。いち、にの、さん！/);
  }
  if(i===14){
   assert.match(R.before(i),/お前たちに託してよいか/);
   reload();const honors=p.returnMap.honors;
   assert.equal(honors.length,3);assert.equal(new Set(honors.map(h=>h.title)).size,3);
   readDialog('summit').click('action');reload();const lights=readDialog('relight');assert.match(lights.html,/窓に灯りがともり/);assert.match(lights.html,/ノアは絵葉書/);
   lights.click('action');reload();
   const cart=readDialog('caravan');assert.match(cart.html,/一台の荷車.*もう一台/);assert.match(cart.html,/リゼ「……ねえ、見て/);
   assert.match(cart.html,/map-watchman.*白銀の巨人.*門を開けた.*人が、白銀の都に帰ってきたよ/);
   cart.click('action');reload();readDialog('gate').click('action');reload();
   const d=readDialog('honors');assert(honors.every(h=>d.html.includes(h.title)));
   d.click('action');d.click('action');reload();
   function checkEnding(d){
    assert.match(d.html,/新たな旅の始まり.*あなたを指名する依頼.*あなたの物語は、まだ始まったばかり。.*To be continued.*今後のアップデート/s);
    assert.doesNotMatch(d.html,/data-letter|data-reply|三通の手紙|引き受ける|灯りのその先へ|海からの招待|盗まれた薬/);
    assert.equal(d.html.match(/<button/g).length,1);
   }
   const inbox=readDialog('inbox');checkEnding(inbox);
   assert.match(inbox.html,/探索へ/);inbox.click('action');reload();
   assert.equal(p.returnMap.answers,undefined);
   assert.deepEqual(p.returnMap.honors,honors);assert(ui.journey().includes('終幕を読み返す'));
   assert.doesNotMatch(ui.journey(),/指名依頼|3通/);
   ui.open('honors');readDialog('honors').click('action');
   ui.open('inbox');const replay=readDialog('inbox');checkEnding(replay);replay.click('action');
   // Old saves paused in a letter show the epilogue instead. Their saved historical
   // decisions remain intact, but no further responses are collected.
   Object.assign(p.returnMap,{pending:'letter',letterIndex:1,answers:{0:1},mailRead:{0:true,1:true}});
   save();reload();const legacy=readDialog('letter');checkEnding(legacy);
   legacy.click('action');reload();
   assert.deepEqual(p.returnMap.answers,{0:1});
   assert.deepEqual(p.returnMap.mailRead,{0:true,1:true});
   assert.equal(p.returnMap.letterIndex,undefined);
   assert.equal(p.returnMap.pending,undefined);
   // A paused replay from an older version is also safe.
   p.returnMap.memory={roadPage:'inbox',active:'letter'};save();reload();
   const oldReplay=readDialog('inbox');checkEnding(oldReplay);oldReplay.click('action');
   assert.equal(p.returnMap.memory,undefined);

  }
  assert.equal(p.returnMap.pending,undefined);
  if([3,6,8,10,11,12,14].includes(i)){
   const snapshot=JSON.stringify([p.returnMap,p.companion.palaceSpell,p.companion.starSpell]);
   const again=conclude(i);assert.equal(again.story,undefined);assert.equal(again.variation,undefined);
   if(i===3||i===6){
    const repeat=new Dialog();giftaleDungeonResultDialog(repeat,'ダンジョンクリア！',again);
    assert.doesNotMatch(repeat.html,/変更可能|次へ|該当魔法/);
    repeat.click('result-close','');
   }
   reload();assert.equal(guideQueue.length,0);
   assert.equal(JSON.stringify([p.returnMap,p.companion.palaceSpell,p.companion.starSpell]),snapshot);
  }
 }
}
for(let i=0;i<3;i++)journey(101+i,i);
journey(930,2,true);
// Saved after 4-2 in the preceding release: catch up on resume, without duplicate grants.
p={...castMember(102,'主役'),avatarName:'主役',records:{'moon-corridor':{}},level:19,giftaleIntro:'done',learning:learningCreate(102),companion:castMember(349,'リゼ','apprentice'),returnMap:{}};
learningAdvance(p.learning,p.level);p.learningDeck=p.learning.spells.slice(0,6).map(s=>s.id);
save();reload();assert(p.companion.secondAwakened);assert.equal(p.companion.secondLevel,19);
const grant=JSON.stringify(p.companion.palaceSpell);assert(guideQueue[0][1].awakening);
reload();assert.equal(JSON.stringify(p.companion.palaceSpell),grant);guideQueue.shift()[1].onFinish();reload();readDialog('answer').click('action');reload();assert.equal(guideQueue.length,0);
// A save from the retired lamp scene keeps the old grant and resumes the new quest.
p.returnMap.pending='promise';p.returnMap.lamp=2;save();reload();
assert.equal(p.returnMap.lamp,2);assert.equal(JSON.stringify(p.companion.palaceSpell),grant);
readDialog('crystalQuest').click('action');
`,ctx,{filename:'road-flow-run'});
console.log('PASS: all 15 first-clear events, crystal quest, guess, 4-2 awakening, star variant, epithets, epilogue, retired letter checkpoints, interrupted saves, replays and old temple save');
