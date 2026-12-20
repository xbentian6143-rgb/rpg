// From the project root: node tests/mage-card.cjs
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync('dist/'+file+'.js','utf8');
const ctx=vm.createContext({assert});
for(const file of ['core/spell-icons','data/learning-catalog','core/learning','core/learning-tuning',
 'core/learning-performance','core/renewal','ui/awake-stage','ui/awake-journey','ui/mage-card']){
 vm.runInContext(read(file),ctx,{filename:file+'.js'});
}
vm.runInContext(read('game').split('\n').filter(s=>/^(const (learnSpecialPrefixes|areaNames|singleNames)=|function (learnName|learnBaseName|learnDef)\()/.test(s)).join('\n'),ctx);
vm.runInContext(`
let p;
const playerAvatar=()=>p.avatarAppearance,avatarSVG=actor=>actor.hair;
const attack=learningAttributes.filter(x=>x.tier!=='basic'&&x.id!=='space');
const basic=learningAttributes.filter(x=>x.tier==='basic');
const sampled=new Set();
for(let i=0;i<250&&sampled.size<basic.length;i++){
 const start=learningCreate(i);
 const a=start.renewalPrimary;
 if(sampled.has(a))continue;
 sampled.add(a);
 for(const b of attack){
  const state=JSON.parse(JSON.stringify(start));
  p={learning:state,avatarAppearance:{hair:'raven'},avatarName:'private-name',
   renewalFirstClear:{title:'一撃を極める者',turn:29,level:2,second:'incorrect'}};
  assert.equal(giftaleMageCard(p),null);
  state.renewalSecondary=b.id;state.active=[a,b.id];
  learningAdvance(state,2);
  const before=JSON.stringify(p),card=giftaleMageCard(p);
  assert.equal(JSON.stringify(p),before);
  assert.equal(card.name,giftaleIcons.name(a)+'×'+b.name+'の魔法使い');
  assert.ok(card.text.includes(card.name));
  assert.deepEqual(card.mage.elements.map(e=>e.id),[a,b.id]);
  assert.equal(card.mage.portrait,'raven');
  for(const el of card.mage.elements){
   assert.ok(giftaleIcons.icon(el.id));
   assert.equal(el.spell,learnName(state.spells.find(s=>s.core===el.id),state));
   assert.ok(card.text.includes(el.spell));
  }
  assert.doesNotMatch(JSON.stringify(card),/ターン|一撃を極める者|private-name|incorrect|https?:|undefined|Lv\./);
 }
}
assert.equal(sampled.size*attack.length,70);
`,ctx);
console.log('PASS: 70 two-attribute identities, actual spells, previous saves and no clear stats or private names');
