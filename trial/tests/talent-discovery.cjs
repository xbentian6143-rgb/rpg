// node tests/talent-discovery.cjs — real acquisition rules plus targeted fixtures.
const {readFileSync}=require('fs'),assert=require('node:assert/strict');
const files=['data/learning-catalog','core/learning','core/learning-performance','core/learning-tuning','core/renewal','core/learning-battle','ui/talent-discovery'];
const p={level:20},ally={seed:12};
const {giftaleCharacterTalents,giftaleAllyEquipCard,giftaleTalentDialogPage,giftaleTalentTier:tier,giftaleTalentOverview:overview,giftaleTalentHighlights:highlights,
 giftaleTalentMatch:match,giftaleTalentPanel:panel,learningInitCharacter,learningAdvance,learningTuneSave}=
 Function('giftaleIcons','learnName','esc','p','roster','companionBuild','avatarSVG',files.map(f=>readFileSync('dist/'+f+'.js','utf8')).join('\n')+
 '\nreturn {giftaleCharacterTalents,giftaleAllyEquipCard,giftaleTalentDialogPage,giftaleTalentTier,giftaleTalentOverview,giftaleTalentHighlights,giftaleTalentMatch,giftaleTalentPanel,learningInitCharacter,learningAdvance,learningTuneSave}')(
  {icon:id=>'('+id+')'},s=>s.name||s.id,String,p,()=>[ally],()=>ally,()=>'<svg></svg>');
assert.equal(tier(69),null);assert.equal(tier(70),'高い');assert.equal(tier(90),'極めて高い');

for(const [core,resource] of [['@cure','HP'],['@supply','MP']]){
 const caster={talentRules:4,spells:[{id:'link',core,artForm:'emission',form:'emission',shape:'fan'}],
  artTalents:{[core]:{metric:'strength',order:['emission'],forms:{emission:{strength:97}}}}};
 assert.equal(overview(caster).learned[0].title,'自分と前方の仲間の'+resource+'を回復する魔法');
}
const ranged={id:'r',core:'water',form:'basic',reach:'ranged',name:'ハイドロブラスト'};
const near={id:'n',core:'water',form:'basic',reach:'melee',name:'アクアランス'};
const area={id:'a',core:'water',form:'area',shape:'cross',name:'タイダルウェーブ'};
const crystal={id:'c',core:'crystal',form:'area',shape:'cross',name:'クリスタルストーム'};
const guard={id:'g',core:'@guard',form:'basic',artForm:'basic',artVariants:{basic:{form:'basic'},aura:{form:'aura'}}};
const state={active:['water','crystal'],spells:[ranged,near,guard],
 talents:{water:[100,72,82,2],crystal:[100,22,35,59],'@guard':[null,93,66,98],'@cure':[100,100,100,100]},
 formTalents:{water:{melee:{power:12},ranged:{power:16},aura:{power:62},emission:{power:32},area:{power:100}},
  crystal:{melee:{power:44,effect:92},area:{power:42,effect:100}}},
 artTalents:{'@guard':{metric:'strength',order:['basic','aura','emission'],forms:{basic:{strength:22},aura:{strength:97},emission:{strength:94}}}}};
