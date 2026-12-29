// Exercise the actual solo and party turn loops with one-to-three-turn effects.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const load=name=>fs.readFileSync('dist/'+name+'.js','utf8');
const noop=()=>{},ctx=vm.createContext({
 assert,console,lastTap:null,screen:'battle',
 endgameStage:()=>null,endgameMonster:()=>null,endgameBossAbilities:()=>[],
 endgameResistance:()=>null,endgameDamageFactor:()=>1,endgameWarning:()=>null,
 storyLegacyMonster:n=>n,styleCast:noop,styleDamage:noop,achievementAdd:noop,achievementMax:noop,
 effectName:String,learnEffectNames:{},learnName:s=>s.core,
 awardBattleKill:noop,save:noop,end:()=>assert.fail('unexpected battle end')
});
for(const file of ['data/learning-catalog','core/geometry','core/learning','core/learning-performance','core/learning-tuning','core/renewal','core/battle','core/effects','core/learning-effects','core/learning-battle','core/enemy-ai','core/turn-flow','core/spell-ui'])vm.runInContext(load(file),ctx,{filename:file});
vm.runInContext(load('game').split('\n').filter(l=>/^(const partyKeys=|const (blocked|occupied)=|function (battleChar|partyStore|partyLoad|partyFinishAction|validAim|gridCells|canCastSelected|calc|learnView)\(|function\* partyFinishAction\()/.test(l)).join('\n'),ctx);
vm.runInContext(`
const cp=c=>JSON.parse(JSON.stringify(c));
const same=(a,b)=>a.x===b.x&&a.y===b.y;
function emptyBattle(){
 p={hp:500,mp:500,power:100,defense:100,level:5,uses:{},spellUses:{}};
 b={id:1,phase:'magic',pos:{x:3,y:4},aim:{x:3,y:3},hp:500,mp:400,hpSacrifice:0,
    turn:1,log:[],done:false,walls:[],fields:[],effects:{},deck:[],enemies:[wolf(3,2)]};
 return b;
}
function wolf(x,y){return {x,y,id:'slime',name:'狼',hp:500,max:500,range:1,atk:10,pattern:0,turn:0,effects:{}}}
function battleApi(){return {save,awardKill:awardBattleKill,end,tick:()=>tickBattleEffects(p,b,awardBattleKill,effectName)}}
function run(iterator,onStep=()=>{}){let step;do{step=iterator.next();if(!step.done)onStep()}while(!step.done);return step.value}
function phase(onStep){
 if(b.party){b.party.forEach(m=>m.acted=true);b.party[b.actor].acted=false;run(partyFinishAction(),onStep)}
 else run(enemyPhase(p,b,battleApi()),onStep)
}
// Generated point-wall. Every occupied aim must produce no preview or cast.
// Seeds are from the original reproduction and their stats are not edited.
for(const seed of [191,97]){
 emptyBattle();p.learning=learningCreate(seed);learningAdvance(p.learning,5);
 const s=p.learning.spells.find(s=>s.core==='@wall'&&s.form==='basic');
 assert(s,'generated wall seed '+seed);b.deck=[s.id];b.selected=s.id;
 const preview=aim=>learningBattlePreview(p,b,s.id,aim);
 const duration=preview(b.aim).c.duration;
 assert.equal(duration,seed===191?1:2);
 for(const aim of [b.pos,b.enemies[0]]){
  b.aim={x:aim.x,y:aim.y};const initial=JSON.stringify([p,b]);
  assert.equal(preview(b.aim).cells.length,0);
  assert.equal(validAim(s,b.aim),false);assert.equal(canCastSelected(),false);
  assert.equal(run(learningResolveCast(p,b,s.id,battleApi())),false);
  assert.equal(JSON.stringify([p,b]),initial);
 }
 b.aim={x:3,y:3};b.walls=[[2,2],[4,2],[3,1]];
 assert(preview(b.aim).cells.length);
 assert.equal(run(learningResolveCast(p,b,s.id,battleApi())),true);
 const hp=b.hp,wall=b.fields[0];wall.hp=1000;
 for(let left=duration;left>0;left--){
  let attacked=false;
  phase(()=>{if(b.phase==='enemy'&&b.log[0].includes('壁を攻撃')){attacked=true;assert.equal(b.fields[0].n,left)}});
  assert(attacked);assert.equal(b.hp,hp);assert.equal(b.enemies[0].y,2);
  assert.equal(b.fields.length,left===1?0:1);
  if(left>1)assert.equal(b.fields[0].n,left-1)
 }
 phase();assert(b.hp<hp);assert.equal(b.enemies[0].y,3);
}
// Party: two enemies attack the same wall in one enemy phase. It stays until
// both have acted, then expires exactly once. Test all three legal durations.
for(const n of [1,2,3]){
 emptyBattle();let ally={character:cp(p),name:'仲間',pos:{x:4,y:4},hp:500,mp:400,hpSacrifice:0,effects:{},deck:[],acted:true};
 b.party=[{character:p,name:'主人公',hp:500,mp:400,decoy:false,pos:b.pos,effects:b.effects,deck:[]},ally];
 b.actor=0;partyStore();b.enemies.push(wolf(2,3));
 b.walls=[[2,2],[4,2],[3,1],[1,3],[2,4]];
 b.fields=[{x:3,y:3,kind:'wall',n,hp:1000,q:1}];
 for(let left=n;left>0;left--){
  const prior=b.log.filter(x=>x.includes('壁を攻撃')).length;
  phase(()=>{if(b.phase==='enemy'&&b.log[0].includes('壁を攻撃'))assert.equal(b.fields[0].n,left)});
  assert.equal(b.log.filter(x=>x.includes('壁を攻撃')).length,prior+2);
  assert.equal(b.party[0].hp,500);assert.equal(ally.hp,500);
  assert.equal(b.fields[0]?.n,left===1?undefined:left-1);
 }
}
// Area, aura, emission and placement must omit occupied cells, including fallen allies.
// Force representative shapes on a copy of an acquired wall to test every targeting form.
emptyBattle();p.learning=learningCreate(191);learningAdvance(p.learning,5);
const baseWall=p.learning.spells.find(s=>s.core==='@wall');
b.pos={x:3,y:4};b.enemies=[wolf(3,2),wolf(2,3)];
b.party=[{pos:b.pos,hp:b.hp,character:p,name:'主人公'},{pos:{x:4,y:3},hp:100,name:'仲間'},{pos:{x:3,y:3},hp:0,name:'戦闘不能の仲間'}];b.actor=0;
for(const [form,shape,aim] of [['area','square',{x:2,y:4}],['placement','cross',{x:2,y:4}],['aura','square',b.pos],['emission','fan',{x:3,y:3}]]){
 const s=Object.assign(baseWall,{form,shape});b.fields=[];b.deck=[s.id];b.aim=aim;
 const result=learningBattlePreview(p,b,s.id);
 assert(result.cells.length,form);
 assert(result.cells.every(v=>!battleWallOccupied(b,v.x,v.y)),form);
 b.fields=[];learningApplyEffect(p,b,s,result.c,[],result.cells,{blocked:(x,y)=>battleBlocked(b,x,y),occupied:(x,y)=>battleOccupied(b,x,y)});
 assert.deepEqual(b.fields.map(({x,y})=>({x,y})),result.cells);
}
b.fields=[];Object.assign(baseWall,{form:'basic',shape:'point'});b.selected=baseWall.id;b.aim={x:3,y:3};
assert.equal(learningBattlePreview(p,b,baseWall.id).cells.length,0);
assert.equal(canCastSelected(),false);
// An aura that has no space for a single wall (all cells occupied or blocked)
// must not spend a turn or MP either.
Object.assign(baseWall,{form:'aura',shape:'cross'});b.deck=[baseWall.id];b.selected=baseWall.id;b.aim=b.pos;
b.walls=Array.from({length:49},(_,i)=>[i%7,Math.floor(i/7)]).filter(([x,y])=>!battleWallOccupied(b,x,y));
const beforeCast=JSON.stringify([p,b]);
assert.equal(learningBattlePreview(p,b,baseWall.id).cells.length,0);
assert.equal(canCastSelected(),false);
assert.equal(run(learningResolveCast(p,b,baseWall.id,battleApi())),false);
assert.equal(JSON.stringify([p,b]),beforeCast);

// Preserve the timer of burn floors: damage is dealt before their final expiration.
emptyBattle();b.fields=[{x:3,y:2,kind:'field',n:1,q:1},{x:3,y:3,kind:'wall',n:1,hp:50,q:1}];
let oldHP=b.enemies[0].hp;beginEnemyPhase(b,battleApi().tick);
assert(b.enemies[0].hp<oldHP);assert.equal(b.fields.length,1);assert.equal(b.fields[0].n,1);
finishEnemyPhaseFields(b);assert.equal(b.fields.length,0);

// Test the counters through actual enemy turns, as well as the intentionally
// action-consumed and next-attack effects. Every currently timed art is covered.
const timedArts=new Set(learningArts.filter(a=>!a.retired&&!['heal','mana','cure','supply','clean','push','pull','dash'].includes(a.effect)).map(a=>a.effect));
assert.equal(timedArts.size,15);timedArts.delete('wall');
function apply(k,n,enemy=false){
 const s={core:'@'+k,form:'basic',target:enemy?'enemy':'ally'};
 const c={effect:k,strength:1,duration:n,special:{rate:.15,chance:1,floor:1}};
 const loc=enemy?b.enemies[0]:b.pos;b.aim={x:loc.x,y:loc.y};
 learningApplyEffect(p,b,s,c,enemy?[loc]:[],[b.aim],{random:()=>0,blocked:()=>false,occupied:()=>false});
}
for(const k of ['guard','evade','nullify','shield','reflect','regen','manaregen','weak','root','blind','block','seal']){
 timedArts.delete(k);
 for(const n of [1,2,3]){
  emptyBattle();b.enemies[0].range=1;b.walls=[[2,2],[3,1],[4,2],[3,3]];
  b.hp=100;b.mp=100;let enemy=['weak','root','blind','block','seal'].includes(k);apply(k,n,enemy);
  const o=enemy?b.enemies[0].effects:b.effects;
  for(let left=n;left>0;left--){
   assert.equal(o[k].n,left,k);const oldHP=b.hp,oldMP=b.mp;
   phase(()=>{if(b.phase==='enemy')assert.equal(o[k].n,left,k+' expires during enemy phase')});
   if(k==='regen')assert(b.hp>oldHP);
   if(k==='manaregen')assert(b.mp>oldMP);
   assert.equal(o[k]?.n,left===1?undefined:left-1,k)
  }
 }
}
for(const n of [1,2,3]){
 emptyBattle();b.walls=[[2,2],[3,1],[4,2],[3,3]];
 let snap=actionBuffSnapshot(b.effects);apply('boost',n);consumeActionBuffs(b.effects,snap);phase();
 assert.equal(b.effects.boost.n,n); // the buff is not spent by its own cast or an enemy phase
 for(let left=n;left>0;left--){
  assert.equal(b.effects.boost.n,left);consumeActionBuffs(b.effects,actionBuffSnapshot(b.effects));phase();
  assert.equal(b.effects.boost?.n,left===1?undefined:left-1)
 }
 emptyBattle();b.walls=[[2,2],[3,1],[4,2],[3,3]];apply('break',n,true);phase();
 for(let left=n;left>0;left--){assert.equal(b.enemies[0].effects.break.n,left);phase();assert.equal(b.enemies[0].effects.break?.n,left===1?undefined:left-1)}
}
timedArts.delete('boost');timedArts.delete('break');assert.equal(timedArts.size,0);
console.log('PASS: generated wall lifetimes, occupied targets, party rounds, 15 timed arts and burn floors');
`,ctx);
