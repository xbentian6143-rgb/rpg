// node tests/reader.cjs — reader navigation and persistence. Full dialogs are tested in road-flow.cjs.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync('dist/'+f+'.js','utf8'),game=read('game');
const part=(a,z)=>{const i=game.indexOf(a),j=game.indexOf(z,i);assert(i>=0&&j>i,a);return game.slice(i,j)};
const bookmark='giftale-story-bookmark-1';
let raw=null;
const localStorage={
 getItem(k){assert.equal(k,bookmark);return raw},
 setItem(k,v){assert.equal(k,bookmark);raw=v}
};
const cards=[0,1,2].map(i=>({isConnected:true,dataset:{pick:String(i)}})),timers=[];
const el={dataset:{},style:{setProperty(){}},querySelector(){return this},querySelectorAll(sel){
 if(sel!=='[data-pick]'||!this.innerHTML.includes('data-pick='))return [];
 for(const c of cards)delete c.dataset.chosen;
 return cards;
},
 addEventListener(){},replaceChildren(){},append(){},setAttribute(){},focus(){},insertAdjacentHTML(){},remove(){}};
const ctx=vm.createContext({assert,localStorage,URLSearchParams,location:{search:'?story=1'},window:{},
 cards,timers,setTimeout:(fn,ms)=>timers.push({fn,ms}),
 document:{body:el,createElement:()=>el,getElementById:()=>el,querySelector:()=>el}});
