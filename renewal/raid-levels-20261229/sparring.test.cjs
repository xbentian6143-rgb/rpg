const assert=require('node:assert/strict'), engine=require('./sparring/engine.js'),results=require('./core/sparring-results.js'),ray=require('./core/magic-emission-ray.js');
for(const [diff,w,l] of [[-11,2,0],[-10,5,0],[-6,5,0],[-5,10,5],[5,10,5],[6,15,8],[10,15,8],[11,20,10]]) {
 assert.equal(engine.reward(30,30+diff,'win',0,false).gp,w);
 assert.equal(engine.reward(30,30+diff,'loss',0,false).gp,l);
 assert.equal(engine.reward(30,30+diff,'win',3,false).gp,0);
 assert.equal(engine.reward(30,30+diff,'win',0,true).gp,0);
 assert.equal(engine.reward(30,30+diff,'surrender',0,false).gp,0);
}
const data={history:[]};
results.record(data,'opponent','win',1,10);results.record(data,'opponent','surrender',0,0);
assert.deepEqual(data.matchTotals.opponent,{win:1,loss:1});
assert.equal(results.summarize({matchTotals:{opponent:{win:3,loss:1}}},true).wins,1);
for(let rotation=0;rotation<4;rotation++){
 const rotate=p=>{for(let i=0;i<rotation;i++)p={x:6-p.y,y:p.x};return p};
 const from=rotate({x:3,y:3}),to=rotate({x:5,y:4}),wall=rotate({x:4,y:3});
 assert.equal(ray(from,to,(x,y)=>x===wall.x&&y===wall.y,false),true);
}
console.log('PASS sparring GP, surrender records, defending perspective, emission ray rotation');
