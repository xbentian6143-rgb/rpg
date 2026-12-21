// Exercise XP, the stairs checkpoint and the actual end-of-run dialogs together.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync('dist/'+f+'.js','utf8'),game=read('game');
const ctx=vm.createContext({assert,document:{body:{append(){}}}});
for(const f of ['core/spell-icons','data/definitions','data/learning-catalog','core/learning','core/learning-tuning',
 'core/learning-performance','core/renewal','core/growth','core/learning-battle','core/presentation','core/spell-ui',
 'core/endgame','core/battle','core/party-journey','core/turn-flow','ui/talent-discovery','ui/journey-polish']){
 vm.runInContext(read(f),ctx,{filename:f+'.js'});
}
const segment=(a,z)=>game.slice(game.indexOf(a),game.indexOf(z,game.indexOf(a)));
const selected=/^(const (esc|need|learnShapeNames|learnForms|learnSpecialPrefixes|singleNames|areaNames)=|function (xp|learnDef|learnName|learnBaseName|roster|giftalePlayerName|companionBuild|renewalMagicManagement|learningAutoDeck|battleOwners)\()/;
vm.runInContext([
 ...game.split('\n').filter(l=>selected.test(l)),
 segment('function giftaleDungeonResult(', 'const battleColors='),
 segment('function giftaleCaptureResume(', 'function giftaleReloadResumePage(')
].join('\n'),ctx,{filename:'growth-game.js'});
vm.runInContext(`
const noop=()=>{},none=()=>[],queue=[],queueGuide=(title,body)=>queue.push([title,body]),feedback=[];
const giftaleAudio={effect:kind=>feedback.push(kind)},giftaleRestorePending=()=>false,accountSave={activeCharacterId:'mock'};
const giftaleMarkNewSpells=(owner,spells)=>(owner.flags??=[]).push(...spells.map(s=>s.id));
const partyManagementUnlocked=()=>false,styleFinish=noop,friendRecordOutcome=noop,friendDrain=noop,storyWardrobeMigrate=noop,
 storyWardrobeGrant=none,storyWardrobeReward=noop,giftaleDiscoverAuras=none,giftaleAnalyticsEvent=noop,giftaleRunCount=noop,
 titleDiscover=none,giftaleBondRecord=noop,giftaleFirstAdventure=()=>false,render=noop,showNextGuide=noop;
let p,b,screen='battle',guideOpen=false,snapshot;
function save(){snapshot=JSON.stringify({p,resume:giftaleCaptureResume()})}
function reload(){
 ({p,resume:accountSave.resume}=JSON.parse(snapshot));b=null;queue.length=0;
 giftaleRestoreResume();assert.equal(screen,'battle');giftaleQueueFloorGrowth(b);
}
function dialog(){
 return {setAttribute:noop,remove:noop,querySelector:()=>null,showModal:noop,addEventListener(type,fn){this[type]=fn}};
}
Math.random=learningRandom(12);
p=rebuildBaseStats({avatarName:'同名',level:11,xp:0,giftaleIntro:'done',roadBegun:true,records:{'deep-sea-temple':{},'demon-castle':{count:1,level:11,turn:55}}});
learningInitCharacter(p,32,4,true);
p.companion={name:'同名',seed:487,journeyRole:'apprentice',renewalCandidateVersion:3,talentRules:4,fixedArtForms:true};
p.avatarName='主人公';
const review=giftaleStoryMilestoneMarkup(3,p.learning);
assert.match(review,/おまかせ.*手動/);
assert.equal(review,giftaleAllyEquipCard(companionBuild(p.companion.seed,p.level),p.companion.name));
assert(!review.includes('主人公'));
assert(review.includes('同名')&&review.includes('変更可能'));
assert.equal(giftaleStoryMilestoneMarkup(6,p.learning),'');
const guide={...p.companion,seed:435,name:'リタ',journeyRole:'veteran'};
p.extraCompanions=[guide];
const third=giftaleStoryMilestoneMarkup(6,p.learning);
assert.equal(third,giftaleAllyEquipCard(companionBuild(guide.seed,p.level),guide.name));
assert(third.includes('リタ')&&!third.includes('主人公')&&!third.includes('同名'));
delete p.extraCompanions;p.avatarName='同名';
for(const [notice,name] of [[review,'同名'],[third,'リタ']]){
 assert(notice.includes(name+'が得意な魔法'));
 assert.equal((notice.match(/該当魔法/g)||[]).length,2);
 assert(!notice.includes('これから楽しみ'));
}
b={id:5,startLevel:11,floor:0,turn:7,hp:100,phase:'move',log:[],fields:[],walls:[],enemies:[],deck:[...p.learningDeck],resultEarnedXp:0};
const api={save,end,showGrowth:giftaleQueueFloorGrowth};
xp(need());
assert.equal(p.level,12);assert.ok(p.flags?.length);assert.equal(queue.length,0);
assert.match(giftaleGrowthFlash(b),/Lv.11 → 12/);assert.deepEqual(feedback,['level']);
save();reload();
assert.equal(queue.length,0);assert.equal(giftaleGrowthFlash(b),'');
xp(need());assert.equal(p.level,13);assert.equal(queue.length,0);
const first=b.floorGrowth;
assert.equal(first.rows.length,2);
for(const [i,owner] of [p,p.companion].entries()){
 const row=first.rows[i];
 assert.equal(row.delta.reduce((a,b)=>a+b,0),24);
 assert.deepEqual(row.spells.map(s=>s.id),owner.flags);
}
clearFloor(b,api);assert.equal(queue.length,1);
reload();assert.equal(queue.length,1);assert.deepEqual(b.floorGrowth,first);
const d=dialog(),button={};d.querySelector=()=>button;
giftaleJourneyInfoDialog(d,...queue.shift());
assert.match(d.innerHTML,/レベルアップ！ Lv.11 → 13/);
for(const row of first.rows)for(const s of row.spells)assert(d.innerHTML.includes(s.name));
d.close();reload();
assert.equal(queue.length,0);assert.equal(b.floorGrowth,undefined);assert.equal(p.level,13);
b.floor++;b.phase='move';clearFloor(b,api);assert.equal(queue.length,0);
b.floor++;b.phase='move';let award=0;
for(let level=14;level<=17;level++)award+=experienceNeeded({level:level-1});
xp(award);assert.equal(queue.length,0);assert.equal(p.level,17);save();
const retry=snapshot;
clearFloor(b,api);assert.equal(queue.length,1);
const result=queue.shift(),victory=dialog();giftaleDungeonResultDialog(victory,...result);
assert.match(victory.innerHTML,/最終階の成長　Lv.13 → 17/);assert(!victory.innerHTML.includes('新しく習得した魔法'));
assert.match(victory.innerHTML,/data-result-book/);
for(const row of result[1].growth.rows)assert.equal(row.delta.reduce((a,b)=>a+b,0),48);
for(const hp of [0,1]){
 snapshot=retry;reload();b.hp=hp;
 end(false);assert.equal(queue.length,1);
 const loss=queue.shift();assert.equal(loss[0],'探索終了');assert.match(loss[1].ended,/保持されます/);
 assert.equal(loss[1].growth.end,17);assert.equal(p.level,17);assert.ok(p.flags.length);
}
const blurb=giftaleGrowthSpellItem({name:'<spell>',reason:'水属性の範囲攻撃'});
assert.match(blurb,/&lt;spell&gt;.*得意な「水属性の範囲攻撃」を活かせます/);
`,ctx,{filename:'growth-flow.js'});
console.log('PASS: nonblocking levels, shared floor summaries, checkpoint restore, final result, retreat and defeat');
