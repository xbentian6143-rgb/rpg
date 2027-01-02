import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLaunchRehearsal} from '../billing/apple-launch-boundary.rehearsal.mjs';
const uid='10000000-0000-4000-8000-000000000001',token='10000000-0000-4000-8000-000000000002',now=Date.UTC(2027,0,3),signed='signed.fake.fixture';
function setup(mode='production-rehearsal'){
 const calls=[],checks=[];
 const env=mode==='production-rehearsal'?'Production':'Sandbox';
 const transaction={environment:env,bundleId:'games.giftale.app',transactionId:'100',originalTransactionId:'100',appAccountToken:token,productId:'games.giftale.app.item.star_held',type:'Consumable',quantity:1,inAppOwnershipType:'PURCHASED',purchaseDate:now-200,signedDate:now};
 let payload=transaction,notification={notificationType:'REFUND',data:{environment:env,bundleId:transaction.bundleId,appAppleId:6852923416,signedTransactionInfo:signed}},rejectSignature=false;
 const verifier=environment=>({environment,transaction:async j=>{checks.push([environment,'transaction']);if(rejectSignature)throw Error('invalid_signature');assert.equal(j,signed);return payload},notification:async j=>{checks.push([environment,'notification']);if(rejectSignature)throw Error('invalid_signature');assert.equal(j,signed);return notification}});
 const ledger=environment=>({environment,call:async(...args)=>{calls.push([environment,...args]);return {status:'fixture'}}});
 const deps={mode,authenticate:async authorization=>{if(authorization!=='Bearer example')throw Error('authentication_required');return {id:uid}},productionVerifier:verifier('Production'),reviewVerifier:verifier('Sandbox'),productionLedger:ledger('Production'),reviewLedger:ledger('Sandbox'),clock:()=>now};
 return {run:createLaunchRehearsal(deps),deps,calls,checks,transaction,setTx:t=>payload={...transaction,...t},setNotification:n=>notification=n,notification:()=>notification,failSignature:()=>{rejectSignature=true}};
}
const confirm={op:'confirm',signedTransaction:signed,transactionId:'100'};
test('production only: verify before DB, raw login not caller-supplied owner or grant',async()=>{
 const f=setup();
 await f.run({...confirm,owner:'forged',parts:{fake:999},price:1,appAccountToken:'forged'},'Bearer example');
 assert.deepEqual(f.checks,[['Production','transaction']]);
 const [env,op,owner,data]=f.calls[0];
 assert.deepEqual([env,op,owner],['Production','confirm',uid]);assert.equal(data.appAccountToken,token);assert.equal(data.quantity,1);assert.equal(data.kind,'consumable');assert.equal(data.revoked,false);
 for(const key of ['owner','parts','price'])assert(!Object.hasOwn(data,key));
 const g=setup();g.failSignature();await assert.rejects(g.run(confirm,'Bearer example'),/invalid_signature/);assert.equal(g.calls.length,0);
});
test('reject unverified caller, invalid SKU, subscription, family share, cross-env and quantity before ledger',async()=>{
 const f=setup();await assert.rejects(f.run(confirm,'Bearer forged'),/authentication_required/);assert.deepEqual(f.checks,[]);
 for(const bad of [{environment:'Sandbox'},{bundleId:'other.app'},{appAccountToken:null},{productId:'games.giftale.app.pass.monthly',type:'Auto-Renewable Subscription'},{type:'Non-Consumable'},{quantity:2},{inAppOwnershipType:'FAMILY_SHARED'},{expiresDate:now+100},{signedDate:now+86400000}]){
  f.setTx(bad);await assert.rejects(f.run(confirm,'Bearer example'));
 }
 await assert.rejects(f.run({op:'prepare',sku:'giftale-pass',quantity:1},'Bearer example'));
 await assert.rejects(f.run({op:'prepare',sku:'star-held',quantity:2},'Bearer example'));
 f.setTx({});await assert.rejects(f.run({...confirm,transactionId:'999'},'Bearer example'),/transaction_mismatch/);
 assert.equal(f.calls.length,0);
});
test('App Review receipts use only Sandbox verifier and review ledger, never production fallback',async()=>{
 const f=setup('review-rehearsal');await f.run(confirm,'Bearer example');
 assert.equal(f.calls[0][0],'Sandbox');assert.deepEqual(f.checks,[['Sandbox','transaction']]);
 f.setTx({environment:'Production'});await assert.rejects(f.run(confirm,'Bearer example'),/wrong_app_or_environment/);assert.equal(f.calls.length,1);
 assert.throws(()=>createLaunchRehearsal({...f.deps,reviewLedger:f.deps.productionLedger}),/isolated_dependencies_required/);
 assert.throws(()=>createLaunchRehearsal({...f.deps,mode:undefined}),/explicit_rehearsal_mode_required/);
});
test('refunds require verified envelope AND signed revocation, no owner in request, no regrant',async()=>{
 const f=setup();const request={op:'notification',signedPayload:signed,owner:'forged'};
 await assert.rejects(f.run(request),/missing_signed_revocation/);assert.equal(f.calls.length,0);
 f.setTx({revocationDate:now});await f.run(request);
 assert.deepEqual(f.checks.slice(-2),[['Production','notification'],['Production','transaction']]);
 assert.deepEqual(f.calls[0].slice(0,3),['Production','revoke',null]);assert.equal(f.calls[0][3].revoked,true);
 f.setNotification({...f.notification(),notificationType:'REFUND_REVERSED'});assert.deepEqual(await f.run(request),{status:'ignored'});assert.equal(f.calls.length,1);
 f.setNotification({...f.notification(),notificationType:'REFUND',data:{...f.notification().data,environment:'Sandbox'}});await assert.rejects(f.run(request),/wrong_notification_app/);
 assert.equal(f.calls.length,1);
});
