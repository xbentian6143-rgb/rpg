import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createCheckoutHandler} from './edge/handler.mjs';
import {createMembership} from './edge/membership.mjs';
const uid='00000000-0000-4000-8000-000000000001',oid='00000000-0000-4000-8000-000000000002';
const calls=[]; const noStripe=new Proxy({}, {get(){throw Error('Unexpected Stripe call')}});
const m=createMembership({stripe:noStripe,ready:true,salesEnabled:true,priceId:'price_FAKE',portalConfiguration:'bpc_FAKE',rpc:async(op,who,args)=>{calls.push([op,who,args]);return {ok:true}}});
assert.deepEqual(await m.request({op:'membership_trial_start'},uid),{ok:true});await m.request({op:'membership_trial_ack'},uid);await assert.rejects(m.request({op:'membership_start',trial:true},uid),/automatic_trial_disabled/);assert.deepEqual(calls.map(c=>c[0]),['trial_start','trial_ack']);
const requests=[]; const date=Date.now(); let order={id:oid,product_id:'newyear-ticket-4',product_name:'QA',amount:1000,quantity:1,status:'pending',created_at:new Date(date).toISOString(),purchase_mode:'full'};
let session={id:'cs_live_FAKE',livemode:true,mode:'payment',metadata:{giftale_v2_order:oid},client_reference_id:oid,amount_total:1000,currency:'jpy',status:'open',payment_status:'unpaid',url:'https://checkout.stripe.com/fake'};
const fake={checkout:{sessions:{create:async args=>{assert.equal(args.line_items[0].price_data.unit_amount,1000);assert.equal(args.success_url,'https://giftale.games/?giftale_v2_checkout=return');return session},retrieve:async()=>session}}};
const rpc=async(op,who,arg)=>{requests.push({op,who,arg});return op==='start'?order:op==='summary'?{initializing:true}:op==='latest'?order:{}};
const config={url:'https://hyofjttopgcaroabclpt.supabase.co',key:'rk_live_FAKE',signing:'whsec_FAKE',rpc,getUser:async()=>({id:uid,identities:[{provider:'google'}]}),stripe:fake,verifyEvent:async()=>({livemode:session.livemode,type:'checkout.session.completed',id:'evt_FAKE',data:{object:session}}),salesEnabled:true,membership:m,now:()=>date};
const invoke=(handler,body,headers={})=>handler(new Request('https://example.invalid',{method:'POST',headers:{origin:'https://giftale.games',authorization:'Bearer fake','content-type':'application/json',...headers},body:JSON.stringify(body)}));
const h=createCheckoutHandler(config);let response=await invoke(h,{op:'start',product:order.product_id,expected_amount:1000});assert.equal(response.status,200);assert.equal((await response.json()).url,session.url);assert.deepEqual(requests.map(q=>q.op),['start','bind']);
response=await invoke(h,{op:'summary'});assert.equal((await response.json()).initializing,true);
response=await invoke(h,{op:'start',product:order.product_id,expected_amount:1000},{origin:'https://fake.invalid'});assert.equal(response.status,403);
response=await invoke(createCheckoutHandler({...config,salesEnabled:false}),{op:'start',product:order.product_id,expected_amount:1000});assert.equal(response.status,503);
session={...session,payment_status:'paid'};response=await invoke(h,{}, {'stripe-signature':'fake'});assert.equal(response.status,200);assert.equal(requests.at(-1).arg.status,'paid');
session={...session,livemode:false};response=await invoke(h,{}, {'stripe-signature':'fake'});assert.equal(response.status,400);
const sql=fs.readFileSync(new URL('./migration.sql',import.meta.url),'utf8');for(const required of ['cs_live_',"op='confirm_expired'",'initializing','developer_stock','giftale_developer','168 hours','2027-01-01 12:00:00+09','2027-01-08 00:00:00+09'])assert(sql.includes(required),required);assert(!sql.includes('cs_test_'));
const src=fs.readFileSync(new URL('./web/client.js',import.meta.url),'utf8'),model=fs.readFileSync(new URL('./web/model.js',import.meta.url),'utf8');const ctx={};vm.runInNewContext(model,ctx);const M=ctx.GiftaleNewYearModel;
assert(!M.open(M.START-1));assert(M.open(M.START));assert(M.open(M.END-1));assert(!M.open(M.END));assert(src.includes('const qa=false'));assert(src.includes('const sandboxHost=false'));assert(!src.includes('開発環境のStripeテスト決済'));assert(!src.includes('開発環境のテスト決済です'));assert(src.includes('test:false'));assert(src.includes('operationWait(\'redeem\')'));assert(src.includes('operationWait(\'trial\')'));
console.log('PASS: preserved live Stripe price/redirect/signature/ownership, test-mode rejection, pending bind-only, verified fulfillment, account/origin/sales gate, no-Stripe trial, SQL contracts, noon boundary, production UI mock disabled.');

// Sale event additions must use the existing bounded, account-scoped analytics collector.
const {extendSaleFunnel}=await import('./apply.mjs');
const funnel=extendSaleFunnel(fs.readFileSync(new URL('../monetization-funnel.js',import.meta.url),'utf8'));
const saleEvents=["newyear_banner_view","newyear_popup_view","newyear_popup_dismiss","newyear_notice_view","newyear_sale_click","newyear_sale_view","newyear_offer_view","newyear_buy_click","newyear_checkout_confirm","newyear_checkout_cancel","newyear_checkout_redirect","newyear_checkout_error","newyear_purchase_complete","newyear_trial_click","newyear_trial_confirm","newyear_trial_cancel","newyear_trial_start","newyear_trial_error","newyear_redeem_click","newyear_redeem_complete","newyear_action_blocked"];
const context={window:{},giftaleBetaTrackingAllowed:()=>true,giftaleReading:false,giftaleResetting:false,giftaleCloudConflict:false,giftalePlayPaused:false,giftaleRestorePending:()=>false,accountSave:{},p:{giftaleIntro:'done',level:12},giftaleCloudUser:'mock-owner'};
vm.runInNewContext(funnel,context);
for(const event of saleEvents){assert(context.window.giftaleMonetization.emit(event,{source:'home_banner',product:'newyear-ticket-4'}),event);assert(src.includes(event),event)}
assert.equal(context.accountSave.analyticsV1.monetizationV1.events.length,saleEvents.length);
assert.equal(context.window.giftaleMonetization.emit('arbitrary_event'),false);
context.giftaleReading=true;assert.equal(context.window.giftaleMonetization.emit('newyear_sale_view'),false);
assert(src.includes("checkout.prepare('start',args)"));assert(src.includes("trackVisible()"));
console.log('PASS: New Year source and product events, analytics context guard and existing checkout diagnostics');

// Price comparison represents full-price eligible exchange items (500 or 600 JPY), not a former ticket-pack price.
assert(src.includes('2,000〜2,400円分'));assert(src.includes('1,500〜1,800円分'));assert.equal(src.split('<small>今なら</small> ¥1,000').length-1,2);assert(src.includes("expected_amount:1000"));console.log('PASS: ticket value comparison with unchanged purchase price');
