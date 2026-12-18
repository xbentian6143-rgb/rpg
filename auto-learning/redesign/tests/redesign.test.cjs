const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const dir=fs.existsSync(path.join(__dirname,'../dist/model.js'))?path.join(__dirname,'../dist'):path.join(__dirname,'..');
const context=vm.createContext({console,Math});
vm.runInContext(fs.readFileSync(path.join(dir,'model.js'),'utf8')+'\n'+fs.readFileSync(path.join(dir,'design.js'),'utf8'),context);
const result=vm.runInContext(`
(()=>{
 let total=0,pairs=0,wins=0,losses=0,stalls=0,learned=0,options=0,maxRounds=0;
 function assert(v,msg){if(!v)throw Error(msg)}
 for(let seed=1;seed<=100;seed++){
  let a=rdCreate(seed); total++;
  assert(baseStatKeys.reduce((s,k)=>s+a[k],0)===400,'stat total');
  let sp=rdSpells(a)[0],p=rdPerf(a,sp);
  assert(a.learning.spells.length===1,'one magic');
  assert(p.mp<=Math.floor(a.mp*.4),'affordable initial spell');
  assert(p.damage>=rdBasicDamage(a),'minimum damage');
  assert(rdReach(sp,p)>=2,'initial reach');
  assert(JSON.stringify(rdCreate(seed))===JSON.stringify(a),'deterministic seed');
 }
 for(let seed=1;seed<=24;seed++){
  let r=rdNew(seed);pairs++;
  assert(r.party[0].character.learning.spells[0].core!==r.party[1].character.learning.spells[0].core,'distinct elements');
  assert(Math.max(...r.party.map(m=>rdSummary(m.character).c.damage))>=60,'one capable attacker');
  rdContinue(r);
  let step=0;
  while(!['clear','defeat'].includes(r.phase)&&step++<250){
   if(r.phase==='stairs'){rdContinue(r);continue;}
   if(r.phase==='workshop'){
    let ch=r.party[0].character,id=rdSpells(ch)[0].id,changes=rdTuneOptions(ch,id);
    if(changes.length){options++;rdTune(r,id,changes.find(o=>o.goal==='efficiency')?.patch||changes[0].patch);}
    else rdContinue(r);
    continue;
   }
   let m=r.party[r.active],ch=m.character;
   let cand=[],targets=r.enemies.filter(e=>e.hp>0);
   let positions=rdMoveRange(r,m.pos,2,m);
   for(let pos of positions)for(let id of [...rdSpells(ch).map(s=>s.id),'basic'])for(let aim of rdTiles()){
    let p=rdPreview(r,m,id,aim,pos);if(!p.cells.length||p.c.mp>m.mp)continue;
    const hits=targets.filter(e=>p.cells.some(v=>rdSame(v,e))),damage=hits.reduce((sum,e)=>sum+Math.min(e.hp,p.c.damage*rdRes(r,e,p.s?.core))+ (p.c.damage*rdRes(r,e,p.s?.core)>=e.hp?15:0),0);
    let utility=damage-p.c.mp*.20;
    if(['heal','life'].includes(p.c.effect))utility+=Math.min(ch.hp-m.hp,30*p.c.strength)*.7;
    if(p.c.effect==='root')utility+=hits.length*5;
    if(p.c.effect==='resonance')utility+=hits.length*7;
    if(r.enemies.flatMap(x=>x.warning||[]).some(v=>rdSame(v,pos)))utility-=60;
    cand.push({pos,id,aim,utility});
   }
   cand.sort((a,b)=>b.utility-a.utility);
   if(cand.length){let x=cand[0];assert(rdMove(r,x.pos),'move');assert(rdCast(r,x.id,x.aim),'cast');}
   else if(m.mpRests<3&&m.mp<ch.mp*.55){rdRecover(r,'mp');}
   else {
    let near=p=>Math.min(...targets.map(e=>rdDist(p,e)));
    positions.sort((a,b)=>near(a)-near(b)||b.steps-a.steps);
    if(positions.length&&positions[0].steps>0){rdMove(r,positions[0]);rdEndAction(r);}
    else rdRecover(r,'wait');
   }
   maxRounds=Math.max(maxRounds,r.round);
  }
  if(r.phase==='clear'){wins++;assert(r.party.every(m=>m.character.learning.spells.length===2),'different second spell');assert(r.party.every(m=>m.character.level===2),'level two');learned++;}
  else if(r.phase==='defeat')losses++;else stalls++;
 }
 return {initialSeeds:total,pairs,cleared:wins,defeated:losses,stalled:stalls,learned,workshopOptions:options,maxRounds};
})()
`,context,{timeout:120000});
console.log(result);assert.equal(result.initialSeeds,100);assert.equal(result.pairs,24);assert.equal(result.stalled,0);assert.ok(result.cleared>=20);
