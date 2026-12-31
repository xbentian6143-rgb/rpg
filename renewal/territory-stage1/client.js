/* Stage 1 membership client: no QA seats, PvP access, rewards or credentials. */
'use strict';
(function(root,factory){
 if(typeof module==='object')module.exports=factory;
 else root.GiftaleStage1ClientFactory=factory;
})(globalThis,function createMembershipClient({context,flush,call}){
 const cache=new Map(),pending=new Map();
 function scope(c){return c?.userId&&c?.characterId?JSON.stringify([c.userId,c.characterId]):null}
 function validate(v){
  if(!v||!['A','B'].includes(v.homeSide)||![null,'A','B'].includes(v.side)
   ||!Number.isSafeInteger(v.revision)||v.revision<1||typeof v.qualified!=='boolean'
   ||v.campaignOpen!==false)throw Error('所属情報を確認できませんでした。');
  return Object.freeze({...v});
 }
 function same(key){const c=context();return !!c?.ready&&scope(c)===key}
 function current(){const c=context();return c?.ready?cache.get(scope(c))||null:null}
 async function ensure(){
  const c=context(),key=scope(c);
  if(!c?.ready||!key)throw Error('クラウド同期の完了後に、もう一度お試しください。');
  if(pending.has(key))return pending.get(key);
  const operation=(async()=>{
   await flush();
   if(!same(key))throw Error('冒険データが切り替わりました。');
   const result=await call(c.characterId);
   if(!same(key))throw Error('冒険データが切り替わりました。');
   if(result?.error)throw Error('所属情報を取得できませんでした。通信状況を確認して再度お試しください。');
   const v=validate(result?.data);
   cache.set(key,v);return v;
  })();
  pending.set(key,operation);
  try{return await operation}catch(e){cache.delete(key);throw e}finally{if(pending.get(key)===operation)pending.delete(key)}
 }
 return {ensure,current,clear(){cache.clear()}};
});
