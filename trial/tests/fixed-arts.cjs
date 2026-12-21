// New campaigns learn each eligible art form separately; old campaigns retain their variant IDs.
const fs=require('node:fs'),assert=require('node:assert/strict');
const files=['data/learning-catalog','core/learning','core/learning-performance','core/learning-tuning','core/renewal','core/learning-battle','core/party-journey'];
const api=Function(files.map(f=>fs.readFileSync('dist/'+f+'.js','utf8')).join('\n')+`
 const learnDef=s=>[...learningAttributes,...learningArts].find(a=>a.id===s.core);
 const learningAutoDeck=()=>{throw Error('fallback not needed')};
 return {giftaleCompanionAuto,learningCreate,learningAdvance,learningPerformance,learningTunePreview,learningTuneSave,learningEffectiveSpell,renewalOptions,learningInitCharacter};
`)();
let firstWasBest=0,firstWasNotBest=0,checked=0,placedWalls=0;
for(let seed=0;seed<32;seed++){
 const hero={level:1},s=api.learningInitCharacter(hero,seed,4,true);
 const old=api.learningCreate(seed,false,3,4),replayed=api.learningCreate(seed,false,3,4,true);
 for(let level=2;level<=36;level++)api.learningAdvance(s,level);
 api.learningAdvance(replayed,36);api.learningAdvance(old,36);
 assert.deepEqual(s.spells,replayed.spells);
 assert.equal(s.attackFormsVersion,2);
 assert(!Object.values(s.formTalents).some(forms=>forms.placement));
 for(const spell of s.spells)if(spell.form==='placement'){
  assert.equal(spell.core,'@wall');placedWalls++;
 }
 assert.equal(new Set(s.spells.map(x=>x.id)).size,s.spells.length);
 assert(s.spells.filter(x=>x.artForm).every(x=>x.fixedArtForm&&!x.artVariants));
 assert(old.spells.some(x=>x.artVariants));
 const n={learning:s,level:36,hp:200,mp:200,power:180,uses:{},spellUses:{}};
 const deck=api.giftaleCompanionAuto({},n);
 assert.deepEqual(deck,api.giftaleCompanionAuto({},n));
 assert.equal(new Set(deck).size,6);
 assert(s.active.every(core=>deck.some(id=>s.spells.find(x=>x.id===id)?.core===core)));
 assert(deck.some(id=>api.learningPerformance(s,api.learningEffectiveSpell(s,id),n).tiles>1));
 assert(deck.some(id=>s.spells.find(x=>x.id===id)?.core==='@heal'));
 assert(deck.every(id=>api.learningPerformance(s,api.learningEffectiveSpell(s,id),n).mp<=n.mp));
 for(const [core,art] of Object.entries(s.artTalents)){
  const learned=s.spells.filter(x=>x.core===core);
  if(!learned.length)continue;
  assert.equal(new Set(learned.map(x=>x.artForm)).size,learned.length);
  if(learned[0].level+6>36)continue;
  const rank=k=>art.metric?art.forms[k].strength:(k==='basic'||k==='self')?s.talents[core][2]:s.talents[core][1];
  const best=[...art.order].sort((a,b)=>rank(b)-rank(a))[0];
  if(learned[0].artForm===best)firstWasBest++;else firstWasNotBest++;
  assert(learned.slice(0,3).some(x=>x.artForm===best),'best not acquired by third opportunity');
  assert(learned.every((spell,i)=>spell.level===learned[0].level+3*i));
  for(const spell of learned){
   const performance=api.learningPerformance(s,spell,{hp:100,mp:100,power:100});
   assert(Number.isFinite(performance.mp));
   const other=art.order.find(k=>k!==spell.artForm);
   assert.throws(()=>api.learningTunePreview(spell,{artForm:other}));
   const option=api.renewalOptions(s,spell)[1];
   if(option){
    const before=learned.filter(x=>x.id!==spell.id).map(x=>api.learningEffectiveSpell(s,x.id));
    api.learningTuneSave(s,spell.id,option.patch);
    assert.deepEqual(learned.filter(x=>x.id!==spell.id).map(x=>api.learningEffectiveSpell(s,x.id)),before);
   }
  }
  checked++;
 }
}
assert(placedWalls>0);
assert(firstWasBest>0&&firstWasNotBest>0&&checked>20);
console.log('PASS: fixed art forms, weighted first draw, guaranteed specialty within three, deterministic replay, distinct tuning and IDs, legacy variant compatibility');
