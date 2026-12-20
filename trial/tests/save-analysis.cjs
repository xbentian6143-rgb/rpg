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
assert(!JSON.stringify(report).includes('utilityMean'),'legacy format is unchanged');
assert.equal(analysisSlots.talents.key,'giftale-talents-save-v1');
assert.equal(analysisSlots.talents.url,'./?save=talents');
assert.equal(analysisRead(storage,'talents'),null);
assert.equal(reads.at(-1),'giftale-talents-save-v1');
const sample=analysisTalents({
 talentRules:3,active:['fire'],arts:['@heal'],spells:[{core:'fire'},{core:'@heal'}],
 talents:{fire:[50,0,30,61],water:[60,61,62,63],'@heal':[10,20,30,40]},
 formTalents:{fire:{melee:{power:100,effect:null},ranged:{power:0,effect:92}},water:{aura:{power:99,effect:1}}}
});
const fire=sample.attributes.find(x=>x.id==='fire');
assert.equal(fire.utilityMean,30.33);
assert.equal(fire.strength,null);
assert.equal(fire.mean,null);
assert.deepEqual(fire.forms,{melee:{power:100,effect:null},ranged:{power:0,effect:92}});
assert.deepEqual(sample.attributes.find(x=>x.id==='water').forms,{});
assert.equal(sample.attributes.find(x=>x.id==='water').utilityMean,null);
assert.equal(sample.arts.find(x=>x.id==='@heal').mean,25);
`,ctx);
assert(!load('ui/save-analysis').match(/localStorage\s*\.\s*(setItem|removeItem|clear)/));
assert(!load('core/save-analysis').match(/\.(setItem|removeItem|clear)\(/));
assert(html.includes('value="talents"'));
vm.runInContext(`
const newHero=JSON.parse(JSON.stringify(hero));
newHero.learning=learningCreate(659,false,3,3);
const lv1=analysisReport({learning:newHero.learning,level:1},'talents').members[0];
assert.deepEqual(lv1.attributes.map(a=>a.id),[newHero.learning.renewalPrimary]);
assert(!lv1.cores.some(x=>x.id===newHero.learning.renewalSecondary));
assert.equal(lv1.talents.attributes.find(a=>a.id===newHero.learning.renewalSecondary).status,'inactive');
learningAdvance(newHero.learning,newHero.level);
for(const c of [newHero.companion,...newHero.extraCompanions])c.talentRules=3;
const original=JSON.stringify(newHero),v3=analysisReport(newHero,'talents');
assert.equal(newHero.learning.talentRules,3);
assert.equal(JSON.stringify(newHero),original,'new rules must leave source unchanged');
assert.deepEqual(v3.members.map(m=>m.attributes.length),[2,1,2]);
assert(v3.notes.some(line=>line.includes('utilityMean')));
for(const [i,m] of v3.members.entries()){
 assert(!m.buildError);
 const state=i===0?newHero.learning:analysisCompanion(i===1?newHero.companion:newHero.extraCompanions[i-2],newHero).learning;
 for(const a of m.talents.attributes){
  if(a.status==='inactive'){assert.deepEqual(a.forms,{});continue}
  assert.equal(a.strength,null);
  assert.equal(a.mean,null);
  assert.deepEqual([a.area,a.range,a.efficiency],state.talents[a.id].slice(1));
  assert(a.utilityMean>=30);
  assert.deepEqual(a.forms,state.formTalents[a.id]);
  assert(a.forms.melee&&a.forms.ranged);
 }
 assert(m.talents.arts.some(a=>a.status==='eligible'));
}
const newRaw=JSON.stringify({schemaVersion:1,activeCharacterId:'h',characters:{h:{progress:newHero}}});
`,ctx);
// The actual script must select the independent slot, then switch back to a
// legacy adventure without retaining its predecessor's values or doing writes.
const node=()=>({children:[],append(c){this.children.push(c)},classList:{add(){}},replaceChildren(){this.children=[]},addEventListener(k,fn){this[k]=fn}});
const nodes=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],node()]));
const getText=x=>[x.textContent,...x.children.map(getText)].join(' ');
const access=[];
Object.assign(ctx,{URLSearchParams,document:{getElementById:id=>nodes[id],createElement:node},location:{search:'?save=talents'},
 localStorage:{getItem(k){access.push(k);return vm.runInContext(k==='giftale-talents-save-v1'?'newRaw':'raw',ctx)}}});
vm.runInContext(load('ui/save-analysis'),ctx);
assert.equal(nodes.slot.value,'talents');
assert.equal(nodes.back.href,'./?save=talents');
assert.equal(JSON.parse(nodes.export.value).slot,'talents');
assert.match(getText(nodes.members),/全方式共通の3項目/);
assert.match(getText(nodes.members),/近距離単点/);
assert.match(getText(nodes.members),/遠距離単点/);
assert.match(getText(nodes.members),/補助効果/);
nodes.slot.value='map';
nodes.slot.change();
assert.equal(nodes.back.href,'./?save=map');
assert.doesNotMatch(getText(nodes.members),/全方式共通の3項目/);
assert.match(getText(nodes.members),/全方式で属性ごとの強度が共通/);
assert.deepEqual(access,['giftale-talents-save-v1','giftale-map-save-v1']);
console.log('read-only analysis: hero + 2 allies, old and per-form talents, hidden second, independent slot selection, spellbooks and future arts');
