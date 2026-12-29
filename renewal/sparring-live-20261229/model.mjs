// Source: core/growth.js
const experienceNeeded=p=>Math.round(100*1.15**Math.max(0,p.level-3));
const baseStatKeys=['hp','mp','power','defense'];
function drawGrowthWeights(random=Math.random,character=null){let q=random(),tier=q<.2?0:q<.65?1:q<.95?2:3;if(character)character.growthTier=tier;let g;do{if(tier===0){g=baseStatKeys.map(()=>.8+random()*.4);let sum=g.reduce((a,b)=>a+b,0);g=g.map(v=>v/sum)}else{let [lo,hi]=[[.25,.3],[.3,.45],[.45,.65],[.65,.85]][tier],top=lo+random()*(hi-lo),i=Math.floor(random()*4),rest=baseStatKeys.map(()=>.1+random()),sum=rest.reduce((a,v,j)=>a+(j===i?0:v),0);g=rest.map((v,j)=>j===i?top:(1-top)*v/sum)}}while(tier===0?g.some(v=>v<.2||v>=.3):Math.max(...g)>=(tier===1?.45:tier===2?.65:.85000001));return g}
function growBaseStats(p,points,random=Math.random){let sum=p.g.reduce((a,b)=>a+b,0);for(let i=0;i<points;i++){let r=random()*sum,j=0;while(j<3&&r>=p.g[j])r-=p.g[j++];p[baseStatKeys[j]]++}}
function rebuildBaseStats(p,random=Math.random){p.g=drawGrowthWeights(random,p);for(let k of baseStatKeys)p[k]=100;growBaseStats(p,12*(p.level-1),random);p.baseGrowthVersion=3;return p}
function migrateBaseStats(p){if(p.baseGrowthVersion!==3)rebuildBaseStats(p);return p}
function grantExperience(p,x,random=Math.random){migrateBaseStats(p);p.xp+=x;while(p.xp>=experienceNeeded(p)){p.xp-=experienceNeeded(p);p.level++;growBaseStats(p,12,random)}}
// Source: data/learning-catalog.js
// Auto-learning experiment: independent catalog, not yet wired to battle.
const learningAttributes=[
['fire','火','🔥','basic',''],['water','水','💧','basic',''],['wind','風','🌪️','basic',''],['earth','土','🪨','basic',''],['thunder','雷','⚡','basic',''],
['blast','爆発','💥','advanced','push'],['ice','氷','❄️','advanced','freeze'],['lava','溶岩','🌋','advanced','burn'],['plant','植物','🌿','advanced','root'],['light','光','☀️','advanced','heal'],['dark','闇','🌑','advanced','blind'],['poison','毒','☠️','advanced','poison'],['crystal','結晶','💎','advanced','shield'],['magnet','磁力','','advanced','pull'],['sound','音','🔊','advanced','resonance'],
['gravity','重力','🌀','rare','gravity'],['time','時間','⏳','rare','time'],['space','空間','🌌','rare','space'],['life','生命','🌱','rare','life'],['void','虚無','🟣','rare','pierce']
].map(([id,name,icon,tier,effect])=>({id,name,icon,tier,effect}));
const learningArts=[
['heal','ヒール','basic',2,'self'],['mana','マナチャージ','basic',2,'self'],['guard','防御強化','advanced',4,'ally'],['boost','攻撃強化','advanced',6,'ally'],['weak','攻撃低下','advanced',7,'enemy'],
['cure','ヒールリンク','advanced',5,'ally'],['supply','マナリンク','advanced',5,'ally'],['regen','HP再生','advanced',5,'ally'],['manaregen','MP再生','advanced',5,'ally'],['clean','浄化','advanced',5,'ally'],['shield','バリア','advanced',5,'ally'],['wall','壁生成','advanced',5,'tile'],['evade','回避強化','advanced',6,'ally'],['movebuff','移動強化','advanced',6,'ally'],['rangebuff','射程強化','advanced',6,'ally'],['effectbuff','効果強化','advanced',6,'ally'],['break','防御低下','advanced',7,'enemy'],['slow','鈍足','advanced',7,'enemy'],['root','拘束','advanced',7,'enemy'],['blind','暗闇','advanced',7,'enemy'],['block','回復阻害','advanced',7,'enemy'],['push','プッシュ','advanced',8,'enemy'],['pull','プル','advanced',8,'enemy'],['dash','転移','advanced',8,'self'],
['reflect','反射','rare',5,'ally'],['nullify','ダメージ無効','rare',5,'ally'],['seal','封印','rare',7,'enemy'],['erode','耐性弱体','rare',7,'enemy'],['swap','位置交換','rare',8,'enemy'],['teamboost','戦意強化','rare',6,'ally'],['teamguard','集団防御','rare',6,'ally'],['mpbuff','消費軽減','rare',6,'ally']
].map(([id,name,tier,level,target])=>({id:'@'+id,name,tier,level,target,effect:id}));
const learningLegacyArts=learningArts.map(a=>({...a}));
// Preserve the original draw order/weights for a saved character or a companion rebuilt from its seed.
const learningV5RetiredArts=new Set(['@effectbuff','@swap','@teamboost','@teamguard','@mpbuff']);
const learningV6RetiredArts=new Set(['@movebuff','@rangebuff','@slow','@erode']);
const learningRetiredArts=new Set([...learningV5RetiredArts,...learningV6RetiredArts]);
for(const a of learningArts){if(learningRetiredArts.has(a.id))a.retired=true;if(a.id==='@dash'){a.tier='rare';a.target='tile'}}
function learningArtCurve(q,cap){return cap*(1-(1-Math.min(1,Math.max(0,q)/6))**2)}
function learningArtDistance(q){return Math.max(1,Math.min(3,Math.round(q)))}
function learningSupport(a){return a.id.startsWith('@')&&a.tier!=='basic'&&!['wall','push','pull'].includes(a.effect)}
function learningFormCost(a,form){return learningSupport(a)?({basic:0,emission:1,area:1,aura:1,placement:1}[form]):({basic:0,emission:2,area:3,aura:2,placement:3}[form])}
function learningTimedDuration(a,v,spellLevel=1){if(a.id==='@root')return spellLevel>=50&&v.duration>=5?4:1+Math.floor(Math.min(5,Math.max(0,v.duration))/2);if(a.id==='life')return 1;if(a.id.startsWith('@')&&a.tier!=='basic'&&a.effect!=='wall'){let cap=['reflect','seal'].includes(a.effect)?2:['blind','boost','guard','weak','break','evade','nullify'].includes(a.effect)?3:6;return Math.min(cap,1+Math.max(0,v.duration))}return 1+Math.floor(v.duration/(a.id==='plant'?3:2))}
function learningAvailableArt(a){return !a.retired}
function learningNormalizeArts(state){
 // Replay the V5 draw before replacing V6 retirements, without touching the opening RNG.
 const catalog=learningArts.filter(a=>!learningV5RetiredArts.has(a.id));
 const arts=state.arts.filter(id=>catalog.some(a=>a.id===id)),r=learningRandom(state.seed^0x116a733d);
 for(const id of state.arts){
  if(!learningV5RetiredArts.has(id)||id==='@effectbuff')continue;
  const old=learningLegacyArts.find(a=>a.id===id);
  const free=catalog.filter(a=>a.tier!=='basic'&&!arts.includes(a.id)&&!giftalePromotedArts.includes(a.id));
  const pool=free.filter(a=>a.tier===old?.tier);
  if(free.length)arts.push(learningPick(pool.length?pool:free,()=>1,r).id);
 }
 state.arts=[...new Set(arts)];
 learningMigrateArts(state);
 return state;
}
// Link spell targets for the spellbook and talent cards. Legacy casts may omit the caster.
function giftaleLinkTarget(form,includeCaster){
 return {basic:'自分か仲間一人',emission:includeCaster?'自分と前方の仲間':'前方の仲間',aura:'自分と周囲の仲間',area:'範囲内の自分や仲間'}[form]||'自分や仲間';
}
const learningForms=['basic','emission','area','aura','placement'];
function learningPick(pool,weight,random){let r=random()*pool.reduce((s,x)=>s+weight(x),0);for(const x of pool){r-=weight(x);if(r<0)return x}return pool[pool.length-1]}
function learningCount(random){let r=random();return r<.7?1:r<.93?2:r<.99?3:r<.999?4:5}
function learningDrawAttributes(random=Math.random){let pool=learningAttributes.filter(x=>x.tier!=='basic'),out=learningAttributes.filter(x=>x.tier==='basic').map(x=>x.id),n=learningCount(random);for(let i=0;i<n;i++){let tier=random()<.1?'rare':'advanced',choices=pool.filter(x=>x.tier===tier);if(!choices.length)choices=pool;let x=learningPick(choices,()=>1,random);out.push(x.id);pool=pool.filter(y=>y!==x)}return out}
function learningBudget(level,random=Math.random){return Math.max(1,Math.round(10+2.3*Math.sqrt(Math.max(0,level-1))+(random()+random()-1)*4+(random()<.01?8:0)))}
function learningEffectStrength(effect,q,attack=true){q=Math.max(0,q);switch(effect){case 'freeze':return {chance:Math.min(.6,.15*q)};case 'push':case 'pull':return {distance:q>=2.5?3:q>=1.5?2:1};case 'interrupt':return {chance:Math.min(.9,.6*q)};case 'time':return {chance:Math.min(.8,.15*q),extraActions:1};case 'gravity':return {rate:Math.min(.3,.05*q)};case 'blind':return {rate:attack?Math.min(.8,.15*q):learningArtCurve(q,.8)};case 'burn':case 'poison':return {rate:Math.min(.12,.04*q)};case 'pierce':case 'erode':return {floor:1+Math.min(1,.15*q)};case 'boost':return {rate:learningArtCurve(q,1)};case 'guard':case 'weak':case 'reflect':case 'nullify':return {rate:learningArtCurve(q,.8)};case 'break':return {rate:learningArtCurve(q,.5)};case 'evade':return {rate:learningArtCurve(q,.6)};case 'movebuff':case 'rangebuff':case 'slow':return {distance:learningArtDistance(q)};case 'resonance':return {rate:Math.min(.75,.25*q)};default:return {strength:q}}}

