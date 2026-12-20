// Blast and magnet move every hit relative to the caster, including the aimed tile.
const assert=require('node:assert/strict'),fs=require('node:fs');
const read=file=>fs.readFileSync('dist/'+file+'.js','utf8');
const api=Function(['data/learning-catalog','core/learning','core/learning-performance',
 'core/learning-tuning','core/renewal','core/geometry','core/battle','core/effects',
 'core/learning-effects','core/learning-battle','ui/awake-demo'].map(read).join('\n')+`
 const styleCast=()=>{},achievementAdd=()=>{},achievementMax=()=>{},endgameDamageFactor=()=>1,endgameResistance=()=>null;
 const learnName=s=>s.core,learnEffectNames={},document={createElement:()=>({})},avatarSVG=()=>'',monsterArt=()=>'',giftaleFxSvg=()=>'';
 return {learningInitCharacter,learningResolveCast,learningBattlePreview,learningApplyEffect,
   giftaleAwakeDemo,battleBlocked,battleOccupied};
`)();
const actor={x:3,y:4};
const enemy=(x,y)=>({x,y,id:'slime',name:'スライム',hp:900,max:900,effects:{}});
// Real second awakenings and their rehearsals, including their rolled distances.
for(const [seed,core,sign] of [[2,'magnet',1],[12,'blast',-1]]){
 const p={level:2,power:100,mp:100,hp:100,avatarAppearance:{}};
 api.learningInitCharacter(p,seed);
 const s=p.learning.spells.find(v=>v.core===core);
 assert.equal(s.shape,'point');
 const e=enemy(3,2),b={turn:0,phase:'magic',pos:actor,aim:{x:3,y:2},enemies:[e],
  hp:100,mp:100,deck:[s.id],effects:{},walls:[],fields:[],log:[]};
 const {c}=api.learningBattlePreview(p,b,s.id);
 assert(api.learningResolveCast(p,b,s.id,{}).next().value);
 assert(e.hp<900);
 assert.equal(e.y,2+sign*Math.min(sign===1?1:2,c.special.distance));
 let html;
 api.giftaleAwakeDemo({replaceChildren:node=>{html=node.innerHTML}},p,s);
 const delta=Number(html.match(/--dy:(-?\d+)%/)[1]);
 assert.equal(Math.sign(delta),sign);
}
function shift(core,positions,{aim=[3,2],walls=[],fields=[],party=[],distance=1}={}){
 const b={pos:actor,aim:{x:aim[0],y:aim[1]},actor:0,party,walls,fields,
  enemies:positions.map(([x,y])=>enemy(x,y))};
 const effect=['blast','@push'].includes(core)?'push':'pull';
 api.learningApplyEffect({},b,{core,form:'area'},{effect,special:{distance}},b.enemies,b.enemies,
  {blocked:(x,y)=>api.battleBlocked(b,x,y),occupied:(x,y)=>api.battleOccupied(b,x,y)});
 return b.enemies.map(v=>[v.x,v.y]);
}
for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0],[1,1],[-1,-1],[-1,1],[1,-1]]){
 const at=n=>[actor.x+dx*n,actor.y+dy*n];
 assert.deepEqual(shift('blast',[at(1)],{aim:at(1)}),[at(2)]);
 assert.deepEqual(shift('magnet',[at(2)],{aim:at(2)}),[at(1)]);
}
// The aimed tile and an off-center tile each have their own direction.
assert.deepEqual(shift('blast',[[3,2],[4,2]]),[[3,1],[5,1]]);
assert.deepEqual(shift('magnet',[[4,2],[3,2]]),[[3,3],[3,2]]);
assert.deepEqual(shift('blast',[[3,2],[3,1]]),[[3,1],[3,0]]);
assert.deepEqual(shift('magnet',[[3,1],[3,2]]),[[3,2],[3,3]]);
// The caster, allies, terrain, walls and boundaries stop further travel.
assert.deepEqual(shift('magnet',[[3,3]]),[[3,3]]);
assert.deepEqual(shift('magnet',[[3,1]],{distance:3,party:[{}, {pos:{x:3,y:3},hp:1}]}),[[3,2]]);
assert.deepEqual(shift('blast',[[3,2]],{walls:[[3,1]]}),[[3,2]]);
assert.deepEqual(shift('blast',[[3,2]],{fields:[{kind:'wall',x:3,y:1}]}),[[3,2]]);
assert.deepEqual(shift('blast',[[3,1]],{distance:3}),[[3,0]]);
// Standalone arts keep their original area center.
assert.deepEqual(shift('@push',[[4,2]]),[[5,2]]);
assert.deepEqual(shift('@pull',[[4,2]]),[[3,2]]);
console.log('PASS: elemental shifts, live casts, demo direction, collisions and separate arts');
