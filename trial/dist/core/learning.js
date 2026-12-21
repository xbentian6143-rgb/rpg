// Pure deterministic acquisition model. No UI or battle dependencies.
function learningRandom(seed){let x=seed>>>0;return ()=>{x=(x+0x6D2B79F5)>>>0;let t=Math.imul(x^(x>>>15),1|x);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296}}
const learningMean=a=>a.reduce((s,x)=>s+x,0)/a.length;
function learningCreateLegacy(seed,legacyOpening=false,openingVersion=3){const r=learningRandom(seed),active=learningDrawAttributes(r),pool=learningLegacyArts.filter(a=>a.tier!=='basic'&&!giftalePromotedArts.includes(a.id)),arts=learningArts.filter(a=>a.tier==='basic'||giftalePromotedArts.includes(a.id)).map(a=>a.id);let q=r(),n=q<.7?3:q<.9?4:q<.97?5:q<.995?6:q<.9995?7:8;for(let i=0;i<n;i++){let a=learningPick(pool,x=>x.tier==='rare'?20:100,r);arts.push(a.id);pool.splice(pool.indexOf(a),1)}let talents;do{talents=Object.fromEntries([...learningAttributes,...learningArts].map(a=>[a.id,Array.from({length:4},()=>Math.floor(r()*101))]))}while([0,1,2,3].some(i=>!active.some(k=>learningAttributes.find(a=>a.id===k).tier!=='rare'&&talents[k][i]>=90))||['basic','advanced','rare'].some(t=>{let a=active.filter(k=>learningAttributes.find(x=>x.id===k).tier===t).flatMap(k=>talents[k]);return a.length&&learningMean(a)<45}));let state={version:1,magicRevision:2,seed:seed>>>0,active,arts,talents,processedLevel:1,discoveryIntro:1,spells:learningAttributes.filter(a=>a.tier==='basic').map((a,i)=>({id:'learn-1-'+i,core:a.id,level:1,form:'basic',shape:'point',budget:10,stats:{strength:0,efficiency:0,range:0,area:0,duration:0},target:'enemy'}))};let pool1=learningAttributes.filter(a=>active.includes(a.id)&&a.tier!=='basic'&&!['space','life'].includes(a.effect));if(!pool1.length)pool1=learningAttributes.filter(a=>a.tier==='basic');for(let i=0;i<100;i++){let a=learningPick(pool1,a=>1+learningMean(talents[a.id]),r),spell=learningCandidate(state,a,1,r,true);if(spell){spell.id='learn-1-5';state.spells.push(spell);break}}migratePromotedArts({learning:state});learningNormalizeArts(state);return renewalLimitAttributes(renewalInitialSpells(state,legacyOpening,openingVersion))}
// V3 reuses the seeded pair of elements, then draws each element's talents
// independently. Never infer a version from level, available forms or slot.
function learningFormKey(spell){
 return spell.form==='basic'?spell.reach:spell.form;
}
function learningSpellTalents(state,spell){
 const shared=state.talents[spell.core];
 if(state.talentRules===4&&spell.artForm){
  const art=state.artTalents[spell.core],form=art?.forms[spell.artForm];
  if(!form)throw Error('Unsupported art form: '+spell.core+'/'+spell.artForm);
  return [art.metric==='strength'?form.strength:50,...shared.slice(1)];
 }
 if(!(state.talentRules>=3)||spell.core.startsWith('@'))return shared;
 const form=state.formTalents[spell.core][learningFormKey(spell)];
 if(!form)throw Error('Unsupported elemental form: '+spell.core+'/'+learningFormKey(spell));
 return [form.power,shared[1],shared[2],shared[3]];
}
function learningScalableEffect(a,form){
 // Keep the existing talent rolls for single-target displacement.
 // Movement direction is resolved separately from these talent slots.
 if(['push','pull'].includes(a.effect))return !['melee','ranged'].includes(form);
 return ['freeze','burn','heal','blind','poison','shield','resonance','gravity','time','life','pierce'].includes(a.effect);
}
function learningUtilityFloor(values,random){
 const deficit=90-values.reduce((sum,v)=>sum+v,0);
 if(deficit<=0)return values;
 // Keep the gaps between utility talents to within one point of the draw.
 // Rotate the residue so no one talent always gets the extra point.
 const start=Math.floor(random()*3);
 return values.map((v,i)=>v+Math.floor(deficit/3)+Number((i-start+3)%3<deficit%3));
}
function learningDrawFormTalents(a,random,legacyPlacement=false){
 const roll=()=>Math.floor(random()*101),forms={},pool=[];
 const keys=learningAllowedForms(a,1,legacyPlacement).flatMap(f=>f==='basic'?['melee','ranged']:[f]);
 for(const key of keys){
  const row=forms[key]={power:roll(),effect:learningScalableEffect(a,key)?roll():null};
  pool.push([row,'power']);
  if(row.effect!==null)pool.push([row,'effect']);
 }
 const utility=[roll(),roll(),roll()]; // area, range, efficiency
 if(!pool.some(([row,k])=>row[k]>=90)){
  const [row,k]=pool[Math.floor(random()*pool.length)];
  row[k]=90+Math.floor(random()*5);
 }
 // The legacy 4-vector still feeds the core-selection weights. Combat and
 // tuning use the actual form via learningSpellTalents, never this summary.
 const mean=Math.round(learningMean(Object.values(forms).map(row=>row.power)));
 return {forms,shared:[mean,...learningUtilityFloor(utility,random)]};
}
function learningAssignFormTalents(state){
 state.formTalents={};
 for(const id of state.active){
  const def=learningAttributes.find(a=>a.id===id);
  const {forms,shared}=learningDrawFormTalents(def,learningRandom(state.seed^renewalHash('v3:element:'+id)),state.attackFormsVersion!==2);
  state.formTalents[id]=forms;
  state.talents[id]=shared;
 }
 // The two free self-recovery techniques have no use for range or area.
 for(const id of ['@heal','@mana']){
  const t=state.talents[id];
  if(Math.max(t[0],t[3])<50)t[t[0]>=t[3]?0:3]=50;
 }
}
// C: determine the usable forms before rolling their aptitudes. The form
// order never reads the rolls, including when a guarantee needs to be applied.
function learningArtPool(a){
 if(a.effect==='dash')return ['area','aura'];
 if(a.effect==='wall')return ['basic','placement','emission','aura'];
 const pool=['basic','aura','emission','area'];
 // Healing oneself already has its own common spell for both resources.
 if(a.target==='ally'&&!['cure','supply'].includes(a.effect))pool.push('self');
 return pool;
}
function learningArtOrder(a,r){
 const pool=learningArtPool(a);
 if(pool.length===2)return pool;
 // Five possible forms: 50/30/15/5 percent. Four: 50/45/5 percent.
 const p=r(),count=p<.50?2:p>=.95?pool.length:pool.length===5&&p>=.80?4:3;
 const rest=pool.slice(1),take=()=>rest.splice(Math.floor(r()*rest.length),1)[0];
 // Include one directed single target and one multi-target form at acquisition.
 const wide=rest.filter(k=>k!=='self');
 const second=wide[Math.floor(r()*wide.length)];
 rest.splice(rest.indexOf(second),1);
 const order=['basic',second];
 while(order.length<count)order.push(take());
 return order;
}
function learningDrawArtTalents(state){
 const defs=learningArts.filter(a=>!a.retired&&a.tier!=='basic');
 const orders=defs.map(a=>learningArtOrder(a,learningRandom(state.seed^renewalHash('arts:order:'+a.id))));
 state.artTalents={};
 defs.forEach((a,i)=>{
  const order=orders[i],metric=['clean','dash'].includes(a.effect)?null:
   ['root','block','seal'].includes(a.effect)?'duration':'strength';
  const rng=learningRandom(state.seed^renewalHash('arts:values:'+a.id));
  const roll=()=>Math.floor(rng()*101);
  const forms=Object.fromEntries(order.map(k=>[k,{strength:metric?roll():null}]));
  state.artTalents[a.id]={order,metric,forms};
  // Every possible repertoire has a ranged target and a footprint to expand.
  const utility=learningUtilityFloor([roll(),roll(),roll()],rng);
  const avg=metric?Math.round(learningMean(order.map(k=>forms[k].strength))):null;
  state.talents[a.id]=[avg,...utility];
 });
}
function learningGuaranteeArts(state){
 const pool=[];
 for(const [id,art] of Object.entries(state.artTalents)){
  if(!state.arts.includes(id)){
   delete state.artTalents[id];
   // No pseudo-strength for an unrolled form or an ineligible technique.
   delete state.talents[id];
  }else if(art.metric)for(const k of art.order)pool.push([id,k]);
 }
 // There is always at least one promoted art with a real effect strength.
 if(!pool.length)throw Error('No usable art specialty');
 if(pool.some(([id,k])=>state.artTalents[id].forms[k].strength>=90))return;
 const r=learningRandom(state.seed^renewalHash('arts:guarantee'));
 const [id,k]=pool[Math.floor(r()*pool.length)],art=state.artTalents[id];
 art.forms[k].strength=90+Math.floor(r()*5);
 state.talents[id][0]=Math.round(learningMean(art.order.map(f=>art.forms[f].strength)));
}
function learningArtUnlockLevel(spell,index){
 return spell.level+3*Math.max(0,index-1);
}
// All variants keep one learned ID. Regenerate the same stats for a variant
// whether a saved hero advanced one level at a time or an ally was rebuilt.
function learningArtVariantBase(state,a,level,artForm,budget){
 const rng=learningRandom(state.seed^renewalHash('arts:spell:'+a.id+':'+artForm+':'+level));
 const art=state.artTalents[a.id],self=artForm==='self',form=self?'basic':artForm;
 const shapes=form==='placement'?['cross','square']:form==='area'&&a.target==='ally'?['diamond','cross','square']:learningShape[form];
 const canExtend=!self&&!['aura','emission'].includes(form);
 const duration=art.metric==='duration'?(a.effect==='root'?2:1):0;
 const hasDuration=['regen','manaregen','guard','boost','weak','evade','break','shield','blind','wall','root','block','seal','reflect','nullify'].includes(a.effect);
 const caps={efficiency:8};
 if(art.metric==='strength')caps.strength=8;
 if(canExtend)caps.range=5;
 if(form!=='basic')caps.area=4;
 if(hasDuration)caps.duration=['reflect','seal'].includes(a.effect)?1:
  ['guard','boost','weak','evade','break','blind','nullify'].includes(a.effect)?2:5;
 const cost=(a.tier==='rare'?7:5)+learningFormCost(a,form);
 const make=(shape,stats)=>({core:a.id,level,artForm,form,shape,budget,stats,target:self?'self':a.target,
  ...(art.metric!=='strength'?{fixedStrength:true}:{})});
 const valid=spell=>{
  const c=learningPerformance(state,spell,{hp:100});
  return c.mp<=Math.min(110,48+level*1.5)&&c.hpCost<=40;
 };
 const t=state.talents[a.id],weights={strength:art.forms[artForm].strength,efficiency:t[3],area:t[1],range:t[2],duration:50};
 const shape=shapes[Math.floor(rng()*shapes.length)];
 for(let i=0;i<12;i++){
  const stats={strength:0,efficiency:0,range:0,area:0,duration};
  let left=budget-cost-duration;
  while(left-->0){
   const fields=Object.keys(caps).filter(k=>stats[k]<caps[k]);if(!fields.length)break;
   const k=learningPick(fields,k=>25+weights[k]+(k==='efficiency'?i*25:0),rng);
   stats[k]++;
  }
  const spell=make(shape,stats);
  if(valid(spell))return spell;
 }
 // An expensive roll must not turn an unlocked specialty into a dead option.
 const compact=({basic:'point',emission:'line',area:'cross',aura:'cross',placement:'cross'})[form];
 const stats={strength:0,efficiency:Math.min(8,budget-cost-duration),range:0,area:0,duration};
 const fallback=make(compact,stats);
 if(!valid(fallback))throw Error('Unaffordable art '+a.id+'/'+artForm);
 return fallback;
}
function learningNewArt(state,a,level){
 const art=state.artTalents[a.id],r=learningRandom(state.seed^renewalHash('arts:budget:'+a.id+':'+level));
 const budget=Math.max((a.tier==='rare'?7:5)+10,learningBudget(level,r));
 if(state.fixedArtForms)return learningFixedArt(state,a,level,[]);
 const [first,second]=art.order;
 const variants={};
 for(const key of [first,second])variants[key]=learningArtVariantBase(state,a,level,key,budget);
 return {...variants[first],artVariants:variants};
}
// New campaigns: each form is an independent learned spell. At most the
// third opportunity is needed to discover the strongest eligible form.
function learningFixedArt(state,a,level,known){
 const art=state.artTalents[a.id],r=learningRandom(state.seed^renewalHash('fixed-art:'+a.id+':'+level));
 const remaining=art.order.filter(k=>!known.some(s=>s.artForm===k));
 if(!remaining.length)return null;
 const aptitude=k=>{
  const shared=state.talents[a.id];
  return art.metric?art.forms[k].strength:((k==='basic'||k==='self')?shared[2]:shared[1]);
 };
 const best=[...art.order].sort((x,y)=>aptitude(y)-aptitude(x))[0];
 const guarantee=known.length>=Math.min(2,art.order.length-1)&&remaining.includes(best);
 const key=guarantee?best:learningPick(remaining,k=>20+aptitude(k)**2/100,r);
 const budget=Math.max((a.tier==='rare'?7:5)+10,learningBudget(level,r));
 return {...learningArtVariantBase(state,a,level,key,budget),fixedArtForm:true};
}
function learningFixedArtFollowups(state,level,added){
 if(!state.fixedArtForms)return;
 for(const a of learningArts){
  if(!state.artTalents[a.id])continue;
  const known=state.spells.filter(s=>s.core===a.id&&s.fixedArtForm);
  if(!known.length||known.length>=state.artTalents[a.id].order.length)continue;
  if(level!==known[0].level+known.length*3)continue;
  const next=learningFixedArt(state,a,level,known);
  if(next)renewalAddSpell(state,next,level,added);
 }
}
function learningNewArtForms(state,previousLevel){
 const news=[];
 for(const spell of state.spells){
  if(!spell.artVariants)continue;
  const order=state.artTalents[spell.core].order;
  const keys=order.filter((key,i)=>spell.artVariants[key]&&learningArtUnlockLevel(spell,i)>previousLevel);
  if(keys.length)news.push({spell,keys});
 }
 return news;
}
function learningUnlockArtForms(state){
 if(state.talentRules!==4)return;
 for(const spell of state.spells){
  if(!spell.artVariants)continue;
  const order=state.artTalents[spell.core].order;
  for(let i=2;i<order.length&&state.processedLevel>=learningArtUnlockLevel(spell,i);i++){
   const key=order[i];
   if(!spell.artVariants[key]){
    const a=learningArts.find(x=>x.id===spell.core);
    spell.artVariants[key]=learningArtVariantBase(state,a,spell.level,key,spell.budget);
   }
  }
 }
}
// The legacy roll remains the source of the fixed attribute identities.
function learningCreate(seed,legacyOpening=false,openingVersion=3,talentRules=1,fixedArtForms=false,modernAttacks=talentRules>=3){
 const state=learningCreateLegacy(seed,legacyOpening,openingVersion);
 if(![2,3,4].includes(talentRules))return state;
 const r=learningRandom(state.seed^0x841ac136),draw=()=>Math.floor(r()*101);
 state.talentRules=talentRules;state.balanceVersion=2;if(talentRules===4&&fixedArtForms)state.fixedArtForms=true;
 // Older books reproduce their seeded spell lists, including retired placements.
 // Keep this independent of support-form rules and all saved spell IDs.
 if(modernAttacks)state.attackFormsVersion=2;
 if(talentRules>=3)learningAssignFormTalents(state);
 else{
  for(const id of state.active){
   while(learningMean(state.talents[id])<45)state.talents[id]=Array.from({length:4},draw);
  }
  if(!state.active.some(id=>state.talents[id].some(v=>v>=90))){
   const id=state.active[Math.floor(r()*state.active.length)],t=state.talents[id],i=t.indexOf(Math.max(...t));
   t[i]=90+Math.floor(r()*11);
  }
 }
 // Keep the old number of eligible techniques and the rare-technique penalty,
 // but prefer the talents that a technique can actually use.
 const count=state.arts.filter(id=>!['@heal','@mana'].includes(id)&&!giftalePromotedArts.includes(id)).length;
 if(talentRules===4)learningDrawArtTalents(state);
 const weight=a=>{const q=learningArtAptitude(state,a);return 10+q*q/25};
 const common=learningArts.filter(a=>a.tier==='basic'&&!a.retired).map(a=>a.id);
 const promoted=learningPick(learningArts.filter(a=>giftalePromotedArts.includes(a.id)),weight,r);
 const pool=learningArts.filter(a=>!a.retired&&a.tier!=='basic'&&!giftalePromotedArts.includes(a.id));
 state.arts=[...common,promoted.id];
 for(let i=0;i<count&&pool.length;i++){
  const a=learningPick(pool,a=>weight(a)*(a.tier==='rare'?.2:1),r);
  state.arts.push(a.id);pool.splice(pool.indexOf(a),1);
 }
 if(talentRules===4)learningGuaranteeArts(state);
 state.artReplacements={};state.promotedArtsVersion=1;
 renewalInitialSpells(state,legacyOpening,openingVersion);
 state.renewalVersion=2;
 return state;
}
function learningArtAptitude(state,a){
 const t=state.talents[a.id];
 if(state.talentRules===4&&state.artTalents?.[a.id]){
  const [strength,area,range,efficiency]=t;
  return strength===null?(area+range+efficiency)/3:(2*strength+area+range+2*efficiency)/6;
 }
 const weights=a.target==='self'&&['heal','mana'].includes(a.effect)?[1,0,0,1]:
 ['clean','dash','root','seal','block'].includes(a.effect)?[0,1,1,1]:
 ['wall','push','pull'].includes(a.effect)?[1,1,1,1]:[2,1,1,2];
 return t.reduce((sum,v,i)=>sum+v*weights[i],0)/weights.reduce((sum,v)=>sum+v,0);
}
function learningAllowedForms(a,level,legacyPlacement=false){
 if(a.effect==='dash')return ['area','aura'];
 if(a.target==='self'||a.tier==='basic'&&a.target==='enemy')return ['basic'];
 const f=['basic'];
 if(!['gravity','life','cure','supply','regen','manaregen'].includes(a.effect))f.push('emission');
 f.push('area','aura');
 if(a.effect==='wall'||legacyPlacement&&['field','burn','gravity','life','regen'].includes(a.effect))f.push('placement');
 return f;
}
const learningShape={basic:['point'],emission:['line','fan'],area:['cross','square','diamond','ring'],aura:['cross','square','diamond'],placement:['point','cross','square']};
function learningCandidate(state,a,level,r,initial=false){let t=state.talents[a.id],forms=learningAllowedForms(a,level,state.attackFormsVersion!==2&&level<=(state.legacyPlacementThrough??Infinity)),form=learningPick(forms.filter(f=>!initial||!learningAttributes.includes(a)||f!=='basic'||forms.length===1),f=>learningSupport(a)?(f==='basic'?15:45+t[1]+(f==='emission'?t[2]:0)):(f==='basic'?70:30+t[1]+(f==='emission'?t[2]:0)),r),shape=learningPick(learningShape[form],()=>1,r),budget=learningBudget(level,r),cost=(a.tier==='basic'?3:a.tier==='advanced'?5:7)+learningFormCost(a,form);if(cost>budget)return null;const reach=state.talentRules>=2&&learningAttributes.includes(a)&&form==='basic'?(r()<.5?'melee':'ranged'):undefined;let stats={strength:0,efficiency:0,range:0,area:0,duration:0},remaining=budget-cost;let fields=['seal','root','block','clean','dash'].includes(a.effect)&&a.id.startsWith('@')?['efficiency']:['strength','efficiency'];if(a.target!=='self'&&form!=='aura'&&form!=='emission'&&reach!=='melee')fields.push('range');if(form!=='basic')fields.push('area');if(['field','burn','gravity','freeze','pierce','regen','manaregen','root','blind','poison','guard','boost','weak','shield','wall','slow','break','mpbuff','teamguard','teamboost','evade','movebuff','rangebuff','effectbuff','block','seal','erode','reflect','nullify'].includes(a.effect))fields.push('duration');let caps={strength:8,efficiency:8,range:5,area:4,duration:a.id.startsWith('@')&&['reflect','seal'].includes(a.effect)?1:a.id.startsWith('@')&&['blind','boost','guard','weak','break','evade','nullify'].includes(a.effect)?2:5},weights={strength:t[0],efficiency:t[3],range:t[2],area:t[1]+(learningSupport(a)?45:0),duration:50};while(remaining>0){let options=fields.filter(k=>stats[k]<caps[k]);if(!options.length)break;let k=learningPick(options,k=>25+weights[k],r);stats[k]++;remaining--}return {core:a.id,level,form,shape,budget,stats,target:a.target||'enemy',...(reach?{reach}:{}),...(!fields.includes('strength')?{fixedStrength:true}:{})}}
function learningDominated(s,old){return old.core===s.core&&old.form===s.form&&old.shape===s.shape&&(!s.reach||old.reach===s.reach)&&Object.keys(s.stats).every(k=>old.stats[k]>=s.stats[k])}
function learningAdvance(state,toLevel){
 if(!Number.isInteger(toLevel)||toLevel<state.processedLevel)throw Error('invalid level');
 learningMigrateArts(state);
 renewalLimitAttributes(state);
 let added=[];
 for(let level=state.processedLevel+1;level<=toLevel;level++){
  const r=renewalLevelRandom(state,level);
  if(level===2){
   // Consume the same Lv2 draw for older saves; V3 awakens the fixed special attribute.
   renewalSecondaryDraw(state,r);
   const jobs=[...(!state.spells.some(s=>s.core==='@mana')?[learningArts.find(a=>a.id==='@mana')]:[]),learningAttributes.find(a=>a.id===state.renewalSecondary)];
   for(const core of jobs){if(!core||state.spells.some(s=>s.core===core.id))continue;for(let i=0;i<80;i++){const spell=state.renewalOpeningVersion===3&&!core.id.startsWith('@')?renewalAwakeningSpell(state,core,level,r):learningCandidate(state,core,level,r);if(!spell)continue;renewalAddSpell(state,spell,level,added);break}}
  }else if(renewalLearningLevel(level)){
   const spell=renewalNextSpell(state,level,r);
   if(spell)renewalAddSpell(state,spell,level,added);
  }
  learningFixedArtFollowups(state,level,added);
  state.processedLevel=level;
 }
 learningUnlockArtForms(state);
 if(state.balanceVersion===2)learningEnableBalance(state);
 return added;
}

