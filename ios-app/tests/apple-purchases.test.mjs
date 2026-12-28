import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApplePurchases} from '../billing/apple-purchases.mjs';
const token='a1234567-1234-1234-1234-123456789012', other='b1234567-1234-1234-1234-123456789012';
function fixture(){
  const log=[],user={id:'user-1',appAccountToken:token};
  const t={transactionId:'123',productId:'test.item',appAccountToken:token,quantity:1,signedTransaction:'mock-jws'};
  const intent={id:'intent',accountId:user.id,productId:t.productId,appAccountToken:token,kind:'consumable',quantity:1};
  const ack={status:'committed',accountId:user.id,transactionId:t.transactionId,productId:t.productId,quantity:1};
  const backend={prepare:async()=>intent,confirm:async()=>{log.push('confirm');return ack}};
  const native={purchase:async()=>{log.push('purchase');return {status:'verified',transaction:t}},finish:async()=>{log.push('finish');return {finished:true}},unfinished:async()=>({transactions:[t]}),restore:async()=>({transactions:[t,t]})};
  const api=createApplePurchases({native,backend,account:async()=>({...user})});
  return {log,user,t,intent,ack,backend,native,api};
}
test('durable server confirmation before finishing',async()=>{const f=fixture();await f.api.purchase('item');assert.deepEqual(f.log,['purchase','confirm','finish'])});
test('cancel and pending never grant or finish',async()=>{for(const status of ['cancelled','pending']){const f=fixture();f.native.purchase=async()=>({status});assert.deepEqual(await f.api.purchase('item'),{status});assert.deepEqual(f.log,[])}});
test('server failure or mismatched quantity leaves purchase unfinished',async()=>{for(const mode of ['failure','mismatch']){const f=fixture();if(mode==='failure')f.backend.confirm=async()=>{throw Error('offline')};else f.ack.quantity=2;await assert.rejects(f.api.purchase('item'));assert.ok(!f.log.includes('finish'))}});
test('account switch after Apple sheet cannot grant or finish',async()=>{const f=fixture();f.native.purchase=async()=>{f.user.id='user-2';return {status:'verified',transaction:f.t}};await assert.rejects(f.api.purchase('item'),/Account changed/);assert.deepEqual(f.log,[])});
test('active pass, invalid quantity, or foreign token cannot bill',async()=>{const f=fixture();f.intent.kind='subscription';f.intent.existingPassActive=true;await assert.rejects(f.api.purchase('pass'));await assert.rejects(f.api.purchase('item',11));f.intent.appAccountToken=other;await assert.rejects(f.api.purchase('pass'));assert.deepEqual(f.log,[])});
test('restore deduplicates and accepts idempotent server acknowledgement',async()=>{const f=fixture();f.ack.status='already_committed';const r=await f.api.reconcile({restore:true});assert.equal(r.completed.length,1);assert.deepEqual(f.log,['confirm','finish'])});
test('unfinished foreign transactions deferred, never assigned to current user',async()=>{const f=fixture();f.t.appAccountToken=other;assert.deepEqual(await f.api.reconcile(),{completed:[],deferred:['123']});assert.deepEqual(f.log,[])});
test('permanent theme requires one unit and cannot be repurchased when owned',async()=>{
  const f=fixture();f.intent.kind='nonConsumable';f.intent.alreadyOwned=true;
  await assert.rejects(f.api.purchase('theme'));
  f.intent.alreadyOwned=false;f.intent.quantity=2;
  await assert.rejects(f.api.purchase('theme',2));
  assert.deepEqual(f.log,[]);
  f.intent.quantity=1;await f.api.purchase('theme');
  assert.deepEqual(f.log,['purchase','confirm','finish']);
});
