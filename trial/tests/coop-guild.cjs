// node tests/coop-guild.cjs — validate actual combat previews without cloud/storage.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync('dist/'+f+'.js','utf8');
const ctx=vm.createContext({assert,console});
for(const f of ['data/learning-catalog','core/learning','core/learning-tuning','core/learning-performance',
 'core/renewal','core/geometry','core/battle','core/effects','core/learning-effects','core/learning-battle','core/friends','ui/talent-discovery','core/coop-guild']){
 vm.runInContext(read(f),ctx,{filename:f+'.js'});
}
vm.runInContext([read('game'),read('ui/avatars')].join('\n').split('\n')
 .filter(l=>/^function (avatarData|learnDef|partyMember)\(|^const avatarPalettes=/.test(l)).join('\n'),ctx);
vm.runInContext(`
const endgamePart=()=>false,storyWardrobeItem=()=>false,cosmeticParts=()=>[],endgameAuraData=[];
const learnEffectNames={},learnName=s=>s.core,styleCast=()=>{},styleDamage=()=>{},
 achievementAdd=()=>{},achievementMax=()=>{},endgameBossAbilities=()=>[],
 endgameDamageFactor=()=>1,endgameResistance=()=>null;
const ids=coopGuild.map(n=>n.id);
assert.equal(new Set(ids).size,16);
assert.equal(new Set(coopGuild.map(n=>n.name)).size,16);
assert.deepEqual([...new Set(coopGuild.map(n=>n.core))].sort(),learningAttributes.filter(a=>a.tier!=='rare').map(a=>a.id).sort());
assert.equal(new Set(coopGuild.map(n=>JSON.stringify(coopGuildBuild(n.id,11).appearance))).size,16);
assert.throws(()=>coopGuildBuild('unknown',11));
assert.throws(()=>coopGuildBuild('wind-line',0));
const first=coopGuildDraw(4,[],()=>.5,true);
assert.deepEqual(first.slice(0,2).map(n=>n.attack),['ranged','emission']);
assert.deepEqual(first.slice(0,2).map(n=>n.core),['wind','wind']);
assert.equal(new Set(first.map(n=>n.id)).size,4);
assert.equal(coopGuildDraw(4,ids).length,0);
assert.equal(coopGuildDraw(3,ids.slice(2),()=>0,true).length,2);
assert(!coopGuildDraw(30,['wind-line'],()=>.75,true).some(n=>n.id==='wind-line'));
assert.notDeepEqual(coopGuildDraw(4,[],()=>0),coopGuildDraw(4,[],()=>.9));
for(const n of coopGuild){
 const initial=coopGuildBuild(n.id,11);
 for(const lv of [1,8,11,20,50,100]){
  const c=coopGuildBuild(n.id,lv),l=c.learning;
  assert.equal(c.level,lv);
  assert.equal(c.hp+c.mp+c.power+c.defense,400+12*(lv-1));
  assert(c.friendGuest&&c.guildId===n.id);
  assert.deepEqual(c.appearance,initial.appearance);
  assert.deepEqual(l.active,[n.core]);
  assert.deepEqual(c.learningDeck,l.spells.map(s=>s.id));
  assert(c.learningDeck.length<=6&&new Set(c.learningDeck).size===c.learningDeck.length);
  assert.equal(learningFormKey(l.spells[0]),n.attack);
  assert.equal(giftaleTalentOverview(l).learned[0].id,n.support||n.core,n.id);
  assert(!giftaleTalentOverview(l).future.length);
  const party=partyMember(c,c.name,3);
  Object.assign(party,{walls:[],fields:[],enemies:[]});
  for(const id of party.deck){
   const spell=learningEffectiveSpell(l,id),self=spell.target==='self'||spell.form==='aura';
   const {s,c:v,cells}=learningBattlePreview(c,party,id,self?party.pos:party.aim);
   assert(cells.length&&Number.isFinite(v.damage)&&Number.isFinite(v.strength),n.id);
   assert(v.mp>=0&&v.mp<=c.mp&&v.hpCost<c.hp);
   const def=learnDef(s);
   assert(!def.retired);
   if(v.attack){
    assert.equal(s.core,n.core);
    assert(v.damage>0&&learningAllowedForms(def,11).includes(s.form));
    assert(s.form!=='placement');
   }else if(s.artForm)assert(learningArtPool(def).includes(s.artForm)&&s.fixedArtForm);
   if(id===party.selected){
    if(n.id==='wind-line')assert(s.shape==='line'&&v.tiles>=2);
    if(n.id==='wind-ranger'&&lv>=8)assert(v.range>=4);
    if(n.id==='thunder')assert(v.mp<=10);
   }
   if(lv===11){
    const actor=partyMember(c,c.name,3),ally=partyMember(c,'仲間',4);
    ally.hp=ally.mp=5;ally.effects.burn={q:1,n:1};
    const enemy={id:'slime',name:'スライム',x:3,y:5,hp:1000,max:1000,atk:20,turn:0,pattern:0,effects:{}};
    const b={...actor,phase:'magic',turn:0,log:[],fields:[],walls:[],enemies:[enemy],party:[actor,ally],actor:0,
     aim:self?actor.pos:s.target==='ally'?ally.pos:actor.aim};
    assert.equal(learningResolveCast(c,b,id,{random:()=>0}).next().value,true,id);
    if(v.attack)assert(enemy.hp<1000);
    if(n.core==='crystal'&&id===actor.selected)assert(ally.effects.shield);
    if(s.core==='@guard')assert(ally.effects.guard);
    if(s.core==='@supply')assert(ally.mp>5);
    if(s.core==='@cure')assert(ally.hp>5);
    if(s.core==='@clean')assert(!ally.effects.burn);
    assert.deepEqual(c.uses,{});assert.deepEqual(c.spellUses,{});
   }
  }
  l.spells[0].stats.strength=0;c.hp=0;c.uses[n.core]=7;c.appearance.hair=999;
 }
 assert.deepEqual(coopGuildBuild(n.id,11),initial);
}
`,ctx);
console.log('Guild roster, draw, party, balance, talent matches, combat previews and isolation OK.');
