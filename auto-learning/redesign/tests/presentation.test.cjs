const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.join(__dirname,'..'),dist=fs.existsSync(path.join(root,'dist'))?path.join(root,'dist'):root;
const ctx=vm.createContext({console});vm.runInContext(['model.js','design.js','giftale-art.js'].map(f=>fs.readFileSync(path.join(dist,f),'utf8')).join('\n'),ctx);
const result=vm.runInContext(`
function ok(v,msg){if(!v)throw Error(msg)}
let assets=0;for(const el of Object.keys(RD_ELEMENTS)){for(const gender of ['男','女']){const r=rdNew(713,gender,el);ok(rdUnitArt(r,r.hero).includes('<svg'),'hero art');ok(rdUnitArt(r,r.ally).includes('<svg'),'ally art');ok(giftaleFxSvg(el).includes('<svg'),'magic art');assets+=3;}}
for(const name of ['突進する魔物','小型魔物','洞窟ゴブリン','魔物の斥候','洞窟の守護者','石の魔物','魔物の弓手']){ok(rdMonsterArt({name,kind:name==='洞窟の守護者'?'boss':'melee'}).includes('<svg'),'enemy '+name);assets++}
ok(terrainGround(1,1,2).includes('data:image/svg+xml'),'terrain');ok(terrainObstacle().includes('<svg'),'obstacle');
const r=rdNew(42,'男','thunder');rdStartFloor(r,-1);
const base=JSON.parse(JSON.stringify(r));
function turn(rr,capture){if(capture)rdBeginTimeline(rr);rdMove(rr,rr.hero.pos);rdCast(rr,'blessing',rr.ally.pos);return capture?rdFinishTimeline(rr):[]}
let frames=turn(r,true);turn(base,false);ok(JSON.stringify(r)===JSON.stringify(base),'recording must not change simulation');ok(frames[0].kind==='cast'&&frames[0].actor==='hero','first frame cast');ok(frames[1].kind==='buff','buff before ally');ok(frames.some(f=>f.actor==='ally'&&f.kind==='hit'),'ally hit shown');ok(frames.some(f=>f.actor==='enemy'),'enemy shown');ok(frames.every(f=>f.state.phase==='battle'),'battle snapshot');ok(frames.some(f=>f.targets.some(t=>t.before>t.hp)),'damage with before/after HP');ok(frames[0].state.hero.mp===82&&frames[1].state.ally.boons.chargeAttack.hits===2,'actual effect timeline');
const win=rdNew(17,'女','plant');rdStartFloor(win,-1);win.enemies=[rdCreateEnemy('e0','小型魔物',1,1,1,1,2,4)];rdMove(win,win.hero.pos);rdBeginTimeline(win);rdCast(win,'weapon',{x:2,y:4});const f2=rdFinishTimeline(win);ok(win.phase==='join'&&f2.some(f=>f.kind==='victory')&&f2.some(f=>f.targets.some(t=>t.defeated)),'victory before leaving battle');
({assets,frames:frames.map(f=>f.actor+':'+f.kind),victoryFrames:f2.map(f=>f.kind)})
`,ctx);
console.log(result);console.log('PRESENTATION PASS');
