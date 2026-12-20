const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const load=f=>fs.readFileSync('dist/'+f+'.js','utf8');
const html=fs.readFileSync('dist/analysis.html','utf8');
const scripts=[...html.matchAll(/<script src="([^"?]+)(?:\?[^"]*)?"/g)].map(m=>m[1]);
assert(!scripts.some(x=>['game.js','storage/account.js'].includes(x)));
const ctx=vm.createContext({assert,console});
for(const script of scripts.filter(x=>x!=='ui/save-analysis.js'))vm.runInContext(fs.readFileSync('dist/'+script,'utf8'),ctx,{filename:script});
vm.runInContext(`
const hero={level:20,avatarName:'テスト',learning:learningCreate(12345),uses:{fire:6},spellUses:{unknown:2},records:{'grass-cave':{count:3,level:2,turn:5}},achievementStats:{styleV1:{totals:{casts:5,damage:600},byCore:{fire:{casts:5,damage:600,mp:40}},casts:[{core:'fire',form:'basic',shape:'point',damage:100,mp:8}],runs:[{id:'grass-cave',outcome:'clears',turns:8}]}},companion:{name:'ミラ',seed:123,joined:4,journeyRole:'apprentice',renewalCandidateVersion:3,uses:{'@heal':12},spellUses:{},achievementStats:{styleV1:{totals:{casts:12,heal:90},byCore:{'@heal':{casts:12,heal:90}},casts:[],runs:[]}}},extraCompanions:[{name:'フィン',seed:321,joined:8,renewalCandidateVersion:3,uses:{'@mana':4},spellUses:{}}]};
learningAdvance(hero.learning,20);
hero.learningDeck=hero.learning.spells.slice(0,6).map(s=>s.id);
const raw=JSON.stringify({schemaVersion:1,activeCharacterId:'hero',characters:{hero:{progress:hero}}});
let reads=[];
const storage=new Proxy({getItem(k){reads.push(k);return k===analysisSlots.map.key?raw:null;}},{get(t,k){assert.equal(k,'getItem','storage access must only read');return t[k]},set(){assert.fail('write')}});
const loaded=analysisRead(storage,'map'),before=JSON.stringify(loaded),report=analysisReport(loaded,'map');
assert.equal(report.members.length,3);
assert.equal(report.members[0].spells.find(x=>x.id==='unknown').uses,2);
assert.equal(report.members[1].recordedTotals.heal,90);
assert.equal(report.members[2].cores.find(x=>x.id==='@mana').uses,4);
for(const m of report.members){assert(!m.buildError,'companion build failure: '+m.name);assert(m.spells.length>0);assert(m.spells.some(s=>s.equipped));assert(m.spells.some(s=>s.performance),'performance missing');}
for (const [i,m] of report.members.entries()){
 const state=i===0?loaded.learning:analysisCompanion(i===1?loaded.companion:loaded.extraCompanions[i-2],loaded).learning;
 assert.equal(m.talents.attributes.length,learningAttributes.length);
 assert.equal(m.talents.arts.length,learningArts.filter(a=>!a.retired).length);
 for(const row of [...m.talents.attributes,...m.talents.arts]){
  const raw=state.talents[row.id];assert.deepEqual([row.strength,row.area,row.range,row.efficiency],raw);
  assert.equal(row.mean,learningMean(raw));
  const learned=state.spells.some(s=>s.core===row.id);
  const isArt=row.id.startsWith('@');
  assert.equal(row.status,learned?'learned':(isArt?state.arts:state.active).includes(row.id)?'eligible':isArt?'ineligible':'inactive');
 }
 assert(!m.talents.arts.some(a=>learningRetiredArts.has(a.id)));
}
assert(report.members.some(m=>m.talents.arts.some(a=>a.status==='eligible')));
assert(report.members.some(m=>m.talents.arts.some(a=>a.status==='ineligible')));
assert.equal(analysisTalents({talents:{},active:[],arts:[],spells:[]}).attributes[0].mean,null);
assert.equal(analysisTalents(null),null);
assert.equal(report.members[1].attributes.length,1,'apprentice before awakening');
assert.equal(report.members[2].attributes.length,2);
assert.equal(JSON.stringify(loaded),before,'do not mutate input');
assert.equal(analysisRead(storage,'normal'),null);
assert.equal(reads.join(','),'giftale-map-save-v1,giftale-journey-save-v7');
assert(!JSON.stringify(report).includes('activeCharacterId'));
`,ctx);
assert(!load('ui/save-analysis').match(/localStorage\s*\.\s*(setItem|removeItem|clear)/));
assert(!load('core/save-analysis').match(/\.(setItem|removeItem|clear)\(/));
console.log('read-only analysis: 3 party members, current spellbooks, recorded usage, all talent values, future arts, no storage writes');