const original=JSON.stringify(state);
assert.equal(panel(state,{hero:true}),'');
assert.doesNotMatch(panel(state),/結晶|ヒールリンク|味方HP回復|極めて高い|効果強度/);
assert.deepEqual(highlights(state).map(x=>x.spellIds),[['g'],['r']]);
assert.equal(match(state,ranged),'水属性の射程延長');assert.equal(match(state,near),'');
assert.equal(match(state,area),'');
assert.equal(match(state,guard),'防御強化の消費効率');
assert.equal(overview(state).future[0].title,'広い範囲を攻撃する水魔法');
assert.match(panel(state,{compact:true}),/遠距離の水魔法/);
assert.doesNotMatch(panel(state,{compact:true}),/範囲攻撃|これから/);
assert.equal(JSON.stringify(state),original);
// Earning the actual spell, not unlocking an element, moves its talent to the playable list.
state.spells.push(crystal,area);
assert.match(match(state,crystal),/範囲魔法による障壁/);
assert.equal(match(state,area),'水属性の範囲攻撃');assert.equal(match(state,ranged),'');
assert.equal(highlights(state).length,3);
assert.equal(overview(state).future[0].id,'@guard');
assert.doesNotMatch(panel(state,{compact:true}),/防御強化|これから|onclick/);
state.tuning={g:{artForm:'aura'}};
assert.equal(match(state,guard),'周囲型の防御強化');
assert.equal(overview(state).future.length,0);
// Old selected variant and each independently learned fixed ID must be distinct.
delete state.tuning;delete guard.artVariants;guard.fixedArtForm=true;state.fixedArtForms=true;
const wave={id:'e',core:'@guard',artForm:'emission',form:'emission',fixedArtForm:true};
state.spells.push(wave);
assert.equal(match(state,wave),'放出型の防御強化');assert.equal(match(state,guard),'');
assert.equal(overview(state).future[0].reason,'周囲型の防御強化');
state.spells.push({...area,id:'a2',name:'別の水魔法'}, {...area,id:'a3',name:'水の嵐'});
const hero=panel(state,{hero:true,ownerIndex:-1,deck:['a3']});
assert.match(hero,/giftaleOpenSpellDetail\(-1,this.dataset.spell\)/);
assert.match(hero,/水の嵐<\/span><small>装備中/);assert.match(hero,/ほか1つの魔法/);
assert(hero.indexOf('水の嵐')<hero.indexOf('タイダルウェーブ'));
assert.match(panel(state,{ownerIndex:1}),/giftaleOpenSpellDetail\(1,this.dataset.spell\)/);
Object.assign(p,{learning:state,learningDeck:['a3']});
Object.assign(ally,{learning:state,learningDeck:['e']});
const home=giftaleCharacterTalents(null),companionHome=giftaleCharacterTalents(ally);
const icons=overview(state,{hero:true}).learned.map(row=>'('+row.id+')').join('');
assert.match(home,/^<div class="talent-summary home-talents"><details(?![^>]* open[ >])/);
assert(home.includes('<summary>得意な魔法<span aria-hidden="true">'+icons+'</span></summary>'));
assert(home.includes(hero.slice(hero.indexOf('<div class="talent-highlights">'),-'</section>'.length)));
assert.match(companionHome,/<details[^>]*><summary>得意な魔法/);
assert.match(companionHome,/giftaleOpenSpellDetail\(0,this.dataset.spell\)/);
assert.doesNotMatch(hero+panel(state,{hero:true,compact:true}),/home-talents/);
const onlyFuture={...state,active:['water'],spells:[near]};
assert.match(panel(onlyFuture,{home:true}),/<details class="talent-future"[^>]*><summary>これから楽しみな才能/);
assert.equal(panel({...onlyFuture,active:[]},{home:true}),'');
assert.equal(giftaleCharacterTalents({}), ''); // don't fall back to the hero
assert.equal((panel(state,{compact:true}).match(/class="talent-spell"/g)||[]).length,2);
// A strong consumption roll on a basic skill remains valid. Range and area
// cannot help a self-only heal, or reach beyond a fixed melee or aura spell.
const self={id:'heal',core:'@heal',target:'self',form:'basic'};
const anchor={id:'aura',core:'water',form:'aura'};
const basic={...state,spells:[self,near,anchor],formTalents:{water:{...state.formTalents.water,aura:{power:45}}},talents:{'@heal':[50,100,100,50],water:[80,2,100,15]}};
assert.deepEqual(highlights(basic),[]);
assert.equal(panel(basic,{compact:true}),'');
assert.doesNotMatch(panel(basic,{compact:true}),/class="talent-spell"|装備中|onclick/);
basic.talents['@heal'][3]=95;assert.equal(match(basic,self),'ヒールの消費効率');
assert.doesNotMatch(panel(basic),/結晶/);
basic.active=[];assert.doesNotMatch(panel(basic),/水属性/);
// A character whose highest talent is still locked can see their strongest available above-midpoint magic.
const relative={...basic,talents:{...basic.talents,'@heal':[65,100,100,30]}};
assert.equal(highlights(relative)[0].id,'@heal');
assert.match(panel(relative,{compact:true}),/該当魔法：heal/);
assert.doesNotMatch(panel(relative,{compact:true}),/これから楽しみ/);
// Introduction, equipment and 4-2 dialogues identify the correct companion and real learned spell.
assert.match(panel(basic,{compact:true}),/自分自身のHPを回復する魔法/);
const names=['エリセラ','リタ'];
for(const name of names){
 const equipment=giftaleAllyEquipCard(ally,name);
 assert(equipment.includes(name+'の装備している魔法を変更可能に！'));
 assert(equipment.includes(name+'が得意な魔法'));
 assert.match(equipment,/おまかせ.*手動/);
 assert.doesNotMatch(equipment,/あなた|主人公|これから楽しみ/);
 assert.equal((equipment.match(/該当魔法：/g)||[]).length,2);
}
const light={id:'new',core:'light',form:'basic',reach:'ranged',name:'ホーリーアロー'};
const low={...state,active:[...state.active,'light'],renewalSecondary:'light',spells:[...state.spells,light],
 formTalents:{...state.formTalents,light:{ranged:{power:78,effect:30}}}};
const before=JSON.stringify(low);
assert(!highlights(low).some(row=>row.id==='light'));
const button={focus(){}},d={setAttribute(){},querySelector(){return button}};
let finished=0;
giftaleTalentDialogPage(d,low,names[0],null,()=>finished++,'そばへ駆け寄る',light);
assert.match(d.innerHTML,/エリセラの得意な魔法/);
assert.match(d.innerHTML,/talent-highlight-first[^]*?遠距離の光魔法/);
assert.equal(d.innerHTML.match(/該当魔法：([^<]+)/)[1],light.name);
assert.equal((d.innerHTML.match(/該当魔法：/g)||[]).length,2);
assert.equal(JSON.stringify(low),before);
button.onclick();assert.equal(finished,1);
low.formTalents.light.ranged.power=10;
assert.equal(panel(low,{compact:true,focusSpell:light}).match(/該当魔法：([^<]+)/)[1],light.name);
// Real generated characters, including both legacy switchable and fixed arts.
let count=0;
for(let seed=0;seed<60;seed++){
 const hero={level:1},s=learningInitCharacter(hero,seed,4,seed%2===0);
 assert.equal(panel(s,{hero:true}),'');
 for(const level of [2,8,20]){
  learningAdvance(s,level);
  const old=s.spells.find(x=>x.artVariants);
  if(old)learningTuneSave(s,old.id,{artForm:Object.keys(old.artVariants).at(-1)});
  const before=JSON.stringify(s);
  const {learned,future}=overview(s,{hero:true});
  assert(learned.length<=3&&future.length<=1);
  for(const row of learned){
   assert(row.spellIds.length>0);
   for(const id of row.spellIds){
    const spell=s.spells.find(x=>x.id===id);
    assert.equal(spell.core,row.id);
    assert.equal(match(s,spell),row.reason);
    count++;
   }
  }
  if(future.length)assert.deepEqual(future[0].spellIds,[]);
  assert.equal(JSON.stringify(s),before);
 }
}
console.log('Talent discovery: verified',count,'spell matches, selected variants, future strengths, compact view and read-only profiles');
