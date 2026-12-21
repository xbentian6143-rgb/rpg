// Fixed resistance profiles, story coverage and observation migration.
// No real save or external service is used.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({assert,console});
const read=name=>fs.readFileSync('dist/'+name+'.js','utf8');
for(const name of ['data/definitions','core/endgame','core/battle','data/learning-catalog','core/renewal','core/learning-effects'])vm.runInContext(read(name),ctx,{filename:name});
const game=read('game'),part=(a,z)=>game.slice(game.indexOf(a),game.indexOf(z,game.indexOf(a)));
vm.runInContext(part('function giftaleKnownResistance(', 'function giftaleDexEntries(')+part('function rememberEnemyResistance(', 'function resistanceBadge('),ctx);
vm.runInContext(`
const primary=resistanceBasicCores,advanced=learningAttributes.filter(a=>a.tier!=='basic'&&a.id!=='space').map(a=>a.id),all=learningAttributes.map(a=>a.id);
const steps=new Set(resistanceSteps),seen=new Set();
for(const percent of steps)assert.equal(learningDamage({damage:100,effect:""},percent/100,{}),percent);
function combinations(id){
 // Cover every ordered pair of different basic attributes and every drawable
 // second element even for later 3-person parties (a conservative subset).
 // Solo stages have just the hero's two attributes after awakening.
 return primary.flatMap(a=>advanced.flatMap(b=>renewalStoryPartySize(id)===1?[[a,b]]:primary.filter(c=>c!==a).map(c=>[a,b,c])));
}
let checked=0;
for(let i=0;i<endgameStoryCount;i++){
 const types=new Set(D[i][2].flat().map(x=>x[0]));
 let boss=D[i][2].at(-1)[0][0],worst=Infinity;
 const combos=combinations(i);
 for(const name of types){
  const id=monsterId(name),e={id,name};
  assert(Object.hasOwn(storyResistanceProfiles,id),'missing profile '+name);
  for(const k of all){
   const value=resistance(e,k),j=primary.indexOf(k);
   assert(steps.has(Math.round(value*100)),name+' '+k+' '+value);
   if(j>=0)assert.equal(resistance(e,String(j)),value,'alias mismatch');
   assert.equal(resistance({id,name:monsterName(id)},k),value);
   seen.add(Math.round(value*100));
  }
  for(const party of combos){
   const best=Math.max(...party.map(k=>resistance(e,k)));
   assert(best>=.8,name+' '+party+' '+best);
   if(name===boss)worst=Math.min(worst,best);
   checked++;
  }
  // All basic attributes can progress through pre-awakening ordinary monsters.
  if(i===0&&id!=='golem')for(const k of primary)assert(resistance(e,k)>=.8);
 }
 console.log(D[i][0]+': worst best attack '+Math.round(worst*100)+'% across '+combos.length+' ordered combinations');
}
// Exactly one story monster is immune; its awakening remains possible.
for(const k of all){assert.equal(resistance({id:'golem',name:'ゴーレム'},k),primary.includes(k)?0:1);}
for(const [id,profile] of Object.entries(storyResistanceProfiles)){
 for(const [k,v] of Object.entries(profile)){assert(all.includes(k),id+' '+k);assert(steps.has(v));assert(v!==0||id==='golem');}
}
assert.equal(seen.size,steps.size);
for(const [name,def] of endgameMonsters){
 const e={name,id:monsterId(name)};
 for(const k of all){
  const v=resistance(e,k);
  assert(steps.has(Math.round(v*100)));assert(v>=.35);
  if(primary.includes(k))assert.equal(v,resistance(e,String(primary.indexOf(k))));
 }
 assert(resistance(e,primary[def.core])<=.6);
 if(!def.resistances||def.legacy)assert(resistance(e,primary[def.weak])>=2);
}
// Actual 2-3 matchup from the user's test party.
assert.deepEqual(['water','plant','thunder'].map(k=>resistance({id:'demon_king',name:'黒鉄の城主'},k)),[.8,1,.8]);
// Observed values from v2 are recalculated and never expose unknown values.
// Seeing another attribute upgrades knowledge without dropping old observations.
const e={id:'demon_king',name:'黒鉄の城主'},b={tutorial:false};
let p={resistanceKnowledgeVersion:2,resistanceKnowledge:{demon_king:{water:35},golem:{fire:0}}};
function giftaleCaveBlock(){};function giftaleFirstCaveGuideHit(){}
assert.equal(giftaleKnownResistance(e.id,'water'),80);
assert.equal(giftaleKnownResistance(e.id,'plant'),null);
rememberEnemyResistance(e,'plant',resistance(e,'plant'));
assert.equal(p.resistanceKnowledgeVersion,3);
assert.equal(giftaleKnownResistance(e.id,'water'),80);
assert.equal(giftaleKnownResistance(e.id,'plant'),100);
assert.equal(giftaleKnownResistance('golem','fire'),0);
assert.equal(giftaleKnownResistance(e.id,'thunder'),null);
console.log('PASS: '+checked+' story-enemy/party combinations; all 11 steps; legacy aliases; known values; exact 2-3 matchup');
`,ctx);
