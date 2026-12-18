const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.join(__dirname,'..'),dist=fs.existsSync(path.join(root,'dist'))?path.join(root,'dist'):root;
const ctx=vm.createContext({console});vm.runInContext(fs.readFileSync(path.join(dist,'model.js'),'utf8')+'\n'+fs.readFileSync(path.join(dist,'design.js'),'utf8'),ctx);
const result=vm.runInContext(`
function verify(v,msg){if(!v)throw Error(msg)}
let count=0,runs=[],enchantHits=0,choices=new Set(),roles=new Set(),combos={};
for(const el of Object.keys(RD_ELEMENTS)){combos[el]={};for(let i=0;i<100;i++){
 const r=rdNew(i*703+1,'男',el);
 verify(Object.keys(RD_ELEMENTS).includes(r.el),'attribute');
 verify([r.hero.maxHp,r.hero.maxMp,r.hero.power,r.hero.defense].every(n=>n===100),'fixed stats');verify(!('talent' in r.hero)&&!('aptitude' in r.hero),'no numeric talents');
 verify(r.hero.spells.length===1,'initial magic');
 const p=rdPerf(r,r.hero.spells[0]);verify(p.damage>=25&&p.mp<=r.hero.maxMp*.28,'initial usefulness');
 verify(rdTrainingOptions(r).some(id=>RD_SPELLS[id].kind==='coat'),'enchant offer');verify(rdTrainingOptions(r).length===3,'3 training choices');verify(new Set(r.hero.potential).size===3,'distinct candidates');combos[el][r.hero.potential.slice(1).sort().join(',')]=r.seed;count++;
}verify(Object.keys(combos[el]).length===6,'all six potential combinations '+el)}
function actionScore(r,p,preview,pos){
 let total=0;
 if(p.kind==='weapon'||p.kind==='hit'){
   for(const e of preview.targets){const d=p.damage+(p.bonus||0);total+=Math.min(e.hp,d)+(e.hp<=d?22:0);if(p.effect==='root'&&!e.effects.root&&e.kind!=='ranged')total+=8;if(p.effect==='push'&&e.kind!=='ranged')total+=5;if(p.effect==='paralyze')total+=8}
   if(p.kind==='weapon'&&r.hero.coat)total+=20;
   total-=p.mp*.43;
 }else if(p.kind==='coat'){const e=preview.targets[0],d=p.baseDamage+p.damage;total=Math.min(e.hp,d)+(e.hp<=d?22:0)-p.mp*.43+(r.enemies.reduce((s,e)=>s+e.hp,0)>70?32:5)}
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
for(const el of Object.keys(RD_ELEMENTS))for(const weapon of Object.keys(RD_WEAPONS))for(const seed of Object.values(combos[el])){
 const r=rdNew(seed,'女',el);verify(rdChangeWeapon(r,weapon),'out of combat weapon switch');roles.add(r.ally.job);rdContinue(r);rdContinue(r);rdContinue(r);verify(!rdChangeWeapon(r,weapon==='sword'?'bow':'sword'),'no weapon switch in combat');
 let rounds=[],failed=false;
 for(let f=-1;f<3;f++){const result=playFloor(r);rounds.push(result.turns);if(r.phase==='defeat'||r.phase==='battle'){failed=true;break}
  if(r.phase==='training'){verify(r.training.every(id=>r.hero.potential.includes(id)),'restricted options');verify(r.training.length===3-f,'remaining choices');let id=(weapon==='sword'||f===1?r.training.find(id=>RD_SPELLS[id].kind==='coat'):r.training.find(id=>RD_SPELLS[id].kind!=='coat'))||r.training[0];choices.add(id);const unauthorized=Object.keys(RD_SPELLS).find(x=>RD_SPELLS[x].el===el&&!r.hero.potential.includes(x)&&!r.hero.spells.includes(x));verify(!rdLearn(r,unauthorized),'cannot learn unavailable');verify(rdLearn(r,id),'learn')}
  if(r.phase==='enhance'){const id=r.hero.spells.find(id=>RD_SPELLS[id].kind==='coat');verify(rdEnhance(r,id||r.hero.spells[0],id?'charges':'damage'),'enhance');if(id)verify(rdPerf(r,id).charges===4,'enhanced charges');break}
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
 if(s.kind==='coat'){verify(r.hero.coat?.hits===2,'coat charges after simultaneous attack '+id);verify(r.hero.mp===100-s.mp,'coat mp');verify(r.stats.enchantedHits===1&&r.stats.weaponDamage>0,'actual immediate attack');rdMove(r,r.hero.pos);let v=rdTiles().find(a=>rdPreview(r,'weapon',a).valid);if(v){verify(rdCast(r,'weapon',v),'enchanted weapon');verify(r.hero.coat?.hits===1,'consume charges')}}
}
// All four coats with both weapons: first hit, exact MP charge, next two normal attacks, no stacking.
let coatChecks=0;
for(const el of Object.keys(RD_ELEMENTS))for(const w of Object.keys(RD_WEAPONS)){
 const r=rdNew(42,'男',el);rdChangeWeapon(r,w);const id=r.hero.potential.find(id=>RD_SPELLS[id].kind==='coat');r.hero.spells.push(id);rdStartFloor(r,-1);r.hero.pos={x:2,y:4};
 const e=rdCreateEnemy('test','Test',10000,1,1,0,2,3);r.enemies=[e];let p=rdPerf(r,id);
 rdMove(r,r.hero.pos);verify(!rdPreview(r,id,r.hero.pos).valid,'must target enemy');verify(rdCast(r,id,e.pos),'simultaneous '+id);verify(r.stats.damage===RD_WEAPONS[w].damage+p.damage,'actual damage');verify(r.hero.coat.hits===2,'two remaining attacks');verify(r.hero.mp===100-p.mp,'paid once');
 for(let times=0;times<2;times++){rdMove(r,r.hero.pos);verify(!rdPreview(r,id,e.pos).valid,'no stacking');verify(rdCast(r,'weapon',e.pos),'follow-up attack');verify(r.hero.mp===100-p.mp,'no extra MP');}
 verify(!r.hero.coat,'expires after three hits');verify(r.stats.enchantedHits===3,'all three hits');coatChecks++;
}
// Deterministic resistance, discovery, timed resistance, and actual debuff results.
let resistanceChecks=0,strengthChecks=0;
{
 const r=rdNew(22,'男','plant');rdStartFloor(r,-1);r.hero.pos={x:2,y:5};
 const weak=rdCreateEnemy('weak','小型魔物',500,10,1,2,2,3),goblin=rdCreateEnemy('mid','洞窟ゴブリン',500,10,1,2,3,3),boss=rdCreateEnemy('boss','洞窟の守護者',500,28,1,2,4,3,'boss');
 r.enemies=[weak,goblin,boss];let p=rdPerf(r,'bind');
 verify(rdControlOutcome(weak,p).turns===2,'weak root two');verify(rdControlOutcome(goblin,p).turns===1,'goblin root one');verify(rdControlOutcome(boss,p).type==='slow'&&rdControlOutcome(boss,p).amount===1,'boss not immobilized');resistanceChecks+=3;
 verify(!rdKnownResistance(r,weak),'initial resistance hidden');rdApplyControl(r,weak,p,r.hero.pos);verify(rdKnownResistance(r,weak)&&r.effectReports[0].newlyKnown,'discovery');verify(r.effectReports[0].result==='移動不能 2ターン'&&weak.effects.root===2,'matching report');verify(rdResistance(weak)===60,'temporary resistance');verify(rdControlOutcome(weak,p).turns===1,'updated forecast');resistanceChecks+=5;
 for(let i=0;i<2;i++)rdTick(r);verify(!weak.effects.root&&rdResistance(weak)===60,'after lock resistance persists');for(let i=0;i<2;i++)rdTick(r);verify(rdResistance(weak)===30,'resistance expires');resistanceChecks+=2;
 verify(rdKnownResistance(r,rdCreateEnemy('other','小型魔物',20,1,1,2,0,0)),'knowledge retained by enemy type');resistanceChecks++;
 const p2=rdPerf(r,'paralyze');verify(rdControlOutcome(goblin,p2).type==='paralyze','paralyze weaker targets');let o=rdControlOutcome(boss,p2);verify(o.type==='weaken'&&o.amount===22,'boss percent weakness');rdApplyControl(r,boss,p2,r.hero.pos);verify(boss.effects.weaken===22,'actual percent debuff');r.hero.pos={x:4,y:4};const hp=r.hero.hp;rdEnemyTurn(r,boss);verify(hp-r.hero.hp===22,'actual damage reduced');rdTick(r);verify(!boss.effects.weaken,'weakness expires');resistanceChecks+=5;
 r.hero.pos={x:2,y:5};weak.pos={x:2,y:3};r.enemies=[weak];let wind=rdPerf(r,'blade');verify(rdControlOutcome(weak,wind).amount===2,'wind distance scales');rdApplyControl(r,weak,wind,r.hero.pos);verify(weak.pos.y===1&&r.effectReports.at(-1).result==='押し出し 2マス','actual push');r.walls=[{x:2,y:0,fixed:true}];rdApplyControl(r,weak,wind,r.hero.pos);verify(weak.pos.y===1&&r.effectReports.at(-1).result.includes('不可'),'wall blocks push');verify(rdControlOutcome(boss,wind).type==='slow','boss wind resisted');resistanceChecks+=4;
 const prison=rdPerf(r,'prison');verify(rdControlOutcome(boss,prison).type==='slow','prison not automatic boss root');r.hero.improved.prison={effect:1};verify(rdControlOutcome(boss,rdPerf(r,'prison')).type==='root','strength upgrade crosses boss threshold');resistanceChecks+=2;
}
// Every effect-strength upgrade changes strength without accidentally changing damage/MP.
for(const [id,s] of Object.entries(RD_SPELLS)){
 const r=rdNew(44,'男',s.el);r.hero.spells.push(id);r.phase='enhance';const before=rdPerf(r,id);
 if(!s.effectStrength){verify(!rdEnhance(r,id,'effect'),'pure damage no effect option '+id);continue}
 verify(rdEnhance(r,id,'effect'),'effect upgrade '+id);const after=rdPerf(r,id);
 verify(after.effectStrength>before.effectStrength&&after.damage===before.damage&&after.mp===before.mp,'effect independent '+id);strengthChecks++;
 if(s.kind==='heal')verify(after.amount>before.amount,'heal upgrade');
 if(s.effect==='windwalk')verify(rdBuffMagnitude(after)>rdBuffMagnitude(before),'move buff upgrade');
}
{
 const r=rdNew(44,'男','thunder');r.hero.spells.push('lightningbody');rdStartFloor(r,-1);r.enemies=[];r.enemies.push(rdCreateEnemy('e','遠い敵',1000,1,1,0,0,0));r.hero.improved.lightningbody={effect:1};
 rdMove(r,r.hero.pos);verify(rdCast(r,'lightningbody',r.hero.pos),'buff cast');verify(rdAttackFactor(r.hero)===1.6&&rdHeroMoves(r)===3,'boosted self buff application');
}
{
 const r=rdNew(44,'男','earth');r.hero.spells.push('rockarmor');rdStartFloor(r,-1);r.enemies=[];r.enemies.push(rdCreateEnemy('e','遠い敵',1000,1,1,0,0,0));r.hero.improved.rockarmor={effect:1};rdMove(r,r.hero.pos);verify(rdCast(r,'rockarmor',r.hero.pos),'guard cast');const hp=r.hero.hp;rdDamageParty(r,r.hero,50);verify(hp-r.hero.hp===20,'upgraded guard reduces 60 percent');
}
({generated:count,combos:Object.fromEntries(Object.entries(combos).map(([k,v])=>[k,Object.keys(v).length])),runs,completed:runs.filter(r=>r.phase==='clear').length,enchantHits,choices:[...choices],roles:[...roles],spellTests:spells.length,coatChecks,resistanceChecks,strengthChecks})
`,ctx,{timeout:120000});
console.log(JSON.stringify(result,null,2));assert.equal(result.completed,result.runs.length,'All automated runs should clear');assert(result.enchantHits>0);assert.equal(result.spellTests,24);console.log('PASS');
