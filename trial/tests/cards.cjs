// From the repository root: node tests/cards.cjs
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const load=name=>fs.readFileSync('dist/'+name+'.js','utf8');
const runtime=vm.createContext({assert});
for(const name of ['core/spell-icons','data/learning-catalog','core/learning','core/learning-tuning','core/learning-performance','core/renewal','core/presentation','core/learning-effects','core/spell-ui']){
 vm.runInContext(load(name),runtime);
}
const game=load('game').split('\n');
vm.runInContext(game.filter(line=>/^(const (learnShapeNames|learnForms|learnSpecialPrefixes|singleNames|areaNames)=|function (learnDef|learnIcon|learnMeta|learnName|learnRecovery|learnBaseName)\()/.test(line)).join('\n'),runtime);
vm.runInContext(`
const esc=String,p={},giftalePlayerName=()=> '勇者';
const arts=learningArts.filter(learningAvailableArt);
const all=[...learningAttributes,...arts];
assert.equal(learningAttributes.length,20);
assert.equal(arts.length,23);
for(const [id,label] of Object.entries({'@heal':'ヒール','@mana':'マナチャージ','@cure':'ヒールリンク','@supply':'マナリンク'})){
 assert.equal(giftaleIcons.name(id),label);
 if(id==='@cure'||id==='@supply'){
  const s={core:id,stats:{strength:1,range:1,area:1},fixedArtForm:true,artForm:'emission'};
  assert.equal(learnBaseName(s),label+'（放出）');
  const c={effect:id.slice(1),form:'emission',strength:1},ch={power:100,mp:100};
  assert.match(giftaleArtDetail({...c,includeCaster:true},ch),/自分と前方の仲間/);
  assert.doesNotMatch(giftaleArtDetail(c,ch),/自分/);
 }
}
assert.equal(new Set(all.map(a=>giftaleIcons.icon(a.id))).size,39);
for(const a of all) {
 assert.equal(giftaleIcons.name(a.id),a.name);
 assert(giftaleIcons.chip(a.id).includes(a.id.startsWith('@')?'補助':a.name));
 assert(giftaleMagicDescription(a).length>1);
 assert(giftaleFxSvg(a.id).includes('gt-glyph'));
}
for(const a of learningArts.filter(a=>a.retired))assert.equal(giftaleIcons.icon(a.id),'');
// Several equipped spells can share the field; each SVG must own its paint servers.
const fields=[giftaleIcons.icon('magnet'),giftaleIcons.icon('magnet'),giftaleFxSvg('magnet')];
const seenIds=new Set();
for(const field of fields){
 assert.ok(field.includes('data-core="magnet"') && field.includes('rotate(-30 24 24)'));
 const ids=new Set(Array.from(field.matchAll(/ id="([^"]+)"/g),m=>m[1]));
 for(const id of ids){assert(!seenIds.has(id));seenIds.add(id)}
 for(const ref of field.matchAll(/url[(]#([^)]+)[)]/g))assert(ids.has(ref[1]));
}
assert.ok(fields[2].includes('gt-glyph fx-'));
// The pink waveform uses inline gradients both in the deck and in PNG exports.
for(const wave of [giftaleIcons.icon('sound'),giftaleIcons.icon('sound'),giftaleFxSvg('sound')]){
 assert(wave.includes('data-core="sound"') && wave.includes('class="sw-core"'));
 const ids=new Set(Array.from(wave.matchAll(/ id="([^"]+)"/g),m=>m[1]));
 assert.equal(ids.size,2);
 for(const id of ids){assert(!seenIds.has(id));seenIds.add(id)}
 for(const ref of wave.matchAll(/url[(]#([^)]+)[)]/g))assert(ids.has(ref[1]));
}
const tested=new Set();
let active;
const battleChar=()=>p,b={hp:70,pos:{x:2,y:1}},combatActor=()=>'自分',learningBattlePreview=()=>active;
p.hp=160;
for(let seed=0;seed<1700&&tested.size<42;seed++){
 const ch={hp:103,mp:103,power:119,learning:learningCreate(seed),name:'リゼ'};
 learningAdvance(ch.learning,70);
 const records=giftaleNewCoreCards(ch,[],ch.learning.spells);
 for(const record of records){
  assert.ok(record.performance.length>=2);
  assert.doesNotMatch(JSON.stringify(record),/NaN|undefined/);
 }
 for(const s of ch.learning.spells) {
  assert.notEqual(s.core,'space');
  assert(!learnDef(s).retired);
  if(tested.has(s.core))continue;
  const c=learningPerformance(ch.learning,s,ch);
  if(!c.attack) {
   assert(giftaleArtSummary(c,ch));
   assert(learnName(s,ch.learning).startsWith(giftaleIcons.name(s.core)));
  }
  const card=giftaleCardFace(s,c,ch,learnName(s,ch.learning));
  assert.match(card,/gt-chip/);assert.match(card,/gt-glyph/);
  assert.doesNotMatch(card,/NaN|undefined|MP 0|レンジブースト|レジストブレイク|ヘイスト|スロウ/);
  active={s,c,cells:[{x:2,y:2}]};
  const caption=giftaleAimCaption({...s,name:learnName(s,ch.learning)});
  assert.doesNotMatch(caption,/class="gt-effect"/);
  if(c.core==='crystal'){
   assert.match(caption,/障壁の付与なし/);
   b.party=[{pos:{x:0,y:0},hp:75,name:'自分',character:p},{pos:{x:2,y:2},hp:15,name:'ジゼル',character:{hp:240}}];
   b.actor=0;
   active.cells.push(b.pos);
   const yes=giftaleAimCaption({...s,name:learnName(s,ch.learning)});
   assert(yes.includes('障壁 '+c.duration+'ターン'));
   assert(yes.includes('自分</b>')&&yes.includes('ジゼル</b>'));
   assert(!yes.includes('最大'));
   delete b.party;
   assert.ok(card.includes('範囲内の味方に障壁<wbr>('+c.duration+'ターン)'));
  }else assert.doesNotMatch(card,/gt-ward-note/);
  tested.add(s.core);
 }
}
assert.equal(tested.size,42);
`,runtime);
console.log("All 43 icons and descriptions validated. 42 playable cores rendered.");