// Source: core/learning.js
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
 if(state.learningScheduleVersion===3){
  if(level%4!==0)return;
  // A shared per-character slot; a form must have waited at least four levels.
  const due=learningArts.flatMap(a=>{
   const art=state.artTalents?.[a.id];if(!art)return [];
   const known=state.spells.filter(s=>s.core===a.id&&s.fixedArtForm);
   if(!known.length||known.length>=art.order.length)return [];
   const ready=Math.max(...known.map(s=>s.level))+4;if(ready>level)return [];
   const remaining=art.order.filter(k=>!known.some(s=>s.artForm===k));
   const best=Math.max(...remaining.map(k=>art.metric?art.forms[k].strength:state.talents[a.id][k==='basic'||k==='self'?2:1]));
   return [{a,known,ready,best}];
  }).sort((a,b)=>a.ready-b.ready||b.best-a.best||a.a.id.localeCompare(b.a.id))[0];
  if(due){const next=learningFixedArt(state,due.a,level,due.known);if(next)renewalAddSpell(state,next,level,added)}
  return;
 }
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
 state.learningScheduleVersion=4;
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
function learningCandidate(state,a,level,r,initial=false,forced=null){let t=state.talents[a.id],forms=learningAllowedForms(a,level,state.attackFormsVersion!==2&&level<=(state.legacyPlacementThrough??Infinity)),form=forced?(forced==='melee'||forced==='ranged'?'basic':forced):learningPick(forms.filter(f=>!initial||!learningAttributes.includes(a)||f!=='basic'||forms.length===1),f=>learningSupport(a)?(f==='basic'?15:45+t[1]+(f==='emission'?t[2]:0)):(f==='basic'?70:30+t[1]+(f==='emission'?t[2]:0)),r),shape=learningPick(learningShape[form],()=>1,r),budget=learningBudget(level,r),cost=(a.tier==='basic'?3:a.tier==='advanced'?5:7)+learningFormCost(a,form);if(cost>budget)return null;const reach=state.talentRules>=2&&learningAttributes.includes(a)&&form==='basic'?(forced==='melee'||forced==='ranged'?forced:r()<.5?'melee':'ranged'):undefined;let stats={strength:0,efficiency:0,range:0,area:0,duration:0},remaining=budget-cost;let fields=['seal','root','block','clean','dash'].includes(a.effect)&&a.id.startsWith('@')?['efficiency']:['strength','efficiency'];if(a.target!=='self'&&form!=='aura'&&form!=='emission'&&reach!=='melee')fields.push('range');if(form!=='basic')fields.push('area');if(['field','burn','gravity','freeze','pierce','regen','manaregen','root','blind','poison','guard','boost','weak','shield','wall','slow','break','mpbuff','teamguard','teamboost','evade','movebuff','rangebuff','effectbuff','block','seal','erode','reflect','nullify'].includes(a.effect))fields.push('duration');let caps={strength:8,efficiency:8,range:5,area:4,duration:a.id.startsWith('@')&&['reflect','seal'].includes(a.effect)?1:a.id.startsWith('@')&&['blind','boost','guard','weak','break','evade','nullify'].includes(a.effect)?2:5},weights={strength:t[0],efficiency:t[3],range:t[2],area:t[1]+(learningSupport(a)?45:0),duration:50};while(remaining>0){let options=fields.filter(k=>stats[k]<caps[k]);if(!options.length)break;let k=learningPick(options,k=>25+weights[k],r);stats[k]++;remaining--}return {core:a.id,level,form,shape,budget,stats,target:a.target||'enemy',...(reach?{reach}:{}),...(!fields.includes('strength')?{fixedStrength:true}:{})}}
function learningDominated(s,old){return old.core===s.core&&old.form===s.form&&old.shape===s.shape&&(!s.reach||old.reach===s.reach)&&Object.keys(s.stats).every(k=>old.stats[k]>=s.stats[k])}
function learningAdvance(state,toLevel){
 if(!Number.isInteger(toLevel)||toLevel<state.processedLevel)throw Error('invalid level');
 const extras=state.spells.filter(renewalDailySpell);
 if(extras.length)state.spells=state.spells.filter(s=>!renewalDailySpell(s));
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
  }else if(state.learningScheduleVersion>=3){
   // V4 restores the original support discovery milestones/eligibility checks.
   if(level>=4&&(state.learningScheduleVersion===3||renewalLearningLevel(level))){
    const art=renewalNextSpell(state,level,renewalLevelRandom(state,level),false,true);
    if(art)renewalAddSpell(state,art,level,added);
   }
   if(renewalFocusedAttackLevel(level)){
    const attack=renewalNextSpell(state,level,renewalLevelRandom(state,level),true);
    if(attack)renewalAddSpell(state,attack,level,added);
   }
  }else if(renewalLearningLevel(level)){
   const spell=renewalNextSpell(state,level,r);
   if(spell)renewalAddSpell(state,spell,level,added);
  }
  learningFixedArtFollowups(state,level,added);
  state.processedLevel=level;
 }
 learningUnlockArtForms(state);
 if(!(state.learningScheduleVersion>=3))renewalDailyAttacks(state,toLevel,extras,added);
 if(state.balanceVersion===2)learningEnableBalance(state);
 return added.sort((a,b)=>a.level-b.level);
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

