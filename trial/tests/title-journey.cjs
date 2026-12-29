const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({assert,console});
for(const f of ['data/learning-catalog','core/style-stats','core/titles','core/road-honors']){
 vm.runInContext(fs.readFileSync('dist/'+f+'.js','utf8'),ctx,{filename:f});
}
vm.runInContext(`
const make=()=>({learning:{active:['water','crystal'],spells:[]},achievementStats:{}});
let p=make(),b={},unlocked=true,saves=0;
const save=()=>saves++,companionWardrobeUnlocked=()=>unlocked,roster=()=>p.companion?[p.companion]:[],
 giftalePlayerName=()=> 'あなた',playerAvatar=()=>({}),companionBuild=()=>p.companion;
const single={core:'water',attack:1,reach:'ranged',form:'basic',shape:'point',mp:21,damage:20,kills:0};
const fire=(count,patch={},owner=p)=>{for(let i=0;i<count;i++)styleCast(owner,b,{...single,...patch})};
const style=ch=>ch.achievementStats.styleV1;
const basic=learningAttributes.filter(a=>a.tier==='basic'),second=learningAttributes.filter(a=>a.tier!=='basic'&&a.id!=='space');
const dynamic=titleCatalog().filter(t=>t.style);
assert.deepEqual(titleRanks,[30,100,300,600,1000]);
assert.deepEqual(titleRankNames,['初級','中級','上級','特級','伝説級']);
assert.equal(new Set(dynamic.map(t=>t.id)).size,dynamic.length);
assert.equal(dynamic.filter(t=>t.min===600&&t.prefix).length,1602);
assert.equal(titleEntry('v4-special-art-master').min,1000);
assert.equal(titleEntry('v4-palette-10-control-2').rank,4);
assert.equal(titleEntry('v5-3-water-ranged').min,1000);
assert.equal(new Set(dynamic.map(t=>t.name)).size,dynamic.length);
assert(dynamic.every(t=>!t.name.includes('undefined')&&!/の.*の/.test(t.name)), 'one connector per title');
for(const t of dynamic){
 const word=titleStyles[t.style][t.rank];
 assert(!/[のをがにはとでへ\s]/.test(word)&&word.length<=4,word);
 assert.equal(t.name.split('の').at(-1),word);
 assert.equal(giftaleRoadTitle({title:t.name,titleId:t.id}),t.name);
}
assert(!titleCatalog().some(t=>t.name.includes('を')));
assert.equal(titleEntry('bond-raids').name,'戦友');
assert.equal(titleEntry('v5-600-thunder-sweep').name,'迅雷の戦鬼');
assert.equal(titleEntry('v5-3-thunder-sweep').name,'迅雷の軍神');
assert.equal(titleEntry('v5-3-plant-water-heal').name,'翠泉の救世主');
assert.equal(titleEntry('v5-600-water-efficient').name,'蒼海の巨匠');
assert.equal(titleEntry('v5-3-water-efficient').name,'蒼海の神匠');
assert.equal(Object.keys(titlePairNames).length,70);
assert.equal(new Set(Object.values(titlePairNames)).size,70);
for(const a of basic)for(const b of second){
 const pair=titlePairName(a.id,b.id);assert(pair&&!pair.includes('undefined'));assert.equal(pair,titlePairName(b.id,a.id));
 const w=titleWindow();
 for(let i=0;i<70;i++)titleTally(w,{...single,core:i%2?a.id:b.id});
 const r=titleDecide(w,1,[a.id,b.id]);assert.equal(r.name,pair+'の射手');
 assert.equal(titleEntry(r.id).name,r.name);
}
assert.equal(titlePairName('crystal','water'),'水鏡');
assert.equal(titlePairName('wind','poison'),'瘴風');
assert.equal(titleEntry('v4-pair-blast-fire-single-0').name,'紅蓮と爆裂の狩人');
assert.equal(titleEntry('v4-special-sacrifice').name,'鬼神');
assert.equal(titleEntry('v4-intro-single').name,'狩人');
assert.equal(titleEntry('v4-palette-10-control-2').name,'十彩の支配者');
assert.equal(titleEntry('v4-pair-fire-ice-balanced-0').name,'氷焔の戦術師');
styleCast(p,{tutorial:true},single);
assert.equal(style(p),undefined);
fire(29);assert.equal(titleDiscover().length,0);
fire(1);assert.equal(titleDiscover()[0].name,'狩人');
fire(35);fire(34,{core:'crystal'});assert.equal(titleDiscover().length,0);
fire(1,{core:'crystal'});fire(2,{form:'area'});
let cards=titleDiscover();assert.equal(cards.length,1);
assert.equal(cards[0].name,'水鏡の射手');assert(cards[0].evidence.join().includes('水 50%'));
assert(titleWear(p,cards[0].titleId));assert.equal(titleName(p),'水鏡の射手');
fire(198,{form:'area'});assert.equal(titleDiscover()[0].name,'蒼海の殲滅者');
fire(299,{form:'aura',core:'crystal'});assert.equal(titleDiscover().length,0);
p=JSON.parse(JSON.stringify(p));b={};
fire(1,{form:'aura',core:'crystal'});
cards=titleDiscover();assert.equal(cards.length,1);
assert.equal(cards[0].name,'晶輝の舞聖');assert(cards[0].sub.includes('特級'));
assert.equal(cards[0].evidence[0],'魔法使用 301〜600回目');
assert.equal(style(p).honorsV5.records[3].count,300);
fire(90,{form:'aura',core:'crystal'});
p=JSON.parse(JSON.stringify(p));b={};
fire(309,{form:'emission'});assert.equal(titleDiscover().length,0);
fire(1,{form:'emission'});assert.equal(style(p).casts.length,300);
cards=titleDiscover();assert.equal(cards.length,1);
assert.equal(cards[0].name,'蒼海の破軍');assert(cards[0].sub.includes('伝説級'));
assert.equal(cards[0].evidence[0],'魔法使用 601〜1000回目');
assert.equal(style(p).honorsV5.records[4].count,310);
assert.equal(style(p).honorsV5.records[4].observed,400);
fire(1400,{reach:'melee'});assert.equal(titleDiscover().length,0);
assert.equal(titleOwned(p).length,5);assert.equal(titleName(p),'水鏡の射手');
assert.equal(giftaleRoadHonors()[0].title,'水鏡の射手');
assert(titleWear(p,'__auto'));assert.equal(giftaleRoadHonors()[0].title,'蒼海の破軍');
p.bondAchievements={story:true,tower:50};
assert.equal(titleDiscover().length,2);assert.equal(titleOwned(p).length,7);
assert.equal(titleDiscover().length,0);assert(!titleWear(p,'unknown'));
p.companion={...make(),name:'リタ',appearance:{}};
const npc={learning:p.companion.learning,achievementStats:p.companion.achievementStats};
fire(100,{reach:'melee'},npc);
cards=titleDiscover();assert.equal(cards.length,2);assert.equal(cards[1].name,'蒼海の魔闘士');
assert.equal(cards[1].ownerIndex,0);assert.equal(giftaleRoadHonors()[1].title,cards[1].name);
assert.equal(giftaleRoadHonors()[1].line,titleRumors.melee);
unlocked=false;assert(!titleWear(p.companion,cards[0].titleId));unlocked=true;
assert(titleWear(p.companion,cards[0].titleId));assert.equal(giftaleRoadHonors()[1].title,'闘士');
assert.equal(titleOwned(p).length,7);
const roll=(patch,n,other=single,rank=1)=>{
 const w=titleWindow();
 for(let i=0;i<100;i++)titleTally(w,i<n?patch:other);
 return titleDecide(w,rank,['water','crystal']);
};
assert.equal(roll({...single,core:'crystal'},25).name,'蒼海の射手');
assert.equal(roll({...single,core:'crystal'},26).name,'水鏡の射手');
const closeHit={...single,reach:'melee'};
for(const rank of titleRanks.keys()){
 assert.equal(roll(closeHit,39,single,rank).style,'ranged');
 assert.equal(roll(closeHit,40,single,rank).style,'melee');
 assert.equal(roll(closeHit,45,single,rank).style,'melee');
 assert.equal(roll(closeHit,54,single,rank).style,'melee');
 assert.equal(roll(closeHit,55,single,rank).style,'melee');
}
for(const form of ['area','emission','aura']){
 assert.equal(roll(closeHit,45,{...single,form}).style,form);
 assert.equal(roll({...single,form},54).style,'balanced');
}
// A companion at 13 ranged and 9 melee casts makes eight more attacks.
// Use real award intervals and verify both the selected style and the proof.
for(let more=0;more<=8;more++){
 const j={total:0,window:titleWindow(),records:{}};
 for(let i=0;i<30;i++)titleAccumulate(j,i<13||i>=22+more?single:closeHit,['water']);
 const r=j.records[0];
 assert.equal(r.name,more>=3?'闘士':'狩人');
 assert.equal(r.count,more>=3?9+more:21-more);
 assert.equal(r.total,30);
}
const multi=titleWindow();
for(let i=0;i<30;i++)titleTally(multi,i<11?closeHit:i<26?single:{...single,form:'area'});
assert.equal(titleDecide(multi,0,['water']).name,'策士');
// The denominator is attack casts only. Support and special awards keep priority.
const supportMix=titleWindow();
for(let i=0;i<30;i++)titleTally(supportMix,i<10?closeHit:i<25?single:{effect:'heal',heal:10});
assert.equal(titleDecide(supportMix,0,['water']).name,'闘士');
assert.equal(roll({effect:'heal',heal:10},25,closeHit).style,'heal');
assert.equal(roll({...closeHit,kills:2},14,closeHit).style,'melee');
assert.equal(roll({...closeHit,kills:2},15,closeHit).style,'sweep');
assert.equal(roll({...single,form:'emission'},55).style,'emission');
assert.equal(roll({...single,oneShots:1},30).style,'heavy');
assert.equal(roll({...single,kills:2},15).style,'sweep');
assert.equal(roll({...single,mp:15},75).style,'efficient');
assert.equal(roll({...single,mp:15},74).style,'ranged');
assert.equal(roll({...single,mp:15},100,single,0).style,'ranged');
assert.equal(roll({core:'@mana',effect:'mana',hpCost:33},25).style,'sacrifice');
assert.equal(roll({core:'@wall',effect:'wall',wallBuilt:true},25).style,'guard');
assert.equal(roll({core:'@wall',effect:'wall'},25).style,'ranged');
assert.equal(roll({core:'@dash',effect:'dash',teleported:true},25).style,'position');
assert.equal(roll({...single,core:'crystal',effect:'shield',buffs:2},100).style,'ranged');
assert.equal(roll({effect:'guard',buffs:4},24).style,'ranged');
assert.equal(roll({effect:'clean',cleansed:1},25).style,'heal');
assert.equal(roll({effect:'boost',buffs:1},25).style,'support');
assert.equal(roll({effect:'root',debuffs:1},25).style,'control');
assert.equal(roll({...single,mp:1},1,{effect:'heal',heal:30}).style,'heal');
assert.equal(roll({effect:'heal'},100).style,'general');
const mixed=titleWindow();
for(let i=0;i<100;i++)titleTally(mixed,i<20?{effect:'heal',heal:1}:i<35?{effect:'boost',buffs:1}:single);
assert.equal(titleDecide(mixed,1,['water','crystal']).style,'arts');
p=make();b={};fire(30);titleDiscover();
for(let i=0;i<10;i++){
 b={};fire(6);if(i<4)styleRunState(b,p).minHp=.18;
 styleFinish(p,b,'clears','stage');
}
fire(10);assert.equal(titleDiscover()[0].name,'蒼海の生還者');
p=make();p.titleSchemaVersion=4;p.titleUnlocked=['v4-intro-single','beta-dawn-pioneer','v4-element-water-single-0','v4-element-water-heavy-0'];
p.titleEquipped=p.titleUnlocked[2];p.achievementStats.styleV1={casts:Array(64).fill(single),totals:{casts:64},byCore:{},runs:[]};
fire(36);assert.equal(titleDiscover().length,0);assert.equal(titleOwned(p).length,4);
assert.equal(titleName(p),'蒼海の狩人');fire(200,{reach:'melee'});assert.equal(titleDiscover()[0].name,'蒼海の拳聖');
// 50/67 used to display as 75% although it earns a dual-element prefix.
p=make();p.learning.active=['water','plant'];b={};fire(30);titleDiscover();
fire(29,{oneShots:1,kills:1});fire(21);fire(17,{core:'plant'});
fire(3,{attack:0,core:'@heal',effect:'heal',heal:1});
const oldRecord=style(p).honorsV5.records[1];
assert.equal(oldRecord.name,'翠泉の一閃');
oldRecord.name='翠泉の一撃の使い手'; // a pre-rename save
p=JSON.parse(JSON.stringify(p));
assert.deepEqual(titleDiscoverFor(p),['翠泉の一閃']);
const earned=titleBest(p),proof=titleEvidence(titleRecord(p,earned)).join();
for(const label of ['31〜100回目','全快の敵を一撃で撃破','29/67回','43.3%','30%以上','水 74.6%','植物 25.4%'])assert(proof.includes(label),proof);
assert(titleWear(p,oldRecord.id));
p=JSON.parse(JSON.stringify(p));
assert.equal(titleName(p),'翠泉の一閃');assert.equal(giftaleRoadHonors()[0].title,'翠泉の一閃');
assert.equal(titleDiscover().length,0);
assert.equal(titlePercent(522,697),'74.9%');
assert.equal(titlePercent(521,695),'74.96%');
assert.equal(titlePercent(3,4),'75%');
assert.equal(roll({...single,oneShots:1},29).style,'ranged');
// The same character can switch roles between the last two awards.
p=make();b={};p.learning.active=['thunder'];
const thunder={core:'thunder',form:'area'};
const link={core:'@supply',attack:0,effect:'supply',mana:50};
fire(300,thunder);titleDiscover();
fire(36,{...thunder,kills:2});fire(204,thunder);fire(60,link);
const sweepCard=titleDiscover()[0];
assert.equal(sweepCard.name,'迅雷の戦鬼');
assert(titleWear(p,sweepCard.titleId));
style(p).honorsV5.records[3].name='迅雷の千軍を薙ぐ者';
p=JSON.parse(JSON.stringify(p));
assert.equal(titleDiscover().length,0);
assert.equal(titleName(p),'迅雷の戦鬼');
assert.equal(titleRecord(p,titleBest(p)).count,36);
assert.equal(giftaleRoadHonors()[0].titleId,sweepCard.titleId);
assert.equal(giftaleRoadTitle(giftaleRoadHonors()[0]),'迅雷の戦鬼');
fire(300,thunder);fire(100,link);
assert.equal(titleDiscover()[0].name,'迅雷の大賢者');
// Simulate v74 counters from a single unfinished interval, including its
// bounded history. Upgrading the same save twice must be harmless.
function oldJourney(after){
 p=make();b={};fire(300);titleDiscover();
 const s=style(p),j=s.honorsV5;delete j.split600;
 for(let k=0;k<300+after;k++){
  const e=k<300?{...single,reach:'melee'}:{...single,core:'crystal',form:'area'};
  titleTally(j.window,e);stylePush(s.casts,e,300);s.totals.casts++;j.total++;
 }
}
for(const after of [0,1,160,300]){
 oldJourney(after);p=JSON.parse(JSON.stringify(p));
 assert.equal(titleDiscover()[0].name,'蒼海の拳王');
 assert.equal(style(p).honorsV5.window.n,after);
 assert.equal(titleDiscover().length,0);
 fire(400-after,{core:'crystal',form:'area'});
 assert.equal(titleDiscover()[0].name,'晶輝の覇者');
 assert.equal(titleBest(p).rank,4);assert.equal(titleOwned(p).length,5);
}
// A loaded battle already contains cast 601, but the latest win ended at 600.
oldJourney(1);
style(p).runs=[{outcome:'clears',casts:10,minHp:.1}];
style(p).honorsV5.window.wins=style(p).honorsV5.window.low=1;
b.styleRun=new Map([[p,{casts:1}]]);
assert.equal(titleDiscover()[0].name,'蒼海の拳王');
assert.equal(style(p).honorsV5.window.wins,0);
oldJourney(350);
assert.equal(titleDiscover().length,0);
fire(50,{core:'crystal',form:'area'});
assert.equal(titleDiscover()[0].name,'晶輝の覇者');
assert.equal(style(p).honorsV5.records[4].observed,350);
oldJourney(700);
const journal=style(p).honorsV5;
const legacy={id:'v5-3-water-ranged',name:'蒼海の神射手',rank:3,from:301,to:1000,observed:700,style:'ranged',count:700,total:700};
journal.records[3]=legacy;journal.window=titleWindow();
p.titleUnlocked.push(legacy.id);p.titleEquipped=legacy.id;
p=JSON.parse(JSON.stringify(p));
assert.equal(titleDiscover().length,0);
assert.equal(titleName(p),legacy.name);assert.equal(titleBest(p).id,legacy.id);
assert.equal(titleRecord(p,titleBest(p)).from,301);
assert.equal(titleRecord(p,titleBest(p)).rank,4);
assert.equal(titleDiscover().length,0);
console.log('PASS 70 pairs, five permanent interval awards, 5 forms, effective support, special cases, 300 history, 1000+ casts, old titles, companions and guild.');
`,ctx);
