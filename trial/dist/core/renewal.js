// Giftale renewal V3: deterministic opening spell kit and fixed, reversible tuning options.
// This layer uses the existing learningPerformance and learningTunePreview validators.
const renewalFieldNames={strength:'威力・効果',efficiency:'消費軽減',range:'射程',area:'範囲',duration:'持続'};
const renewalTalentIndex={strength:0,efficiency:3,range:2,area:1,duration:-1};
function renewalHash(s){let n=2166136261;for(const c of String(s))n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0}
function renewalInitialSpells(state,legacyOpening=false,openingVersion=3){
 const r=learningRandom(state.seed^0x51ea71f1);
 // V3 begins with a basic element. Keep the previous opening generator for existing companions.
 const original=state.spells.find(s=>s.level===1&&!s.core.startsWith('@')&&learningAttributes.find(a=>a.id===s.core)?.tier!=='basic');
 const pool=learningAttributes.filter(a=>state.active.includes(a.id)&&a.tier!=='basic'&&a.id!=='space');
 const fallback=legacyOpening?learningAttributes.filter(a=>state.active.includes(a.id)&&a.tier==='basic'):learningAttributes.filter(a=>a.tier==='advanced'&&learningMean(state.talents[a.id])>=45);
 const a=state.talentRules>=2&&state.renewalPrimary?learningAttributes.find(a=>a.id===state.renewalPrimary):openingVersion===3
  ?learningPick(learningAttributes.filter(a=>a.tier==='basic'),a=>1+learningMean(state.talents[a.id]),r)
  :pool.find(a=>a.id===original?.core)||learningPick(pool.length?pool:fallback.length?fallback:learningAttributes.filter(a=>a.tier==='advanced'),a=>1+learningMean(state.talents[a.id]),r);
 if(openingVersion===3)state.renewalOpeningVersion=3;
 const talent=state.talentRules>=3?learningSpellTalents(state,{core:a.id,form:'basic',reach:'ranged'}):state.talents[a.id],baseCost=a.tier==='basic'?3:a.tier==='advanced'?5:7;
 const mk=(form,shape,stats,budget)=>({core:a.id,level:1,form,shape,budget,stats:{strength:0,efficiency:0,range:0,area:0,duration:0,...stats},target:'enemy',...(state.talentRules>=2&&form==='basic'?{reach:'ranged'}:{})});
 // Fixed construction budget, with talent-dependent distribution and a minimum usable reach/damage/MP envelope.
 const budget=12, choices=[]; 
 for(let strength=0;strength<=8;strength++)for(let efficiency=0;efficiency<=8;efficiency++)for(let range=0;range<=5;range++){
  if(baseCost+strength+efficiency+range!==budget)continue;
  const s=mk('basic','point',{strength,efficiency,range},budget),v=learningAcquisitionPerformance(state,s);
  if(v.range<2||v.damage<30||v.mp>32)continue;
  choices.push({s,w:1+strength*(.15+talent[0]/100)+efficiency*(.15+talent[3]/100)+range*(.15+talent[2]/100),v});
 }
 let main=choices.length?learningPick(choices,x=>x.w,r).s:mk('basic','point',{strength:2,efficiency:1,range:3},Math.max(budget,baseCost+6));
 // The second spell demonstrates another use of the same attribute: area or directional attack.
 const alternate=[];
 for(let i=0;i<96;i++){
  const s=learningCandidate(state,a,1,r);if(!s||!['area','emission','aura'].includes(s.form))continue;
  const v=learningAcquisitionPerformance(state,s);if(v.tiles>=3&&v.damage>=13&&v.mp<=39)alternate.push({s,w:1+talent[1]/100*v.tiles/5+(v.range>1?talent[2]/100:0)});
 }
 // If random construction is too expensive, find a valid low-cost two-or-more-tile option
 // with the same construction-cost model. Prefer a small increase in budget only when necessary.
 for(let budget=12;!alternate.length&&budget<=16;budget++){
  for(const form of learningAllowedForms(a,1).filter(f=>['area','emission','aura'].includes(f)))for(const shape of learningShape[form]){
   const cost=baseCost+learningFormCost(a,form);
   for(let strength=0;strength<=5;strength++)for(let efficiency=0;efficiency<=8;efficiency++)for(let range=0;range<=(form==='area'?3:0);range++){
    const area=budget-cost-strength-efficiency-range;if(area<0||area>4)continue;
    const s=mk(form,shape,{strength,efficiency,range,area},budget),v=learningAcquisitionPerformance(state,s);
    if(v.tiles>=2&&v.damage>=13&&v.mp<=39)alternate.push({s,w:1+talent[1]/100*v.tiles/5+(v.range>1?talent[2]/100:0)});
   }
  }
 }
 const side=alternate.length?learningPick(alternate,x=>x.w,r).s:mk('aura','cross',{strength:0,efficiency:8},baseCost+learningFormCost(a,'aura')+8);
 const heal={id:'learn-1-2',core:'@heal',level:1,form:'basic',shape:'point',budget:10,stats:{strength:1,efficiency:2,range:0,area:0,duration:0},target:'self'};
 state.spells=[{...main,id:'learn-1-0'},{...side,id:'learn-1-1'},heal];state.renewalVersion=1;state.renewalPrimary=a.id;state.nextSpellSerial=3;
 return state;
}
// The original seed and talent distribution are retained. Only the two usable attack cores remain.
function renewalLevelRandom(state,level){return learningRandom((state.seed^Math.imul(level,0x9e3779b9)^(state.magicRevision===2?0x116b2d4f:0))>>>0)}
function renewalSecondaryDraw(state,r=renewalLevelRandom(state,2)){
 let choices;
 if(state.renewalOpeningVersion===3){
  // Draw from the character's original upper/rare talent pool. Space is not an early attack option.
  choices=learningAttributes.filter(a=>state.active.includes(a.id)&&a.tier!=='basic'&&a.id!=='space');
  if(!choices.length)choices=learningAttributes.filter(a=>a.tier==='advanced'&&learningMean(state.talents[a.id])>=45);
  if(!choices.length)choices=learningAttributes.filter(a=>a.tier==='advanced');
 }else choices=learningAttributes.filter(a=>a.tier==='basic'&&a.id!==state.renewalPrimary);
 return learningPick(choices,a=>1+learningMean(state.talents[a.id]),r).id;
}
function renewalLimitAttributes(state){
 if(state.renewalVersion===2)return state;
 const primary=state.renewalPrimary||state.spells.find(s=>!s.core.startsWith('@'))?.core;
 state.renewalPrimary=primary;
 const learned=state.spells.find(s=>s.level===2&&!s.core.startsWith('@')&&s.core!==primary);
 state.renewalSecondary=learned?.core||state.renewalSecondary||renewalSecondaryDraw(state);
 state.active=[primary,state.renewalSecondary];
 state.renewalVersion=2;
 return state;
}
// Lv2 awakening must be usable in the next battle, not only a costly short-range novelty.
function renewalAwakeningSpell(state,a,level,r){
 for(let i=0;i<100;i++){
  const s=learningCandidate(state,a,level,r);if(!s)continue;
  const v=learningAcquisitionPerformance(state,s);
  if(v.attack&&v.effect&&v.range>=2&&v.damage>=25&&v.mp<=40)return s;
 }
 const base=a.tier==='advanced'?5:7,choices=[];
 for(let budget=12;!choices.length&&budget<=18;budget++)for(let strength=0;strength<=8;strength++)for(let range=0;range<=5;range++){
  const efficiency=budget-base-strength-range;if(efficiency<0||efficiency>8)continue;
  const s={core:a.id,level,form:'basic',shape:'point',budget,stats:{strength,efficiency,range,area:0,duration:0},target:'enemy',...(state.talentRules>=2?{reach:'ranged'}:{})},v=learningAcquisitionPerformance(state,s);
  if(v.damage>=25&&v.range>=2&&v.mp<=40)choices.push(s);
 }
 if(choices.length)return learningPick(choices,()=>1,r);
 return null;
}
function renewalLearningLevel(level){
 return level>=1&&(level<=5||level<=15&&(level-5)%2===0||level<=30&&level>15&&(level-15)%3===0||level>30&&(level-30)%4===0);
}
function renewalArtTarget(level){return +(level>=4)+ +(level>=9)+ +(level>=21)+Math.max(0,Math.floor((level-21)/16))}
function renewalAddSpell(state,s,level,added){
 s.id='learn-'+level+'-'+(state.nextSpellSerial??state.spells.length);
 state.nextSpellSerial=(state.nextSpellSerial??state.spells.length)+1;
 state.spells.push(s);added.push(s);
}
function renewalNextSpell(state,level,r){
 const old=state.spells,artCount=new Set(old.filter(s=>s.core.startsWith('@')&&!['@heal','@mana'].includes(s.core)).map(s=>s.core)).size;
 // Keep the original slot's draw order, weight, level and MP test so changing
 // one art never changes the other spells of a companion recreated from a seed.
 const slots=state.artReplacements||{},moved=new Set(Object.values(slots));
 const availableArts=learningArts.filter(a=>{
  const id=slots[a.id]||a.id;
  return a.tier!=='basic'&&(!a.retired||slots[a.id])&&!moved.has(a.id)&&state.arts.includes(id)&&a.level<=level&&!old.some(s=>s.core===id);
 });
 if(artCount<renewalArtTarget(level)&&availableArts.length){
  const a=learningPick(availableArts,a=>{
   if(state.talentRules===4)return 10+learningArtAptitude(state,a)+Math.max(...state.talents[a.id].filter(Number.isFinite));
   return 10+learningMean(state.talents[a.id])+Math.max(...state.talents[a.id]);
  },r);
  if(state.talentRules===4)return learningNewArt(state,a,level);
  for(let i=0;i<40;i++){const s=learningCandidate(state,a,level,r);if(s&&learningAcquisitionPerformance(state,s).mp<=Math.min(110,48+level*1.5))return slots[a.id]?learningReplacementSpell(state,slots[a.id],level):s}
 }
 const cores=learningAttributes.filter(a=>state.active.includes(a.id));
 const count=a=>old.filter(s=>s.core===a.id).length;
 const preferred=learningPick(cores,a=>(10+learningMean(state.talents[a.id]))/(1+count(a))**2,r);
 // Prefer distinct forms/shapes or a significant performance trade-off over tiny variations.
 const candidates=[];
 for(const a of [preferred,...cores.filter(a=>a!==preferred)]){
  const known=old.filter(s=>s.core===a.id);
  for(let i=0;i<48;i++){
   const s=learningCandidate(state,a,level,r);
   if(!s||known.some(o=>learningDominated(s,o)))continue;
   const v=learningAcquisitionPerformance(state,s);if(!v.attack||v.damage<15||v.mp>Math.min(110,44+level*1.5)||v.range===0&&v.tiles<2)continue;
   const same=known.filter(o=>o.form===s.form&&o.shape===s.shape&&(!s.reach||o.reach===s.reach));
   const near=same.some(o=>{const w=learningAcquisitionPerformance(state,o);return w.range===v.range&&w.tiles===v.tiles&&w.duration===v.duration&&Math.abs(w.damage-v.damage)<=Math.max(5,w.damage*.10)&&Math.abs(w.mp-v.mp)<=Math.max(2,w.mp*.12)});
   if(near)continue;
   const newForm=!known.some(o=>o.form===s.form&&(!s.reach||o.reach===s.reach)),newShape=!same.length;
   candidates.push({s,score:(a===preferred?20:0)+(newForm?55:newShape?24:0)+r()*28+Math.min(12,v.damage/Math.max(1,v.mp))});
  }
 }
 candidates.sort((a,b)=>b.score-a.score);
 return candidates[0]?.s||null;
}
// Migrate V1 local characters without rerolling their identity or first two learned attributes.
// Rules from Lv3 onward change, so rebuild later spells and only preserve tuning/proficiency of exact spell matches.
function renewalUpgradeCharacter(ch){
 const old=ch.learning;if(!old)return false;
 if(old.renewalVersion===2){
  // Companions rebuild their whole spellbook on demand. Store the boundary
  // once so an old spell keeps its roll and all subsequent levels use the
  // new attack pool. No existing spell, talent or tuning is recalculated.
  if(old.talentRules>=3&&old.attackFormsVersion!==2){
   old.legacyPlacementThrough??=old.processedLevel;
   for(const member of [ch.companion,...(ch.extraCompanions||[])])
    if(member&&member.attackFormsVersion!==2)member.legacyPlacementThrough??=ch.level;
  }
  return learningMigrateArts(old);
 }
 const opening=old.spells.filter(s=>s.level<=2&&s.core!=='@effectbuff');
 if(!opening.length)return false;
 const state={...old,spells:opening.map(s=>JSON.parse(JSON.stringify(s))),tuning:{},processedLevel:Math.min(ch.level,2),nextSpellSerial:opening.length,renewalVersion:1};
 renewalLimitAttributes(state);
 learningAdvance(state,ch.level);
 const retained=new Set(state.spells.filter(s=>{const prev=old.spells.find(o=>o.id===s.id);return prev&&JSON.stringify(prev)===JSON.stringify(s)}).map(s=>s.id));
 for(const [id,patch] of Object.entries(old.tuning||{}))if(retained.has(id)){const spell=state.spells.find(s=>s.id===id);try{if(renewalValidPatch(state,spell,patch))state.tuning[id]=patch}catch{}}
 ch.learning=state;ch.spellUses=Object.fromEntries(Object.entries(ch.spellUses||{}).filter(([id])=>retained.has(id)));
 const ids=new Set(state.spells.map(s=>s.id));ch.learningDeck=(ch.learningDeck||[]).filter(id=>retained.has(id));
 if(!ch.learningDeck.length)ch.learningDeck=state.spells.slice(0,6).map(s=>s.id);
 else for(const s of state.spells)if(ch.learningDeck.length<Math.min(6,state.spells.length)&&ids.has(s.id)&&!ch.learningDeck.includes(s.id))ch.learningDeck.push(s.id);
 for(const owner of [ch.companion,...(ch.extraCompanions||[])].filter(Boolean)){
  owner.renewalLegacyOpening=true;
  // V1 and V2 use the same first five spell IDs. Later spells are regenerated.
  const initial=id=>/^learn-[12]-/.test(id);
  owner.spellUses=Object.fromEntries(Object.entries(owner.spellUses||{}).filter(([id])=>initial(id)));
  owner.magicTuning=Object.fromEntries(Object.entries(owner.magicTuning||{}).filter(([id])=>initial(id)));
  if(Array.isArray(owner.manualDeck))owner.manualDeck=owner.manualDeck.filter(initial);
 }
 return true;
}
function renewalPatchKey(spell,patch={}){const s=learningTunePreview(spell,patch);return JSON.stringify([...(s.artForm?[s.artForm]:[]),s.shape,...Object.keys(spell.stats).map(k=>s.stats[k])])}
function renewalPerformanceKey(v){return JSON.stringify([v.damage,v.mp,v.hpCost,v.range,v.tiles,v.duration,Math.round(v.strength*1000),v.special])}
function renewalOptions(state,spell,artForm=spell.artForm){
 if(spell.artVariants){
  const variant=learningVariantForPatch(spell,{artForm});
  return renewalOptions(state,variant).map(o=>({...o,patch:{...o.patch,artForm}}));
 }
 const fields=learningTuneFields(spell),base=learningPerformance(state,spell),t=state.talentRules>=3?learningSpellTalents(state,spell):state.talents[spell.core],r=learningRandom((state.seed^renewalHash(spell.id)^0x42c145f9)>>>0),seen=new Set([renewalPerformanceKey(base)]),all=[];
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
 const a=learningPerformance(state,learningVariantForPatch(spell,c.patch),ch),b=learningPerformance(state,learningTunePreview(spell,c.patch),ch);
 const metrics=[['威力',b.damage-a.damage],['消費MP',a.mp-b.mp],['最大HP消費',a.hpCost-b.hpCost],['射程',b.range-a.range],['範囲',b.tiles-a.tiles],['持続',b.duration-a.duration],['効果',b.strength-a.strength]];
 const preferred={strength:'威力',efficiency:'消費MP',range:'射程',area:'範囲',duration:'持続'}[c.up];
 const plus=metrics.find(([k,v])=>k===preferred&&v>0)||metrics.find(([,v])=>v>0);
 const minus=metrics.find(([,v])=>v<0);
 return (plus?plus[0]+'重視':'性能交換')+'型'+(minus?'（'+minus[0]+'と交換）':'');
}
function renewalValidPatch(state,spell,patch){let k;try{k=renewalPatchKey(spell,patch)}catch{return false}return renewalOptions(state,spell,patch?.artForm).some(c=>renewalPatchKey(spell,c.patch)===k)}
function renewalApplyTuning(state,spell,patch){if(!renewalValidPatch(state,spell,patch))throw Error('選択肢にない改良です');if(renewalPatchKey(spell,patch)===renewalPatchKey(spell,{})){learningTuneReset(state,spell.id);return spell}return learningTuneSave(state,spell.id,patch)}
// Observed values in the bestiary use the same rules as the damage calculation.
function renewalStoryResistance(id,core){
 const basic=['fire','water','wind','earth','thunder'].includes(core)||/^[0-4]$/.test(String(core));
 if(id==='golem')return basic?0:1;
 if(id==='spider')return basic?1.5:.7;
 if(id==='forest_lord')return basic?1:1.35;
 return null;
}
function renewalEarlyResistance(e,raw,core){
 // Enemy species have a consistent resistance throughout the game (including the bestiary).
 const fixed=renewalStoryResistance(e.id,core);
 if(fixed!==null)return fixed;
 // The World Tree guardian keeps its original weak and resistant elements.
 if(e.id==='境界の魔王')return raw<1?.75:raw===1?1:raw===2?1.25:1.5;
 if(e.id==='slime')return 1;
 if(['goblin','golem'].includes(e.id))return raw<1?.8:raw>1?1.4:1;
 if(['wolf','spider','forest_lord','fire_lizard','flame_soldier','flame_dragon'].includes(e.id))return raw<1?.55:Math.min(2,raw);
 return Math.max(.35,raw);
}