// Source: core/learning-performance.js
// Shared combat and research performance model. All values are provisional.
function learningOffsets(shape,stage,dir=[0,-1]){let out=[],h=1+stage; if(shape==='point')return [[0,0]];if(shape==='line'||shape==='fan'){for(let i=1;i<=2+stage;i++)for(let j=-(shape==='fan'?i-1:0);j<=(shape==='fan'?i-1:0);j++)out.push([dir[0]*i-dir[1]*j,dir[1]*i+dir[0]*j]);return out}for(let y=-h;y<=h;y++)for(let x=-h;x<=h;x++){if(shape==='square'||shape==='cross'&&(x===0||y===0)||shape==='diamond'&&Math.abs(x)+Math.abs(y)<=h||shape==='ring'&&Math.max(Math.abs(x),Math.abs(y))===h)out.push([x,y])}return out}
// A pull toward the caster needs at least one cell beyond the adjacent ring.
// Preserve the rolled MP/strength of short pulls. MP recovery always leaves at least 20% of the original HP cap on first use.
function learningLegacyPerformance(state,s,character={}){
 return learningBasePerformance(s,character,state.talents[s.core]);
}
function learningBasePerformance(s,character,t,effectTalent,art){
 const a=[...learningAttributes,...learningArts].find(x=>x.id===s.core);
 const v=s.stats,attack=learningAttributes.includes(a),self=s.target==='self'&&a.effect!=='dash';
 const baseRange=self||s.form==='aura'?0:s.form==='emission'?1:Math.min(6,1+Math.floor(v.range*(.5+t[2]/100)/1.5));
 const range=s.core==='@pull'&&s.form==='basic'?Math.max(2,baseRange):baseRange;
 const baseStage=s.form==='basic'||s.shape==='point'?0:Math.min(2,Math.floor(v.area*(.5+t[1]/100)/(learningSupport(a)?1:1.5)));
 const stage=s.core==='@pull'&&s.form==='aura'?Math.max(1,baseStage):baseStage;
 // A directed support spell reaches the caster as well as the line or fan.
 // Charge and attenuate for the same footprint the player can actually target.
 const includeCaster=art&&s.artForm==='emission'&&s.target==='ally';
 const tiles=learningOffsets(s.shape,stage).length+(includeCaster?1:0);
 const pricedTiles=baseStage===stage?tiles:learningOffsets(s.shape,baseStage).length;
 const uses=character.uses?.[s.core]||0,individual=character.spellUses?.[s.id]||0;
 const prof=(1+.5*uses/(uses+50))*(1+.5*individual/(individual+50));
 // Keep the old operation order for exact rounding and seeded character replay.
 // Both rolls share the spell's upgrades and proficiency. The battle and UI
 // use 'strength' for secondary effects (including healing and barriers).
 const stat=1+(a.effect==='mana'?.14:attack?.22:.18)*v.strength;
 const spread=pricedTiles**(attack?.20:learningSupport(a)?.10:.35);
 const selfArt=art&&s.artForm==='self';
 const bonus=art?.metric==='strength' ? (selfArt?1.2:s.artForm==='aura'?1.1:1) : 1;
 const power=(.5+t[0]/100)*stat*prof/spread*bonus;
 const strength=effectTalent==null?power:(.5+effectTalent/100)*stat*prof/spread;
 const duration=learningTimedDuration(a,v,s.level),base=a.tier==='basic'?40:a.tier==='advanced'?55:65;
 const mpBase=a.tier==='basic'?12:a.tier==='advanced'?20:28;
 // For fixed control effects the roll changes the price of each extra turn,
 // never the control duration itself. A roll of 50 keeps the original cost.
 let extraTurn=a.id==='@root' ? .35 : .15;
 if(art?.metric==='duration')extraTurn+=(50-art.forms[s.artForm].strength)/500;
 const costFactor=(1.3-.006*t[3])*(1+.15*v.strength)*.87**v.efficiency
  *pricedTiles**(a.id==='@root'?.60:learningSupport(a)?.35:.5)
  *(1+extraTurn*(duration-1))*(selfArt ? .85 : 1);
 const mana=['mana','supply','manaregen'].includes(a.effect);
 const mp=mana?0:Math.max(1,Math.round(mpBase*costFactor)),maxHP=character.hp??100;
 const hpCost=mana?Math.min(Math.floor(maxHP*.8),Math.max(1,Math.ceil(maxHP*.2*costFactor))):0;
 return {core:s.core,form:s.form,attack,effect:a.effect,range,stage,tiles,duration,strength,...(includeCaster?{includeCaster:true}:{}),
  damage:attack?Math.round(base*power*(character.power??100)/100):0,mp,hpCost,special:learningEffectStrength(a.effect,strength,attack)};
}
// Separate damage from special-effect potency: only attack damage is rebalanced.
function learningPerformance(state,s,character={}){
 const art=state.talentRules===4&&s.artForm&&state.artTalents?.[s.core];
 if(art)return learningBasePerformance(s,character,learningSpellTalents(state,s),undefined,art);
 const forms=(state.talentRules===3||state.talentRules===4)&&state.formTalents?.[s.core];
 const v=forms?learningBasePerformance(s,character,learningSpellTalents(state,s),forms[learningFormKey(s)]?.effect)
              :learningLegacyPerformance(state,s,character);
 if(!v.attack||state.balanceVersion!==2)return v;
 const reach=s.form==='basic'?s.reach:null;
 if(reach==='melee'){v.range=1;v.damage=Math.round(v.damage*1.35)}
 else if(reach==='ranged'){v.range=Math.max(2,v.range);v.damage=Math.round(v.damage*.85)}
 else if(s.form==='aura')v.damage=Math.round(v.damage*1.30);
 return v;
}
// Old seeded character books must replay the old candidate scoring exactly.
function learningAcquisitionPerformance(state,s,character={}){
 return state.talentRules===2||state.talentRules===3||state.talentRules===4?learningPerformance(state,s,character):learningLegacyPerformance(state,s,character);
}
// Annotate the original spell, never its tuned copy. A legacy range adjustment
// remains legal, and any formerly ranged spell remains ranged after tuning.
function learningEnableBalance(state){
 if(!state)return;
 state.balanceVersion=2;
 for(const s of state.spells||[]){
  if(s.core.startsWith('@')||s.form!=='basic'||s.reach)continue;
  const patch=state.tuning?.[s.id];
  s.reach=learningLegacyPerformance(state,s).range>1||patch?.delta?.range?'ranged':'melee';
 }
}
function learningTargetCells(s,c,pos,aim,blocked=()=>false){
 const dx=aim.x-pos.x,dy=aim.y-pos.y,d=Math.abs(dx)+Math.abs(dy);
 const dir=Math.abs(dx)>Math.abs(dy)?[Math.sign(dx),0]:[0,Math.sign(dy)||-1];
 if(!Number.isInteger(aim.x)||!Number.isInteger(aim.y)||aim.x<0||aim.x>6||aim.y<0||aim.y>6||d>c.range||s.form==='emission'&&d!==1)return [];
 const origin=['aura','emission'].includes(s.form)?pos:aim;
 const offsets=learningOffsets(s.shape,c.stage,dir);
 if(c.includeCaster)offsets.push([0,0]);
 return offsets.map(([x,y])=>({x:origin.x+x,y:origin.y+y})).filter(p=>p.x>=0&&p.x<7&&p.y>=0&&p.y<7&&!blocked(p.x,p.y));
}

