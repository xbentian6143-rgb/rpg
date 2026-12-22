// Run from the project root with node tests/road-honors.cjs.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const load=file=>fs.readFileSync('dist/'+file+'.js','utf8');
const rt=vm.createContext({assert});
for(const file of ['core/spell-icons','data/definitions','data/learning-catalog','core/learning','core/learning-tuning','core/learning-performance','core/renewal','core/growth','core/learning-battle','core/presentation','core/spell-ui','core/endgame','core/party-journey','core/titles','ui/avatars','core/road-honors']){
 vm.runInContext(load(file),rt,{filename:file+'.js'});
}
const lines=load('game').split('\n').filter(line=>/^(const (learnShapeNames|learnForms|learnSpecialPrefixes|singleNames|areaNames)=|function (learnDef|learnName|learnBaseName|roster|giftalePlayerName|playerAvatar|companionBuild|renewalMagicManagement|learningAutoDeck|partyManagementUnlocked|companionWardrobeUnlocked)\()/.test(line));
vm.runInContext(lines.join('\n'),rt,{filename:'game-selected.js'});
vm.runInContext(`
let p;
function owner(seed,name) {
 return {seed,name,uses:{},spellUses:{},achievementStats:{},appearance:avatarData(seed),renewalCandidateVersion:3};
}
function hero(seed){
 p={...owner(seed),giftaleIntro:'done',learning:learningCreate(seed),records:{'grass-cave':{},'world-tree':{}},level:22};
 learningAdvance(p.learning,p.level);
}
hero(10);
assert.equal(giftaleRoadHonors().length,1);
assert.equal(giftaleRoadHonors()[0].name,'あなた');
assert.equal(giftaleRoadHonors()[0].title,'北の先駆け');
p.companion=owner(123,'ルク');
assert.equal(giftaleRoadHonors().length,2);
p.extraCompanions=[owner(234,'カイ'),owner(556,'レイ')];
assert.equal(giftaleRoadHonors().length,3);
assert.equal(new Set(giftaleRoadHonors().map(c=>c.title)).size,3);
for(let i=1;i<=24;i++){
 hero(21*i);
 p.avatarName='アル';
 p.companion=owner(18*i,'リゼ');
 p.extraCompanions=[owner(61*i,'ノア')];
 const party=[p,...roster().map(c=>companionBuild(c.seed,p.level))];
 for(let j=0;j<3;j++){
  const c=party[j],s=c.learning.spells[j%2];
  c.spellUses[s.id]=99;
  c.uses[s.core]=99;
  c.achievementStats.styleV1={byCore:{[s.core]:{casts:99}}};
 }
 const before=JSON.stringify(p),rows=giftaleRoadHonors();
 assert.deepEqual(rows.map(r=>r.name),['アル','リゼ','ノア']);
 assert.equal(new Set(rows.map(r=>r.title)).size,3);
 rows.forEach((r,i)=>{
  assert.deepEqual(r.cores,party[i].learning.active);
  assert.deepEqual(r.appearance,i?roster()[i-1].appearance:playerAvatar());
  assert(!/undefined|NaN|<|>/.test(r.line));
  assert(r.line.length>6&&r.line.length<=42);
 });
 assert.deepEqual(giftaleRoadHonors(),rows);
 assert.equal(JSON.stringify(p),before);
}
hero(404);
p.companion={...owner(134,'マイ'),journeyRole:'apprentice'};
p.extraCompanions=[{...owner(902,'イブ'),journeyRole:'veteran'}];
assert.equal(giftaleRoadHonors()[1].cores.length,1);
p.records['forgotten-palace']={count:1};
const awakening=giftaleAllyAwaken();
p.records['star-waste']={count:1};
const variation=giftaleAllyVariation();
p.companion.spellUses[variation.spell.id]=10;
const awarded=giftaleRoadHonors();
assert.equal(awarded[1].cores.length,2);
assert(awarded[1].cores.includes(awakening.spell.core));
assert(awarded[1].line.includes(learnName(variation.spell,variation.build.learning)));
p=JSON.parse(JSON.stringify(p));
assert.deepEqual(giftaleRoadHonors(),awarded);
hero(58);
p.companion=owner(58,'ルク');p.extraCompanions=[owner(58,'フィン')];
for(const c of [p,...roster()])c.spellUses[p.learning.spells[0].id]=5;
assert.equal(new Set(giftaleRoadHonors().map(c=>c.title)).size,3);
assert(giftaleRoadHonors().every(c=>!/の.*の/.test(c.title)));
const cores=learningAttributes.map(a=>a.id);
assert.deepEqual(Object.keys(giftaleRoadNames).sort(),cores.sort());
for(const [title,expected] of [
 ['迅雷の千軍を薙ぐ者','迅雷の戦鬼'],['翠泉の一撃の使い手','翠泉の一閃'],
 ['爆風の命を賭す者','爆風の修羅'],['軍神','軍神'],['星を落とす者','星砕き'],
 ['蒼海の神匠','蒼海の巨匠'],['蒼海の魔力を統べる者','蒼海の神匠'],
 ['運命を共にする者','戦友'],['万軍を屠る者','軍神'],['北の先駆け','北の先駆け']
]){
 const saved=Object.freeze({title});
 assert.equal(giftaleRoadTitle(saved),expected);
 assert.equal(saved.title,title);
}
assert.equal(giftaleRoadTitle({title:'蒼海の神匠',titleId:'v5-3-water-efficient'}),'蒼海の神匠');
function mock(core,shape='point',byCore={},pair=[core]) {
 const s={id:'a',core,shape,form:shape==='point'?'basic':'area',stats:{strength:1,range:1,area:1},budget:8};
 const c={learning:{spells:[s]},spellUses:{a:10},achievementStats:{styleV1:{byCore}}};
 return giftaleRoadDeed(c,pair,0);
}
for(const core of cores){
 const a=mock(core),b=mock(core,'cross');
 assert.notEqual(a[0],b[0]);
 for(const entry of [a,b]){
  assert(!/undefined|NaN|null/.test(entry.join('')));
  assert(!/を|の.*の/.test(entry[0]));
 }
}
assert.equal(mock('crystal','cross',{},['wind','crystal'])[0],'晶嵐の魔導師');
assert.equal(mock('crystal','cross',{crystal:{buffs:6}},['wind','crystal'])[0],'水晶の盾');
assert.equal(mock('water','point',{life:{allyHeal:20}},['water','life'])[0],'命の泉');
assert.equal(mock('thunder','point',{},['thunder','time'])[0],'刹那の雷光');
assert.equal(mock('plant','cross',{plant:{debuffs:1}})[0],'茨の番人');
assert(!mock('water','point',{},['water','life'])[1].includes('癒す'));
assert(!mock('@heal','point',{'@heal':{heal:76}},['wind','life'])[1].includes('仲間'));
assert(mock('@cure','point',{'@cure':{allyHeal:76}},['wind','life'])[1].includes('仲間'));
`,rt,{filename:'road-honors-checks.js'});
console.log('PASS: all 20 elements, companion spell usage, effect records, grants for short/legacy parties, stable per-person honors');
