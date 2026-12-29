import assert from 'node:assert/strict';
import {createCheckoutHandler} from './handler.mjs';
const uid='22222222-2222-4222-8222-222222222222',ids=['11111111-1111-4111-8111-111111111111','33333333-3333-4333-8333-333333333333'];
const origin='https://giftale.games',url='https://hyofjttopgcaroabclpt.supabase.co';
function fixture({oldStatus='open',oldPayment='unpaid',expireFails=false,initializing=false,oldProduct='old'}={}){
 let orders=[{id:ids[0],product_id:oldProduct,product_name:'old',amount:600,quantity:1,purchase_mode:'full',status:'pending',session_id:'cs_live_old',created_at:new Date().toISOString()}],expired=0,created=0,events=[];
 const sessions=new Map([['cs_live_old',{id:'cs_live_old',mode:'payment',livemode:true,currency:'jpy',amount_total:600,metadata:{giftale_v2_order:ids[0]},client_reference_id:ids[0],status:oldStatus,payment_status:oldPayment,url:'https://checkout.stripe.com/old'}]]);
 const rpc=async(op,who,arg)=>{events.push(op);if(initializing&&['summary','catalog','history'].includes(op))return {initializing:true};
 if(op==='start'){let o=orders.find(x=>x.status==='pending');if(o)return {...o};o={id:ids[1],product_id:arg.product,product_name:'new',amount:arg.expected_amount,quantity:arg.quantity,purchase_mode:arg.purchase_mode,status:'pending',created_at:new Date().toISOString()};orders.push(o);return {...o}}
 if(op==='bind'){orders.find(x=>x.id===arg.order).session_id=arg.session;return{}}
 if(op==='confirm_expired'){let o=orders.find(x=>x.id===arg.order);assert.equal(who,uid);assert.equal(o.session_id,arg.session);assert.equal(sessions.get(arg.session).status,'expired');assert.equal(sessions.get(arg.session).payment_status,'unpaid');o.status='expired';return {...o}}
 throw Error(op)};
 const stripe={checkout:{sessions:{retrieve:async id=>({...sessions.get(id)}),expire:async id=>{expired++;if(expireFails)throw Error('race');const s=sessions.get(id);s.status='expired';return {...s}},create:async body=>{created++;let s={id:'cs_live_new',mode:'payment',livemode:true,currency:'jpy',amount_total:body.line_items[0].price_data.unit_amount*body.line_items[0].quantity,metadata:body.metadata,client_reference_id:body.client_reference_id,status:'open',payment_status:'unpaid',url:'https://checkout.stripe.com/new'};sessions.set(s.id,s);return {...s}}}}};
 const h=createCheckoutHandler({url,key:'rk_live_fixture',signing:'whsec_fixture',rpc,getUser:async()=>({id:uid,identities:[{provider:'google'}]}),stripe,salesEnabled:true});
 const request=body=>h(new Request('https://example.com',{method:'POST',headers:{origin,authorization:'Bearer fixture'},body:JSON.stringify(body)}));
 return {request,orders,events,stats:()=>({expired,created})};
}
const buy=product=>({op:'start',product,expected_amount:600,quantity:1,purchase_mode:'full'});
let f=fixture();let r=await f.request(buy('new'));assert.equal(r.status,200);assert.equal((await r.json()).url,'https://checkout.stripe.com/new');assert.deepEqual(f.stats(),{expired:1,created:1});assert.equal(f.orders[0].status,'expired');assert(!f.events.includes('event'));
f=fixture();r=await f.request(buy('old'));assert.equal((await r.json()).url,'https://checkout.stripe.com/old');assert.deepEqual(f.stats(),{expired:0,created:0});
f=fixture({oldStatus:'complete',oldPayment:'paid'});r=await f.request(buy('new'));assert.equal(r.status,409);assert.deepEqual(f.stats(),{expired:0,created:0});assert(!f.events.includes('confirm_expired'));
f=fixture({expireFails:true});r=await f.request(buy('new'));assert.equal(r.status,409);assert.equal(f.stats().created,0);assert(!f.events.includes('confirm_expired'));
f=fixture({oldStatus:'expired'});r=await f.request(buy('old'));assert.equal((await r.json()).url,'https://checkout.stripe.com/new');assert.deepEqual(f.stats(),{expired:0,created:1});
f=fixture({initializing:true});for(const op of ['summary','catalog','history']){r=await f.request({op});assert.equal(r.status,200);const b=await r.json();if(op!=='history')assert.equal(b.ready,false);}
console.log('PASS switch, resume, paid/race protection, stale checkout, initialization');
