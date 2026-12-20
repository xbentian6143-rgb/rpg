// From the project root: node tests/art-gallery.cjs --write. No --write checks for drift.
// Capture the same generated art, legal targets, movement and cast the player gets in battle.
const fs=require('node:fs'),assert=require('node:assert/strict');
const load=name=>fs.readFileSync('dist/'+name+'.js','utf8');
const files=['data/learning-catalog','core/learning','core/learning-performance','core/learning-tuning','core/renewal','core/geometry','core/battle','core/effects','core/learning-effects','core/learning-battle','core/enemy-ai'];
const names=load('game').split('\n').filter(line=>/^(const (learnShapeNames|learnForms|learnSpecialPrefixes|singleNames|areaNames|learnEffectNames)=|function (learnDef|learnIcon|learnMeta|learnName|learnBaseName)\()/.test(line)).join('\n');
const api=Function([...files.map(load),names,
 'const endgameDamageFactor=()=>1,endgameResistance=()=>null,styleCast=()=>{},styleDamage=()=>{},endgameBossAbilities=()=>[],achievementAdd=()=>{},achievementMax=()=>{};',
 'return {learningCreate,learningAdvance,learningArts,learningAvailableArt,learningBattlePreview,learningPlayerCast,learningImpactDuration,learnName,resolveEnemyAction,beginEnemyPhase,tickBattleEffects};'
].join('\n'))();

// Stable seed and acquisition level. No spell stats are edited for the demo.
const rolls={
 heal:[0,1],mana:[0,2],cure:[46,54],supply:[10,9],regen:[59,5],manaregen:[7,9],clean:[83,38],
 push:[62,9],pull:[21,21],dash:[94,21],wall:[27,38],
 guard:[17,4],boost:[21,9],shield:[51,21],evade:[83,9],reflect:[19,9],nullify:[168,9],
 weak:[12,9],break:[178,9],root:[37,9],blind:[67,21],block:[132,21],seal:[222,38]
};
const board=Array.from({length:49},(_,i)=>({x:i%7,y:Math.floor(i/7)}));
const same=(a,b)=>a.x===b.x&&a.y===b.y;
function sample(art){
 const {id:core,effect,target}=art,[seed,level]=rolls[effect];
 const learning=api.learningCreate(seed);
 api.learningAdvance(learning,level);
 const spell=learning.spells.find(s=>s.level===level&&s.core===core);
 assert.ok(spell,core);
 const {id,shape,form}=spell;
 assert.equal(form,core==='@dash'?'area':'basic',core);
 const p={hp:100,mp:100,power:100,level,learning,uses:{},spellUses:{}};
 const pos={x:3,y:5},enemy={x:3,y:2};
 const slime={...enemy,id:'slime',name:'スライム',max:500,hp:500,effects:{},range:3,atk:30,pattern:0,turn:0};
 const aim=target==='enemy'?enemy:core==='@wall'?{x:3,y:4}:core==='@dash'?{x:1,y:5}:pos;
 const b={pos,aim,hp:40,mp:70,hpSacrifice:0,turn:0,deck:[id],phase:'magic',log:[],walls:[],fields:[],effects:{},enemies:[slime]};
 if(core==='@clean')b.effects.poison={q:1,n:3};
 if(core==='@seal'){
  slime.warning=board.filter(v=>Math.abs(v.x-pos.x)+Math.abs(v.y-pos.y)<=1);
  slime.warningDelay=1;
 }
 // Teleport is an area/aura spell. Move just the caster to another square in the cross.
 if(core==='@dash')b.teleportPlan={self:{x:1,y:2}};
 const preview=t=>api.learningBattlePreview(p,b,id,t);
 const {s,c,cells}=preview(aim),rangeCells=board.filter(t=>preview(t).cells.length);
 assert.equal(s.core,core);
 assert.ok(rangeCells.some(v=>same(v,aim)),core);
 assert.ok(cells.some(v=>same(v,core==='@dash'?pos:aim)),core);
 const phases=[];
 function capture(ms){
  phases.push(structuredClone({
   ms,fx:b.fx,pos:b.pos,hp:b.hp,maxHp:p.hp-b.hpSacrifice,mp:b.mp,effects:b.effects,
   enemies:b.enemies.map(({x,y,hp,effects,warning})=>({x,y,hp,effects,warning})),
   fields:b.fields.map(({x,y,hp,kind})=>({x,y,hp,kind}))
  }));
 }
 const cast=api.learningPlayerCast(p,b,id,{save(){},random:()=>.5,awardKill(){assert.fail('art KO')}});
 for(const phase of ['charge','release',undefined]){
  const {done,value:ms}=cast.next();
  assert(!done&&ms>0,core);
  assert.equal(b.fx.core,core);
  assert.equal(b.fx.phase,phase,core);
  capture(ms);
 }
 cast.return(); // Skip unrelated enemy actions and ordinary turn bookkeeping in the gallery.
 const [before,release,after]=phases;
 assert.deepEqual(release.fx.cells,cells);
 assert.equal(after.ms,api.learningImpactDuration(after.fx));
 assert.equal(after.maxHp,p.hp-c.hpCost);
 assert.equal(after.enemies[0].hp,500);
 if(['heal','cure'].includes(effect)){
  assert(after.hp>before.hp);
  assert.equal(after.fx.impacts[0].heal,after.hp-before.hp);
 }else if(['mana','supply'].includes(effect)){
  assert(after.mp>before.mp);
  assert.equal(after.fx.impacts[0].mana,after.mp-before.mp);
 }else if(effect==='clean'){
  assert(before.effects.poison&&!after.effects.poison);
 }else if(effect==='push'||effect==='pull'){
  assert.equal(c.special.distance,2);
  assert.equal(after.enemies[0].y,enemy.y+(effect==='push'?-2:2));
 }else if(effect==='dash'){
  assert.deepEqual(after.pos,{x:1,y:2});
  assert(!same(before.pos,after.pos));
 }else if(effect==='wall'){
  assert(after.fields.some(f=>f.kind==='wall'&&same(f,aim)&&f.hp>0));
 }else{
  const applied=(target==='enemy'?after.enemies[0]:after).effects[effect];
  assert.equal(applied.n,c.duration,core);
  if(effect==='seal')assert(before.enemies[0].warning&&!after.enemies[0].warning);
 }

 // One comparable attack. Force the proc in stochastic demonstrations only.
 if(['nullify','reflect','shield','evade','guard','blind','weak'].includes(effect)){
  b.fx={kind:'enemy',source:{...enemy},cells:[{...pos}],impacts:[],phase:'counter'};
  capture(300);
  b.fx=null;
  assert(api.resolveEnemyAction(p,b,slime,()=>assert.fail('unexpected kill'),()=>0));
  capture(600);
  const hit=b.fx.impacts[0];
  assert.equal(hit.damage,after.hp-b.hp,core);
  if(effect!=='weak')assert.equal(hit.defense.art,core);
  if(effect==='weak'||effect==='guard')assert(hit.damage>0&&hit.damage<slime.atk);
  else assert.equal(hit.damage,0);
  if(['nullify','shield','guard'].includes(effect))assert.equal(hit.defense.saved,slime.atk-hit.damage);
  if(effect==='reflect'){
   assert.equal(hit.defense.returned,slime.max-slime.hp);
   assert(hit.defense.returned>0);
  }
  if(effect==='shield'||effect==='reflect')assert(!b.effects[effect]);
  if(effect==='nullify')assert(b.effects.nullify);
 }else if(effect==='regen'||effect==='manaregen'){
  api.beginEnemyPhase(b,()=>api.tickBattleEffects(p,b,()=>assert.fail('unexpected kill'),key=>key));
  const gain=effect==='regen'?{heal:b.hp-after.hp}:{mana:b.mp-after.mp};
  assert.equal(gain.heal??gain.mana,after.effects[effect].amount);
  b.fx={kind:'magic',phase:'tick',core,cells:[{...pos}],impacts:[{...pos,...gain}]};
  capture(650);
 }
 const {range,mp,hpCost,duration,strength,special}=c;
 return {name:api.learnName(s,learning),core,form,shape,seed,level,target,effect,range,mp,hpCost,duration,strength,special,pos,aim,incoming:slime.atk,rangeCells,phases};
}
const arts=api.learningArts.filter(api.learningAvailableArt);
assert.deepEqual(Object.keys(rolls).sort(),arts.map(a=>a.effect).sort());
const examples=Object.fromEntries(arts.map(art=>[art.id,sample(art)]));
// Keep the shared board and result renderers covered for every observed phase.
const render=Function(['data/learning-catalog','core/spell-icons','core/presentation','ui/impact-marks','ui/art-fx','ui/battle-fx'].map(load).join('\n')+'\nreturn {giftaleCellEffect,giftaleBattleTrajectory,giftaleArtUnit};')();
for(const {core,phases} of Object.values(examples)){
 const hit=phases[2].fx;
 assert.equal(hit.results.length,1,core);
 const result=hit.results[0];
 if(result.steps!=null){
  assert.equal(hit.moves.length,1,core);
  assert(same(hit.moves[0].to,result));
  assert.match(render.giftaleArtUnit(hit,result.x,result.y),/data-shift/);
 }
 for(const {fx} of phases){
  const html=board.map(({x,y})=>render.giftaleCellEffect(fx,x,y)).join('')+render.giftaleBattleTrajectory(fx);
  assert.doesNotMatch(html,/NaN|undefined|Infinity/,core);
  if(fx.kind==='magic')assert.match(html,/gt-/,core);
  if(fx.impacts.some(h=>h.defense))assert.match(html,/gt-parry/,core);
 }
}
// Mana Charge and Heal use the same upward crosses, with separate palettes.
const recoverySprite=id=>{
 const fx=examples[id].phases[2].fx;
 const {x,y}=fx.results[0];
 return render.giftaleCellEffect(fx,x,y).match(/<svg[^>]*class="gt-art"[\s\S]*?<\/svg>/)[0];
};
const mana=recoverySprite('@mana'),heal=recoverySprite('@heal');
assert.match(mana,/#4ac5ff/);
assert.match(heal,/#57f6aa/);
assert.equal(mana.match(/gt-rise-up/g)?.length,3);
assert.equal(mana.replace(/#[a-f0-9]{6}/gi,'#'),heal.replace(/#[a-f0-9]{6}/gi,'#'));
const js='// Generated by tests/art-gallery.cjs. No game save dependencies.\nconst artExamples='+JSON.stringify(examples)+';\n';
const file=process.env.ART_OUTPUT||'dist/ui/art-examples.js';
if(process.argv.includes('--write'))fs.writeFileSync(file,js);
else assert.ok(fs.readFileSync(file,'utf8')===js,'rebuild with node tests/art-gallery.cjs --write');
console.log('Art gallery:',arts.length,'learned arts,',Object.values(examples).reduce((n,e)=>n+e.phases.length,0),'phases');
