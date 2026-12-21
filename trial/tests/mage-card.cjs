// From the project root: node tests/mage-card.cjs
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync('dist/'+file+'.js','utf8');
const ctx=vm.createContext({assert});
for(const file of ['core/spell-icons','data/learning-catalog','core/learning','core/learning-tuning',
 'core/learning-performance','core/renewal','ui/awake-stage','ui/awake-journey','ui/talent-discovery','ui/diversity-guide','ui/mage-card']){
 vm.runInContext(read(file),ctx,{filename:file+'.js'});
}
vm.runInContext(read('game').split('\n').filter(s=>/^(const (learnSpecialPrefixes|areaNames|singleNames|esc)=|function (learnName|learnBaseName|learnDef)\()/.test(s)).join('\n'),ctx);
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
  const intro=giftaleMageFirstMarkup(card,state,false),story=giftaleMageFirstMarkup(card,state,true);
  assert.equal(JSON.stringify(p),before,'composing the introduction cannot alter the character');
  assert(intro.includes(card.name));assert(intro.includes('70通り'));
  assert(intro.includes('才能の組み合わせをもっと見る'));
  assert.doesNotMatch(intro,/1,775|数百万|これから楽しみ|private-name|undefined/);
  assert.match(intro,/data-share-card/);assert.doesNotMatch(story,/data-share-card/);
  const words=markup=>markup.replace(/<[^>]+>/g,'');
  assert.equal(words(story),words(intro).replace('魔法使いカードを保存・共有',''));
  const rows=giftaleTalentHighlights(state,{hero:true}).slice(0,2);
  assert.equal((intro.match(/class="talent-highlight-icon"/g)||[]).length,rows.length);
  for(const row of rows){
   const s=state.spells.find(spell=>row.spellIds.includes(spell.id));
   assert(s&&intro.includes(learnName(s,state)));
  }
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
// Closing optional pages must not open the next tutorial. Only the card can advance.
let guideOpen=false,advanced=0,giftaleReading,dialogs=[];
const giftaleHorizon=()=>{},showNextGuide=()=>advanced++;
const document={
 body:{append:d=>dialogs.push(d)},
 createElement:()=>{
  const fields={},events={};
  return {
   setAttribute(){},addEventListener(name,fn){events[name]=fn},
   querySelector(k){return fields[k]??={focus(){}}},
   showModal(){this.open=true},close(){this.open=false;events.close()},remove(){}
  };
 }
};
function giftaleBindShare(d){d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal()}
for(giftaleReading of [false,true]){
 const starting=advanced;
 const dialog=document.createElement('dialog');
 giftaleMageDialog(dialog,giftaleMageCard(p),true);
 assert.equal(guideOpen,true);assert(dialog.open);
 dialog.querySelector('[data-diversity]').onclick();
 const optional=dialogs.at(-1);assert(optional.open);assert.match(optional.innerHTML,/1,775/);
 optional.querySelector('.gt-diversity-continue').onclick();
 assert(!optional.open);assert(dialog.open);assert.equal(advanced,starting);
 if(!giftaleReading){
  dialog.querySelector('[data-share-card]').onclick();const sheet=dialogs.at(-1);
  assert(sheet.open);sheet.close();assert(dialog.open);assert.equal(advanced,starting);
 }
 dialog.querySelector('[data-continue]').onclick();
 assert.equal(advanced,starting+1);assert(!guideOpen);
}
`,ctx);
console.log('PASS: 70 two-attribute identities, matched learned spells, optional combination guide, same reader flow without sharing.');