// The guild opens after the solo forest. The third traveller joins in chapter 3.
function renewalStoryPartySize(id){return id<2?1:id<6?2:3}
function renewalPendingRecruit(progress,count){
 if(progress.giftaleIntro!=='done')return 0;
 if(count===0&&progress.records?.['pack-forest'])return 1;
 if(count===1&&progress.records?.['demon-castle'])return 3;
 return 0;
}
function renewalStoryCompanions(ch){return renewalStoryPartySize((ch-1)*3)-1}
// Preserve the previously balanced elite/boss line-up. Additional ordinary
// monsters are deliberately weaker, so a wide spell can remove several at once.
function renewalBaseEncounters(id,enemies){
 if(id<2||id>=15)return enemies;
 if(id>=9&&enemies.length>=4)enemies=enemies.slice(0,-1);
 const [hp,atk]=id===2 ? [.85,.90]
                :id<5  ? [.67,.80]
                :id===5? [.60,.80]
                :id<9  ? [.75,.88]
                :id<12 ? [.75,.86]
                :id===12 ? [.63,.78]
                :[.54,.78];
 return enemies.map(([name,health,power,pattern])=>[name,Math.max(1,Math.round(health*hp)),Math.max(1,Math.round(power*atk)),pattern]);
}
const renewalCommonEnemies=[
 ['スライム',.28,.16],['ゴブリン',.34,.25],['狼',.30,.23],['大蜘蛛',.36,.20]
];
function renewalStoryEncounters(id,floor,enemies){
 const base=renewalBaseEncounters(id,enemies);
 // The scripted cave (including the second-attribute awakening) is unchanged.
 if(id===0||!base.length)return base;
 const stage=endgameStage(id),floors=D[id][2];
 const stageBoss=!stage||stage.boss;
 const boss=floor===floors.length-1&&stageBoss;
 const solo=id===1||stage?.mode==='solo';
 const count=solo?5:boss||floor>0||id>=6?6:5;
 if(base.length>=count)return base;
 // Reference ordinary enemies, not the boss's much larger HP. Tower bosses
 // are standalone floors: undo their boss/party multipliers for the reference.
 const reference=[...(boss?base.slice(1):base),...floors.slice(0,stageBoss?-1:floors.length).flatMap(f=>renewalBaseEncounters(id,f))];
 let hp,atk;
 if(reference.length){
  hp=Math.min(...reference.map(e=>e[1]));
  atk=Math.min(...reference.map(e=>e[2]));
 }else{
  hp=base[0][1]/(stage?.last===100?7.5:3.8)/(stage?.mode==='party'?2.65:1);
  atk=base[0][2]/1.42;
 }
 const result=base.slice(),existing=new Set(base.map(e=>e[0]));
 // Always offer neutral slimes where possible, then vary the remaining
 // familiar species by dungeon/floor without depending on save data or RNG.
 const others=renewalCommonEnemies.slice(1),offset=(id+floor)%others.length;
 const pool=[renewalCommonEnemies[0],...others.slice(offset),...others.slice(0,offset)];
 const choices=[...pool.filter(e=>!existing.has(e[0])),...pool.filter(e=>existing.has(e[0]))];
 for(let i=0;result.length<count;i++){
  const [name,h,a]=choices[i%choices.length];
  result.push([name,Math.max(1,Math.round(hp*h)),Math.max(1,Math.round(atk*a)),0]);
 }
 return result;
}