for(const file of ['storage/account','core/talent','core/spell-icons','data/definitions','data/companion-names',
 'data/learning-catalog','core/learning','core/learning-tuning','core/learning-performance','core/renewal',
 'core/growth','core/learning-battle','core/presentation','core/spell-ui','core/first-journey',
 'core/party-journey','core/titles','core/road-honors','core/road-story','ui/awake-stage','ui/awake-journey','ui/road-book','ui/journey-polish','ui/talent-discovery']){
 vm.runInContext(read(file),ctx,{filename:file+'.js'});
}
// Only expose navigation to this VM, without exporting test hooks to the deployed reader.
const functions=/^function (learnDef|learnName|learnBaseName|roster|giftalePlayerName|companionBuild|renewalMagicManagement|learningAutoDeck|pendingRecruit|renewalFirstRecruit|playerAvatar)\(/;
const constants=/^const (learnShapeNames|learnForms|learnSpecialPrefixes|singleNames|areaNames|esc|chapterTitles|chapterNumbers|chapterStarts)=/;
vm.runInContext([
 read('ui/reader').replace('return {start,save,settled};','return {start,save,settled,advance,pick,restart(){waiting=false;ready=false;start()},jump:pg=>show(position(pg)),page:()=>sequence[book.idx]};'),
 part('const giftaleReading=', 'if(Object.values(accountSave.characters)'),
 part('const save=()=>', 'const esc='),
 ...game.split('\n').filter(l=>functions.test(l)||constants.test(l)),
 ...read('ui/avatars').split('\n').filter(l=>/^const avatarPalettes=|^function avatarData\(/.test(l)),
 part('const chapterStories=','let storyChapter='),part('const companionTraits=','function avatarGallery('),
 part('function companionCandidates(', 'function companionChoose('),
 part('function renewalCandidateCompatible(', 'function renewalCandidateCard('),
 part('function giftalePersonality(', '// Beta dawn campaign')
].join('\n'),ctx,{filename:'reader-game.js'});
vm.runInContext(`
const noop=()=>{},render=noop,avatarSVG=()=>'<svg/>',giftaleFirstLight=()=>'',giftaleFirstLightMount=noop,
 giftaleHorizon=noop,monsterArt=()=>'',giftaleAudio={screen:noop},guideQueue=[];
let guideOpen=false;
function queueGuide(title,data){guideQueue.push(data)}
const r=giftaleReader,R=giftaleRoadStory;
const page=pg=>assert.equal(r.page(),pg);
function close(pg){
 const dialog=guideQueue.shift();
 assert(dialog);assert.equal(dialog.roadPage,pg);
 delete p.returnMap.pending;r.settled();
}
function reload(){guideQueue.length=0;guideOpen=false;r.restart()}
function tutorial(pg){
 page(pg);const d=guideQueue.shift();assert(pg==='tutorialDone'?d.tutorialAdventure:d.readerGuide||d.homeGuide||d.workshopPrompt||d.workshopIntro);
 if(pg==='auraGuide')assert.match(d.html,/オーラなし.*オーラあり.*着せ替え/);
 if(pg==='trialGuide'){
  assert.equal(d.html,giftaleStoryMilestoneMarkup(4,p.learning));
  assert.match(d.html,/港の灯台.*無限の塔・共闘.*探索の「塔・共闘」.*三人.*物語を進め/);
  assert.equal(p.level,11);assert.ok(p.records['sky-tower']);assert.equal(p.records['demon-castle'],undefined);
  assert.equal(Object.keys(p.records).length,5);
 }
 if(pg==='coopPreview')assert.match(d.html,/初めて挑戦.*得意な魔法を確認.*共闘相手を操作.*フレンド申請/);
 if(pg==='talentGuide'||pg==='guideGear'){
  const member=pg==='talentGuide'?p.companion:p.extraCompanions[0];
  assert(d.html.includes(member.name+'の装備している魔法を変更可能に！'));
  assert(!d.html.includes('あなたが得意な魔法'));
  assert.equal(member.attackFormsVersion,2);
 }
 r.settled();
}
function choose(ch,index){
 const app=document.getElementById('app');
 cards[index].onclick();cards[index].onclick();cards[(index+1)%3].onclick();
 page('recruit'+ch);assert.equal(guideQueue.length,0);assert(app.inert);
 assert.deepEqual(cards.filter(c=>c.dataset.chosen),cards.slice(index,index+1));
 assert.equal(timers.length,1);const timer=timers.shift();assert.equal(timer.ms,400);
 timer.fn();assert(!app.inert);page('meet'+ch);assert.equal(guideQueue.length,1);
}
learningInitCharacter(p,137);
r.start();page('light');assert.equal(p.giftaleIntro,'done');
r.advance();page('outside');r.advance();tutorial('battleGuide');page('departure');
assert.match(document.getElementById('app').innerHTML,/牧場.*洞窟.*ゴーレム.*荷車/);
r.advance();tutorial('resistanceGuide');page('cave');
assert(guideQueue.shift().boss);const spell=giftaleSecondSpell(p);assert(spell);r.settled();
page(0);reload();page(0);assert(document.getElementById('app').innerHTML.includes(learnName(spell)));const clear=document.getElementById('app').innerHTML;
assert.match(clear,/マナチャージ/);assert.doesNotMatch(clear,/最大HPの一部を使い|マナチャージを習得/);
assert.match(clear,/探索を終了する/);
r.advance();page('workshopPrompt');reload();assert(guideQueue[0].workshopPrompt);tutorial('workshopPrompt');
page('workshopGuide');reload();assert(guideQueue[0].workshopIntro);tutorial('workshopGuide');tutorial('tutorialDone');page('homeGuide');reload();tutorial('homeGuide');page(1);
assert(document.getElementById('app').innerHTML.includes('仲間の肩を借りて笑い合っていた。'));
r.advance();page('guild');const travelers=companionCandidates().map(c=>c.seed);
reload();page('guild');close('guild');page('recruit1');reload();page('recruit1');
assert.deepEqual(companionCandidates().map(c=>c.seed),travelers);
const first=companionCandidates()[2].seed;
choose(1,2);reload();page('meet1');assert.equal(p.companion.seed,first);assert(guideQueue.shift().scene);r.settled();
assert(R.after(1).includes('「……今の、見た？」'));
assert(R.after(2).startsWith(giftalePlayerName(p.avatarName)+'「今の、見た？」'));
assert(R.after(2).includes(p.companion.name+'「見てたよ！　すごい！　二つの属性を使うところ、初めて見た！」'));
for(let i=2;i<=5;i++){
 page(i);r.advance();
 if(i===2)tutorial('soloGuide');
 if(i===3)tutorial('talentGuide');
 if(i===4){page('trialGuide');reload();tutorial('trialGuide');tutorial('coopPreview')}
}
page('guild3');assert.equal(p.level,17);reload();page('guild3');close('guild3');
page('recruit3');const third=companionCandidates()[1].seed;
reload();page('recruit3');assert.equal(companionCandidates()[1].seed,third);
choose(3,1);reload();page('meet3');assert.equal(p.extraCompanions[0].seed,third);
const meeting=guideQueue.shift();assert(meeting.scene);
assert.equal(meeting.rows[0][0],-1);assert.match(meeting.rows[0][1],/案内をお願い/);
assert(meeting.rows[1][1].includes(p.extraCompanions[0].name));
r.settled();page(6);
assert.equal(giftaleTeamCores().size,6);
r.advance();assert.equal(p.level,18);tutorial('guideGear');page('guess');const guess=R.guesses()[2];R.fold(guess);
p.returnMap.pending='folded';save();reload();page('guess');assert.equal(p.returnMap.guess[0],guess);
close('folded');page(7);r.advance();page(8);r.advance();close('invite');
for(let i=9;i<=10;i++){page(i);assert(!p.companion.secondAwakened);r.advance();if(i===9)tutorial('auraGuide')}
page('awake');assert.equal(p.level,26);assert(p.companion.secondAwakened);
reload();page('awake');const film=guideQueue.shift();assert(film.awakening&&film.ally);film.onFinish();assert.equal(guideQueue.shift()[1].roadPage,'answer');delete p.returnMap.pending;r.settled();
page(11);assert(p.companion.secondAwakened);r.advance();page('crystalQuest');close('crystalQuest');
page(12);assert(p.companion.starSpell);assert.match(document.getElementById('app').innerHTML,/が「.+」を習得/);assert.match(R.before(12),/都の灯りを取り戻す/);
r.advance();page(13);assert(p.companion.starSpell);r.advance();page(14);r.advance();page('summit');
p.returnMap.answers={0:1,1:2};p.returnMap.mailRead={0:true,1:true};close('summit');page('end');reload();page('end');
assert.equal(p.returnMap.honors.length,3);assert.equal(p.level,33);assert.equal(p.returnMap.answers[0],1);
assert.match(document.getElementById('app').innerHTML,/称号と目撃談の一例.*終幕を読み返す/s);
assert.doesNotMatch(document.getElementById('app').innerHTML,/三通の手紙|data-mail/);
for(const honor of p.returnMap.honors){
 const prefix=titlePairName(...honor.cores);
 assert(prefix&&honor.title.startsWith(prefix+'の'));
 assert(titleCatalog().some(t=>t.rank===1&&t.name===honor.title&&titleRumors[t.style]===honor.line));
}
Object.assign(p.returnMap,{pending:'letter',letterIndex:2});save();reload();page('end');
assert.equal(p.returnMap.letterIndex,2);close('letter');
assert.deepEqual(roster().map(c=>c.seed),[first,third]);
r.jump(9);assert(!p.companion.secondAwakened);assert(!p.companion.starSpell);
r.jump('trialGuide');tutorial('trialGuide');tutorial('coopPreview');page(5);
r.jump('end');assert.equal(p.returnMap.guess[0],guess);
r.jump('crystalQuest');close('crystalQuest');r.jump('end');
assert.equal(p.returnMap.answers[0],1);assert(p.returnMap.mailRead[0]);
assert.equal(p.returnMap.answers[1],2);assert(p.returnMap.mailRead[1]);
r.jump('recruit1');r.pick(1,0);assert.notEqual(p.companion.seed,first);assert(guideQueue.shift().scene);r.settled();
r.jump('end');assert.equal(giftaleTeamCores().size,6);assert(p.companion.secondAwakened);
assert.equal(b,null);
`,ctx,{filename:'reader-walk'});
for(const [idx,page] of [[5,1],[6,'recruit1'],[7,'meet1'],[12,'recruit3'],[13,'meet3'],[26,'summit'],[27,'end']]){
 raw=JSON.stringify({idx,seed:137});
 vm.runInContext('reload();page('+JSON.stringify(page)+');reload();page('+JSON.stringify(page)+')',ctx);
}
// The immediately preceding release used named pages, even for stage 2-3.
for(const [idx,page] of [[12,5],[13,'recruit3'],[14,'meet3'],[17,'guess'],[28,'end']]){
 raw=JSON.stringify({idx,page,seed:137});
 vm.runInContext('reload();page('+JSON.stringify(page)+');reload();page('+JSON.stringify(page)+')',ctx);
}
raw=null;
vm.runInContext("reload();r.jump('end');assert.equal(p.returnMap.honors.length,3);assert.equal(giftaleTeamCores().size,6)",ctx);
console.log('PASS: story-only route, both recruits, bookmark, direct jumps, changing party, chapter rewinds, no account writes');
