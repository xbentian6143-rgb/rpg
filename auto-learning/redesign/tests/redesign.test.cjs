const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.join(__dirname,'..'),dist=fs.existsSync(path.join(root,'dist'))?path.join(root,'dist'):root;
const ctx=vm.createContext({console});vm.runInContext(fs.readFileSync(path.join(dist,'model.js'),'utf8')+'\n'+fs.readFileSync(path.join(dist,'design.js'),'utf8'),ctx);
const result=vm.runInContext(`
function verify(v,msg){if(!v)throw Error(msg)}
let count=0,runs=[],enchantHits=0,choices=new Set(),roles=new Set();
for(let i=0;i<100;i++){
 const r=rdNew(i*703+'1'|0,'男');
 verify(Object.keys(RD_ELEMENTS).includes(r.el),'attribute');
 verify(r.hero.maxHp+r.hero.maxMp+r.hero.power+r.hero.defense===400,'stats');
 verify(r.hero.spells.length===1,'initial magic');
 const p=rdPerf(r,r.hero.spells[0]);verify(p.damage>=25&&p.mp<=r.hero.maxMp*.28,'initial usefulness');
 verify(rdTrainingOptions(r).some(id=>RD_SPELLS[id].kind==='coat'),'enchant offer');verify(rdTrainingOptions(r).length===3,'3 training choices');count++;
}
function actionScore(r,p,preview,pos){
 let total=0;
 if(p.kind==='weapon'||p.kind==='hit'){
   for(const e of preview.targets){const d=p.damage+(p.bonus||0);total+=Math.min(e.hp,d)+(e.hp<=d?22:0);if(p.effect==='root'&&!e.effects.root&&e.kind!=='ranged')total+=8;if(p.effect==='push'&&e.kind!=='ranged')total+=5;if(p.effect==='paralyze')total+=8}
   if(p.kind==='weapon'&&r.hero.coat)total+=20;
   total-=p.mp*.43;
 }else if(p.kind==='coat'){total=r.hero.coat? -100: (r.enemies.reduce((s,e)=>s+e.hp,0)>75?77:12)}
 else if(p.kind==='heal'){total=preview.allies.reduce((s,u)=>s+Math.min(u.maxHp-u.hp,p.amount*1.7),0)*1.2-p.mp*.2}
 else if(p.kind==='buff'){total=r.hero.effects[p.effect]?-20:25}
 else if(p.kind==='wall'){total=3}
 const alive=r.enemies.filter(e=>e.hp>0),near=Math.min(...alive.map(e=>rdDist(e.pos,pos)));
 total-=rdWarningAt(r,pos)?100:0;
 total+=r.hero.weapon==='bow'?Math.min(near,4)*2:-Math.max(0,near-2)*2;
 return total
}
function playFloor(r){
 let turns=0;
 while(r.phase==='battle'&&turns++<80){
  let plans=[],h=r.hero;
  for(const pos of rdMoves(r,h,rdHeroMoves(r))){const old=h.pos;h.pos=pos;
   for(const id of ['weapon',...h.spells]){const p=rdPerf(r,id);if(p.mp>h.mp)continue;
    for(const aim of rdTiles()){const v=rdPreview(r,id,aim);if(!v.valid)continue;plans.push({pos:{x:pos.x,y:pos.y},id,aim,score:actionScore(r,p,v,pos)})}}
   h.pos=old
  }
  plans.sort((a,b)=>b.score-a.score);
  const plan=plans[0];
  if(plan&&plan.score>2){verify(rdMove(r,plan.pos),'move selected');verify(rdCast(r,plan.id,plan.aim),'cast selected')}
  else{
   const es=r.enemies.filter(e=>e.hp>0),ps=rdMoves(r,h,rdHeroMoves(r));
   ps.sort((a,b)=>(rdWarningAt(r,a)?100:0)+Math.min(...es.map(e=>rdDist(a,e.pos)))-(rdWarningAt(r,b)?100:0)-Math.min(...es.map(e=>rdDist(b,e.pos))));rdMove(r,ps[0]);if(h.mp<h.maxMp-15)rdRecover(r);else rdWait(r)
  }
 }
 return {turns,phase:r.phase}
}
for(const el of Object.keys(RD_ELEMENTS))for(const weapon of Object.keys(RD_WEAPONS))for(let seed=0;seed<3;seed++){
 const r=rdNew(1003+seed*127,'女',el);r.hero.weapon=weapon;roles.add(r.ally.job);rdContinue(r);rdContinue(r);rdContinue(r);
 let rounds=[],failed=false;
 for(let f=-1;f<3;f++){const result=playFloor(r);rounds.push(result.turns);if(r.phase==='defeat'||r.phase==='battle'){failed=true;break}
  if(r.phase==='training'){let id=r.training.find(id=>RD_SPELLS[id].kind==='coat')||r.training.find(id=>RD_SPELLS[id].kind==='hit')||r.training[0];choices.add(id);verify(rdLearn(r,id),'learn')}
  if(r.phase==='enhance'){verify(rdEnhance(r,r.hero.spells[0],'damage'),'enhance');break}
  if(r.phase==='join'||r.phase==='stairs')rdContinue(r);
 }
 runs.push({el,weapon,seed,phase:r.phase,hp:r.hero.hp,rounds,ench:r.stats.enchantedHits});if(!failed){verify(r.phase==='clear','completion');verify(r.hero.spells.length===3,'three spells');verify(r.enhanced,'enhanced');enchantHits+=r.stats.enchantedHits}
}
// Validate all individual training spells, visualization, and effects on a deterministic board.
const spells=[];
for(const [id,s] of Object.entries(RD_SPELLS)){
 const r=rdNew(227,'男',s.el);r.hero.spells.push(id);rdStartFloor(r,0);r.hero.pos={x:3,y:4};r.hero.mp=100;r.hero.maxMp=100;r.ally.pos={x:4,y:4};r.hero.hp=50;r.ally.hp=40;
 r.enemies.forEach((e,i)=>{e.pos=[{x:3,y:3},{x:4,y:3},{x:3,y:2}][i];e.hp=100;e.maxHp=100});
 rdMove(r,r.hero.pos);const aim=rdTiles().find(v=>rdPreview(r,id,v).valid);verify(aim,'valid target '+id);verify(rdCast(r,id,aim),'cast '+id);spells.push(id);
 if(s.kind==='coat'){verify(r.hero.coat?.hits===3,'coat charges '+id);verify(r.hero.mp<100,'coat mp');rdMove(r,r.hero.pos);let v=rdTiles().find(a=>rdPreview(r,'weapon',a).valid);if(v){verify(rdCast(r,'weapon',v),'enchanted weapon');verify(r.hero.coat?.hits===2,'consume charges')}}
}
({generated:count,runs,completed:runs.filter(r=>r.phase==='clear').length,enchantHits,choices:[...choices],roles:[...roles],spellTests:spells.length})
`,ctx,{timeout:120000});
console.log(JSON.stringify(result,null,2));assert.equal(result.completed,result.runs.length,'All automated runs should clear');assert(result.enchantHits>0);assert.equal(result.spellTests,24);console.log('PASS');
