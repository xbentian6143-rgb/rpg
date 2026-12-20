const fs=require('fs'),assert=require('assert/strict');
const read=base=>Function(['data/learning-catalog','core/learning','core/learning-performance','core/learning-tuning','core/renewal'].map(f=>fs.readFileSync(base+'/'+f+'.js','utf8')).join('\n')+';return {learningCreate,learningAdvance,retireEffectBuff,renewalOptions,learningEffectiveSpell,learningPerformance,learningArts,renewalValidPatch,renewalUpgradeCharacter,learningTuneSave};')();
// V5 reference = auto-learning/ at 08c2b5110d24a0bbf4c8e09aa770551cb80b02aa
const a=read(process.env.GIFTALE_V5_DIR||'../v5-source'),b=read('dist');
const gone=['@movebuff','@rangebuff','@slow','@erode'];
const build=(obj,k,v,l)=>{let c={learning:obj.learningCreate(k,v===1,v===1?2:v),level:l};obj.learningAdvance(c.learning,l);obj.retireEffectBuff(c);return c;};
const count={};let total=0,transferred=0,unchanged=0,slots=0,success=0;
const iterations=Number(process.argv[2])||48;
for(let k=0;k<iterations;k++){
 const v=k%3+1,l=70,mid=k%2?17:54;
 const old=build(a,k,v,mid),fresh=build(b,k,v,l);
 const upg=structuredClone(old),x=upg.learning;
 x.tuning={ghost:{bad:true}};
 upg.learningDeck=['ghost',...x.spells.slice(-6).map(s=>s.id)];
 upg.spellUses={};upg.uses={};
 slots+=x.arts.filter(id=>gone.includes(id)).length;
 for(const s of x.spells){
  const t=fresh.learning.spells.find(t=>t.id===s.id);
  if(!gone.includes(s.core)){
   assert.deepEqual(t,s,'same spell '+[k,v,s.id]);unchanged++;
   if(s.id==='learn-1-0'){let opts=a.renewalOptions(x,s);if(opts.length>1)a.learningTuneSave(x,s.id,opts[1].patch)}
   continue;
  }
  assert(!gone.includes(t.core));
  upg.uses[s.core]=14;upg.spellUses[s.id]=6;
  count[s.core]=(count[s.core]||0)+1;
  const patches=a.renewalOptions(x,s).slice(1).map(c=>c.patch),transfer=patches.find(p=>b.renewalValidPatch(fresh.learning,t,p));
  if(transfer&&!(k%4)){x.tuning[s.id]=transfer;transferred++}
  else x.tuning[s.id]={delta:{duration:88}};
 }
 const before=structuredClone(upg);
 if(k%2)b.renewalUpgradeCharacter(upg); else b.learningAdvance(x,mid);
 b.retireEffectBuff(upg);const copy=structuredClone(upg);b.retireEffectBuff(upg);assert.deepEqual(copy,upg);
 assert(!x.tuning.ghost);
 assert.deepEqual(upg.learningDeck,before.learningDeck.slice(1));
 assert.deepEqual(upg.spellUses,before.spellUses);
 assert.deepEqual(x.tuning['learn-1-0'],before.learning.tuning['learn-1-0']);
 assert.deepEqual(x.active,old.learning.active);
 assert.deepEqual(x.talents,old.learning.talents);
 assert.deepEqual(x.arts,fresh.learning.arts);
 assert.equal(x.arts.length,old.learning.arts.length);
 assert(!x.arts.some(id=>gone.includes(id)));
 assert(!x.spells.some(s=>gone.includes(s.core)));
 for(const s of x.spells){
  const prev=before.learning.spells.find(t=>t.id===s.id);if(!gone.includes(prev.core))continue;
  assert.equal(upg.uses[s.core],14);
  assert.equal(b.renewalValidPatch(x,s,before.learning.tuning[s.id]),!!x.tuning[s.id]);
  assert(b.learningPerformance(x,s).hpCost<100);
  assert(b.learningPerformance(x,s).mp<=Math.min(110,48+s.level*1.5));
  assert(b.learningArts.some(t=>t.id===s.core&&s.level>=t.level&&!t.retired));success++;
 }
 b.learningAdvance(x,l);a.learningAdvance(old.learning,l);
 assert.deepEqual(x.spells,fresh.learning.spells,'same as fresh '+[k,v]);
 assert.equal(x.spells.length,old.learning.spells.length);
 for(const s of old.learning.spells)if(!gone.includes(s.core))assert.deepEqual(x.spells.find(t=>t.id===s.id),s);
 for(const s of x.spells)b.learningEffectiveSpell(x,s.id);
 total++;
}
console.log({total,slots,success,transferred,unchanged,count});
