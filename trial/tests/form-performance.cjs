// Exercise actual previews and battle resolution. This has no browser or save access.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const files=['data/learning-catalog','core/learning','core/learning-performance','core/learning-tuning',
 'core/renewal','core/geometry','core/battle','core/effects','core/learning-effects','core/learning-battle','core/enemy-ai'];
const api=Function(files.map(f=>fs.readFileSync('dist/'+f+'.js','utf8')).join('\n')+`
 const learnEffectNames={},learnName=s=>s.core,styleCast=(p,b,sample)=>b.last=sample,
       styleDamage=()=>{},achievementAdd=()=>{},achievementMax=()=>{},endgameBossAbilities=()=>[],
       endgameDamageFactor=()=>1,endgameResistance=()=>null;
 return {learningPerformance,learningAcquisitionPerformance,learningInitCharacter,learningCreate,
         learningBattlePreview,learningResolveCast,resolveEnemyAction,learningTuneSave,learningEffectiveSpell};
`)();
const modes=['melee','ranged','aura','emission','area','placement'];
function spell(core,mode){
 const point=['melee','ranged'].includes(mode);
 return {id:mode,level:5,core,budget:12,target:'enemy',form:point?'basic':mode,
  shape:point?'point':mode==='emission'?'line':'cross',...(point?{reach:mode}:{}),
  stats:{strength:0,range:mode==='ranged'||mode==='area'?3:0,area:0,efficiency:0,duration:0}};
}
function character(core){
 const byMode=Object.fromEntries(modes.map(mode=>[mode,{power:50,effect:50}]));
 const learning={talentRules:3,balanceVersion:2,spells:modes.map(m=>spell(core,m)),
  talents:{[core]:[35,50,50,50]},formTalents:{[core]:byMode}};
 return {learning,power:100,hp:400,mp:500,defense:100,uses:{},spellUses:{}};
}
// Independently change damage and a percentage-based secondary effect, including
// exact zero. Ensure that no other mode or cost moves with the selected roll.
const caster=character('lava'),state=caster.learning;
const perf=s=>api.learningPerformance(state,s,caster);
for(const s of state.spells){
 const talent=state.formTalents.lava[s.id];
 const others=()=>state.spells.filter(x=>x!==s).map(perf);
 const prior=others(),base=perf(s);
 talent.power=0;talent.effect=100;
 const weak=perf(s);
 assert(weak.damage<base.damage);
 assert(weak.special.rate>base.special.rate);
 talent.effect=0;
 const noBonus=perf(s);
 assert.equal(noBonus.damage,weak.damage);
 assert(noBonus.special.rate<base.special.rate);
 talent.power=100;
 const strong=perf(s);
 assert(strong.damage>base.damage);
 assert.deepEqual(strong.special,noBonus.special);
 assert.equal(strong.mp,weak.mp);
 assert.equal(strong.range,weak.range);
 assert.equal(strong.tiles,weak.tiles);
 assert.deepEqual(others(),prior);
 assert.deepEqual(api.learningAcquisitionPerformance(state,s,caster),strong);
 Object.assign(talent,{power:50,effect:50});
}
assert.equal(perf(state.spells[0]).range,1);
assert.equal(perf(state.spells[1]).range,3);
assert.equal(perf(state.spells[0]).damage,Math.round(55*1.35));
assert.equal(perf(state.spells[1]).damage,Math.round(55*.85));
const legacy={...state,talentRules:2};
for(const s of legacy.spells){
 const v=api.learningPerformance(legacy,s,caster);
 assert.deepEqual(v,api.learningPerformance({...legacy,formTalents:undefined},s,caster));
}
// A strength upgrade and practice still improve both parts, without ever
// switching a ranged spell to its melee roll or replacing the original.
{
 const p=character('lava'),book=p.learning;
 book.formTalents.lava.ranged={power:0,effect:100};
 book.formTalents.lava.melee={power:100,effect:0};
 const view=()=>api.learningPerformance(book,api.learningEffectiveSpell(book,'ranged'),p);
 const before=view();
 api.learningTuneSave(book,'ranged',{delta:{strength:1,efficiency:-1}});
 const after=view();
 assert.equal(book.spells[1].stats.strength,0);
 assert.equal(after.damage,Math.round(Math.round(55*.5*1.22)*.85));
 assert.equal(after.strength,1.5*1.22);
 assert(after.mp>before.mp);
 p.uses.lava=50;p.spellUses.ranged=50;
 const expert=view();
 assert(expert.damage>after.damage);
 assert(expert.special.rate>after.special.rate);
 assert.equal(expert.mp,after.mp);
}
// Cast on an actual grid, with a party member next to the enemy. Confirm
// direct damage, secondary effect, and MP use agree with the preview.
function cast(core,effect,mode='ranged'){
 const p=character(core);
 p.learning.formTalents[core][mode]={power:40,effect};
 const e={id:'slime',name:'スライム',max:800,hp:800,x:3,y:1,atk:100,range:5,turn:0,pattern:0,effects:{}};
 const pos={x:3,y:3};
 const ally={name:'ally',character:{hp:400,defense:100},hp:180,mp:40,pos:{x:2,y:1},hpSacrifice:0,effects:{}};
 const b={pos,aim:{x:3,y:1},actor:0,party:[{name:'hero',character:p,pos,hp:180},ally],
  turn:0,hp:180,mp:500,hpSacrifice:0,log:[],walls:[],fields:[],effects:{},enemies:[e],phase:'magic',deck:[mode]};
 const {c}=api.learningBattlePreview(p,b,mode);
 const it=api.learningResolveCast(p,b,mode,{awardKill(){},random:()=>.12});
 let step;
 do step=it.next();while(!step.done);
 assert.equal(step.value,true);
 assert.equal(b.mp,500-c.mp);
 assert.equal(e.hp,800-c.damage-(core==='gravity'?Math.round(800*c.special.rate):0));
 assert.equal(b.last.damage,800-e.hp);
 return {b,p,e,c,ally};
}
for(const eff of [0,100]){
 const q=.5+eff/100;
 const g=cast('gravity',eff);
 assert.equal(g.c.special.rate,.05*q);
 const l=cast('light',eff);
 assert.equal(l.b.hp,180+Math.round(30*q));
 const f=cast('ice',eff);
 assert.equal(!!f.e.effects.freeze,eff===100);
 const shield=cast('crystal',eff,'area');
 const {c,p,b,e,ally}=shield;
 assert.equal(ally.effects.shield.q,q/5**.2);
 e.warning=[{...ally.pos}];e.warningPower=1;
 assert(api.resolveEnemyAction(p,b,e,()=>{},()=>.99));
 assert.equal(ally.hp,180-100+Math.round(400*.15*c.strength));
 assert(!ally.effects.shield);
}
const fresh={level:1};
assert.equal(api.learningInitCharacter(fresh,1234).talentRules,3);
for(const version of [1,2]){
 const learning=api.learningCreate(1234,false,3,version),spells=JSON.stringify(learning.spells),rolls=JSON.stringify(learning.talents);
 const prior=learning.talentRules;
 api.learningInitCharacter({level:1,learning});
 assert.equal(learning.talentRules,prior);
 assert.equal(learning.formTalents,undefined);
 assert.equal(JSON.stringify(learning.talents),rolls);
 if(version===2)assert.equal(JSON.stringify(learning.spells),spells);
}
console.log('PASS: form-specific power/effect, cost, preview, combat, legacy replay');
