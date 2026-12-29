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
