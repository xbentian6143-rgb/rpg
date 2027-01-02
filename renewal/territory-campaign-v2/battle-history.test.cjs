const assert=require('node:assert/strict'),R=require('./edge/rules.js');
const d=R.validate({...require('./fixtures.json')[0],id:5,rules:{...require('./fixtures.json')[0].rules,autoGuard:1,playerMeritMultiplier:2}});
const W=R.withDefinition(d),s=W.fresh(9,1000);
for(const [id,side,name] of [['a','A','攻撃旅団'],['b','B','守備旅団'],['c','B','予備旅団']]){W.assign(s,id,name,1000);s.players[id].side=side}
W.deploy(s,'b','f2',1000);W.begin(s,'a','f2',1001);
W.resolve(s,'a','win',0,[],1002);
assert.deepEqual(s.history.a[0],{at:1002,fort:'砦2',damage:120,before:120,after:0,reason:'battle',round:1,role:'attack',opponent:'砦2 守備隊',npc:true,win:true,merit:24});
assert.equal(s.history.b,undefined);assert.equal(s.stats.a.merit,24);
W.chain(s,'a',1003);W.resolve(s,'a','loss',1,[],1004);
assert.equal(s.history.a[0].merit,8);assert.equal(s.history.a[0].damage,20);assert.equal(s.history.a[0].win,false);assert.equal(s.history.a[0].npc,false);assert.equal(s.history.a[0].opponent,'守備旅団');
assert.equal(s.history.b[0].role,'defense');assert.equal(s.history.b[0].opponent,'攻撃旅団');assert.equal(s.history.b[0].win,true);assert.equal(s.history.b[0].merit,30);assert.equal(s.history.b[0].before,120);assert.equal(s.history.b[0].after,100);
assert.equal(s.stats.b.merit,30);
W.begin(s,'a','f2',1005);W.resolve(s,'a','win',0,[],1006);
assert.equal(s.history.a[0].merit,40);assert.equal(s.history.a[0].damage,100);assert.equal(s.history.a[0].after,0);assert.equal(s.history.b[0].win,false);assert.equal(s.history.b[0].merit,6);assert.equal(s.stats.a.merit,24+8+40+5);
assert.equal(s.history.c,undefined);assert.equal(s.history.a.length,3);assert.equal(s.history.b.length,2);
// Offline automatic defense, timeout and surrender: each creates an honest result.
const t=W.fresh(10,1000);for(const [id,side] of [['a','A'],['b','B']]){W.assign(t,id,id,1000);t.players[id].side=side}W.syncAuto(t,()=>true,1000);
W.begin(t,'a','f2',1001);W.resolve(t,'a','win',0,[],1002);W.begin(t,'a','f3',1003);W.resolve(t,'a','win',0,[],1004);W.chain(t,'a',1005);
W.expire(t,121004);assert.equal(t.history.b[0].reason,'timeout');assert.equal(t.history.b[0].at,121003);assert.equal(t.history.b[0].damage,10);assert.equal(t.history.b[0].win,true);
W.begin(t,'a','f3',121005);W.resolve(t,'a','surrender',0,null,121006);assert.equal(t.history.a[0].reason,'surrender');assert.equal(t.history.b[0].damage,10);assert.equal(t.history.b[0].win,true);
assert.throws(()=>R.validate({...d,rules:{...d.rules,playerMeritMultiplier:9}}));
console.log('Battle history: NPC/PvP, attacker and defender, exact durability, merit, auto-defense timeout/surrender PASS');
