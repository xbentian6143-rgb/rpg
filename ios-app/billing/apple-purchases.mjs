// Pure client coordination, deliberately not wired into the offline preview.
// The backend must authenticate the caller independently and verify Apple JWS,
// bundle, environment, product, original transaction and account binding.
// No local entitlement or Stripe fallback is permitted here.
const fail = msg => { throw new Error(msg) };
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const same = (a,b) => typeof a==='string' && typeof b==='string' && a.toLowerCase()===b.toLowerCase();
export function createApplePurchases({native,backend,account,acceptTransaction=()=>true}) {
  let busy = false;
  const identity = async () => {
    const user = await account();
    if (!user?.id || !uuid.test(user.appAccountToken || '')) fail('Linked account required');
    return user;
  };
  const ensure = async user => {
    const now=await identity();
    if(now.id!==user.id || !same(now.appAccountToken,user.appAccountToken)) fail('Account changed');
  };
  const commit = async (user, transaction, intentId=null) => {
    if(!acceptTransaction(transaction)||!transaction?.transactionId || !transaction.signedTransaction ||
       !transaction.productId || !same(transaction.appAccountToken,user.appAccountToken) ||
       !Number.isInteger(transaction.quantity) || transaction.quantity<1 || transaction.quantity>10)
      fail('Invalid or other-account Apple transaction');
    await ensure(user);
    const ack=await backend.confirm({intentId,signedTransaction:transaction.signedTransaction,transactionId:transaction.transactionId});
    if(!['committed','already_committed'].includes(ack?.status) ||
       ack.accountId!==user.id || ack.transactionId!==transaction.transactionId ||
       ack.productId!==transaction.productId || ack.quantity!==transaction.quantity)
      fail('Apple purchase not durably confirmed');
    await ensure(user);
    await native.finish({transactionId:transaction.transactionId,appAccountToken:user.appAccountToken});
    return ack;
  };
  const exclusive=async fn=>{
    if(busy)fail('Another purchase operation is in progress');
    busy=true;try{return await fn()}finally{busy=false}
  };
  return {
    purchase: (sku,quantity=1,expectedOwner=null) => exclusive(async()=>{
      if(!sku || !Number.isInteger(quantity)||quantity<1||quantity>10)fail('Invalid quantity or SKU');
      const user=await identity();
      if(expectedOwner&&user.id!==expectedOwner)fail('Account changed');
      const intent=await backend.prepare({sku,quantity});
      if(!intent?.id || intent.accountId!==user.id || !same(intent.appAccountToken,user.appAccountToken) ||
         !intent.productId || intent.quantity!==quantity ||
         !['consumable','nonConsumable','subscription'].includes(intent.kind) ||
         (intent.kind==='nonConsumable' && (quantity!==1 || intent.alreadyOwned)) ||
         (intent.kind==='subscription' && (quantity!==1 || intent.existingPassActive)))fail('Purchase unavailable');
      await ensure(user);
      const result=await native.purchase({productId:intent.productId,quantity,appAccountToken:user.appAccountToken});
      if(['pending','cancelled'].includes(result?.status))return {status:result.status};
      if(result?.status!=='verified' || result.transaction?.productId!==intent.productId ||
         result.transaction?.quantity!==quantity)fail('Unexpected Apple transaction');
      return commit(user,result.transaction,intent.id);
    }),
    reconcile: ({restore=false,expectedOwner=null}={})=>exclusive(async()=>{
      const user=await identity();
      if(expectedOwner&&user.id!==expectedOwner)fail('Account changed');
      const result=await (restore?native.restore():native.unfinished());
      const completed=[],deferred=[],seen=new Set();
      for(const t of result.transactions||[]){
        if(seen.has(t.transactionId))continue;
        seen.add(t.transactionId);
        if(!same(t.appAccountToken,user.appAccountToken)){deferred.push(t.transactionId);continue}
        try{completed.push(await commit(user,t))}catch{deferred.push(t.transactionId)}
      }
      return {completed,deferred};
    })
  };
}
