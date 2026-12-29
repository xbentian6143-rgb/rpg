/* Reward application is pure until the caller commits the normal save. */
(function(root,factory){const value=factory();if(typeof module==='object')module.exports=value;else root.GiftaleSparringReceipt=value})(globalThis,()=>{
'use strict';
function prepare(progress,receipt,grant){
 if(!/^[0-9a-f-]{36}$/i.test(receipt?.id||''))throw Error('invalid receipt');
 const next=structuredClone(progress),l=next.sparringLiveV1??={applied:{},pending:null};
 l.applied??={};
 if(receipt.acknowledged||l.applied[receipt.id])return {next:null,uses:0,duplicate:true};
 const members=[next,next.companion,...(next.extraCompanions||[])].filter(Boolean).slice(0,3);
 const keys=[next.learning?.seed,...members.slice(1).map(x=>x.seed)].map(String);
 if(keys.length!==3||JSON.stringify(keys)!==JSON.stringify(receipt.memberKeys))throw Error('受取先の仲間が一致しません。元の旅団で受け取ってください。');
 if(!['win','loss','surrender'].includes(receipt.result)||!Number.isSafeInteger(receipt.xp)||receipt.xp<0||receipt.xp>100000)throw Error('invalid reward');
 let count=0;
 if(receipt.result!=='surrender'){
  if(!Array.isArray(receipt.deck)||receipt.deck.length!==3||!Array.isArray(receipt.uses)||receipt.uses.length!==3)throw Error('invalid deck');
  for(let j=0;j<3;j++){
   const c=members[j];c.uses??={};c.spellUses??={};
   const seen=new Set();
   for(const spell of receipt.deck[j]){
    if(!/^learn-[a-zA-Z0-9-]+$/.test(spell.id)||!/^@?[a-zA-Z0-9-]+$/.test(spell.core)||seen.has(spell.id))throw Error('invalid spell entry');
    seen.add(spell.id);const n=receipt.uses[j]?.[spell.id]||0;
    if(!Number.isSafeInteger(n)||n<0||n>3000)throw Error('invalid spell count');
    if(n){c.uses[spell.core]=(c.uses[spell.core]||0)+n;c.spellUses[spell.id]=(c.spellUses[spell.id]||0)+n;count+=n}
   }
  }
  if(receipt.xp)grant(next,receipt.xp,receipt.id);
 }
 l.applied[receipt.id]=true;if(l.pending?.id===receipt.id)l.pending=null;
 return {next,uses:count,duplicate:false};
}
return {prepare};
});
