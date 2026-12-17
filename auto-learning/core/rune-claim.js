// Giftale rune lab claim protocol v1. Shared by the lab and initial-draw edge function.
// Only bounded drawing features enter the generator; no client-provided stats are trusted.
function giftaleRuneDescriptor(d){
 if(!d||d.version!==1||!Number.isInteger(d.hash)||d.hash<0||d.hash>4294967295)return null;
 const keys=['circles','triangles','squares','loops','lines','vertices'],out={version:1,hash:d.hash};
 for(const k of keys){if(!Number.isInteger(d[k])||d[k]<0||d[k]>(k==='vertices'?12000:24))return null;out[k]=d[k]}
 if(out.loops+out.lines<1||out.loops+out.lines>24||out.circles+out.triangles+out.squares>out.loops)return null;
 return out;
}
function giftaleRuneGenerate(descriptor){
 const d=giftaleRuneDescriptor(descriptor);if(!d)throw Error('invalid rune');
 const eligible=learningAttributes.filter(a=>!['space','life'].includes(a.effect)),roll=d.hash%100,tier=roll<40?'basic':roll<94?'advanced':'rare',pool=eligible.filter(a=>a.tier===tier),a=pool[(d.hash>>>8)%pool.length];
 const forms=learningAllowedForms(a,1).filter(f=>['basic','emission','area'].includes(f));
 let form=d.loops===0&&d.lines<=1?'basic':d.lines>d.loops&&forms.includes('emission')?'emission':'area';
 if(!forms.includes(form))form=forms[0];
 const shape=form==='emission'?(d.vertices>5?'fan':'line'):form==='area'?(d.squares?'square':d.triangles?'diamond':d.circles>=2?'ring':'cross'):'point';
 const budget=10,stats={strength:0,efficiency:0,range:0,area:0,duration:0},caps={strength:8,efficiency:8,range:5,area:4,duration:0};
 let remaining=budget-(a.tier==='basic'?3:a.tier==='rare'?7:5)-learningFormCost(a,form);
 const fields=['strength','efficiency',...(form==='emission'?[]:['range']),...(form==='basic'?[]:['area'])];
 const weights={strength:1+Math.min(20,d.vertices),efficiency:2+d.circles*4,range:2+d.lines*3,area:2+d.loops*3},random=learningRandom(d.hash);
 while(remaining-->0){const choices=fields.filter(k=>stats[k]<caps[k]);if(!choices.length)break;stats[learningPick(choices,k=>weights[k],random)]++}
 const spell={id:'learn-1-5',core:a.id,level:1,form,shape,budget,stats,target:'enemy'};
 return {spell,talents:{[a.id]:[50,50,50,50]},descriptor:d}
}
function giftaleRuneApply(progress,descriptor){
 const {spell,talents}=giftaleRuneGenerate(descriptor),s=progress.learning;
 if(!s?.spells||s.spells.length<5||progress.level!==1)throw Error('invalid initial state');
 if(!s.active.includes(spell.core)){
  const index=s.active.findIndex(id=>learningAttributes.some(a=>a.id===id&&a.tier!=='basic'));
  if(index<0)s.active.push(spell.core);else s.active[index]=spell.core;
 }
 s.talents[spell.core]=talents[spell.core];s.spells[5]=spell;s.magicRevision=2;
 progress.learningDeck=s.spells.slice(0,6).map(x=>x.id);
 // Keep normal talent draw constraints, despite fixing the claimed core at neutral aptitude.
 if([0,1,2,3].some(i=>!s.active.some(k=>learningAttributes.find(a=>a.id===k)?.tier!=='rare'&&s.talents[k]?.[i]>=90)))return null;
 for(const tier of ['basic','advanced','rare']){let v=s.active.filter(k=>learningAttributes.find(a=>a.id===k)?.tier===tier).flatMap(k=>s.talents[k]);if(v.length&&v.reduce((x,y)=>x+y,0)/v.length<45)return null}
 return progress;
}
