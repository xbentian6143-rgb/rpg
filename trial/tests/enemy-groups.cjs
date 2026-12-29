const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({assert,console,learningResetAcceleration:()=>{}});
for(const file of ['data/definitions','core/endgame','core/renewal','core/battle'])vm.runInContext(fs.readFileSync('dist/'+file+'.js','utf8'),ctx,{filename:file});
// game.js replaces the first two encounters at startup.
vm.runInContext(fs.readFileSync('dist/game.js','utf8').split('\n').filter(line=>/^D\[[01]\]=/.test(line)).join('\n'),ctx);
vm.runInContext(`
const storyAtk={
 0:[5,9,10,10],5:[92,130,208,144],6:[126,152,228,147],7:[112,178,206,123],
 8:[187,207,277,145],9:[222,239,322,153],10:[208,192,295,133],
 12:[260,360,349,156],13:[337,410,518,183],14:[406,488,636,211]
};
const soloAtk={39:190,40:168,41:189,49:209,50:181,51:248,59:381,60:212,61:333};
const names=new Set(['スライム','ゴブリン','狼','大蜘蛛']);
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
let bosses=0,counts={},layoutCount=0,near=0,wideCount=0;
function verifyLayout(layout,foes,count){
 assert.equal(layout.allies.length,count);assert.equal(layout.foes.length,foes.length);
 const cells=[...layout.allies,...layout.foes,...layout.walls.map(([x,y])=>({x,y}))];
 assert(cells.every(({x,y})=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<7&&y>=0&&y<7));
 assert.equal(new Set(cells.map(({x,y})=>x+','+y)).size,cells.length);
 for(const f of layout.foes)for(const a of layout.allies)assert(Math.abs(a.x-f.x)+Math.abs(a.y-f.y)>=3);
}
for(const [id,d] of D.entries())for(const [f,raw] of d[2].entries()){
 const frozen=JSON.stringify(raw),base=renewalBaseEncounters(id,raw,f),pack=renewalStoryEncounters(id,f,raw);
 assert.deepEqual(pack.slice(0,base.length),base,'retain all effective original enemies');
 assert.equal(JSON.stringify(raw),frozen,'do not mutate source definitions');
 assert.deepEqual(pack,renewalStoryEncounters(id,f,raw),'same floor same encounter');
 const stage=endgameStage(id),boss=f===d[2].length-1&&(!stage||stage.boss);
 const battle={id,floor:f,deck:[]};initializeBattleFloor({seen:{}},battle);
 const foes=battle.enemies;
 for(const [i,e] of foes.entries()){
  assert.equal(e.boss,!!boss&&i===0);
  assert.equal(e.range,e.boss?Math.max(2,enemyRange(e.name)):enemyRange(e.name));
  assert.equal(e.atk,enemyAttack(e.name,pack[i][2]),'keep species attack scaling');
  if(e.boss)bosses++;
 }
 const totalAtk=foes.reduce((sum,e)=>sum+e.atk,0);
 if(storyAtk[id]){
  assert.equal(totalAtk,storyAtk[id][f],d[0]+' floor '+f);
  if(boss)assert.equal(foes[0].atk,storyAtk[id][3],d[0]+' boss');
 }
 if(stage?.mode==='solo'&&soloAtk[stage.first+f])assert.equal(totalAtk,soloAtk[stage.first+f],d[0]);
 if(id===0){assert.deepEqual(pack,raw);continue}
 const expected=(id===1||stage?.mode==='solo')?5:boss||f>0||id>=6?6:5;
 assert.equal(pack.length,expected,d[0]+' '+f);
 counts[pack.length]=(counts[pack.length]||0)+1;
 const minHP=Math.min(...base.map(e=>e[1])),minATK=Math.min(...base.map(e=>e[2]));
 for(const [name,hp,atk,pattern] of pack.slice(base.length)){
  assert(names.has(name));assert(hp>=1&&hp<=Math.max(1,Math.round(minHP*.36)));
  assert(atk>=1&&atk<=Math.max(1,Math.round(minATK*.25)));assert.equal(pattern,0);
 }
 const n=stage?.mode==='solo'||id===1?1:id<6?2:3;
 for(let seed=1;seed<=12;seed++){
  const layout=generateBattleLayout(id,foes,n,rng(seed*1000+id*3+f));verifyLayout(layout,foes,n);layoutCount++;
  // A cross-shaped five-tile spell can catch at least two at some aim.
  if(layout.foes.some((a,i)=>layout.foes.some((b,j)=>i!==j&&Math.abs(a.x-b.x)+Math.abs(a.y-b.y)<=2)))near++;
  wideCount++;
 }
}
assert.equal(bosses,40);
// Force fallback by constantly selecting the same random positions.
verifyLayout(generateBattleLayout(11,Array.from({length:6},()=>({range:4})),3,()=>0),Array.from({length:6},()=>({range:4})),3);
assert(near/wideCount>.95);
console.log('PASS: encounter counts',counts,'; valid layouts',layoutCount,'; adjacent targets',near+'/'+wideCount);
`,ctx);
