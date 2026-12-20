// Exercise the learned-spell and enemy combat paths without touching a save.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const files=['data/learning-catalog','core/learning','core/learning-performance','core/learning-tuning',
 'core/renewal','core/geometry','core/battle','core/effects','core/learning-effects','core/learning-battle',
 'core/enemy-ai','core/turn-flow'];
const api=Function(files.map(f=>fs.readFileSync('dist/'+f+'.js','utf8')).join('\n')+`
 const learnEffectNames={},learnName=s=>s.core,styleCast=()=>{},styleDamage=()=>{},
       achievementAdd=()=>{},achievementMax=()=>{},endgameBossAbilities=()=>[],
       endgameDamageFactor=()=>1,endgameResistance=()=>null;
 return {learningResolveCast,resolveEnemyAction,decayEnemyPhaseEffects,settlePartyEffects};
`)();
const base={core:'crystal',level:5,budget:12,target:'enemy',
 stats:{strength:0,area:0,range:0,efficiency:0,duration:2}};
const spells=[{...base,id:'point',form:'basic',shape:'point',reach:'melee'},
              {...base,id:'aura',form:'aura',shape:'cross'}];
const talent={power:80,effect:50};
// A guest's proficiency stays fixed between casts, so an equal recast really is equal.
const p={hp:100,mp:500,power:100,defense:100,friendGuest:true,learning:{spells,
 talentRules:4,balanceVersion:2,talents:{crystal:[50,50,50,50]},formTalents:{crystal:{melee:talent,aura:talent}}}};
const e={id:'slime',name:'スライム',x:3,y:2,hp:1000,max:1000,atk:20,turn:0,pattern:0,effects:{}};
const b={phase:'magic',turn:0,hp:80,hpSacrifice:20,mp:500,pos:{x:3,y:3},effects:{},log:[],
 deck:['point','aura'],enemies:[e],fields:[],walls:[]};
function cast(id,aim=b.pos){
 b.aim=aim;b.busy=false;
 assert.equal(api.learningResolveCast(p,b,id,{}).next().value,true);
 return b.fx.shields||[];
}
assert.deepEqual(cast('point',{x:e.x,y:e.y}),[]);
assert(e.hp<e.max&&!b.effects.shield);
const solo=cast('point');
assert.equal(solo.length,1);
assert.equal(solo[0].amount,15); // use max HP before sacrifice
assert.equal(solo[0].turns,2);
api.decayEnemyPhaseEffects(b.effects);
assert.deepEqual(cast('point',{x:e.x,y:e.y}),[]); // no new ward on a previously shielded caster
assert.equal(b.effects.shield.n,1);
api.decayEnemyPhaseEffects(b.effects);
assert(!b.effects.shield);

const actor={name:'主人公',pos:b.pos,hp:b.hp,character:p,effects:b.effects};
const ally={name:'ジゼル',pos:{x:4,y:3},hp:90,character:{hp:240,defense:100},effects:{}};
const fallen={name:'フェメア',pos:{x:2,y:3},hp:0,character:p,effects:{}};
b.party=[actor,ally,fallen];b.actor=0;
for(let i=0;i<2;i++){
 const shields=cast('aura');
 assert.equal(shields.length,2);
 for(const [m,amount] of [[actor,11],[ally,26]]){
  const row=shields.find(s=>s.name===m.name);
  assert.deepEqual([row.x,row.y,row.amount,row.turns],[m.pos.x,m.pos.y,amount,2]);
  assert.equal(m.effects.shield.n,2);
 }
 assert(!fallen.effects.shield);
}
b.log.length=0;
e.warning=[b.pos,ally.pos];e.warningPower=1;
assert(api.resolveEnemyAction(p,b,e,()=>{}));
assert.deepEqual(b.fx.impacts.map(h=>[h.defense.art,h.defense.saved,h.damage]),
 [['@shield',11,9],['@shield',20,0]]);
assert.equal(b.hp,71);assert.equal(ally.hp,90);
assert(!b.effects.shield&&!ally.effects.shield);
for(const amount of [11,20])assert(b.log.some(line=>line.includes('障壁')&&line.includes(String(amount))&&line.includes('軽減')));
cast('aura');
api.settlePartyEffects(b);
assert.equal(ally.effects.shield.n,1);
api.settlePartyEffects(b);
assert(!b.effects.shield&&!ally.effects.shield);
assert(b.log.some(line=>line.includes('ジゼルの障壁が消えた')));
console.log('PASS: crystal targeting, recast, partial/full absorption and expiry');