// Each retired slot moves to a distinct eligible art. The same seed yields the same
// replacement for a new character, an existing save and a rebuilt party member.
function learningMigrateArts(state){
 const seen=new Set([...state.arts,...state.spells.map(s=>s.core)]);
 const retired=[...seen].filter(id=>learningV6RetiredArts.has(id));
 if(!retired.length)return false;
 const slots=state.artReplacements??={};
 for(const id of retired){
  const prior=learningArts.find(a=>a.id===id);
  const free=learningArts.filter(a=>!a.retired&&a.tier!=='basic'&&!giftalePromotedArts.includes(a.id)&&!seen.has(a.id)&&a.level<=prior.level);
  const tier=free.filter(a=>a.tier===prior.tier),same=tier.filter(a=>a.target===prior.target);
  const pool=same.length?same:tier.length?tier:free;
  // V5 rolls at most eight private arts. Only custom or incomplete saves can exhaust this pool.
  const next=pool.length?learningPick(pool,()=>1,learningRandom(state.seed^renewalHash(id))):learningArts.find(a=>!a.retired&&a.tier===prior.tier&&a.target===prior.target&&a.level<=prior.level);
  slots[id]=next.id;
  seen.add(next.id);
 }
 state.arts=[...new Set([...state.arts,...retired].map(id=>slots[id]||id))];
 for(let i=0;i<state.spells.length;i++){
  const old=state.spells[i];
  if(!learningV6RetiredArts.has(old.core))continue;
  const spell=learningReplacementSpell(state,slots[old.core],old.level);
  spell.id=old.id;
  state.spells[i]=spell;
  const patch=state.tuning?.[old.id];
  if(patch!==undefined&&!renewalValidPatch(state,spell,patch))delete state.tuning[old.id];
 }
 return true;
}
function learningReplacementSpell(state,id,level){
 const a=learningArts.find(a=>a.id===id),r=learningRandom(state.seed^renewalHash(id+'-'+level));
 for(let i=0;i<80;i++){
  const s=learningCandidate(state,a,level,r);
  if(!s)continue;
  const v=learningAcquisitionPerformance(state,s);
  if(v.mp<=Math.min(110,48+level*1.5)&&v.hpCost<100)return s;
 }
 // All eligible replacements support the basic form. Keep the slot usable at extreme costs.
 return {core:id,level,form:'basic',shape:'point',budget:(a.tier==='rare'?7:5)+8,stats:{strength:0,efficiency:8,range:0,area:0,duration:0},target:a.target,...(['seal','root','block','clean'].includes(a.effect)?{fixedStrength:true}:{})};
}
function retireEffectBuff(c){
 const state=c.learning;
 if(!state)return;
 migratePromotedArts(c);
 state.nextSpellSerial??=state.spells.length;
 const removed=new Set(state.spells.filter(s=>s.core==='@effectbuff').map(s=>s.id));
 state.spells=state.spells.filter(s=>!removed.has(s.id));
 state.arts=state.arts.filter(k=>k!=='@effectbuff');
 delete state.talents['@effectbuff'];
 for(const id of removed){if(state.tuning)delete state.tuning[id];if(c.spellUses)delete c.spellUses[id]}
 learningMigrateArts(state);
 for(const [id,next] of Object.entries(state.artReplacements||{})){
  if(!learningV6RetiredArts.has(id)||!state.arts.includes(next)||!Object.hasOwn(c.uses||{},id))continue;
  c.uses[next]=(c.uses[next]||0)+c.uses[id];
  delete c.uses[id];
 }
 const valid=new Set(state.spells.map(s=>s.id));
 if(c.learningDeck)c.learningDeck=c.learningDeck.filter(id=>valid.has(id));
 for(const id of Object.keys(state.tuning||{}))if(!valid.has(id))delete state.tuning[id];
 // Discard a cached lend snapshot only when it still contains a retired slot.
 if(c.lendCompanionBuild?.learning?.arts?.some(id=>learningV6RetiredArts.has(id)))delete c.lendCompanionBuild;
}

