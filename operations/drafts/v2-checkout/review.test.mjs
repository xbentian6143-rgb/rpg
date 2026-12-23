import test from 'node:test';
import assert from 'node:assert/strict';
import {createMembership} from './membership.mjs';
import {createCheckoutHandler} from './handler.mjs';
const uid='00000000-0000-4000-8000-000000000001';
const baseLine={amount:500,currency:'jpy',quantity:1,period:{start:1800000000,end:1802592000},parent:{type:'subscription_item_details',subscription_item_details:{proration:false,subscription_item:'si_test'}},pricing:{price_details:{price:'price_test'}}};
const inv=()=>({id:'in_test',livemode:false,status:'paid',currency:'jpy',amount_paid:500,billing_reason:'subscription_cycle',customer:'cus_test',parent:{subscription_details:{subscription:'sub_test'}},lines:{data:[structuredClone(baseLine)],has_more:false}});
const fixture=(invoice=inv(),a={id:uid,created_at:new Date().toISOString()})=>{
 const calls=[];const stripe={subscriptions:{retrieve:async()=>({id:'sub_test',livemode:false,customer:'cus_test',items:{data:[{id:'si_test',quantity:1,price:{id:'price_test',currency:'jpy',unit_amount:500,recurring:{interval:'month',interval_count:1}}}]}})},invoices:{retrieve:async()=>invoice},checkout:{sessions:{create:async()=>{calls.push(['create']);return {id:'cs_test_fake',livemode:false,mode:'subscription',metadata:{giftale_membership_checkout:uid},client_reference_id:uid,status:'open',url:'https://example.test'}}}}};
 const rpc=async(op,who,arg)=>{calls.push([op,who,arg]);if(op==='find')return {id:uid};if(op==='start')return a;return {ok:true}};
 return {calls,member:createMembership({stripe,rpc,ready:true})};
};
const event={type:'invoice.paid',data:{object:{id:'in_test'}}};
test('valid monthly invoice grants one paid operation',async()=>{const f=fixture();await f.member.event(event);assert.equal(f.calls.filter(x=>x[0]==='paid').length,1);});
for(const [name,mutate] of [
 ['wrong price',i=>i.lines.data[0].pricing.price_details.price='price_other'],
 ['wrong item',i=>i.lines.data[0].parent.subscription_item_details.subscription_item='si_other'],
 ['invoice item instead of subscription line',i=>i.lines.data[0].parent.type='invoice_item_details'],
 ['proration',i=>i.lines.data[0].parent.subscription_item_details.proration=true],
 ['truncated lines',i=>i.lines.has_more=true],
 ['quantity mismatch',i=>i.lines.data[0].quantity=2],
 ['wrong customer',i=>i.customer='cus_other']
])test(name+' is rejected',async()=>{const i=inv();mutate(i);const f=fixture(i);await assert.rejects(f.member.event(event));assert.ok(!f.calls.some(x=>x[0]==='paid'));});
for(const [name,mutate] of [['live forbidden',i=>i.livemode=true],['manual invoice',i=>i.billing_reason='manual'],['unpaid invoice',i=>i.status='open']])test(name+' grants nothing',async()=>{const i=inv();mutate(i);const f=fixture(i);await f.member.event(event);assert.ok(!f.calls.some(x=>x[0]==='paid'));});
test('old unbound checkout cannot create another checkout session',async()=>{const f=fixture(inv(),{id:uid,created_at:new Date(Date.now()-24*3600000).toISOString()});await assert.rejects(f.member.request({op:'membership_start'},uid));assert.ok(!f.calls.some(x=>x[0]==='create'));});
test('new checkout starts',async()=>{const f=fixture();assert.ok((await f.member.request({op:'membership_start'},uid)).url);assert.ok(f.calls.some(x=>x[0]==='create'));});
const origin='https://dev.play.giftale.games';
const handlerOpts={url:'https://nzwlwmeqlpbqkkadvuua.supabase.co',key:'rk_test_fake',signing:'whsec_fake',getUser:async()=>({id:uid,identities:[{provider:'google'}]})};
test('request array rejected',async()=>{const handler=createCheckoutHandler({...handlerOpts,stripe:{},rpc:async()=>{throw Error('not called')}});const res=await handler(new Request(origin,{method:'POST',headers:{origin,authorization:'Bearer mock'},body:'[]'}));assert.equal(res.status,400);});
test('one-time early fraud warning resolves charge and triggers review',async()=>{const calls=[];const handler=createCheckoutHandler({...handlerOpts,stripe:{charges:{retrieve:async()=>({payment_intent:'pi_test'})},paymentIntents:{retrieve:async()=>({livemode:false,metadata:{giftale_v2_order:uid}})}},rpc:async(...a)=>calls.push(a),verifyEvent:async()=>({livemode:false,id:'evt_test',type:'radar.early_fraud_warning.created',data:{object:{charge:'ch_test'}}})});const res=await handler(new Request(origin,{method:'POST',headers:{'stripe-signature':'mock'},body:'{}'}));assert.equal(res.status,200);assert.equal(calls[0][0],'review');});
