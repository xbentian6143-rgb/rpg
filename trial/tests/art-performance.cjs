// Deterministic combat and tuning checks. No browser or user storage.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const files=['data/learning-catalog','core/learning','core/learning-performance','core/learning-tuning',
 'core/renewal','core/geometry','core/battle','core/effects','core/learning-effects','core/learning-battle','core/enemy-ai'];
const api=Function(files.map(f=>fs.readFileSync('dist/'+f+'.js','utf8')).join('\n')+`
 const learnEffectNames={},learnName=s=>s.core,styleCast=(p,b,sample)=>b.last=sample,
       achievementAdd=()=>{},achievementMax=()=>{};
 return {learningArts,learningCreate,learningAdvance,learningPerformance,learningAcquisitionPerformance,
         learningTunePreview,learningTuneSave,learningEffectiveSpell,learningTargetCells,learningBattlePreview,learningResolveCast};
`)();
const modes=['self','basic','aura','emission','area','placement'];
function book(core,metric='strength'){
 const a=api.learningArts.find(v=>v.id===core);
 const forms=Object.fromEntries(modes.map(m=>[m,{strength:metric?50:null}]));
 const spells=modes.map(artForm=>{
  const form=artForm==='self'?'basic':artForm;
  return {core,id:artForm,artForm,form,level:5,budget:12,target:artForm==='self'?'self':a.target,
   shape:form==='basic'?'point':form==='emission'?'line':'cross',
   stats:{strength:0,area:0,range:0,efficiency:0,duration:0}};
 });
 return {talentRules:4,balanceVersion:2,talents:{[core]:[50,50,50,50]},artTalents:{[core]:{order:modes,metric,forms}},spells};
}
const view=(state,mode)=>api.learningPerformance(state,state.spells.find(s=>s.id===mode));
const guard=book('@guard');
for(const s of guard.spells.filter(s=>s.form!=='placement')){
 const row=guard.artTalents[s.core].forms[s.artForm],perf=()=>api.learningPerformance(guard,s);
 const other=()=>guard.spells.filter(v=>v!==s).map(v=>api.learningPerformance(guard,v));
 const prior=other(),base=perf();
 row.strength=0;const weak=perf();
 row.strength=100;const strong=perf();
 assert(weak.special.rate<base.special.rate&&base.special.rate<strong.special.rate);
 assert.equal(weak.mp,strong.mp);
 assert.deepEqual(other(),prior);
 assert.deepEqual(api.learningAcquisitionPerformance(guard,s),strong);
 row.strength=50;
}
const self=view(guard,'self'),point=view(guard,'basic');
assert.equal(self.range,0);
assert.equal(self.strength,point.strength*1.2);
assert.equal(self.mp,Math.round(point.mp*.85));
assert.equal(view(guard,'aura').strength,view(guard,'area').strength*1.1);
const mana=book('@manaregen');
assert.equal(view(mana,'self').hpCost,17);
assert.equal(view(mana,'self').mp,0);
const patch={delta:{range:2,efficiency:-2}};
assert.throws(()=>api.learningTunePreview(guard.spells[0],patch));
for(const id of ['@guard','@weak']){
 const b=book(id),s=api.learningTunePreview(b.spells[1],patch);
 const t=b.talents[id];
 t[2]=0;const low=api.learningPerformance(b,s);
 t[2]=100;const high=api.learningPerformance(b,s);
 assert(high.range>low.range);
 assert.equal(high.strength,low.strength);
 t[3]=100;assert(api.learningPerformance(b,s).mp<high.mp);
 s.form=s.artForm='area';s.shape='cross';s.stats.area=2;
 t[1]=0;const narrow=api.learningPerformance(b,s);
 t[1]=100;assert(api.learningPerformance(b,s).tiles>narrow.tiles);
}
// Duration aptitude can only lower the surcharge for extended control.
// It never bypasses the maximum or strands a spell below its usual cap.
for(const [id,level,max] of [['@seal',5,2],['@block',5,6],['@root',49,3],['@root',50,4]]){
 const b=book(id,'duration'),s=b.spells[1],row=b.artTalents[id].forms.basic;
 s.level=level;
 const perf=roll=>{row.strength=roll;return api.learningPerformance(b,s)};
 assert.equal(perf(0).mp,perf(100).mp);
 s.stats.duration=id==='@seal'?1:5;
 const low=perf(0),avg=perf(50),high=perf(100);
 for(const c of [low,avg,high])assert.equal(c.duration,max);
 assert(low.mp>avg.mp&&avg.mp>high.mp);
 assert.equal(avg.mp,api.learningPerformance({...b,talentRules:3},s).mp);
}
// Use the real grid and cast path so a support emission must actually hit
// the caster as well as an ally, including for effects with no strength.
const pos={x:3,y:3},aim={x:3,y:2};
for(const id of ['@guard','@clean','@cure']){
 const b=book(id,id==='@clean'?null:'strength'),s=b.spells[3];
 const p={learning:b,hp:400,mp:500,power:100,uses:{},spellUses:{}};
 const ally={name:'ally',character:{hp:400},pos:aim,hp:180,mp:80,hpSacrifice:0,effects:{poison:{n:2}}};
 const fight={pos,aim,actor:0,party:[{name:'hero',character:p,pos,hp:180},ally],turn:0,hp:180,mp:500,
  hpSacrifice:0,log:[],walls:[],fields:[],effects:{poison:{n:2}},enemies:[],phase:'magic',deck:[s.id]};
 const {c,cells}=api.learningBattlePreview(p,fight,s.id);
 assert.equal(c.tiles,3);
 assert.equal(c.mp,Math.round(20*3**.35));
 assert.equal(cells.length,c.tiles);
 assert.deepEqual(cells.filter(q=>q.x===pos.x&&q.y===pos.y),[pos]);
 const cast=api.learningResolveCast(p,fight,s.id,{});
 let step;
 do step=cast.next();while(!step.done);
 assert.equal(step.value,true);
 assert.equal(fight.mp,500-c.mp);
 for(const m of [fight,ally]){
  if(id==='@guard')assert.equal(m.effects.guard.q,c.strength);
  if(id==='@clean')assert(!m.effects.poison);
  if(id==='@cure')assert.equal(m.hp,180+Math.round(40*c.strength));
 }
}
for(const [id,version,tiles] of [['@guard',4,5],['@guard',3,4],['@weak',4,4]]){
 const b=book(id),s=b.spells[3];b.talentRules=version;s.shape='fan';
 const c=api.learningPerformance(b,s);
 assert.equal(c.tiles,tiles);
 assert.equal(api.learningTargetCells(s,c,pos,aim).length,tiles);
 assert.deepEqual(api.learningTargetCells(s,c,pos,pos),[]);
}
// Identical elemental inputs must yield identical previews on v3 and v4.
for(let i=0;i<10;i++){
 const b=api.learningCreate(i,false,3,3);
 api.learningAdvance(b,30);
 for(const s of b.spells.filter(s=>!s.core.startsWith('@'))){
  const next={...b,talentRules:4};
  assert.deepEqual(api.learningPerformance(next,s),api.learningPerformance(b,s));
  assert.deepEqual(api.learningAcquisitionPerformance(next,s),api.learningAcquisitionPerformance(b,s));
 }
}
// The same rules apply to real unlocks. Every rolled control must already
// be long enough for its duration aptitude to affect the displayed price.
const checked=new Set();
for(let i=0;i<100;i++){
 const state=api.learningCreate(i,false,3,4);
 api.learningAdvance(state,50);
 for(const s of state.spells)for(const [key,variant] of Object.entries(s.artVariants||{})){
  const c=api.learningPerformance(state,variant);
  checked.add(key);
  assert.equal(variant.artForm,key);
  api.learningTuneSave(state,s.id,{artForm:key});
  const selected=api.learningEffectiveSpell(state,s.id);
  assert.equal(selected.artForm,key);
  assert.equal(selected.id,s.id);
  assert.deepEqual(api.learningPerformance(state,selected),c);
  assert(c.mp<=Math.min(110,48+s.level*1.5)&&c.hpCost<=40);
  if(state.artTalents[s.core].metric!=='duration')continue;
  const t=state.artTalents[s.core].forms[key],old=t.strength;
  t.strength=0;const weak=api.learningPerformance(state,variant);
  t.strength=100;const strong=api.learningPerformance(state,variant);
  t.strength=old;
  assert.equal(weak.duration,strong.duration);
  assert(weak.mp>strong.mp);
 }
}
assert.deepEqual(checked,new Set(modes));
console.log('PASS: independent art forms, costs, duration limits, real support casts and elemental replay');