// Source: core/learning-tuning.js
// Reversible tuning of learned spells. Base spell records are never modified.
const learningTuneCaps={strength:8,efficiency:8,range:5,area:4,duration:5};
const learningDurationEffects=['field','burn','life','freeze','pierce','regen','manaregen','root','blind','poison','guard','boost','weak','shield','wall','slow','break','mpbuff','teamguard','teamboost','evade','movebuff','rangebuff','effectbuff','block','seal','erode','reflect','nullify'];
function learningTuneFields(s){let a=[...learningAttributes,...learningArts].find(a=>a.id===s.core);if(!a)throw Error('unknown core');let f=s.fixedStrength?['efficiency']:['strength','efficiency'];if(s.target!=='self'&&s.reach!=='melee'&&!['aura','emission'].includes(s.form))f.push('range');if(s.form!=='basic')f.push('area');if(learningDurationEffects.includes(a.effect))f.push('duration');return f}
// Resolve the selected variant on the original spell. A saved patch cannot
// unlock a form early, transfer tuning from another form or change its ID.
function learningVariantForPatch(s,patch){
 const key=Object.hasOwn(patch,'artForm')?patch.artForm:s.artForm;
 if(!s.artVariants){
  if(Object.hasOwn(patch,'artForm')&&(!s.artForm||key!==s.artForm))throw Error('unknown art form');
  return s;
 }
 if(typeof key!=='string'||!Object.hasOwn(s.artVariants,key))throw Error('art form not unlocked');
 return {...s.artVariants[key],id:s.id};
}
function learningTunePreview(s,patch={}){
 if(!patch||typeof patch!=='object'||Array.isArray(patch))throw Error('invalid patch');
 const variant=learningVariantForPatch(s,patch);
 const {artForm,...changes}=patch;
 return learningTuneVariant(variant,changes);
}
function learningTuneVariant(s,patch){if(!patch||typeof patch!=='object'||Array.isArray(patch))throw Error('invalid patch');if(Object.keys(patch).some(k=>!['shape','delta'].includes(k)))throw Error('immutable spell property');let shape=patch.shape??s.shape;if(!learningShape[s.form]?.includes(shape))throw Error('shape outside form');let delta=patch.delta??{};if(!delta||typeof delta!=='object'||Array.isArray(delta))throw Error('invalid delta');let fields=learningTuneFields(s),stats={...s.stats},cost=shape===s.shape?0:1,net=0;for(let [k,v] of Object.entries(delta)){if(!fields.includes(k)||!Number.isInteger(v))throw Error('invalid adjustment');let value=stats[k]+v;if(k==='duration'&&s.core.startsWith('@')){let a=[...learningAttributes,...learningArts].find(a=>a.id===s.core),cap=['reflect','seal'].includes(a.effect)?1:['blind','boost','guard','weak','break','evade','nullify'].includes(a.effect)?2:5;if(value>Math.max(s.stats.duration,cap))throw Error('stat out of bounds')}if(value<(['strength','efficiency'].includes(k)?-2:0)||value>(['strength','efficiency'].includes(k)?learningTuneCaps[k]+Math.floor(s.budget*.3):learningTuneCaps[k]))throw Error('stat out of bounds');stats[k]=value;cost+=Math.max(0,-v);net+=v}if(cost>Math.floor(s.budget*.3))throw Error('tuning limit');if(net>0)throw Error('construction budget exceeded');return {...s,shape,stats,tuningCost:cost}}
function learningTuneSave(state,id,patch){let s=state.spells.find(s=>s.id===id);if(!s)throw Error('unknown spell');const result=learningTunePreview(s,patch),base=learningVariantForPatch(s,patch);
 state.tuning??={};
 state.tuning[id]={...(result.artForm?{artForm:result.artForm}:{}),shape:result.shape,
  delta:Object.fromEntries(Object.keys(base.stats).filter(k=>result.stats[k]!==base.stats[k]).map(k=>[k,result.stats[k]-base.stats[k]]))};
 return result;
}
function learningTuneReset(state,id){if(!state.spells.some(s=>s.id===id))throw Error('unknown spell');if(state.tuning)delete state.tuning[id]}
function learningEffectiveSpell(state,id){let s=state.spells.find(s=>s.id===id);if(!s)throw Error('unknown spell');return learningTunePreview(s,state.tuning?.[id]??{})}

// Restoring an already saved patch is not a new purchase. The available three
// choices may change with balance updates; retain structurally legal exchanges.
function learningStoredPatch(spell,patch){try{learningTunePreview(spell,patch);return true}catch{return false}}

