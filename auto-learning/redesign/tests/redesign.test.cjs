const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.join(__dirname,'..'),dist=fs.existsSync(path.join(root,'dist'))?path.join(root,'dist'):root;
const ctx=vm.createContext({console});vm.runInContext(fs.readFileSync(path.join(dist,'model.js'),'utf8')+'\n'+fs.readFileSync(path.join(dist,'design.js'),'utf8'),ctx);
const result=vm.runInContext(`
function verify(v,msg){if(!v)throw Error(msg)}
const combos={};let generated=0,checked=0,spellTests=0,coatChecks=0;
for(const el of Object.keys(RD_ELEMENTS)){combos[el]={};for(let i=0;i<100;i++){const r=rdNew(i*703+1,'男',el);verify(r.hero.spells.length===1,'one initial');verify(!RD_SPELLS[r.hero.spells[0]].damage,'no direct damage');verify(r.hero.potential.length===3&&r.hero.potential.includes(el+'coat'),'training pool');verify(r.ally.personality,'personality');combos[el][r.hero.potential.slice(1).sort().join(',')]=r.seed;generated++}verify(Object.keys(combos[el]).length===3,'three combinations')}
function scoreAction(r,p,preview,pos,aim){
 let total=0;
 if(p.kind==='weapon'||p.kind==='coat'){
  const d=p.kind==='coat'?p.baseDamage+p.damage:p.damage+(p.bonus||0),e=preview.targets[0];
  total=Math.min(e.hp,d)+(e.hp<=d?20:0)+(p.kind==='coat'?18:0)-p.mp*.28;
 }else if(p.kind==='hit'){total=preview.targets.reduce((n,e)=>n+(e.effects.root||e.effects.paralyze?0:rdControlOutcome(e,p)?.type==='root'?21:rdControlOutcome(e,p)?.type==='paralyze'?25:14),0)-p.mp*.24;}
 else if(p.kind==='heal'){total=preview.allies.reduce((n,u)=>n+Math.min(u.maxHp-u.hp,p.amount*1.7),0)*1.1-p.mp*.2}
 else if(p.kind==='buff'){total=preview.allies.reduce((n,u)=>n+(u.effects[p.effect]||u.boons?.[p.effect]?0:p.effect==='chargeAttack'?(u.id==='ally'?36:26):p.effect==='chargeGuard'?(u.id==='ally'?29:23):22),0)-p.mp*.2}
 else if(p.kind==='wall'){total=3}
 const alive=r.enemies.filter(e=>e.hp>0),near=alive.length?Math.min(...alive.map(e=>rdDist(e.pos,pos))):0;
 total-=rdWarningAt(r,pos)?90:0;
 total+=r.hero.weapon==='bow'?Math.min(near,4)*1.5:-Math.max(0,near-2)*2;
 if(r.floor===1&&r.quest==='rescue'&&!r.rescued){total+=rdDist(r.hero.pos,r.captive)<=1?32:-3*rdDist(pos,r.captive)}
 return total
}
function play(r){
 let turns=0;
 while(r.phase==='battle'&&turns++<35){
  const h=r.hero,ps=rdMoves(r,h,rdHeroMoves(r));let best=null;
  if(!r.enemies.some(e=>e.hp>0)&&r.quest==='rescue'&&!r.rescued){ps.sort((a,b)=>rdDist(a,r.captive)-rdDist(b,r.captive));verify(rdMove(r,ps[0]),'rescue move');continue;}

  for(const pos of ps){const old=h.pos;h.pos=pos;
   for(const id of ['weapon',...h.spells]){const p=rdPerf(r,id);if(p.mp>h.mp)continue;
    for(const aim of rdTiles()){const v=rdPreview(r,id,aim);if(!v.valid)continue;const score=scoreAction(r,p,v,pos,aim);if(!best||score>best.score)best={pos:{x:pos.x,y:pos.y},id,aim,score}}}
   h.pos=old
  }
  if(best&&best.score>2){verify(rdMove(r,best.pos),'move');verify(rdCast(r,best.id,best.aim),'cast')}
  else {const es=r.enemies.filter(e=>e.hp>0),dist=p=>r.floor===1&&r.quest==='rescue'&&!r.rescued?rdDist(p,r.captive):es.length?Math.min(...es.map(e=>rdDist(p,e.pos))):0;ps.sort((a,b)=>(rdWarningAt(r,a)?100:0)+dist(a)-(rdWarningAt(r,b)?100:0)-dist(b));rdMove(r,ps[0]);if(h.mp<h.maxMp-20)rdRecover(r);else rdWait(r)}
 }
 return turns
}
let runs=[];
for(const el of Object.keys(RD_ELEMENTS))for(const w of Object.keys(RD_WEAPONS))for(const q of Object.keys(RD_QUESTS))for(const seed of Object.values(combos[el])){
 const r=rdNew(seed,'女',el);rdChangeWeapon(r,w);rdContinue(r);verify(r.phase==='battle'&&rdParty(r).length===2,'rescue ally');verify(!rdChangeWeapon(r,w),'no in battle weapon change');
 // Use initial signature magic in the first turn if legal, targeting ally for buffs.
 const init=r.hero.spells[0];let chosen=null;
 for(const pos of rdMoves(r,r.hero,rdHeroMoves(r))){for(const aim of rdTiles()){const v=rdPreview(r,init,aim,pos);if(v.valid&&(v.p.kind!=='buff'||v.allies.includes(r.ally))){chosen={pos,aim};break}}if(chosen)break}
 verify(chosen,'first magic target');rdMove(r,chosen.pos);rdCast(r,init,chosen.aim);verify(r.stats.spells===1,'initial cast');
 const rounds=[1+play(r)];if(r.phase==='join'){rdContinue(r);verify(r.phase==='rival','rival');rdContinue(r);verify(r.phase==='training','training');const id=w==='sword'?el+'coat':r.training.find(id=>id!==el+'coat');verify(rdLearn(r,id),'learn');verify(rdChooseQuest(r,q),'quest');rounds.push(play(r));if(r.phase==='bossReady'){rdContinue(r);rounds.push(play(r))}}
 if(r.phase==='result'){verify(r.result.title&&r.result.story&&r.result.spellNames.length===2,'complete result');verify(r.quest!=='rescue'||r.rescued,'actual rescue condition');verify(r.result.stats.turns===r.stats.turns,'actual result statistics');verify(r.stats.damage===r.stats.weaponDamage,'all hero damage from weapons');const old=r.result;rdContinue(r);verify(r.firstResult===old&&r.phase==='enhance','preserve result');const id=r.hero.spells[0];verify(rdEnhance(r,id,'effect'),'effect upgrade');verify(r.phase==='continuation','continued character');checked++}
 runs.push({el,w,q,phase:r.phase,rounds,hero:r.hero.hp,ally:r.ally.hp,damage:r.stats.weaponDamage,spells:r.stats.spells})
}
for(const [id,s] of Object.entries(RD_SPELLS)){
 const r=rdNew(42,'男',s.el);if(!r.hero.spells.includes(id))r.hero.spells.push(id);rdStartFloor(r,0);r.hero.pos={x:3,y:4};r.ally.pos={x:4,y:4};r.hero.hp=50;r.ally.hp=45;
 r.enemies.forEach((e,i)=>{e.pos=[{x:3,y:3},{x:4,y:3}][i];e.hp=e.maxHp=500;e.damage=1;e.move=0});
 rdMove(r,r.hero.pos);const aim=rdTiles().find(v=>rdPreview(r,id,v).valid);verify(aim,'valid target '+id);verify(rdCast(r,id,aim),'cast '+id);
 verify(r.stats.damage===r.stats.weaponDamage,'no direct magical damage '+id);if(s.kind==='coat'){verify(r.hero.coat?.hits===2,'coat simultaneous '+id);verify(r.stats.enchantedHits===1&&r.stats.weaponDamage>0,'coat weapon hit');coatChecks++}
 spellTests++;
}
const r=rdNew(42,'男','plant');rdStartFloor(r,0);const weak=rdCreateEnemy('weak','小型魔物',500,10,1,2,2,3),boss=rdCreateEnemy('boss','洞窟の守護者',500,28,1,2,4,3,'boss');const a=rdPerf(r,'bind');verify(rdControlOutcome(weak,a).turns===2,'weak bind');verify(rdControlOutcome(boss,a).type==='slow','boss resists');rdApplyControl(r,weak,a,r.hero.pos);verify(rdKnownResistance(r,weak)&&rdResistance(weak)===60,'discover and temporary resistance');
const t=rdNew(3,'男','thunder');rdStartFloor(t,0);t.ally.boons.chargeAttack={strength:50,hits:2};verify(rdAttackFactor(t.ally)===1.5,'ally boost');rdUseBoon(t.ally,'chargeAttack');rdUseBoon(t.ally,'chargeAttack');verify(rdAttackFactor(t.ally)===1,'two attacks');
const z=rdNew(6,'男','earth');rdStartFloor(z,0);z.hero.boons.chargeGuard={strength:50,hits:2};const hp=z.hero.hp;rdDamageParty(z,z.hero,20);verify(hp-z.hero.hp===10&&z.stats.magicBlocked===10,'guard');rdDamageParty(z,z.hero,20);verify(!z.hero.boons.chargeGuard,'two guards');
({generated,checked,spellTests,coatChecks,runs})
`,ctx,{timeout:120000});
console.log(JSON.stringify(result,null,2));assert.equal(result.checked,result.runs.length,'All tested routes finish');assert.equal(result.spellTests,20);console.log('PASS');
