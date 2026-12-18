const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=fs.existsSync(path.join(__dirname,'../dist'))?path.join(__dirname,'../dist'):path.join(__dirname,'..');
const c=vm.createContext({console,Math,JSON,Set,Map});
for(const f of ['data/definitions.js','core/geometry.js','data/learning-catalog.js','core/learning.js','core/learning-tuning.js','core/learning-performance.js','core/renewal.js','core/battle.js','core/turn-flow.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),c,{filename:f});
const result=vm.runInContext(`(()=>{
 let primaries=new Set(),counts={},minDamage=Infinity,maxMp=0,minRange=Infinity,tuneCounts={},advanced=0;
 const check=(v,msg)=>{if(!v)throw Error(msg)};
 for(let seed=1;seed<=300;seed++){
  const s=learningCreate(seed),again=learningCreate(seed);check(JSON.stringify(s)===JSON.stringify(again),'determinism '+seed);
  check(s.spells.length===3,'opening count');check(s.spells[0].core===s.spells[1].core&&s.spells[2].core==='@heal','one attribute + heal');
  primaries.add(s.renewalPrimary);counts[s.renewalPrimary]=(counts[s.renewalPrimary]||0)+1;
  let p=learningPerformance(s,s.spells[0]),q=learningPerformance(s,s.spells[1]);
  minDamage=Math.min(minDamage,p.damage);maxMp=Math.max(maxMp,p.mp);minRange=Math.min(minRange,p.range);
  check(p.attack&&p.range>=2&&p.damage>=25&&p.mp<=40,'primary viability '+seed+' '+JSON.stringify(p));check(q.attack&&q.tiles>1&&q.mp<=45,'secondary viability '+seed+' '+JSON.stringify(q));
  const os=renewalOptions(s,s.spells[0]);tuneCounts[os.length-1]=(tuneCounts[os.length-1]||0)+1;
  check(os.length>=2&&os.length<=4,'options count '+seed);
  check(JSON.stringify(os)===JSON.stringify(renewalOptions(s,s.spells[0])),'fixed options');
  for(const option of os){let v=learningTunePreview(s.spells[0],option.patch);check(renewalValidPatch(s,s.spells[0],option.patch),'validator');renewalApplyTuning(s,s.spells[0],option.patch);check(learningEffectiveSpell(s,s.spells[0].id).stats.strength===v.stats.strength,'apply')}
  renewalApplyTuning(s,s.spells[0],{});check(!s.tuning?.[s.spells[0].id],'reset');
  const learnt=learningAdvance(s,2);check(learnt.some(x=>x.core!==s.renewalPrimary),'new lvl2 spell');
  check(new Set(s.spells.map(x=>x.id)).size===s.spells.length,'unique ids');learningAdvance(s,8);check(s.processedLevel===8,'level progression');advanced++;
 }
 return {generated:300,attributes:primaries.size,counts,minDamage,maxMp,minRange,tuneCounts,advanced};
})()`,c);
console.log(result);assert.equal(result.generated,300);assert.ok(result.attributes>=8);

assert.equal(vm.runInContext("(()=>{let won=false;clearFloor({tutorial:true,id:0,floor:0},{end(v){won=v}});return won})()",c),true);
