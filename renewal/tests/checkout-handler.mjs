import assert from 'node:assert/strict';
import {createCheckoutHandler} from '../../supabase/functions/giftale-v2-checkout/handler.mjs';
const origin='https://giftale-v2-check.poeticanvil18.chatgpt.site';
const uid='00000000-0000-4000-8000-000000000001',id='00000000-0000-4000-8000-000000000002';
let calls=[],created=0,order={id,product_id:'theme-stars',product_name:'星詠み',amount:500,status:'pending',created_at:new Date().toISOString(),session_id:null},session={id:'cs_test_fake123',livemode:false,mode:'payment',metadata:{giftale_v2_order:id},client_reference_id:id,amount_total:500,currency:'jpy',status:'open',payment_status:'unpaid',url:'https://checkout.stripe.com/c/pay/fake',payment_intent:'pi_fake123'};
const deps={
 url:'https://nzwlwmeqlpbqkkadvuua.supabase.co',key:'rk_test_'+'mock',signing:'whsec_'+'mock',
 getUser:async token=>token==='linked'?{id:uid,is_anonymous:false,identities:[{provider:'google'}]}:{id:uid,is_anonymous:true,identities:[]},
 rpc:async(op,who,arg)=>{calls.push({op,who,arg});if(op==='summary')return {owned:[]};if(op==='history')return [];if(op==='catalog')return [{id:'theme-stars',amount:500}];if(op==='bind')order={...order,session_id:arg.session};return {...order}},
 verifyEvent:async(raw,sig)=>{if(sig!=='valid')throw Error('bad signature');return JSON.parse(raw)},
 stripe:{checkout:{sessions:{create:async(p,opts)=>{created++;assert.equal(p.line_items[0].price_data.unit_amount,500);assert.equal(p.metadata.giftale_v2_order,id);assert.equal(p.metadata.giftale_uid,undefined);assert.equal(p.payment_method_types,undefined);assert.equal(opts.idempotencyKey,'giftale-v2-test-'+id);return session},retrieve:async()=>session,expire:async()=>({...session,status:'expired'})}},paymentIntents:{retrieve:async()=>({livemode:false,metadata:{giftale_v2_order:id}})}}
};
const handle=createCheckoutHandler(deps);
const req=(body,{token='linked',site=origin,sig,method='POST'}={})=>new Request('https://example.invalid',{method,headers:{origin:site,...(token?{authorization:'Bearer '+token}:{}),...(sig?{'stripe-signature':sig}:{})},...(method==='POST'?{body:JSON.stringify(body)}:{})});
const check=async(h,r,status)=>{const result=await h(r);assert.equal(result.status,status);return result.json()};
await check(handle,req({op:'start'},{site:'https://giftale.games'}),403);
await check(handle,req({op:'ready'},{token:''}),401);
await check(handle,req({op:'start'},{token:'guest'}),403);
assert.equal((await check(createCheckoutHandler({...deps,key:'rk_live_fake'}),req({op:'ready'}),200)).ready,false);
assert.equal((await check(createCheckoutHandler({...deps,url:'https://hyofjttopgcaroabclpt.supabase.co'}),req({op:'ready'}),403)).error,'origin');
assert.equal((await check(handle,req({op:'ready'}),200)).ready,true);
await check(handle,req({op:'start',product:'theme-stars',expected_amount:50}),409);
assert.equal(created,0);
let result=await check(handle,req({op:'start',product:'theme-stars',expected_amount:500}),200);
assert.equal(result.url,session.url);assert(!Object.hasOwn(result.order,'session_id'));assert.equal(created,1);
await check(handle,req({op:'start',product:'theme-stars',expected_amount:500}),200);
assert.equal(created,1);
session={...session,payment_status:'paid',status:'complete'};
calls=[];
result=await check(handle,req({op:'status',order:id}),200);
assert.equal(result.order.status,'pending');assert.equal(result.url,null);assert(!calls.some(x=>x.op==='event'));
const event={id:'evt_fake123',livemode:false,type:'checkout.session.completed',data:{object:{id:session.id,metadata:session.metadata}}};
await check(handle,req(event,{sig:'invalid',token:''}),400);
await check(handle,req({...event,livemode:true},{sig:'valid',token:''}),400);
calls=[];
await check(handle,req({...event,data:{object:{metadata:{giftale_order:id}}}},{sig:'valid',token:''}),200);
assert.equal(calls.length,0);
await check(handle,req(event,{sig:'valid',token:''}),200);
assert.equal(calls.at(-1).op,'event');assert.equal(calls.at(-1).arg.status,'paid');
session={...session,payment_status:'unpaid'};
await check(handle,req({...event,type:'checkout.session.async_payment_failed'},{sig:'valid',token:''}),200);
assert.equal(calls.at(-1).arg.status,'failed');
session={...session,payment_status:'paid'};
await check(handle,req({...event,type:'checkout.session.async_payment_succeeded'},{sig:'valid',token:''}),200);
assert.equal(calls.at(-1).arg.status,'paid');
await check(handle,req({...event,type:'charge.refunded',data:{object:{payment_intent:'pi_fake123'}}},{sig:'valid',token:''}),200);
assert.equal(calls.at(-1).op,'review');
session={...session,currency:'usd'};
await check(handle,req(event,{sig:'valid',token:''}),500);
assert.equal(calls.at(-1).op,'review');
console.log('Checkout handler: auth, test-only, price/order, metadata, retry, webhook and return safeguards passed');
