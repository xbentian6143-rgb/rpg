const assert=require('node:assert/strict');
const {resolve}=require('node:path');const out=resolve(process.argv[2]);
const time={id:'time',name:'時間',core:'time',attack:false,effect:'time',form:'area',shape:'square',stage:1,range:6,damage:0,mp:1,special:{chance:1}};
const hit={...time,id:'strike',name:'攻撃',core:'fire',attack:true,effect:'',shape:'point',damage:1e6,special:{}};
const team=prefix=>({timeRuleVersion:1,teleportVersion:1,chars:Array.from({length:3},(_,i)=>({name:prefix+i,hp:1000,mp:100,defense:80,power:100,spells:[time,hit]}))});
for(const folder of ['sparring','chapter6-battle']){
 const E=require(resolve(out,folder,'engine.js')),P=require(resolve(out,folder,'replay.js'));
 const fresh=(version=1)=>{const b=E.start(team('A'),team('D'),{random:()=>0,timeRuleVersion:version,territory:folder==='chapter6-battle'});b.walls=[];b.units.forEach((u,i)=>u.pos={x:1+i%3,y:u.team?1:5});return b};
 const u=(b,id)=>b.units.find(t=>t.id===id);
 const pass=(b,id)=>{const t=u(b,id);assert(E.pass(b,id,t.pos),id+' pass')};
 const cast=(b,id,aim)=>{const t=u(b,id);assert(E.cast(b,id,t.pos,0,aim||t.pos),id+' cast')};
 const remaining=b=>E.turnOrder(b).filter(x=>x.state!=='done').map(x=>[x.team,!!x.extra]);
 const assertCurrent=b=>{if(b.result)return;const order=E.turnOrder(b);assert.equal(order.filter(s=>s.state==='current').length,1);assert.equal(order.find(s=>s.state==='current').team,b.turn);for(const side of [0,1])assert.equal(order.filter(s=>s.state!=='done'&&s.team===side).length,E.ready(b,side).length)};
 // Caster is reactivated even when aimed outside the caster's area.
 {const b=fresh();pass(b,'1-0');cast(b,'0-0',{x:1,y:1});assert.equal(u(b,'0-0').acted,false);assert.equal(u(b,'0-0').extra,true);assert.equal(b.lastCast.labels.filter(l=>l.text==='再行動').length,1);
 assert.deepEqual(remaining(b),[[1,false],[0,false],[1,false],[0,false],[0,true]]);
 pass(b,'1-1');assert(E.eligible(b,u(b,'0-0')));cast(b,'0-0',{x:1,y:1});assert.equal(u(b,'0-0').acted,true);assert.equal(remaining(b).filter(s=>s[1]).length,1);pass(b,'1-2');pass(b,'0-2');assert.equal(b.turn,0);pass(b,'0-1');assert.equal(b.round,2);assert(!b.timeSlots);assert(!u(b,'0-0').extra)}
 // Two grants; the restored ally may take the next regular slot and slots
 // still append at the end, not in between ordinary enemy turns.
 {const b=fresh();pass(b,'1-0');pass(b,'0-0');pass(b,'1-1');cast(b,'0-1',{x:1,y:5});assert.deepEqual(remaining(b),[[1,false],[0,false],[0,true],[0,true]]);assert.equal(b.lastCast.labels.filter(l=>l.text==='再行動').length,2);
 pass(b,'1-2');assert(E.eligible(b,u(b,'0-0')));assert(E.eligible(b,u(b,'0-1')));assert(E.eligible(b,u(b,'0-2')));pass(b,'0-0');assertCurrent(b);pass(b,'0-1');pass(b,'0-2');assert.equal(b.round,2)}
 // Both sides can earn slots; grants are appended in occurrence order behind
 // every ordinary slot. Opponent roster order remains unchanged.
 {const b=fresh();cast(b,'1-0');cast(b,'0-0');assert.deepEqual(remaining(b),[[1,false],[0,false],[1,false],[0,false],[1,true],[0,true]]);pass(b,'1-1');pass(b,'0-0');pass(b,'1-2');pass(b,'0-2');pass(b,'1-0');pass(b,'0-1');assert.equal(b.round,2)}
 // A killed ready member loses a slot. Acceleration never resurrects a KO.
 {const b=fresh();pass(b,'1-0');cast(b,'0-0');const victim=u(b,'0-0'),attacker=u(b,'1-1');victim.health=1;assert(E.cast(b,attacker.id,attacker.pos,1,victim.pos));assert(!E.alive(victim));assertCurrent(b);assert.equal(remaining(b).filter(x=>x[0]===0).length,2);assert(!remaining(b).some(x=>x[0]===0&&x[1]));}
 // Probability zero, and old match rules keep same behavior/serialization.
 {const b=fresh();pass(b,'1-0');u(b,'0-0').spells[0].special.chance=0;cast(b,'0-0');assert.equal(u(b,'0-0').acted,true);assert(!b.timeSlots)}
 {const b=fresh(0);pass(b,'1-0');pass(b,'0-0');pass(b,'1-1');cast(b,'0-1',{x:1,y:5});assert.equal(u(b,'0-1').acted,true);assert.equal(u(b,'0-0').acted,false);assert.equal(b.timeRuleVersion,undefined);assert(!b.timeSlots)}
 // Wire/replay parity including a self cast, saved timeSlots, and continued
 // free unit choice. Server and client settle the same seeded actions.
 {const a=team('A'),d=team('D'),seed=12345;d.chars.forEach(c=>c.spells=[]);let match={party_a:a,party_b:d,seed,actions:[]};const b=P.initial(a,d,seed);P.auto(b);
 const trace=[];const t=E.ready(b,0)[0];const action={kind:'cast',id:t.id,index:0,pos:t.pos,aim:t.pos};trace.push(action);P.apply(b,action);assert.equal(t.acted,false);assert(b.timeSlots);
 const wire=()=>JSON.parse(JSON.stringify(P.checkpoint(b)));
 let verified=P.verify(match,trace);assert.deepEqual(JSON.parse(JSON.stringify(verified.checkpoint)),wire());match={...match,actions:trace.slice(),checkpoint:wire()};
 for(let i=0;i<5&&!b.result;i++){const t=E.ready(b,0).at(-1);const action={kind:'pass',id:t.id,pos:t.pos};trace.push(action);P.apply(b,action);assertCurrent(b);verified=P.verify(match,trace);assert.deepEqual(JSON.parse(JSON.stringify(verified.checkpoint)),wire());match={...match,actions:trace.slice(),checkpoint:wire()}}
 }
 console.log('PASS',folder,'time slots: self, allies, free choice, both sides, KO, no repeat, failure, old rule and server replay');
}
