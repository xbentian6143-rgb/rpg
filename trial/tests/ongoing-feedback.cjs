// Exercise real solo and party turn loops, stopping only at their yielded frames.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=file=>fs.readFileSync('dist/'+file+'.js','utf8');
const noop=()=>{},ctx=vm.createContext({assert,save:noop,endgameStage:()=>null,endgameMonster:()=>null,
 storyLegacyMonster:s=>s,lastTap:null});
for(const file of ['core/geometry','core/battle','core/effects','core/turn-flow','core/learning-effects','core/enemy-ai'])
 vm.runInContext(src(file),ctx,{filename:file});
vm.runInContext(src('game').split('\n').filter(line=>/^(const partyKeys=|function\*? (battleChar|partyLoad|partyStore|partyFinishAction)\()/.test(line)).join('\n'),ctx);
vm.runInContext(`
const p={hp:100,mp:80,power:100};
const ally=(name,x)=>({character:p,name,hp:76,mp:78,hpSacrifice:20,pos:{x,y:5},acted:true,
 effects:{regen:{n:2,q:1,amount:15},manaregen:{n:2,q:1,amount:4}}});
const enemy=()=>({name:'狼',x:3,y:2,hp:100,max:100,effects:{
 burn:{n:2,q:1,rate:.13},poison:{n:2,q:1},freeze:{n:2,q:1}
}});
const setup=()=>({...ally('主人公',3),fields:[],enemies:[enemy()],log:[],turn:1,id:1});
let kills=0,wins=0,b=setup();
function awardBattleKill(){kills++}
function battleApi(){return {save,awardKill:awardBattleKill,tick:()=>tickBattleEffects(p,b,awardBattleKill),
 end(win){assert(win);wins++}}}
function play(flow){
 const frames=[];
 for(const ms of flow)if(b.fx?.kind==='notice'&&b.fx.labels){
  assert(ms>0);
  frames.push(b.fx.labels.map(v=>[v.x,v.y,v.tone,v.text]));
 }
 assert(!b.fx);
 return frames;
}
const damage=[[3,2,'harm','火傷 −13'],[3,2,'harm','毒 −5']];
assert.deepEqual(play(enemyPhase(p,b,battleApi())),[
 [[3,5,'mana','MP再生 ＋2'],...damage,[3,5,'good','HP再生 ＋4']]
]);
assert.deepEqual([b.hp,b.mp,b.enemies[0].hp],[80,80,82]);
assert(b.log.some(s=>s.includes('狼 1')&&s.includes('毒で5')));
assert(!b.log.some(s=>/poison|burn/.test(s)));

// Skip the frame when effects don't change any resource.
b.hp=80;b.mp=80;delete b.enemies[0].effects.poison;b.enemies[0].effects.burn.rate=0;
assert.deepEqual(play(enemyPhase(p,b,battleApi())),[]);

// A lethal tick is capped to remaining HP and resolves before clearing the floor.
b=setup();b.effects={};b.tutorial=true;b.enemies[0].hp=6;
assert.deepEqual(play(enemyPhase(p,b,battleApi())),[[[3,2,'harm','火傷 −6']]]);
assert.equal(kills,1);assert.equal(wins,1);

// The turn loop visits all members. Regenerate the final actor only once.
b=setup();b.party=[ally('主人公',3),ally('仲間A',4),ally('仲間B',5)];
b.party[0].mp=80;b.party[1].hp=80;b.party[2].mp=20;
partyLoad(0);
assert.deepEqual(play(partyFinishAction()),[
 [[5,5,'mana','MP再生 ＋4'],...damage,[5,5,'good','HP再生 ＋4'],
 [3,5,'good','HP再生 ＋4'],[4,5,'mana','MP再生 ＋2']]
]);
assert.deepEqual(b.party.map(m=>[m.hp,m.mp]),[[80,80],[80,80],[80,24]]);
assert.equal(b.enemies[0].hp,82);
assert.equal(b.party[2].effects.regen.n,1);
assert(b.log.some(s=>s.includes('仲間A')&&s.includes('MP再生')));
`,ctx);
console.log('PASS: ongoing damage, capped regen, simultaneous ticks, KO and party frames');
