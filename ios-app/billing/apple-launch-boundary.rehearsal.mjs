// LOCAL REHEARSAL ONLY. Not an Edge Function, not wired to any deployment.
// All verification dependency functions must be real Apple SignedDataVerifier
// adapters before deployment. Never parse unverified JWT/JWS claims here.
// Production and App Review Sandbox use distinct verifier AND ledger adapters.
const BUNDLE='games.giftale.app', APP_ID=6852923416;
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const ID=/^[0-9]{1,30}$/;
const PRODUCTS=Object.freeze({
 'star-held':{productId:BUNDLE+'.item.star_held',kind:'consumable'},
 'set-star':{productId:BUNDLE+'.item.set_star',kind:'consumable'},
 'theme-abyss':{productId:BUNDLE+'.item.theme_abyss',kind:'nonConsumable'},
 'theme-stars':{productId:BUNDLE+'.item.theme_stars',kind:'nonConsumable'}
});
const requireValue=(ok,code)=>{if(!ok)throw Error(code)};
const jws=value=>{requireValue(typeof value==='string'&&value.length<=24000&&/^[\w-]+\.[\w-]+\.[\w-]+$/.test(value),'invalid_signed_data');return value};
const date=(v,latest)=>Number.isSafeInteger(v)&&v>0&&v<=latest;
function verifiedTransaction(t,environment,now){
 requireValue(t?.environment===environment&&t.bundleId===BUNDLE,'wrong_app_or_environment');
 requireValue(typeof t.transactionId==='string'&&ID.test(t.transactionId)&&typeof t.originalTransactionId==='string'&&ID.test(t.originalTransactionId),'invalid_transaction_id');
 requireValue(typeof t.appAccountToken==='string'&&UUID.test(t.appAccountToken),'missing_account_token');
 const product=Object.values(PRODUCTS).find(p=>p.productId===t.productId);
 requireValue(!!product,'unknown_one_time_product');
 requireValue(t.type===(product.kind==='consumable'?'Consumable':'Non-Consumable'),'invalid_product_type');
 requireValue(t.inAppOwnershipType==='PURCHASED'&&t.quantity===1&&t.expiresDate==null,'invalid_one_time_purchase');
 const latest=now+5*60*1000;
 requireValue(date(t.purchaseDate,latest)&&date(t.signedDate,latest),'invalid_dates');
 requireValue(t.revocationDate==null||date(t.revocationDate,latest),'invalid_revocation');
 return {environment,bundleId:BUNDLE,inAppOwnershipType:'PURCHASED',transactionId:t.transactionId,originalTransactionId:t.originalTransactionId,appAccountToken:t.appAccountToken.toLowerCase(),productId:product.productId,kind:product.kind,quantity:1,revoked:t.revocationDate!=null,purchasedAt:new Date(t.purchaseDate).toISOString(),signedAt:new Date(t.signedDate).toISOString(),revokedAt:t.revocationDate==null?null:new Date(t.revocationDate).toISOString()};
}
export function createLaunchRehearsal({mode,authenticate,productionVerifier,reviewVerifier,productionLedger,reviewLedger,clock=Date.now}){
 requireValue(mode==='production-rehearsal'||mode==='review-rehearsal','explicit_rehearsal_mode_required');
 const production=mode==='production-rehearsal',environment=production?'Production':'Sandbox';
 // Never fall back to the other environment after a signature/DB rejection.
 const verifier=production?productionVerifier:reviewVerifier,ledger=production?productionLedger:reviewLedger;
 requireValue(verifier?.environment===environment&&ledger?.environment===environment&&
  typeof verifier.transaction==='function'&&typeof verifier.notification==='function'&&typeof ledger.call==='function'&&typeof authenticate==='function','isolated_dependencies_required');
 requireValue(productionLedger==null||reviewLedger==null||productionLedger!==reviewLedger,'separate_ledgers_required');
 return async(body,authorization)=>{
  requireValue(body&&typeof body==='object'&&!Array.isArray(body),'invalid_request');
  if(body.op==='notification'){
   const n=await verifier.notification(jws(body.signedPayload));
   if(n?.notificationType==='TEST')return {status:'ignored'};
   requireValue(n?.data?.environment===environment&&n.data.bundleId===BUNDLE&&n.data.appAppleId===APP_ID,'wrong_notification_app');
   // No subscription/renewal/charge notifications grant items. REFUND_REVERSED
   // is deliberately not implemented; a stale signed event must not regrant.
   if(!['REFUND','REVOKE'].includes(n.notificationType))return {status:'ignored'};
   const t=verifiedTransaction(await verifier.transaction(jws(n.data.signedTransactionInfo)),environment,clock());
   requireValue(t.revoked,'missing_signed_revocation');
   // Ledger must retain revocation-before-confirm tombstones and bind the
   // immutable owner via the verified token; never accept a body owner.
   return ledger.call('revoke',null,t);
  }
  const user=await authenticate(authorization);
  requireValue(typeof user?.id==='string'&&UUID.test(user.id),'authentication_required');
  if(['account','summary','catalog'].includes(body.op))return ledger.call(body.op,user.id,{});
  if(body.op==='prepare'){
   requireValue(typeof body.sku==='string'&&Object.hasOwn(PRODUCTS,body.sku)&&body.quantity===1,'invalid_purchase');
   return ledger.call('prepare',user.id,{sku:body.sku,quantity:1});
  }
  if(body.op==='confirm'){
   const t=verifiedTransaction(await verifier.transaction(jws(body.signedTransaction)),environment,clock());
   requireValue(body.transactionId===t.transactionId,'transaction_mismatch');
   const intentId=body.intentId??null;
   requireValue(intentId===null||(typeof intentId==='string'&&UUID.test(intentId)),'invalid_intent');
   return ledger.call('confirm',user.id,{...t,intentId});
  }
  throw Error('unsupported_operation');
 };
}