// Source: core/renewal-raid-levels-20261229-v1.js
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
function renewalFocusedAttackLevel(level){return level>=3&&(level<=5||level<=15&&(level-5)%2===0||level>15&&(level-15)%3===0)}
function renewalArtTarget(level){return +(level>=4)+ +(level>=9)+ +(level>=21)+Math.max(0,Math.floor((level-21)/16))}
function renewalAddSpell(state,s,level,added){
 s.id='learn-'+level+'-'+(state.nextSpellSerial??state.spells.length);
 state.nextSpellSerial=(state.nextSpellSerial??state.spells.length)+1;
 state.spells.push(s);added.push(s);
}
function renewalNextSpell(state,level,r,attackOnly=false,supportOnly=false){
 const old=state.spells,artCount=new Set(old.filter(s=>s.core.startsWith('@')&&!['@heal','@mana'].includes(s.core)).map(s=>s.core)).size;
 // Keep the original slot's draw order, weight, level and MP test so changing
 // one art never changes the other spells of a companion recreated from a seed.
 const slots=state.artReplacements||{},moved=new Set(Object.values(slots));
 const availableArts=learningArts.filter(a=>{
  const id=slots[a.id]||a.id;
  return a.tier!=='basic'&&(!a.retired||slots[a.id])&&!moved.has(a.id)&&state.arts.includes(id)&&a.level<=level&&!old.some(s=>s.core===id);
 });
 if(!attackOnly&&artCount<(state.learningScheduleVersion===3?Math.max(0,1+Math.floor((level-4)/5)):renewalArtTarget(level))&&availableArts.length){
  const a=learningPick(availableArts,a=>{
   if(state.talentRules===4)return 10+learningArtAptitude(state,a)+Math.max(...state.talents[a.id].filter(Number.isFinite));
   return 10+learningMean(state.talents[a.id])+Math.max(...state.talents[a.id]);
  },r);
  if(state.talentRules===4)return learningNewArt(state,a,level);
  for(let i=0;i<40;i++){const s=learningCandidate(state,a,level,r);if(s&&learningAcquisitionPerformance(state,s).mp<=Math.min(110,48+level*1.5))return slots[a.id]?learningReplacementSpell(state,slots[a.id],level):s}
 }
 if(supportOnly)return null;
 const cores=learningAttributes.filter(a=>state.active.includes(a.id));
 const count=a=>old.filter(s=>s.core===a.id).length;
 const preferred=learningPick(cores,a=>(10+learningMean(state.talents[a.id]))/(1+count(a))**2,r);
 // Prefer distinct forms/shapes or a significant performance trade-off over tiny variations.
 const candidates=[];
 for(const a of [preferred,...cores.filter(a=>a!==preferred)]){
  const known=old.filter(s=>s.core===a.id);
  const ways=state.learningScheduleVersion>=3&&state.talentRules>=3?learningAllowedForms(a,level,state.attackFormsVersion!==2&&level<=(state.legacyPlacementThrough??Infinity)).flatMap(f=>f==='basic'?['melee','ranged']:[f]):null;
  for(let i=0;i<(ways?ways.length*16:48);i++){
   const s=learningCandidate(state,a,level,r,false,ways?ways[i%ways.length]:null);
   if(!s||known.some(o=>learningDominated(s,o)))continue;
   const v=learningAcquisitionPerformance(state,s);if(!v.attack||v.damage<15||v.mp>Math.min(110,44+level*1.5)||v.range===0&&v.tiles<2)continue;
   const same=known.filter(o=>o.form===s.form&&o.shape===s.shape&&(!s.reach||o.reach===s.reach));
   const near=same.some(o=>{const w=learningAcquisitionPerformance(state,o);return w.range===v.range&&w.tiles===v.tiles&&w.duration===v.duration&&Math.abs(w.damage-v.damage)<=Math.max(5,w.damage*.10)&&Math.abs(w.mp-v.mp)<=Math.max(2,w.mp*.12)});
   if(near)continue;
   const newForm=!known.some(o=>o.form===s.form&&(!s.reach||o.reach===s.reach)),newShape=!same.length;
   candidates.push({s,score:(a===preferred?20:0)+(newForm?55:newShape?24:0)+r()*28+Math.min(12,v.damage/Math.max(1,v.mp))});
  }
 }
 if(state.learningScheduleVersion>=3&&state.talentRules>=3&&candidates.length){
  const groups=[];
  for(const x of candidates){
   const key=x.s.core+'/'+learningFormKey(x.s),f=state.formTalents?.[x.s.core]?.[learningFormKey(x.s)];
   const aptitude=f?Math.round(Math.max(f.power,(f.effect??0)*.8)):state.talents[x.s.core][0];
   let g=groups.find(g=>g.key===key);
   if(!g){g={key,a:aptitude,existing:old.filter(s=>!s.core.startsWith('@')&&s.core+'/'+learningFormKey(s)===key).length,choices:[]};groups.push(g)}
   g.choices.push(x);
  }
  const maximum=Math.max(...groups.map(g=>g.a)),strong=groups.filter(g=>g.a>=Math.max(70,maximum-15));
  const attackCount=old.filter(s=>!s.core.startsWith('@')).length;
  let pool;
  if(state.learningScheduleVersion===4){
   // Count the method across both elements, not just within a single element.
   // The cap rounds up for odd-sized books; relax it only if no other form is viable.
   const countForm=k=>old.filter(s=>!s.core.startsWith('@')&&learningFormKey(s)===k).length;
   const cap=Math.ceil((attackCount+1)*.5);
   const eligible=groups.filter(g=>countForm(g.key.split('/')[1])<cap);
   const alternatives=eligible.filter(g=>g.a>=30);
   pool=alternatives.length?alternatives:eligible.length?eligible:groups;
  }else pool=strong.length&&attackCount%3!==2?strong:groups;
  const g=learningPick(pool,g=>state.learningScheduleVersion===4
   ?(.05+Math.pow(g.a/100,2))/Math.pow(1+g.existing,.5)*(g.a<30?.2:1)
   :(.035+Math.pow(g.a/100,3))/Math.pow(1+g.existing,.35)*(g.a<30?.2:1),r);
  g.choices.sort((a,b)=>b.score-a.score);return g.choices[0].s;
 }
 candidates.sort((a,b)=>b.score-a.score);
 return candidates[0]?.s||null;
}
// Supplement the old schedule without renumbering any existing spell or changing
// the deterministic rolls for the ordinary schedule. Extra slots never consume
// a support slot, and use the same attack candidate scoring as existing magic.
function renewalDailySpell(s){return /^learn-\d+-daily$/.test(s.id);}
function renewalDailyAttacks(state,toLevel,extras,added){
 const originals=state.spells;
 const have=new Set(extras.map(s=>s.level));
 const ordinary=new Set(originals.map(s=>s.level));
 for(let level=Math.max(3,(state.dailyAttackThrough??2)+1);level<=toLevel;level++){
  if(have.has(level)||ordinary.has(level)&&renewalLearningLevel(level))continue;
  const view={...state,spells:[...originals,...extras].filter(s=>s.level<=level&&(!s.core.startsWith('@')?state.active.includes(s.core):true))};
  const r=renewalLevelRandom(state,level);
  let spell=renewalNextSpell(view,level,r,true);
  // If the known book exhausts distinct candidates, allow an affordable new
  // roll rather than silently awarding nothing at a level-up.
  if(!spell)spell=renewalNextSpell({...view,spells:[]},level,r,true);
  if(!spell)continue;
  spell.id='learn-'+level+'-daily';
  extras.push(spell);added.push(spell);have.add(level);
 }
 state.dailyAttackThrough=toLevel;
 state.spells=[...originals,...extras];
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

// Source: core/renewal-raid-levels-20261229-v1.js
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
 if(!c?.up)return '改良なし（習得時の性能）';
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
// The guild opens after the solo forest. The third traveller joins in chapter 3.

// Source: core/party-journey.js
// A saved recruit, including an unversioned one, owns their original roll.
// Only fresh previews and isolated simulations inherit the current generation.
function giftaleCompanionBook(seed,member){
 const rules=member?(member.talentRules??1):(p.learning?.talentRules>=3?p.learning.talentRules:1);
 const opening=member&&member.renewalCandidateVersion!==3?2:3;
 const state=learningCreate(seed,!!member?.renewalLegacyOpening,opening,rules,
  member?!!member.fixedArtForms:!!p.learning?.fixedArtForms,member?member.attackFormsVersion===2:rules>=3);
 if(member){
  if(member.learningScheduleVersion>=3)state.learningScheduleVersion=member.learningScheduleVersion;
  else delete state.learningScheduleVersion;
 }
 if(member?.legacyPlacementThrough!=null)state.legacyPlacementThrough=member.legacyPlacementThrough;
 return state;
}

// Only new companions opt in. An older save keeps its original spell and deck IDs.
function giftaleCompanionProgress(member,state,level){
 if(member?.journeyRole!=='apprentice'){
  learningAdvance(state,level);
  return;
 }
 // Reserve the seeded second spell and its ID. Before the moon corridor, all ordinary
 // level rolls are drawn from the basic element and arts alone. Replaying those
 // same rolls after the event preserves tuning, proficiency and deck references.
 learningAdvance(state,Math.min(level,2));
 const second=member.secondAwakened&&member.palaceSpell?.core||state.renewalSecondary;
 if(member.secondAwakened)state.renewalSecondary=second;
 const special=state.spells.find(s=>s.core===second);
 state.spells=state.spells.filter(s=>s.core!==second);
 state.active=[state.renewalPrimary];
 const at=member.secondAwakened?member.secondLevel:Infinity;
 learningAdvance(state,Math.min(at,level));
 if(level>=at&&(member.palaceSpell||special)){
  state.active.push(second);
  // Old temple saves already own the Lv.2 roll. For the palace and the
  // star field, replay the grants after the ordinary rolls of that level.
  if(member.palaceSpell)renewalAddSpell(state,{...member.palaceSpell},at,[]);
  else state.spells.push(special);
  const extra=member.starSpell;
  if(extra&&extra.level<=level){
   learningAdvance(state,extra.level);
   renewalAddSpell(state,{...extra},extra.level,[]);
  }
  learningAdvance(state,level);
 }else delete state.renewalSecondary;
}

// Deck access and tuning unlock separately. Use the account passed in when
// reconstructing a read-only report; never consult the active save there.
function giftaleCanEquip(member,hero=p){
 if(!member)return false;
 const first=hero.companion===member;
 if(!first&&!hero.extraCompanions?.includes(member))return false;
 const cleared=hero.records||{};
 return !!(cleared['world-tree']||cleared['union-sanctuary']||cleared['twin-fort']||
  (first&&cleared['deep-sea-temple']));
}
function giftaleManualDeck(member,state,hero=p){
 if(!giftaleCanEquip(member,hero)||member.magicAuto||!Array.isArray(member.manualDeck))return [];
 const known=new Set(state.spells.map(s=>s.id));
 return [...new Set(member.manualDeck)].filter(id=>known.has(id)).slice(0,6);
}
// Prefer a talent only for near ties in the same role. Its effect on damage,
// cost and range is already included in the performance score.
function giftaleAutoPick(options,score,affinities){
 options.sort((a,b)=>score(b)-score(a)||a.s.id.localeCompare(b.s.id));
 const best=options[0];
 if(!best||!affinities.size||affinities.has(best.s.id))return best;
 const top=score(best),floor=top-Math.abs(top)*.05;
 return options.find(x=>x.role===best.role&&score(x)>=floor&&affinities.has(x.s.id))||best;
}

// Automatic equipment considers current performance, never rarity or acquisition
// level alone. Reserve complementary roles rather than choosing six similar spells.
function giftaleCompanionAuto(member,n){
 const state=n.learning,deck=[],chosen=[];
 const affinities=new Set(typeof giftaleTalentHighlights==='function'?
  giftaleTalentHighlights(state).flatMap(row=>row.spellIds||[]):[]);
 const pool=state.spells.flatMap(s=>{
  const a=learnDef(s);if(!a||a.retired||a.effect==='space')return [];
  const v=learningEffectiveSpell(state,s.id),c=learningPerformance(state,v,n);
  if(c.mp>n.mp||c.hpCost>=n.hp)return [];
  const broad=c.attack&&c.tiles>1;
  const expected=broad?1+Math.min(2,(c.tiles-1)*.24):1;
  const reach=c.range+(broad?Math.min(2,c.tiles*.18):0);
  const cost=Math.max(1,c.mp);
  const attackScore=c.damage*expected/(cost+Math.max(4,n.mp*.06))*.6+
   c.damage*expected/Math.max(20,n.power)*2+reach*.7+
   (c.effect?1:0)-Math.max(0,c.mp/n.mp-.28)*8;
  const supportScore=(c.strength||1)*Math.sqrt(Math.min(5,c.tiles))*
   Math.max(1,Math.sqrt(c.duration||1))*8/(1+cost/Math.max(12,n.mp*.15))+
   c.range*.5+(c.effect==='clean'||c.effect==='root'||c.effect==='seal'?2:0);
  const role=c.attack?(broad?'multi':c.range>=2?'distance':'close'):v.core;
  return [{s:v,c,broad,role,score:c.attack?attackScore:supportScore}];
 });
 const add=(test,score=x=>x.score)=>{
  if(chosen.length>=6)return;
  const pick=giftaleAutoPick(pool.filter(x=>!deck.includes(x.s.id)&&test(x)),score,affinities);
  if(pick){chosen.push(pick);deck.push(pick.s.id)}
 };
 // At least one viable attack from each awake element, with strong basic
 // ranged and multi-target coverage where the repertoire permits it.
 for(const core of state.active)add(x=>x.c.attack&&x.s.core===core);
 if(!chosen.some(x=>x.c.attack&&x.c.range>=2))add(x=>x.c.attack&&x.c.range>=2);
 if(!chosen.some(x=>x.broad))add(x=>x.broad);
 // Keep a recovery option for each resource, without making expensive
 // support spells count as attacks.
 add(x=>x.s.core==='@heal',x=>x.c.strength/Math.max(1,x.c.mp));
 add(x=>x.s.core==='@mana',x=>x.c.strength/Math.max(1,x.c.hpCost));
 if(!chosen.some(x=>!x.c.attack&&!['@heal','@mana'].includes(x.s.core)))
  add(x=>!x.c.attack&&!['@heal','@mana'].includes(x.s.core));
 while(deck.length<6){
  const before=deck.length;
  add(()=>true,x=>x.score-chosen.filter(y=>y.s.core===x.s.core&&y.s.form===x.s.form&&y.s.reach===x.s.reach&&y.s.artForm===x.s.artForm).length*5);
  if(deck.length===before)break;
 }
 return deck.length?deck:learningAutoDeck(n);
}


// Source: ui/talent-discovery.js
// One strength per known affinity, shared by portraits, the book, level-ups
// and automatic equipment. This pass never generates, unlocks or equips magic.
const giftaleTalentTier=value=>typeof value==='number'&&value>=90?'極めて高い':typeof value==='number'&&value>=70?'高い':null;
const giftaleTalentAttack={melee:'近接攻撃',ranged:'遠距離攻撃',aura:'周囲への攻撃',emission:'放出攻撃',area:'範囲攻撃'};
const giftaleTalentForms={basic:'指定単点',self:'自分単点',melee:'近接',ranged:'遠距離',aura:'周囲',emission:'放出',area:'範囲',placement:'設置'};
const giftaleTalentEffects={shield:'障壁',blind:'暗闇',freeze:'凍結',burn:'火傷',heal:'回復',poison:'毒',resonance:'共鳴',gravity:'重力',time:'時間加速',life:'回復',pierce:'耐性弱体',push:'吹き飛ばし',pull:'引き寄せ'};

const giftaleTalentActions={
 shield:'障壁を張る',blind:'敵の視界を奪う',freeze:'敵を凍らせる',burn:'敵を燃やす',heal:'回復もできる',
 poison:'敵を毒にする',resonance:'共鳴を起こす',gravity:'重力を操る',time:'時間を早める',
 life:'回復もできる',pierce:'耐性を弱める',push:'敵を吹き飛ばす',pull:'敵を引き寄せる'
};

// Short descriptions for discovery cards. Keep the precise reason for the
// spell details, where it also explains what can be improved.
function giftaleAttackDescription(a,key){
 const prefix={melee:'近距離の',ranged:'遠距離の',aura:'周囲を攻撃する',emission:'前方に放つ',area:'広い範囲を攻撃する'};
 return (prefix[key]||'')+a.name+'魔法';
}
function giftaleArtDescription(a,key,includeCaster){
 const effect=a.effect;
 if(effect==='heal')return '自分自身のHPを回復する魔法';
 if(effect==='mana')return '自分自身のMPを回復する魔法';
 const self=key==='self',enemy=a.target==='enemy';
 const where={aura:'周囲に',emission:'前方に',area:'広い範囲に',placement:'まとめて'}[key]||'';
 if(effect==='wall')return where+'壁を作る魔法';
 if(effect==='dash')return '一瞬で移動する魔法';
 if(effect==='cure'||effect==='supply'){
  return giftaleLinkTarget(key,includeCaster)+'の'+(effect==='cure'?'HP':'MP')+'を回復する魔法';
 }
 const object=enemy?'敵':'仲間';
 const target=self?'自分':({
  aura:'周囲の'+object,emission:'前方の'+object,area:enemy?'広い範囲の敵':'複数の仲間',
  basic:enemy?'敵一体':'仲間一人'
 }[key]||object);
 const action={
  guard:'の防御力を高める',boost:'の攻撃力を高める',weak:'の攻撃力を下げる',break:'の防御力を下げる',
  regen:'のHPを少しずつ回復する',
  manaregen:'のMPを少しずつ回復する',clean:'の状態異常を取り除く',shield:'にバリアを張る',
  evade:'の回避率を高める',root:'の動きを封じる',blind:'の視界を奪う',block:'の回復を妨げる',
  push:'を押し出す',pull:'を引き寄せる',reflect:'への攻撃を反射する',
  nullify:'が受けるダメージを防ぐ',seal:'の魔法を封じる'
 }[effect];
 return action?target+action+'魔法':a.name+'の魔法';
}

function giftaleTalentOverview(state,{hero=false,only=null}={}){
 const learned=[],future=[],relative=[];
 if(!state?.spells?.length)return {learned,future};
 // Both attributes may already be rolled before the hero's second awakening.
 const known=new Set(state.spells.map(s=>s.core));
 const attributes=learningAttributes.filter(a=>known.has(a.id)&&state.active?.includes(a.id));
 if(hero&&attributes.length<2)return {learned,future};
 const arts=learningArts.filter(a=>!a.retired&&known.has(a.id));
 const rank=(a,b)=>b.score-a.score||b.value-a.value;
 for(const a of [...attributes,...arts]){
  const id=a.id;
  if(only&&id!==only)continue;
  const isArt=id.startsWith('@'),name=a.name+(isArt?'':'属性');
  const shared=state.talents?.[id]||[],element=state.formTalents?.[id],art=state.artTalents?.[id];
  const originals=state.spells.filter(s=>s.core===id);
  // Legacy support magic can have several unlocked variants. Only the
  // selected one actually appears in this book or on the battlefield.
  const spells=originals.map(s=>{
   const key=state.tuning?.[s.id]?.artForm;
   return key&&s.artVariants?.[key]?{...s,...s.artVariants[key],artForm:key,id:s.id}:s;
  });
  const now=[],later=[];
  function add(reason,value,matches,{bonus=0,key=null,title=reason}={}){
   if(!Number.isFinite(value)||value<=50)return;
   const row={id,title,reason,value,score:value+bonus,spellIds:matches.map(s=>s.id)};
   if(!giftaleTalentTier(value)){
    if(matches.length)relative.push(row);
    return;
   }
   if(matches.length)now.push(row);
   else if(key&&value>=90&&!originals.some(s=>s.artVariants?.[key]))later.push(row);
  }
  function formBonus(key){
   return ['aura','emission','area','placement'].includes(key)?(shared[1]||0)*.045:
     ['basic','ranged'].includes(key)?(shared[2]||0)*.025:0;
  }
  if(!isArt&&element){
   for(const [key,data] of Object.entries(element)){
    if(!giftaleTalentAttack[key])continue;
    const hits=spells.filter(s=>(s.form==='basic'?s.reach:s.form)===key);
    const opts={key,bonus:formBonus(key)};
    add(name+'の'+giftaleTalentAttack[key],data.power,hits,{...opts,title:giftaleAttackDescription(a,key)});
    const effect=giftaleTalentEffects[a.effect];
    if(effect){
     const mode=a.name+'の'+giftaleTalentForms[key]+'魔法';
     add(mode+'による'+effect,data.effect,hits,{...opts,title:giftaleTalentActions[a.effect]+mode.replace('近接','近距離')});
    }
   }
  }else if(isArt&&art){
   if(art.metric)for(const key of art.order||[]){
    if(!giftaleTalentForms[key])continue;
    const label=giftaleTalentForms[key]+'型の'+a.name;
    const duration=art.metric==='duration';
    add(label+(duration?'の持続延長':''),art.forms?.[key]?.strength,spells.filter(s=>s.artForm===key),
        {key,bonus:formBonus(key),title:giftaleArtDescription(a,key,state.talentRules===4)});
   }
  }else{
   const label=({'@heal':'自分のHP回復','@mana':'自分のMP回復'})[id]||(isArt?name:name+'の攻撃');
   add(label,shared[0],spells.filter(s=>!s.fixedStrength),{title:isArt?giftaleArtDescription(a):a.name+'の攻撃魔法'});
  }
  // Rank shared utility below an outstanding form, and only list spells
  // whose construction actually allows that kind of improvement.
  if(id!=='@heal'&&id!=='@mana'){
   add(name+'の範囲拡大',shared[1],spells.filter(s=>s.form!=='basic'&&s.shape!=='point'),
       {bonus:-12,title:isArt?'広い範囲に届く'+name:'広い範囲に届く'+a.name+'魔法'});
   add(name+'の射程延長',shared[2],spells.filter(s=>s.target!=='self'&&s.reach!=='melee'&&!['aura','emission'].includes(s.form)),
       {bonus:-12,title:isArt?'遠くまで届く'+name:giftaleAttackDescription(a,'ranged')});
  }
  add(name+'の消費効率',shared[3],spells,{bonus:-12,title:isArt?(['@heal','@mana'].includes(id)?giftaleArtDescription(a):'消費を抑えた'+name):'少ないMPで使える'+a.name+'魔法'});
  now.sort(rank);later.sort(rank);
  if(now.length)learned.push(now[0]);
  if(later.length&&(!now.length||rank(later[0],now[0])<0))future.push(later[0]);
 }
 // Some opening rolls have their strongest talents in unlearned forms.
 // Only then highlight one above-midpoint strength from the spells on hand.
 if(!learned.length&&relative.length&&!only)learned.push(relative.sort(rank)[0]);
 return {learned:learned.sort(rank).slice(0,only?1:3),future:future.sort(rank).slice(0,1)};
}

function giftaleTalentHighlights(state,options){
 return giftaleTalentOverview(state,options).learned;
}

const singleNames=[['ファイアボール','ファイアアロー','フレイムランス','ブレイズ','インフェルノ'],['ウォーターボール','アクアアロー','アクアランス','ハイドロブラスト','アビスキャノン'],['ウィンドカッター','エアスラッシュ','ゲイルランス','ストームエッジ','テンペスト'],['ストーンバレット','ロックアロー','アースランス','グランドクラッシュ','ガイアブレイカー'],['スパーク','サンダーボルト','ライトニング','プラズマレイ','ヴォルテックス']];
const areaNames=[['フレイムウェーブ','フレイムバースト','ファイアストーム','ブレイズノヴァ','ヘルフレア'],['アクアミスト','アクアウェーブ','タイダルウェーブ','メイルシュトローム','デリュージュ'],['ガスト','ウィンドバースト','サイクロン','トルネード','ハリケーン'],['ロックフォール','アースウェーブ','グランドシェイク','アースクエイク','カタストロフ'],['スタティック','サンダーバースト','サンダーレイン','ライトニングストーム','ケラウノス']];
function learnDef(s){return [...learningAttributes,...learningArts].find(a=>a.id===s.core)}
const learnSpecialPrefixes={blast:'ブラスト',ice:'アイス',lava:'マグマ',plant:'ヴァイン',light:'ホーリー',dark:'シャドウ',poison:'ヴェノム',crystal:'クリスタル',magnet:'マグネット',sound:'ソニック',gravity:'グラビティ',time:'クロノ',space:'アストラル',life:'ライフ',void:'ヴォイド'};
function learnBaseName(s){let a=learnDef(s),v=s.stats,rank=Math.max(0,Math.min(4,Math.floor((v.strength+v.range+v.area)/3))),i=['fire','water','wind','earth','thunder'].indexOf(s.core);if(i>=0)return (s.form==='basic'?singleNames:areaNames)[i][rank];if(s.core.startsWith('@'))return a.name+(s.fixedArtForm?'（'+({basic:'指定単点',self:'自分単点',aura:'周囲',emission:'放出',area:'範囲',placement:'設置'}[s.artForm])+'）':'');return (learnSpecialPrefixes[s.core]||a.name)+({basic:['ボール','アロー','ランス',s.core==='blast'?'ノヴァ':'ブラスト','カノン'][rank],emission:'ウェーブ',area:'ストーム',aura:'オーラ',placement:'フィールド'}[s.form])}
function learnName(s,state=p.learning){let base=state.spells.find(x=>x.id===s.id)||s,n=learnBaseName(base),same=state.spells.filter(x=>learnBaseName(x)===n),i=same.findIndex(x=>x.id===s.id);return i>0?n+' '+(i+1):n}
function learningAutoDeck(n){let pool=n.learning.spells.filter(s=>{let a=learnDef(s);return a&&!a.retired&&a.effect!=='space'&&!(a.effect==='dash'&&s.form==='basic')}),deck=[],names=new Set(),counts={},attacks=0,techniques=0;const add=s=>{deck.push(s.id);names.add(learnBaseName(s));counts[s.core]=(counts[s.core]||0)+1;if(s.core.startsWith('@'))techniques++;else attacks++};let rare=pool.filter(s=>learnDef(s).tier==='rare').sort((a,b)=>b.budget-a.budget||b.level-a.level||a.id.localeCompare(b.id))[0];if(rare)add(rare);while(deck.length<6){let options=pool.filter(s=>!deck.includes(s.id)&&!names.has(learnBaseName(s)));if(!options.length)options=pool.filter(s=>!deck.includes(s.id));if(deck.length===5&&techniques===0){let arts=pool.filter(s=>!deck.includes(s.id)&&s.core.startsWith('@'));if(arts.length)options=arts}if(!options.length)break;let score=s=>{let c=learningPerformance(n.learning,s,n),a=learnDef(s),tier=a.tier==='rare'?5:a.tier==='advanced'?3:0;return tier+(c.attack?Math.min(12,3*c.damage/Math.max(1,c.mp))+Math.min(2,(c.tiles-1)*.25)+c.range*.25:3+s.budget*.12+Math.min(3,(c.tiles-1)*.2))-(counts[s.core]||0)*4};add(options.sort((a,b)=>score(b)-score(a)||a.id.localeCompare(b.id))[0])}return deck}
function giftalePlayerName(n){return Array.from(String(n??'').trim()).slice(0,6).join('')||'あなた'}

function makeCompanion(hero, owner) {
 const level=hero.level, seed=owner.seed;
 if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error('invalid companion seed');
 const n={level,achievementStats:{},uses:structuredClone(owner.uses||{}),spellUses:structuredClone(owner.spellUses||{}),learning:giftaleCompanionBook(seed,owner)};
 rebuildBaseStats(n,learningRandom(seed^0x63c52b8e));
 giftaleCompanionProgress(owner,n.learning,level);
 retireEffectBuff(n);
 const canTune=!!(hero.records?.['union-sanctuary']||hero.records?.['world-tree'])&&!['invite','joined','leader'].includes(hero.returnMap?.pending);
 if(canTune&&owner.magicTuning){n.learning.tuning={};for(const [id,patch] of Object.entries(owner.magicTuning)){const s=n.learning.spells.find(x=>x.id===id);if(s&&learningStoredPatch(s,patch))n.learning.tuning[id]=structuredClone(patch)}}
 learningEnableBalance(n.learning);
 const manual=giftaleManualDeck(owner,n.learning,hero);
 n.learningDeck=manual.length?manual:giftaleCompanionAuto(owner,n);
 return n;
}
const rec=r=>r===true||typeof r?.count==='number'&&r.count>=1;
const rosterOf=p=>[p.companion,...(Array.isArray(p.extraCompanions)?p.extraCompanions:[])].filter(c=>c&&typeof c==='object').slice(0,2);
const num=(x,lo,hi)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<lo||x>hi)throw Error('invalid saved numeric field');return x};
const txt=(x,n)=>Array.from(String(x??'').replace(/[\x00-\x1f\x7f<>]/g,'')).slice(0,n).join('');
const lookKeys=new Set('hairColor skin eyes topColor footwear legColor shoeColor hair palette style face eyeShape brow mouth hat outfit cape accessory held aura earring gender freckles'.split(' '));
function avatar(a){return Object.fromEntries(Object.entries(a||{}).filter(([k,v])=>lookKeys.has(k)&&['string','number','boolean'].includes(typeof v)&&String(v).length<=24));}
const themeKeys=new Set('classic abyss stars parchment sakura holy forest ocean flame frost clockwork dream aurora'.split(' '));
const story=['grass-cave','pack-forest','flame-ruins','deep-sea-temple','sky-tower','demon-castle','twin-fort','phantom-maze','union-sanctuary','silver-city','moon-corridor','forgotten-palace','star-waste','void-gate','world-tree'];
const rewards=[100,150,220,320,450,650,900,1300,1800,2500,3300,4300,5500,7000,8800];
export function progress(payload){
 if(payload?.edition!=='giftale-v2'||typeof payload.activeCharacterId!=='string')throw Error('invalid account');
 const p=payload.characters?.[payload.activeCharacterId]?.progress;
 if(!p||typeof p!=='object')throw Error('missing active character');return p;
}
export function isUnlocked(payload){try{const p=progress(payload);return rec(p.records?.['demon-castle'])&&rosterOf(p).length===2}catch{return false}}
export function snapshot(payload,{theme='classic'}={}){
 if(!isUnlocked(payload))throw Error('sparring locked');
 const hero=structuredClone(progress(payload)), members=[hero,...rosterOf(hero)];
 num(hero.level,1,300);if(!Number.isInteger(hero.level))throw Error('invalid level');
 if(!hero.learning||!Array.isArray(hero.learning.spells)||hero.learning.spells.length>1500)throw Error('invalid spellbook');
 const hname=giftalePlayerName(txt(hero.avatarName,6));
 const chars=members.map((owner,j)=>{
  const ch=j?makeCompanion(hero,owner):hero, st=ch.learning;
  const spells=[...new Set(ch.learningDeck||[])].slice(0,6).map(id=>{
   const s=learningEffectiveSpell(st,id), v=learningPerformance(st,s,ch);
   const result={id:txt(id,100),name:txt(learnName(s,st),80),...v,shape:s.shape,reach:s.reach||null,target:s.target,uses:num(ch.uses?.[s.core]||0,0,1e9),spellUses:num(ch.spellUses?.[id]||0,0,1e9)};
   for(const k of ['damage','mp','hpCost','strength','duration','range','stage','tiles'])num(result[k],0,1000000);
   if(!Object.values(result.special||{}).every(v=>typeof v==='boolean'||typeof v==='string'||typeof v==='number'&&Number.isFinite(v)))throw Error('invalid saved spell');
   return result;
  });
  if(!spells.length)throw Error('empty deck');
  return {name:j?txt(owner.name||'仲間',20):hname,level:num(ch.level,1,300),hp:num(ch.hp,1,30000),mp:num(ch.mp,1,30000),power:num(ch.power,1,30000),defense:num(ch.defense,0,30000),attributes:st.active.slice(0,3).map(v=>txt(v,24)),title:txt(owner.titleEquipped,100),appearance:avatar(j?owner.appearance:hero.avatarAppearance),spells};
 });
 return {name:hname,guild:txt(hero.guildName||hname+'の旅団',16),level:hero.level,theme:themeKeys.has(theme)?theme:'classic',chars};
}
export function baseExperience(payload){const p=progress(payload);return Math.max(0,...story.map((id,i)=>rec(p.records?.[id])?rewards[i]:0));}
export function memberKeys(payload){const p=progress(payload);return [p.learning?.seed,...rosterOf(p).map(c=>c.seed)].map((n)=>String(num(n,0,4294967295)));}
export function syntheticAccount(level=14,seed=103913){
 const p={level,xp:0,uses:{},spellUses:{},achievementStats:{},avatarName:'検証',avatarAppearance:{hair:1},records:{'demon-castle':{count:1},'deep-sea-temple':true},learning:learningCreate(seed,false,3,4,true,true)};
 rebuildBaseStats(p,learningRandom(seed^123));learningAdvance(p.learning,level);learningEnableBalance(p.learning);p.learningDeck=learningAutoDeck(p);
 p.companion={name:'QA A',seed:seed+1,uses:{},spellUses:{},talentRules:4,fixedArtForms:true,attackFormsVersion:2,renewalCandidateVersion:3,learningScheduleVersion:3};
 p.extraCompanions=[{name:'QA B',seed:seed+2,uses:{},spellUses:{},talentRules:4,fixedArtForms:true,attackFormsVersion:2,renewalCandidateVersion:3,learningScheduleVersion:3}];
 return {edition:'giftale-v2',schemaVersion:1,activeCharacterId:'char-synthetic-test',characters:{'char-synthetic-test':{id:'char-synthetic-test',progress:p}},settings:{world:'classic'}};
}

