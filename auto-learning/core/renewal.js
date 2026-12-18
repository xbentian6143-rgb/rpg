// Giftale renewal V1: deterministic opening spell kit and fixed, reversible tuning options.
// This layer uses the existing learningPerformance and learningTunePreview validators.
const renewalFieldNames={strength:'威力・効果',efficiency:'消費軽減',range:'射程',area:'範囲',duration:'持続'};
const renewalTalentIndex={strength:0,efficiency:3,range:2,area:1,duration:-1};
function renewalHash(s){let n=2166136261;for(const c of String(s))n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0}
function renewalInitialSpells(state){
 const r=learningRandom(state.seed^0x51ea71f1);
 // Retain each character's original attribute/talent draw; learn only one of its special attributes at birth.
 const original=state.spells.find(s=>s.level===1&&!s.core.startsWith('@')&&learningAttributes.find(a=>a.id===s.core)?.tier!=='basic');
 const pool=learningAttributes.filter(a=>state.active.includes(a.id)&&a.tier!=='basic'&&a.id!=='space');
 const a=pool.find(a=>a.id===original?.core)||learningPick(pool.length?pool:learningAttributes.filter(a=>state.active.includes(a.id)&&a.tier==='basic'),a=>1+learningMean(state.talents[a.id]),r);
 const talent=state.talents[a.id],baseCost=a.tier==='basic'?3:a.tier==='advanced'?5:7;
 const mk=(form,shape,stats,budget)=>({core:a.id,level:1,form,shape,budget,stats:{strength:0,efficiency:0,range:0,area:0,duration:0,...stats},target:'enemy'});
 // Fixed construction budget, with talent-dependent distribution and a minimum usable reach/damage/MP envelope.
 const budget=12, choices=[]; 
 for(let strength=0;strength<=8;strength++)for(let efficiency=0;efficiency<=8;efficiency++)for(let range=0;range<=5;range++){
  if(baseCost+strength+efficiency+range!==budget)continue;
  const s=mk('basic','point',{strength,efficiency,range},budget),v=learningPerformance(state,s);
  if(v.range<2||v.damage<30||v.mp>32)continue;
  choices.push({s,w:1+strength*(.15+talent[0]/100)+efficiency*(.15+talent[3]/100)+range*(.15+talent[2]/100),v});
 }
 let main=choices.length?learningPick(choices,x=>x.w,r).s:mk('basic','point',{strength:2,efficiency:1,range:3},Math.max(budget,baseCost+6));
 // The second spell demonstrates another use of the same attribute: area or directional attack.
 const alternate=[];
 for(let i=0;i<96;i++){
  const s=learningCandidate(state,a,1,r);if(!s||!['area','emission','aura'].includes(s.form))continue;
  const v=learningPerformance(state,s);if(v.tiles>=3&&v.damage>=13&&v.mp<=39)alternate.push({s,w:1+talent[1]/100*v.tiles/5+(v.range>1?talent[2]/100:0)});
 }
 // If random construction is too expensive, find a valid low-cost two-or-more-tile option
 // with the same construction-cost model. Prefer a small increase in budget only when necessary.
 for(let budget=12;!alternate.length&&budget<=16;budget++){
  for(const form of learningAllowedForms(a,1).filter(f=>['area','emission','aura'].includes(f)))for(const shape of learningShape[form]){
   const cost=baseCost+learningFormCost(a,form);
   for(let strength=0;strength<=5;strength++)for(let efficiency=0;efficiency<=8;efficiency++)for(let range=0;range<=(form==='area'?3:0);range++){
    const area=budget-cost-strength-efficiency-range;if(area<0||area>4)continue;
    const s=mk(form,shape,{strength,efficiency,range,area},budget),v=learningPerformance(state,s);
    if(v.tiles>=2&&v.damage>=13&&v.mp<=39)alternate.push({s,w:1+talent[1]/100*v.tiles/5+(v.range>1?talent[2]/100:0)});
   }
  }
 }
 const side=alternate.length?learningPick(alternate,x=>x.w,r).s:mk('aura','cross',{strength:0,efficiency:8},baseCost+learningFormCost(a,'aura')+8);
 const heal={id:'learn-1-2',core:'@heal',level:1,form:'basic',shape:'point',budget:10,stats:{strength:1,efficiency:2,range:0,area:0,duration:0},target:'self'};
 state.spells=[{...main,id:'learn-1-0'},{...side,id:'learn-1-1'},heal];state.renewalVersion=1;state.renewalPrimary=a.id;state.nextSpellSerial=3;
 return state;
}
function renewalPatchKey(spell,patch={}){const s=learningTunePreview(spell,patch);return JSON.stringify([s.shape,...Object.keys(spell.stats).map(k=>s.stats[k])])}
function renewalPerformanceKey(v){return JSON.stringify([v.damage,v.mp,v.hpCost,v.range,v.tiles,v.duration,Math.round(v.strength*1000),v.special])}
function renewalOptions(state,spell){
 const fields=learningTuneFields(spell),base=learningPerformance(state,spell),t=state.talents[spell.core],r=learningRandom((state.seed^renewalHash(spell.id)^0x42c145f9)>>>0),seen=new Set([renewalPerformanceKey(base)]),all=[];
 const vector=v=>[v.damage,-v.mp,-v.hpCost,v.range,v.tiles,v.duration,v.strength];
 // Enumerate paired transfers, always from base (never stack), reject invisible or strictly-better/worse outcomes.
 for(const up of fields)for(const down of fields)if(up!==down)for(let n=1;n<=Math.max(1,Math.min(4,Math.floor(spell.budget*.3)));n++){
  const patch={delta:{[up]:n,[down]:-n}};
  try{
   const result=learningTunePreview(spell,patch),v=learningPerformance(state,result),x=vector(base),y=vector(v),key=renewalPerformanceKey(v);
   const visible=y.slice(0,6).some((z,i)=>z!==x[i])||Math.abs(y[6]-x[6])>.05;
   if(!visible||seen.has(key)||!y.some((z,i)=>z>x[i]+.0001)||!y.some((z,i)=>z<x[i]-.0001))continue;
   // A physical trap (zero damage or zero MP efficiency) is not offered as a viable attack.
   if(base.attack&&(v.damage<Math.max(1,Math.floor(base.damage*.45))||v.mp>Math.max(45,base.mp*1.8)))continue;
   seen.add(key);const aptitude=renewalTalentIndex[up];all.push({patch,up,down,n,weight:(aptitude<0?50:t[aptitude]||0)+35*r()+n*8});
  }catch{}
 }
 // Present distinct upgrades first; deterministic based on seed, base spell and talent.
 all.sort((a,b)=>b.weight-a.weight);let choices=[],used=new Set();
 for(const c of all)if(!used.has(c.up)&&choices.length<3){choices.push(c);used.add(c.up)}
 for(const c of all)if(choices.length<3&&!choices.includes(c))choices.push(c);
 return [{patch:{},up:null,down:null},...choices];
}
function renewalOptionName(c,state,spell,ch){
 if(!c?.up)return '未改良（習得時の性能）';
 if(!state||!spell)return '性能交換型';
 const a=learningPerformance(state,spell,ch),b=learningPerformance(state,learningTunePreview(spell,c.patch),ch);
 const metrics=[['威力',b.damage-a.damage],['消費MP',a.mp-b.mp],['最大HP消費',a.hpCost-b.hpCost],['射程',b.range-a.range],['範囲',b.tiles-a.tiles],['持続',b.duration-a.duration],['効果',b.strength-a.strength]];
 const preferred={strength:'威力',efficiency:'消費MP',range:'射程',area:'範囲',duration:'持続'}[c.up];
 const plus=metrics.find(([k,v])=>k===preferred&&v>0)||metrics.find(([,v])=>v>0);
 const minus=metrics.find(([,v])=>v<0);
 return (plus?plus[0]+'重視':'性能交換')+'型'+(minus?'（'+minus[0]+'と交換）':'');
}
function renewalValidPatch(state,spell,patch){let k;try{k=renewalPatchKey(spell,patch)}catch{return false}return renewalOptions(state,spell).some(c=>renewalPatchKey(spell,c.patch)===k)}
function renewalApplyTuning(state,spell,patch){if(!renewalValidPatch(state,spell,patch))throw Error('選択肢にない改良です');if(renewalPatchKey(spell,patch)===renewalPatchKey(spell,{})){learningTuneReset(state,spell.id);return spell}return learningTuneSave(state,spell.id,patch)}
function renewalEarlyResistance(e,raw,core){
 // Enemy species have a consistent resistance throughout the game (including the bestiary).
 if(e.id==='slime')return 1;
 if(['goblin','golem'].includes(e.id))return raw<1?.8:raw>1?1.4:1;
 if(['wolf','spider','forest_lord','fire_lizard','flame_soldier','flame_dragon'].includes(e.id))return raw<1?.55:Math.min(2,raw);
 return raw;
}
