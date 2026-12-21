// No production, trial or browser saves are consulted.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync('dist/'+f+'.js','utf8');
const game=read('game'),ctx=vm.createContext({assert,URLSearchParams,location:{search:'?save=journey'}});
for(const name of ['storage/account','data/definitions','core/endgame','core/battle','core/spell-icons','data/learning-catalog',
 'core/learning','core/learning-performance','core/learning-tuning','core/renewal','core/growth','core/party-journey',
 'core/spell-ui','core/onboarding','ui/talent-discovery','ui/spell-notes','core/save-analysis']){
 vm.runInContext(read(name),ctx,{filename:name});
}
const part=(a,z)=>game.slice(game.indexOf(a),game.indexOf(z,game.indexOf(a)));
const snippets=game.split('\n').filter(line=>/^(const (esc|panel|singleNames|areaNames|learnForms|learnShapeNames|learnSpecialPrefixes)=|function (learnDef|learnName|learnBaseName|learnIcon|learnMeta|learnRecovery|roster|companionBuild|learningAutoDeck|renewalMagicManagement|giftaleBookAction|giftaleBookContext|learnBook|learnBookDeck|choices)\()/.test(line));
vm.runInContext([...snippets,part('function learnBookRows(', 'function learnBookDeck('),part('function giftaleKnownResistance(', 'function giftaleDexEntries(')].join('\n'),ctx);
vm.runInContext(`
assert.equal(analysisSlots.journey.key,ACCOUNT_SAVE_KEY);
assert.notEqual(analysisSlots.arts.key,ACCOUNT_SAVE_KEY);
assert.notEqual(analysisSlots.map.key,ACCOUNT_SAVE_KEY);
const id=monsterId('世界樹の守護者'),boss={id,name:monsterName(id)};
assert.equal(id,'境界の魔王');
let p={resistanceKnowledgeVersion:resistanceVersion,resistanceKnowledge:{[id]:{}}};
for(const [raw,expected] of [[0,.75],[.05,.75],[.2,.75],[1,1],[2,1.25],[3,1.5]]){
 assert.equal(renewalEarlyResistance(boss,raw,'0'),expected);
 assert.equal(renewalEarlyResistance({id:'黒騎士'},raw,'0'),Math.max(.35,raw));
}
const got=new Set();
for(const {id:core} of learningAttributes){
 assert.equal(giftaleKnownResistance(id,core),null);
 const i=['fire','water','wind','earth','thunder'].indexOf(core);
 const actual=resistance(boss,i<0?core:String(i));
 got.add(actual);assert([.75,1,1.25,1.5].includes(actual));
 p.resistanceKnowledge[id][core]=333;
 assert.equal(giftaleKnownResistance(id,core),actual*100);
}
assert(got.size>=3);
let screen='book',guideOpen=false,giftaleReading=false,learnBookCore='all',learnBookQuery='',learnBookMode='all',joinedCompanionIndex=0,saves=0;
const save=()=>saves++,giftalePlayerName=()=>'あなた';
let dialog;
const document={createElement(){return {setAttribute(){},addEventListener(){},querySelector(){return {}},showModal(){}}},body:{append(el){dialog=el}}};
p={level:20,hp:155,power:168,mp:114,learning:learningCreate(125,false,3,4,true),records:{'grass-cave':{},'pack-forest':{}},tutorialCompleteV2:true,giftaleIntro:'done'};
learningAdvance(p.learning,p.level);
p.learningDeck=p.learning.spells.slice(0,6).map(s=>s.id);
assert.doesNotMatch(learnBookRows(),/data-unread-spell/);
const ally=p.companion={seed:51,journeyRole:'apprentice',name:'ルク',talentRules:4,renewalCandidateVersion:3,fixedArtForms:true};
const pair=p.learning.spells.slice(0,2);
giftaleMarkNewSpells(p,pair);giftaleMarkNewSpells(p,pair);
giftaleMarkNewSpells(ally,pair);
assert.equal(p.unreadSpells.length,2);
assert.match(learnBook(),/data-unread-count>2/);
assert.equal(saves,0);
learnBookMode='unread';
assert.equal(learnBookRows().split('class="spell-inspect"').length-1,2);
giftaleOpenSpellDetail(-1,pair[0].id);
assert.match(dialog.innerHTML,/改良する/);assert.match(dialog.innerHTML,/効果範囲の形/);
assert.equal(saves,1);assert.equal(p.unreadSpells.length,1);assert.equal(ally.unreadSpells.length,2);
assert.equal(learnBookRows().split('class="spell-inspect"').length-1,1);
learnBookMode='affinity';
assert.equal(learnBookRows().split('class="spell-inspect"').length-1,giftaleBookMarks(giftaleBookContext()).matches.size);
giftaleOpenSpellDetail(0,pair[1].id);
assert.doesNotMatch(dialog.innerHTML,/data-tune|data-equip/);
assert.equal(ally.unreadSpells.length,1);
p.records['deep-sea-temple']={};
giftaleOpenSpellDetail(0,pair[1].id);
assert.match(dialog.innerHTML,/data-equip/);assert.doesNotMatch(dialog.innerHTML,/data-tune/);
assert.equal(saves,2);
for(const s of p.learning.spells)giftaleOpenSpellDetail(-1,s.id);
assert.equal(p.unreadSpells,undefined);
learnBookMode='unread';assert.match(learnBookRows(),/すべての魔法を見る/);
giftaleReading=true;giftaleMarkNewSpells(p,pair);assert.equal(p.unreadSpells,undefined);
`,ctx);
console.log('PASS: world tree guardian, observed multipliers, new save, unread spells by owner, affinity filter, detail gates');
