// From project root: node tests/cast-gallery.cjs --write (without --write checks for drift).
// Use the game's targeting and cast generators. Disable only endgame modifiers and tracking.
const fs=require('node:fs'),assert=require('node:assert/strict');
const load=name=>fs.readFileSync('dist/'+name+'.js','utf8');
const files=['data/learning-catalog','core/learning','core/learning-performance','core/learning-tuning','core/renewal','core/geometry','core/battle','core/effects','core/learning-effects','core/learning-battle'];
const names=load('game').split('\n').filter(line=>/^(const (learnShapeNames|learnForms|learnSpecialPrefixes|singleNames|areaNames|learnEffectNames)=|function (learnDef|learnIcon|learnMeta|learnName|learnBaseName)\()/.test(line)).join('\n');
const api=Function([...files.map(load), names,
 'const endgameDamageFactor=()=>1,endgameResistance=()=>null,styleCast=()=>{},achievementAdd=()=>{},achievementMax=()=>{};',
 'return {learningCreate,learningAdvance,learningPerformance,learningAllowedForms,learningAttributes,learningBattlePreview,learningPlayerCast,learningImpactDuration,learnName};'
].join('\n'))();

// Same hero, targets and effect shape within each form; leave the cross center open for push/pull.
const pos={x:3,y:4},board=Array.from({length:49},(_,i)=>({x:i%7,y:Math.floor(i/7)}));
const cross={shape:'cross',tiles:5,aim:{x:3,y:2},slimes:[[2,2],[4,2],[3,1]]};
const scenes={
 basic:{shape:'point',tiles:1,aim:{x:3,y:2},slimes:[[3,2],[1,2],[5,2]]},
 area:cross,
 emission:{shape:'fan',tiles:9,aim:{x:3,y:3},slimes:[[3,2],[2,2],[4,2]]},
 aura:{shape:'diamond',tiles:13,aim:pos,slimes:[[3,2],[1,4],[5,4]]},
 placement:{...cross,tiles:9}
};
const same=(a,b)=>a.x===b.x&&a.y===b.y;
function sample(seed,spell){
 // Rebuild at the actual acquisition level, before any uses, edits or equipment bonuses.
 const {core,form,level,shape,id}=spell,learning=api.learningCreate(seed);
 api.learningAdvance(learning,level);
 const {aim,slimes,tiles}=scenes[form];
 const p={hp:100,power:100,mp:100,level,learning,uses:{},spellUses:{}};
 const enemies=slimes.map(([x,y])=>({x,y,id:'slime',name:'スライム',max:500,hp:500,effects:{}}));
 const b={pos,aim,turn:0,hp:50,mp:100,hpSacrifice:0,deck:[id],phase:'magic',log:[],walls:[],fields:[],effects:{},enemies};
 const preview=target=>api.learningBattlePreview(p,b,id,target);
 const {s,c,cells}=preview(aim),rangeCells=board.filter(target=>preview(target).cells.length);
 assert.equal(s.core,core);
 assert.equal(cells.length,tiles);
 assert.ok(rangeCells.some(v=>same(v,aim)));
 const hits=enemies.filter(e=>cells.some(v=>same(e,v))).length;
 assert.equal(hits,form==='basic'?1:3);
 const phases=[],cast=api.learningPlayerCast(p,b,id,{save(){},random:()=>.5,awardKill(){assert.fail('slime KO')}});
 // Capture magicPrelude and learningResolveCast, including both gravity damage steps.
 // Stop before the enemy turn. The generator reuses its FX object during the cast.
 for(const ms of core==='gravity'?[300,300,890,650]:[300,300,890]){
  const step=cast.next();
  assert.equal(step.value,ms,core+'/'+form);
  assert.equal(b.fx.core,core);
  phases.push({ms,fx:structuredClone(b.fx),effects:structuredClone(b.effects),enemies:b.enemies.map(({x,y,hp,effects})=>({x,y,hp,effects:structuredClone(effects)})),fields:b.fields.map(({x,y})=>({x,y}))});
 }
 cast.return();
 assert.equal(phases[0].fx.phase,'charge');
 assert.equal(phases[1].fx.phase,'release');
 assert.deepEqual(phases[1].fx.cells,cells);
 assert.equal(phases[2].fx.contactMs,360);
 assert.deepEqual(phases[2].fx.auraOrigin,form==='aura'?pos:undefined);
 assert.ok(!phases[2].fx.followUp);
 assert.ok(!phases[0].fx.contactMs&&!phases[1].fx.contactMs);
 if(core==='gravity'){
  assert.equal(phases[3].fx.followUp,true);
  assert.equal(phases[3].fx.contactMs,undefined);
  assert.equal(phases[3].fx.auraOrigin,undefined);
 }
 for(const {fx} of phases.slice(2))assert.equal(fx.impacts.filter(v=>v.damage>0).length,hits);
 if(['magnet','blast'].includes(core)&&form!=='basic')assert.ok(enemies.some((e,i)=>!same(e,phases[0].enemies[i])));
 if(['light','life'].includes(core))assert.ok(phases.at(-1).fx.impacts.some(v=>v.heal>0));
 assert.equal(b.mp,100-c.mp);
 assert.equal(b.enemies.filter(e=>e.hp<500).length,hits);
 return {name:api.learnName(s,learning),shape,range:c.range,mp:c.mp,damage:c.damage,pos,aim,rangeCells,phases,seed,level};
}
// 'space' is reserved and cannot pass the combat cast guards.
const attributes=api.learningAttributes.filter(a=>a.id!=='space');
const examples=Object.fromEntries(attributes.map(a=>[a.id,Object.fromEntries(Object.keys(scenes)
 .filter(form=>api.learningAllowedForms(a,70).includes(form)).map(form=>[form,null]))]));
const needed=new Map(attributes.map(a=>[a.id,new Set(api.learningAllowedForms(a,70))]));
for(let seed=0;seed<2000&&needed.size;seed++){
 const state=api.learningCreate(seed);
 if(!needed.has(state.renewalPrimary)&&!needed.has(state.renewalSecondary))continue;
 api.learningAdvance(state,70);
 for(const s of state.spells){
  const forms=needed.get(s.core);
  if(!forms?.has(s.form))continue;
  const scene=scenes[s.form];
  if(s.shape!==scene.shape)continue;
  const c=api.learningPerformance(state,s);
  if(c.mp>100||c.tiles!==scene.tiles||c.range<pos.y-scene.aim.y)continue;
  examples[s.core][s.form]=sample(seed,s);
  forms.delete(s.form);
  if(!forms.size)needed.delete(s.core);
 }
}
assert.deepEqual([...needed.keys()],[]);
const count=Object.values(examples).reduce((n,forms)=>n+Object.keys(forms).length,0);
assert.equal(count,77);
assert.equal(api.learningImpactDuration({ward:true,contactMs:360}),1300);
assert.equal(api.learningImpactDuration({core:'@heal'}),650);
const js='// Generated by tests/cast-gallery.cjs. No game save dependencies.\nconst castExamples='+JSON.stringify(examples)+';\n';
const file='dist/ui/cast-examples.js';
if(process.argv.includes('--write'))fs.writeFileSync(file,js);else assert.ok(fs.readFileSync(file,'utf8')===js,'rebuild cast examples');
console.log('Combat gallery:',attributes.length,'attributes,',count,'casts');

// Exercise the shared battle renderer without any game state or save scripts.
const draw=Function(['data/learning-catalog','core/spell-icons','core/presentation','ui/impact-marks','ui/battle-fx'].map(load).join('\n')+
 '\nreturn {giftaleCellEffect,giftaleBattleTrajectory,giftaleTerrainGround,giftaleImpacts,spellFlights,giftaleImpactMark,giftaleImpactDefaults};')();
assert.deepEqual(Object.keys(draw.spellFlights).sort(),Object.keys(examples).sort());
assert.equal(Object.keys(draw.giftaleImpacts).length,8);
const choices={water:'a',ice:'a',plant:'a',lava:'b',dark:'c',poison:'a',gravity:'b',time:'a'};
assert.deepEqual(draw.giftaleImpactDefaults,choices);
const theatre=Function(['data/learning-catalog','core/spell-icons','core/presentation','ui/impact-marks','ui/cast-studies','ui/battle-fx'].map(load).join('\n')+
 '\nreturn {giftaleImpactMark,giftaleBattleTrajectory};')();
for(const [id,choice] of Object.entries(choices)){
 assert.deepEqual(draw.giftaleImpactMark(id),theatre.giftaleImpactMark(id,choice));
 assert.deepEqual(theatre.giftaleImpactMark(id),draw.giftaleImpactMark(id));
}
for(const [id,part] of [['ice','ice-main'],['lava','lava-pool'],['gravity','gravity-front']]){
 assert(draw.giftaleImpactMark(id).svg.includes(part));
 assert(!theatre.giftaleImpactMark(id,'prev').svg.includes(part));
}
assert.equal(draw.giftaleImpactMark('dark').name,'闇の棘');
assert.equal(draw.giftaleImpactMark('dark').motion,'thorn');
assert(draw.giftaleImpactMark('dark').svg.includes('night-spines'));
for(const example of Object.values(examples.dark)){
 const release=example.phases[1].fx;
 const alternatives=['a','c','d','e'].map(v=>theatre.giftaleBattleTrajectory(release,v));
 assert.equal(new Set(alternatives).size,4);
 assert.equal(draw.giftaleBattleTrajectory(release),alternatives[1]);
 assert(!alternatives.some(svg=>/flight-tail|release-orb|NaN|undefined/.test(svg)));
}
let frames=0;
for(const [core,group] of Object.entries(examples)){
 for(const [form,sample] of Object.entries(group)){
  for(const {fx} of sample.phases){
   const cellMarkup=v=>board.map(({x,y})=>draw.giftaleCellEffect(fx,x,y,v)).join('');
   const markup=cellMarkup('a');
   if(core==='dark'&&!fx.phase&&!fx.followUp)assert(cellMarkup().includes('night-spines'),form);
   if(choices[core])assert.equal(cellMarkup(),cellMarkup(choices[core]));
   const release=fx.phase==='release',ring=form==='aura'&&!fx.followUp&&!fx.phase;
   const wave=release&&(form==='aura'||form==='emission');
   const aimed=release&&!wave&&!(form==='basic'&&core==='fire');
   const hearth=ring||(wave&&form==='aura');
   const lit=aimed||fx.followUp?0:fx.cells.length-Number(hearth);
   assert.equal((markup.match(/class="gt-glyph /g)||[]).length,lit,core);
   assert.equal(markup.includes('spell-hearth'),hearth);
   const trajectory=draw.giftaleBattleTrajectory(fx);
   if(aimed)assert(trajectory.includes('flight-bolt')&&!markup.includes('wave-spread'));
   if(wave){
    assert(trajectory.includes(form==='emission'?'flight-nozzle':'flight-ripple'));
    const delays=Array.from(markup.matchAll(/--spread-at:(\d+)ms/g),m=>Number(m[1]));
    assert.equal(delays.length,lit);
    assert.equal(Math.min(...delays),25);
    assert.equal(Math.max(...delays),200);
   }
   const numbers=fx.impacts.filter(h=>h.damage>=0||h.heal>0||h.mana>0).length;
   assert.equal((markup.match(/class="damage-fx impact-number/g)||[]).length,numbers,core);
   assert.equal(Boolean(trajectory),release,core);
   const held=!fx.phase&&!fx.followUp;
   assert.equal(markup.includes('impact-held'),held);
   assert.equal((markup.match(/--contact:360ms/g)||[]).length,held?lit+numbers:0);
   if(fx.followUp)assert(!markup.includes('cell-fx')&&markup.includes('--contact:0ms'));
   if(draw.giftaleImpacts[core]&&lit){
    const b=cellMarkup('b'),icon=cellMarkup('icon');
    assert.notEqual(b,markup);
    assert(b.includes('impact-mark')&&markup.includes('impact-mark')&&!icon.includes('impact-mark'));
   }
   assert(!/NaN|undefined/.test(markup+trajectory));
   frames++;
  }
 }
}
assert.equal(frames,235);
assert.ok(board.every(({x,y})=>draw.giftaleTerrainGround(0,x,y)));
const enemy=draw.giftaleCellEffect({kind:'enemy',cells:[],impacts:[{x:2,y:2,damage:7}]},2,2);
assert(enemy.includes('damage-enemy')&&!enemy.includes('impact-number'));
const support=draw.giftaleCellEffect({kind:'magic',core:'@heal',cells:[pos],impacts:[{...pos,heal:32}]},pos.x,pos.y);
assert(support.includes('HP +32')&&!support.includes('impact-held'));
const ward=draw.giftaleCellEffect({kind:'magic',core:'water',ward:true,contactMs:360,cells:[pos],impacts:[{...pos,damage:0}]},pos.x,pos.y);
assert(ward.includes('0%')&&ward.includes('impact-number'));
console.log('Shared battle renderer:',frames,'phases');