const giftalePromotedArts=['@guard','@boost','@weak'];
function migratePromotedArts(c){let state=c.learning;if(!state||state.promotedArtsVersion===1)return;let r=learningRandom(state.seed^0x75ac192),keep=giftalePromotedArts[Math.floor(r()*3)],removed=new Set(giftalePromotedArts.filter(k=>k!==keep));state.arts=state.arts.filter(k=>!removed.has(k));if(!state.arts.includes(keep))state.arts.push(keep);for(let i=0;i<state.spells.length;i++){let old=state.spells[i];if(!removed.has(old.core))continue;let level=old.level,pool=[...learningAttributes.filter(a=>state.active.includes(a.id)&&(a.tier==='basic'||level>=(a.tier==='rare'?8:3))),...learningArts.filter(a=>!a.retired&&state.arts.includes(a.id)&&a.level<=level)];let replacement;for(let j=0;j<300;j++){let a=learningPick(pool,a=>10+learningMean(state.talents[a.id]),r),v=learningCandidate(state,a,level,r);if(v&&!state.spells.some((s,k)=>k!==i&&learningDominated(v,s))){replacement=v;break}}if(!replacement){let a=pool.find(a=>learningAttributes.includes(a));replacement=learningCandidate(state,a,level,r)||{core:a.id,level,form:'basic',shape:'point',budget:10,stats:{strength:0,efficiency:0,range:0,area:0,duration:0},target:'enemy'}}state.spells[i]={...replacement,id:old.id};if(state.tuning)delete state.tuning[old.id];if(c.spellUses)delete c.spellUses[old.id]}state.promotedArtsVersion=1}

// Rebuild only learned magic. Keep the original talent seed and aptitude distribution.
function learningRebuildMagic(old,level){const state=learningCreate(old.seed,false,old.renewalOpeningVersion??2,old.talentRules??1,!!old.fixedArtForms,old.attackFormsVersion===2);
 if(old.legacyPlacementThrough!=null)state.legacyPlacementThrough=old.legacyPlacementThrough;
 learningAdvance(state,level);return state}
