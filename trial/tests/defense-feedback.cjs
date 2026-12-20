// Use actual combat resolution, including movement, target choice and multi-hit warnings.
const fs=require('node:fs'),assert=require('node:assert/strict');
const files=['data/definitions','core/endgame','data/learning-catalog','core/geometry','core/battle','core/learning-effects','core/enemy-ai'];
const {enemyActionFlow}=Function(files.map(f=>fs.readFileSync('dist/'+f+'.js','utf8')).join('\n')+`
 const styleDamage=()=>{},achievementMax=()=>{},achievementAdd=()=>{};
 return {enemyActionFlow};
`)();
const hero={hp:100,mp:100,defense:100};
const unit=(name,x=3,y=3)=>({name,x,y,hp:200,max:200,atk:30,range:1,pattern:0,turn:0,effects:{}});
const effect={q:1,n:2};
let b,e;
function setup(name='スライム'){
 e=unit(name);
 b={...hero,id:3,turn:1,log:[],pos:{x:3,y:4},enemies:[e],walls:[],fields:[],effects:{}};
}
function run(random=()=>.99){
 const labels=[];
 for(const ms of enemyActionFlow(hero,b,e,()=>{},random)){
  for(const v of b.fx.labels||[]){
   assert.equal(v.tone,'good');
   labels.push([v.x,v.y,v.text]);
  }
 }
 return labels;
}
setup();b.effects.guard=effect;b.effects.shield=effect;
assert.deepEqual(run(),[[3,4,'防御 7軽減'],[3,4,'障壁 15軽減']]);assert.equal(b.hp,92);
setup();b.effects.guard=effect;e.atk=1;
assert.deepEqual(run(),[]);assert.equal(b.hp,99);
for(const [key,title] of [['evade','回避'],['nullify','無効化'],['reflect','反射']]){
 setup();b.effects.guard=effect;b.effects[key]=effect;
 let rolls=0;
 assert.deepEqual(run(()=>{rolls++;return 0}),[[3,4,title]]);
 assert.equal(rolls,key==='reflect'?0:1);
 assert.equal(b.hp,100);
}
setup('星喰いの魔竜');b.actor=0;
b.party=[0,1,2].map(i=>({...hero,name:'味方'+i,character:hero,pos:{x:3+i,y:4},effects:{}}));
e.warning=b.party.map(m=>({...m.pos}));e.warningPower=1;e.effects.weak=effect;
b.party[1].effects.guard=effect;b.party[2].effects.reflect=effect;
assert.deepEqual(run(),[[4,4,'防御 6軽減'],[5,4,'反射'],[3,3,'攻撃低下']]);
assert.equal(b.fx.special,'drain');
assert.deepEqual(b.fx.impacts.map(h=>[h.damage,h.mpLost||0]),[[23,5],[17,5],[0,0]]);
setup();e.effects.blind=effect;e.effects.weak=effect;
assert.deepEqual(run(()=>0),[[3,3,'暗闇']]);assert.equal(b.hp,100);
setup();e.effects.freeze=effect;assert.deepEqual(run(),[[3,3,'凍結で停止']]);
setup();e.effects.root=effect;b.pos.y=6;assert.deepEqual(run(),[[3,3,'拘束']]);assert.equal(e.y,3);
setup();e.effects.root=effect;assert.deepEqual(run(),[]);assert.equal(b.hp,70);
setup('聖域の試練主');e.effects.block=effect;assert.deepEqual(run(),[]);
setup('聖域の試練主');e.effects.block=effect;e.hp=150;assert.deepEqual(run(),[[3,3,'回復阻害']]);assert.equal(e.hp,150);
setup('月光鳥');
const a=unit('狼',2),c=unit('狼',4);a.hp=20;c.hp=90;a.effects.block=effect;b.enemies.push(a,c);
assert.deepEqual(run(),[[2,3,'回復阻害']]);assert.equal(a.hp,20);assert.equal(c.hp,110);
setup('聖域の試練主');e.hp=150;e.effects.seal=effect;assert.deepEqual(run(),[[3,3,'再生封印']]);assert.equal(e.hp,150);
setup('星喰いの魔竜');e.effects.seal=effect;assert.deepEqual(run(),[[3,3,'吸収封印']]);assert.equal(b.mp,100);
setup('魔導兵');e.effects.seal=effect;e.pattern=1;
assert.deepEqual(run(()=>assert.fail('blocked skill consumed RNG')),[[3,3,'溜め封印']]);
assert.equal(b.hp,70);
for(const hp of [45,30]){
 setup();b.pos.y=6;b.walls=[[3,2],[2,3],[4,3]];
 b.fields=[{kind:'wall',x:3,y:4,hp,n:2}];
 assert.deepEqual(run(),[[3,4,hp>30?'壁で防御':'壁破壊']]);
 assert.equal(b.fields.length,+(hp>30));
}
console.log('PASS: defense labels, connected hits, blocked movement and prevented healing');
