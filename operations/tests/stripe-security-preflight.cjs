// Offline regression test for the sandbox-only checkout edge function.
// Run from repo root: node operations/tests/stripe-security-preflight.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {stripTypeScriptTypes} = require('node:module');
const src = fs.readFileSync('supabase/functions/giftale-checkout/index.ts','utf8');
const code = stripTypeScriptTypes(src.replace(/^import .*;\s*$/gm,''),{mode:'strip'});
let handle, calls, event, signatureOK, configured;
const project = 'https://nzwlwmeqlpbqkkadvuua.supabase.co';
const session = {id:'cs_fake',livemode:false,mode:'payment',metadata:{giftale_order:'order',giftale_uid:'uid'},client_reference_id:'order',payment_status:'paid',amount_total:100,currency:'jpy',payment_intent:'pi_fake'};
function reset({origin=project,liveKey=false}={}) {
 calls=[];event=null;signatureOK=true;configured=true;
 class MockStripe {
  static createFetchHttpClient(){return {}}
  static createSubtleCryptoProvider(){return {}}
  constructor(){
   this.webhooks={constructEventAsync:async()=>{if(!signatureOK)throw Error('bad signature');return event}};
   this.checkout={sessions:{retrieve:async(id)=>{calls.push(['session',id]);return session}}};
   this.charges={retrieve:async(id)=>{calls.push(['charge',id]);return {payment_intent:'pi_fake'}}};
   this.paymentIntents={retrieve:async()=>({metadata:{giftale_order:'order'}})};
  }
 }
 const db={rpc:async(name,args)=>{calls.push(['rpc',args.op,args.arg]);return {data:args.op==='by_intent'?{session_id:'cs_fake'}:{status:'review'}}},auth:{getUser:async()=>({data:{user:{id:'uid',is_anonymous:false,identities:[{provider:'google'}]}}})}};
 vm.runInNewContext(code,{Stripe:MockStripe,createClient:()=>db,Deno:{env:{get:k=>({SUPABASE_URL:origin,STRIPE_TEST_RESTRICTED_KEY:['rk',liveKey?'live':'test','fake'].join('_'),STRIPE_TEST_WEBHOOK_SECRET:['whsec','fake'].join('_'),SUPABASE_SERVICE_ROLE_KEY:'fake'}[k])},serve:fn=>{handle=fn}},Request,Response,URL,console,Date});
}
async function webhook(type,obj,live=false) {
 event={id:'evt_fake',type,livemode:live,data:{object:obj}};
 return handle(new Request('https://example.invalid',{method:'POST',headers:{'stripe-signature':'fake'},body:'{}'}));
}
(async()=>{
 reset();assert.equal((await webhook('radar.early_fraud_warning.created',{charge:'ch_fake'})).status,200);
 assert.deepEqual(calls.map(x=>x[0]==='rpc'?x.slice(0,2):x),[['charge','ch_fake'],['rpc','by_intent'],['session','cs_fake'],['rpc','review']]);
 reset();assert.equal((await webhook('charge.refunded',{payment_intent:'pi_fake'})).status,200);assert.equal(calls.at(-1)[1],'review');assert.ok(!calls.some(x=>x[0]==='charge'));
 reset();signatureOK=false;assert.equal((await webhook('radar.early_fraud_warning.created',{charge:'ch_fake'})).status,400);assert.equal(calls.length,0);
 reset();assert.equal((await webhook('checkout.session.completed',session,true)).status,400);assert.equal(calls.length,0);
 reset({liveKey:true});assert.equal((await webhook('checkout.session.completed',session)).status,503);assert.equal(calls.length,0);
 reset({origin:'https://hyofjttopgcaroabclpt.supabase.co'});assert.equal((await webhook('checkout.session.completed',session)).status,503);assert.equal(calls.length,0);
 reset();assert.equal((await webhook('checkout.session.async_payment_succeeded',session)).status,200);assert.equal(calls.at(-1)[1],'apply');assert.equal(calls.at(-1)[2].status,'paid');
 reset();const res=await handle(new Request('https://example.invalid',{method:'POST',headers:{origin:'https://develop.rpg-7gh.pages.dev',authorization:'Bearer fake','content-type':'application/json'},body:'null'}));assert.equal(res.status,400);assert.equal(calls.length,0);
 console.log('Passed 8 checkout security regression cases (mocked, no network or payments).');
})().catch(e=>{console.error(e);process.exitCode=1});
