// Sandbox-only boundary. All DB calls are service-role, after authentication
// or Apple signature verification. A client-supplied account/price/grant is never used.
const BUNDLE='games.giftale.app';
const ENV='Sandbox';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const ID=/^[0-9]{1,30}$/;
const SKU=/^(?:[a-z0-9-]{1,80}|[a-z0-9-]+-[A-Za-z0-9]+)$/;
const types={'Consumable':'consumable','Non-Consumable':'nonConsumable','Auto-Renewable Subscription':'subscription'};
const requireValue=(condition,message)=>{if(!condition)throw new Error(message)};
const date=(value)=>Number.isSafeInteger(value)&&value>0&&value<8640000000000000;
function jws(x){requireValue(typeof x==='string'&&x.length<=24000&&/^[\w-]+\.[\w-]+\.[\w-]+$/.test(x),'invalid_signed_data');return x}
export function normalizeVerifiedTransaction(t){
  requireValue(t?.bundleId===BUNDLE&&t.environment===ENV,'wrong_app_or_environment');
  requireValue(typeof t.transactionId==='string'&&ID.test(t.transactionId)&&typeof t.originalTransactionId==='string'&&ID.test(t.originalTransactionId),'invalid_transaction_id');
  requireValue(typeof t.appAccountToken==='string'&&UUID.test(t.appAccountToken),'missing_account_token');
  requireValue(typeof t.productId==='string'&&/^games\.giftale\.app\.(?:item\.[A-Za-z0-9_]+|pass\.monthly)$/.test(t.productId),'invalid_product');
  const kind=Object.hasOwn(types,t.type)?types[t.type]:null;requireValue(kind,'invalid_product_type');
  requireValue(t.inAppOwnershipType==='PURCHASED','unsupported_ownership');
  requireValue(Number.isInteger(t.quantity)&&t.quantity>=1&&t.quantity<=10&&(kind==='consumable'||t.quantity===1),'invalid_quantity');
  // Purchase and signing times are independently issued by Apple and have
  // different semantics. Preserve both authenticated timestamps; ordering is
  // not an entitlement or replay check. Reject invalid/far-future dates.
  const latest=Date.now()+5*60*1000;
  requireValue(date(t.purchaseDate)&&t.purchaseDate<=latest,'invalid_purchase_date');
  requireValue(date(t.signedDate)&&t.signedDate<=latest,'invalid_signed_date');
  requireValue(kind==='subscription'?date(t.expiresDate)&&t.expiresDate>t.purchaseDate:t.expiresDate==null,'invalid_expiry');
  requireValue(t.revocationDate==null||date(t.revocationDate),'invalid_revocation');
  return {transactionId:t.transactionId,originalTransactionId:t.originalTransactionId,appAccountToken:t.appAccountToken.toLowerCase(),productId:t.productId,kind,quantity:t.quantity,purchasedAt:new Date(t.purchaseDate).toISOString(),signedAt:new Date(t.signedDate).toISOString(),expiresAt:t.expiresDate==null?null:new Date(t.expiresDate).toISOString(),revokedAt:t.revocationDate==null?null:new Date(t.revocationDate).toISOString()};
}
export function createSandboxHandler({authenticate,verifyTransaction,verifyNotification,db}){
  return async function run(body,authorization){
    requireValue(body&&typeof body==='object'&&!Array.isArray(body),'invalid_request');
    // No user JWT is assumed for Apple's webhook. Only a verified envelope AND
    // nested verified transaction may mutate the ledger.
    if(body.op==='notification'){
      const n=await verifyNotification(jws(body.signedPayload));
      requireValue(n?.data?.environment===ENV&&n.data.bundleId===BUNDLE&&(!n.data.appAppleId||n.data.appAppleId===6852923416),'wrong_notification_app');
      if(!n.data.signedTransactionInfo)return {status:'ignored'};
      const t=normalizeVerifiedTransaction(await verifyTransaction(jws(n.data.signedTransactionInfo)));
      // Signed revocation is never cleared by a replay. A refund reversal needs
      // an explicitly reviewed policy; leave revoked transactions revoked.
      const result=await db('notify',null,t);
      return {status:result.status};
    }
    const user=await authenticate(authorization);
    requireValue(user?.id&&UUID.test(user.id),'authentication_required');
    if(body.op==='account'||body.op==='summary'||body.op==='catalog')return db(body.op,user.id,{});
    if(body.op==='prepare'){
      requireValue(typeof body.sku==='string'&&SKU.test(body.sku)&&Number.isInteger(body.quantity)&&body.quantity>=1&&body.quantity<=10,'invalid_purchase');
      return db('prepare',user.id,{sku:body.sku,quantity:body.quantity});
    }
    if(body.op==='confirm'){
      const t=normalizeVerifiedTransaction(await verifyTransaction(jws(body.signedTransaction)));
      requireValue(body.transactionId===t.transactionId,'transaction_mismatch');
      const intentId=body.intentId??null;
      requireValue(intentId===null||typeof intentId==='string'&&UUID.test(intentId),'invalid_intent');
      return db('confirm',user.id,{...t,intentId});
    }
    if(body.op==='redeem'){
      requireValue(typeof body.sku==='string'&&SKU.test(body.sku)&&typeof body.requestId==='string'&&UUID.test(body.requestId),'invalid_redemption');
      return db('redeem',user.id,{sku:body.sku,requestId:body.requestId});
    }
    throw new Error('unsupported_operation');
  };
}
