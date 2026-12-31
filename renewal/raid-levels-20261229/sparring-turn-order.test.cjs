const assert=require('node:assert/strict'),E=require('./sparring/engine.js');
const attack={id:'strike',name:'Strike',core:'fire',face:'',attack:true,effect:'',form:'basic',shape:'point',stage:0,range:7,damage:100,mp:2,special:{}};
const time={id:'time',name:'Time',core:'time',attack:false,effect:'time',form:'area',shape:'square',stage:1,range:6,damage:0,mp:1,special:{chance:1}};
const squad=prefix=>({chars:Array.from({length:3},(_,i)=>({name:prefix+i,hp:1000,mp:100,defense:80,power:100,spells:[{...attack}]}))});
function start(first){const b=E.start(squad('Self'),squad('Rival'),{random:()=>first===1?.9:.1});b.walls=[];return b}
function expectedSlot(b){const o=E.turnOrder(b);assert.equal(o.filter(x=>x.state==='current').length,1);const a=o.find(x=>x.state==='current');assert.equal(a.team,b.turn);if(a.team)assert.equal(a.id,E.enemyReady(b)[0].id);else assert.equal(a.name,'自分');assert.equal(o.filter(x=>x.state==='done').length,b.turnHistory.length);return a}
function act(b){const a=expectedSlot(b),u=a.team?E.enemyReady(b)[0]:E.ready(b,0).at(-1);assert(E.eligible(b,u));assert(E.pass(b,u.id,u.pos));return u.id}
for(const first of [0,1]){
 const b=start(first);let turn=1,last=null;
 for(let n=0;n<120;n++){
  const a=expectedSlot(b);assert.notEqual(a.team,last,'no consecutive sides while all six alive');last=a.team;
  const r=b.round,history=b.turnHistory.length,actor=act(b);assert.equal(b.actions,n+1);
  if(history===5){assert.equal(b.round,r+1);assert.equal(b.turnHistory.length,0);assert.equal(b.turn,first);turn++}
  else{assert.equal(b.round,r);assert.equal(b.turnHistory.at(-1).id,actor)}
  const expected=Array.from({length:6},(_,i)=>(first+i)%2);
  assert.deepEqual(E.turnOrder(b).map(x=>x.team),expected);
  assert.deepEqual(E.turnOrder(b).filter(x=>x.team===1).map(x=>x.name),['Rival0','Rival1','Rival2']);
 }
 assert.equal(turn,21);
}
// Strongest or nearest other rival cannot jump the fixed queue. All action
// entry points reject that unit, and AI always chooses the scheduled rival.
{
 const b=start(1),a=b.units.find(u=>u.id==='1-0'),z=b.units.find(u=>u.id==='1-1');z.spells[0].damage=999999;z.mana=5;
 assert.equal(E.pass(b,z.id,z.pos),false);assert.equal(E.natural(b,z.id,'mana'),false);assert.equal(E.cast(b,z.id,z.pos,0,b.units[0].pos),false);
 assert.equal(E.planAI(b).id,a.id);assert(E.ai(b));assert.equal(b.turn,0);act(b);assert.equal(E.planAI(b).id,z.id);
}
// Every live count combination, either starting side, multiple turn boundaries.
// No repeat action while the other side still has an eligible member.
for(let own=1;own<=3;own++)for(let rival=1;rival<=3;rival++)for(const first of [0,1]){
 const b=start(first);
 for(const u of b.units)if(+u.id.split('-')[1]>=(u.team?rival:own))u.health=0;
 for(let r=1;r<=6;r++){
  const seen=new Set(),rs=[];
  const length=own+rival;
  for(let i=0;i<length;i++){
   const current=b.turn,otherReady=E.ready(b,1-current).length,id=act(b);assert(!seen.has(id));seen.add(id);if(current)rs.push(id);
   if(i<length-1&&otherReady)assert.equal(b.turn,1-current);
   if(i===length-1)assert.equal(b.turn,1-current,'boundary alternates');
  }
  assert.equal(b.round,r+1);assert.deepEqual(rs,Array.from({length:rival},(_,i)=>'1-'+i));
 }
}
// Actual spell KO before the opposing unit can act: skip it, do not lose the turn.
{
 const b=start(0),u=b.units.find(u=>u.id==='0-0'),victim=b.units.find(u=>u.id==='1-0');u.spells[0]={...attack,damage:1000000};victim.health=1;
 assert(E.cast(b,u.id,u.pos,0,victim.pos));assert.equal(victim.health,0);assert.equal(b.turn,1);assert.equal(expectedSlot(b).id,'1-1');
 assert(!E.turnOrder(b).some(x=>x.id==='1-0'));assert.equal(b.round,1);
 let turns=0;while(b.round===1&&!b.result){act(b);turns++}assert.equal(turns,4);
}
// Waiting, mana generation, magical action share the same consumption path.
{
 const b=start(0),u=E.ready(b,0)[0];u.health=800;assert(E.natural(b,u.id,'rest'));assert.equal(b.turn,1);assert.equal(b.actions,1);
 const e=E.enemyReady(b)[0];e.mana=1;assert(E.natural(b,e.id,'mana'));assert.equal(b.turn,0);assert.equal(b.actions,2);
 const z=E.ready(b,0)[0];assert(E.cast(b,z.id,z.pos,0,e.pos));assert.equal(b.turn,1);assert.equal(b.actions,3);
}
// Time reactivation remains a real exception, and is included in the projected
// schedule. Enemy ordinary actions still follow the fixed roster order.
{
 const b=start(0),u=b.units[0],z=b.units[1];u.pos={x:1,y:5};z.pos={x:2,y:5};z.spells=[time];
 assert(E.pass(b,u.id,u.pos));act(b);
 assert(E.cast(b,z.id,z.pos,0,u.pos));assert.equal(u.acted,false);assert.equal(u.extra,true);
 assert.equal(E.turnOrder(b).filter(x=>x.team===0).length,4);assert.equal(b.turn,1);
 act(b);assert(E.pass(b,u.id,u.pos));assert.equal(u.acted,true);assert.equal(b.turnHistory.at(-1).extra,true);
}
// A poison KO during the acting unit's finish cannot be reversed by a later
// regeneration tick. Next opponent is the correct fixed rival.
{
 const b=start(0),u=b.units[0];u.health=1;u.fx={poison:{rate:.1,n:2},regen:{amount:100,n:2}};
 assert(E.pass(b,u.id,u.pos));assert.equal(u.health,0);assert.equal(expectedSlot(b).id,'1-0');
}
// Ending a match doesn't schedule further actions, even if both sides had slots.
{
 const b=start(0),u=b.units[0];for(const v of b.units.filter(u=>u.team===1))v.health=0;
 assert(E.pass(b,u.id,u.pos));assert.equal(b.result,'win');assert(E.turnOrder(b).every(x=>x.state==='done'));assert.equal(E.pass(b,u.id,u.pos),false)
}
console.log('PASS: fixed enemy roster order, 240 ordinary alternating actions, all living-count combinations, actual KO, rest/mana/cast, time extra action, status KO and battle termination');
