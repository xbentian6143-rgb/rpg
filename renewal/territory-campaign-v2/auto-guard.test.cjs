const assert=require('node:assert/strict'),R=require('./edge/rules.js');
const d=R.validate({...require('./fixtures.json')[0],id:4,rules:{...require('./fixtures.json')[0].rules,autoGuard:1}}),W=R.withDefinition(d),s=W.fresh(9,1000);
const add=(id,side)=>{W.assign(s,id,id,1000);s.players[id].side=side};
add('a','A');add('b','B');add('c','A');
const ready=id=>id!=='c';
assert.equal(W.syncAuto(s,ready,1000),true);assert.equal(s.players.a.autoGuard,'f0');assert.equal(s.players.b.autoGuard,'f3');assert.equal(s.players.c.autoGuard,undefined);
assert.equal(W.syncAuto(s,ready,1000),false);assert.equal(s.nodes[0].guards.length,1);assert.equal(s.players.a.energy,80);assert.equal(s.stats.a.merit,0);
W.deploy(s,'a','f1',1000);assert.equal(s.players.a.autoGuard,null);assert.equal(s.nodes[0].guards.length,0);assert.equal(s.players.a.deployed,'f1');assert.equal(s.players.a.energy,70);
W.withdraw(s,'a',1001);W.syncAuto(s,ready,1001);assert.equal(s.players.a.autoGuard,'f0');
W.begin(s,'b','f1',1002);assert.equal(s.attacks.f1.from,'f2');assert.equal(s.players.b.autoGuard,null);W.resolve(s,'b','win',0,[],1003);assert.equal(s.nodes[1].owner,'B');
W.begin(s,'b','f0',1004);assert.equal(W.autoLocked(s,s.players.a),true);assert.throws(()=>W.deploy(s,'a','f0',1004));assert.equal(W.permitted(s,'a','f1',1004),false);
W.resolve(s,'b','win',0,[],1005);W.chain(s,'b',1006);W.resolve(s,'b','loss',1,[],1007);
assert.equal(s.players.a.autoDurability,100);assert.equal(s.nodes[0].guards[0].durability,100);
W.begin(s,'a','f1',1008);assert.equal(s.nodes[0].guards.length,0);W.resolve(s,'a','loss',0,[],1009);W.syncAuto(s,ready,1010);assert.equal(s.nodes[0].guards[0].durability,100);
W.begin(s,'b','f0',1011);W.resolve(s,'b','win',0,[],1012);assert.equal(s.players.a.autoExhausted,true);assert.equal(s.winner,'B');assert.equal(W.syncAuto(s,ready,1013),false);
assert.throws(()=>R.validate({...d,rules:{...d.rules,autoGuard:2}}));
console.log('Auto reserve: idle, no cost, no duplicates, deploy/withdraw, approach, siege lock, durability, no resurrection, victory PASS');
// Defeated reserve cannot return automatically in this campaign, but may
// manually reinforce the besieged base or be dispatched after the siege.
const u=W.fresh(10,1000);
for(const [id,side] of [['a','A'],['c','A'],['b','B']]){W.assign(u,id,id,1000);u.players[id].side=side}
W.syncAuto(u,()=>true,1000);
W.begin(u,'b','f1',1001);W.resolve(u,'b','win',0,[],1002);
W.begin(u,'b','f0',1003);W.resolve(u,'b','win',0,[],1004);
W.chain(u,'b',1005);W.resolve(u,'b','win',0,[],1006);
assert.equal(u.players.a.autoExhausted,true);assert.equal(u.players.a.autoGuard,null);
assert.equal(u.nodes[0].guards.length,1);assert.equal(u.nodes[0].guards[0].actor,'c');
assert.equal(u.winner,null);assert.equal(W.syncAuto(u,()=>true,1007),false);
W.deploy(u,'a','f0',1008);
assert.equal(u.players.a.deployed,'f0');assert.equal(u.players.a.energy,70);
assert.equal(u.nodes[0].guards[1].actor,'a');assert.equal(u.nodes[0].guards[1].auto,undefined);assert.equal(u.nodes[0].guards[1].durability,W.C.durability);
W.retreat(u,'b',1009);W.withdraw(u,'a',1010);W.syncAuto(u,()=>true,1011);
assert.equal(u.players.a.autoGuard,null);assert.equal(u.players.a.deployed,null);assert.equal(u.nodes[0].guards.filter(g=>g.actor==='a').length,0);
const next=W.fresh(11,2000);W.assign(next,'a','a',2000);next.players.a.side='A';W.syncAuto(next,()=>true,2000);assert.equal(next.players.a.autoGuard,'f0');
console.log('Defeated reserve: manual reinforcement during siege, normal cost/durability, no auto reentry after withdrawal, reset next campaign PASS');
