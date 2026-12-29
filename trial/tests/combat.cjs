const fs=require('node:fs'),assert=require('node:assert/strict');
const files=['data/learning-catalog','core/learning','core/learning-performance','core/learning-tuning','core/renewal','core/geometry','core/battle','core/effects','core/learning-effects','core/learning-battle','core/enemy-ai'];
const api=Function(files.map(f=>fs.readFileSync((process.argv[2]||'dist')+'/'+f+'.js','utf8')).join('\n')+`
const learnEffectNames={},learnName=s=>s.core,styleCast=(p,b,sample)=>b.last=sample,styleDamage=()=>{},achievementAdd=()=>{},achievementMax=()=>{},endgameBossAbilities=()=>[];
return {learningCreate,learningAdvance,learningBattlePreview,learningResolveCast,battleOccupied,battleBlocked,learningPerformance,learningArts,learningArtCurve,resolveEnemyAction,learningTargetCells,learningValidateTeleport};`)();
const arts=api.learningArts.filter(a=>!a.retired);
assert.equal(arts.length,23);
const eq=(a,b)=>a.x===b.x&&a.y===b.y;
const cells=Array.from({length:49},(_,i)=>({x:i%7,y:Math.floor(i/7)}));
const fixture=(state,s,pos={x:3,y:3})=>{
 const p={learning:state,power:100,hp:500,mp:500,defense:100,uses:{},spellUses:{}};
 const e={name:'slime',max:500,hp:500,x:6,y:6,atk:100,range:12,turn:0,pattern:0,effects:{}};
 const ally={name:'リゼ',pos:{x:0,y:0},character:{hp:500,mp:500,defense:100},hp:80,mp:80,hpSacrifice:0,effects:{}};
 const b={pos,aim:pos,turn:0,hp:150,mp:250,hpSacrifice:0,deck:[s.id],party:[{name:'hero',pos,character:p,hp:150},ally],actor:0,phase:'magic',log:[],walls:[],fields:[],effects:{},enemies:[e]};
 const preview=aim=>api.learningBattlePreview(p,b,s.id,aim);
 const cast=()=>{
  const c=preview(b.aim).c,iter=api.learningResolveCast(p,b,s.id,{awardKill:()=>{},random:()=>.5});
  let out;do out=iter.next();while(!out.done);
  assert.equal(out.value,true,s.core+' failed cast');
  assert.equal(b.turn,1); assert.equal(p.uses[s.core],1);assert.equal(p.spellUses[s.id],1);
  if(c.mp)assert.equal(b.mp,250-c.mp);
  assert.equal(b.hpSacrifice,c.hpCost);
 };
 return {p,b,e,ally,preview,cast,c:api.learningPerformance(state,s,p)};
};
const test=(state,s)=>{
 const k=s.core.slice(1),{p,b,e,ally,preview,cast,c}=fixture(state,s);
 const candidate=pick=>{for(const aim of cells){const result=preview(aim);for(const target of result.cells)if(pick(target,aim,result.cells)){b.aim=aim;return target}}throw Error('no candidate '+s.core+' '+s.form)};
 if(k==='dash'){
  const alt=candidate((t,aim,cs)=>!api.battleOccupied(b,t.x,t.y)&&cs.some(z=>eq(z,b.pos))&&!cs.some(z=>eq(z,e)||eq(z,ally.pos)));
  b.teleportPlan={self:alt};cast();assert.deepEqual(b.pos,alt);return;
 }
 if(k==='wall'){
  const spot=candidate(t=>!api.battleOccupied(b,t.x,t.y));cast();
  assert(api.battleBlocked(b,spot.x,spot.y));assert(!api.battleBlocked(b,b.pos.x,b.pos.y));return;
 }
 if(k==='push'||k==='pull'){
  const pos=candidate((t,aim)=>{
   const o=s.form==='area'?aim:b.pos,sign=k==='push'?1:-1;
   const x=t.x+sign*Math.sign(t.x-o.x),y=t.y+sign*Math.sign(t.y-o.y);
   return !eq(t,o)&&!api.battleOccupied(b,t.x,t.y)&&!api.battleBlocked(b,x,y)&&!api.battleOccupied(b,x,y);
  });Object.assign(e,pos);
  const origin=s.form==='area'?b.aim:b.pos,distance=v=>Math.max(Math.abs(v.x-origin.x),Math.abs(v.y-origin.y));
  cast();assert(k==='push'?distance(e)>distance(pos):distance(e)<distance(pos),s.core+' '+s.form+' did not move target');assert(!eq(e,b.pos));assert.equal(b.last.movedEnemies,1);return;
 }
 if(s.target==='enemy'){
  const pos=candidate(t=>!api.battleOccupied(b,t.x,t.y));Object.assign(e,pos);
  if(k==='seal'){e.warning=[b.pos];e.chargeTarget=0;e.warningDelay=2}
  cast();assert(e.effects[k],s.core);assert.equal(e.effects[k].n,c.duration);
  if(k==='seal')assert(!e.warning&&e.chargeTarget==null&&!e.warningDelay);return;
 }
 let receiver=b;
 if(s.target==='ally'){const pos=candidate(t=>!api.battleOccupied(b,t.x,t.y));ally.pos=pos;receiver=ally}
 else b.aim=b.pos;
 if(k==='clean')receiver.effects={poison:{n:3},root:{n:2},guard:{n:2}};
 cast();
 if(k==='heal'||k==='cure'){assert(receiver.hp>(receiver===b?150:80));return}
 if(k==='mana'||k==='supply'){assert(receiver.mp>(receiver===b?250:80));return}
 if(k==='clean'){assert(!receiver.effects.poison&&!receiver.effects.root&&receiver.effects.guard);return}
 assert(receiver.effects[k]);assert.equal(receiver.effects[k].n,c.duration);
 if(k==='regen'||k==='manaregen')assert(receiver.effects[k].amount>0);
 if(['guard','shield','reflect','nullify','evade'].includes(k)){
  receiver.hp=500;e.warning=[{...receiver.pos}];e.warningPower=1;
  assert(api.resolveEnemyAction(p,b,e,()=>{},()=>0));
  const damage=500-receiver.hp;
  if(k==='guard'){assert.equal(damage,Math.round(100*(1-api.learningArtCurve(c.strength,.8))));assert(damage<100&&damage>0)}
  if(k==='shield'){assert.equal(damage,Math.max(0,100-Math.round(500*.15*c.strength)));assert(!receiver.effects.shield)}
  if(k==='reflect'){assert.equal(damage,0);assert(e.hp<500&&!receiver.effects.reflect)}
  if(k==='nullify'||k==='evade'){
   assert.equal(damage,0);assert.equal(e.warningPower,undefined);
   // Start a second, identical hit. Resolved attacks clear their own multiplier.
   e.warning=[{...receiver.pos}];e.warningPower=1;
   api.resolveEnemyAction(p,b,e,()=>{},()=>.99999);assert.equal(receiver.hp,400);
  }
 }
};
const failures=[],check=(name,fn)=>{try{fn()}catch(e){failures.push(name+' '+e.message);if(process.env.DEBUG)console.log(e.stack.slice(0,450))}};
for(const version of [2,3]){
 const found=new Map();
 for(let seed=0;seed<384;seed++){
  const state=api.learningCreate(seed,false,version);
  assert.equal(state.spells.length,3);api.learningAdvance(state,2);assert.equal(state.spells.length,5);
  if(!state.arts.some(id=>!found.has(id)))continue;
  api.learningAdvance(state,70);
  for(const s of state.spells)if(s.core.startsWith('@')&&!found.has(s.core)){
   if((s.core==='@pull'||s.core==='@push')&&!(s.form==='basic'&&api.learningPerformance(state,s).range>=2))continue;
   if(['@supply','@manaregen'].includes(s.core)&&api.learningPerformance(state,s).hpCost>=100)continue;
   found.set(s.core,{seed,s,state});
  }
  if(found.size===23)break;
 }
 for(const a of arts){
  const x=found.get(a.id);check('V'+version+' '+a.id+' seed='+x?.seed,()=>{assert(x,'missing');test(x.state,x.s)});
 }
 console.log('V'+version,found.size,'arts tested');
}
for(const [seed,x,expected] of [[21,4,2],[26,3,6],[21,2,2],[21,3,2]]){
 const state=api.learningCreate(seed,false,3);api.learningAdvance(state,21);
 const s=state.spells.find(a=>a.id==='learn-21-14');
 assert.equal(s.form,'basic');
 const {b,e,cast}=fixture(state,s,{x:1,y:3});b.aim={x,y:3};Object.assign(e,b.aim);
 check(s.core+' seed='+seed+' enemy='+x,()=>{assert(api.battleOccupied(b,1,3));assert(api.battleOccupied(b,x,3));assert(api.battleOccupied(b,0,0));cast();assert.equal(e.x,expected)});
}
for(const [seed,tile,obstruction] of [[26,3,'wall'],[26,3,'ally'],[26,3,'mob'],[21,3,'wall'],[21,3,'ally'],[21,3,'mob']]){
 const state=api.learningCreate(seed,false,3);api.learningAdvance(state,21);
 const s=state.spells.find(a=>a.id==='learn-21-14');
 const {b,e,cast,ally}=fixture(state,s,{x:1,y:3});b.aim={x:tile,y:3};Object.assign(e,b.aim);
 const x=seed===26?4:2;
 if(obstruction==='wall')b.walls.push([x,3]);
 if(obstruction==='ally')ally.pos={x,y:3};
 if(obstruction==='mob')b.enemies.push({...e,x});
 check(s.core+' '+obstruction,()=>{cast();assert.equal(e.x,tile)});
}
for(const seed of [2,8,11,33,34,64]){
 const state=api.learningCreate(seed,false,3);api.learningAdvance(state,70);
 const s=state.spells.find(a=>a.core==='@push'||a.core==='@pull');
 check('motion seed='+seed,()=>test(state,s));
}
for(const seed of [62,81,114]){
 const state=api.learningCreate(seed,false,3);api.learningAdvance(state,21);const s=state.spells.find(z=>z.core==='@pull');
 check('pull aura seed='+seed,()=>{assert.equal(s.form,'aura');test(state,s)});
}
{
 const state=api.learningCreate(894,false,3);api.learningAdvance(state,9);
 const s=state.spells.find(a=>a.core==='@pull');
 check('minimum-range pull seed=894',()=>{assert.equal(s.form,'basic');assert.equal(api.learningPerformance(state,s).range,2);test(state,s)});
}
for(const seed of [5,10,43,172]){
 const state=api.learningCreate(seed,false,3);api.learningAdvance(state,70);
 for(const s of state.spells.filter(s=>['@supply','@manaregen'].includes(s.core))){
  check('recovery seed='+seed+' '+s.core,()=>{assert(api.learningPerformance(state,s).hpCost<100);test(state,s)});
 }
}
console.log(failures.length?failures:'PASS');
if(failures.length)process.exitCode=1;
