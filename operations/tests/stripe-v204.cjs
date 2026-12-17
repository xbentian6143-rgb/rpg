const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('auto-learning/core/store.js','utf8'),sql=fs.readFileSync('supabase/migrations/20261217043000_giftale_stripe_checkout.sql','utf8'),edge=fs.readFileSync('supabase/functions/giftale-checkout/index.ts','utf8');
const url={hostname:'develop.rpg-7gh.pages.dev',assign(x){this.redirect=x}};
let owner='a',calls=[];const c=vm.createContext({location:url,URL,storeAvailable:()=>true,giftaleCloudUser:owner,giftaleCloudClient:{functions:{invoke:async(n,{body})=>{calls.push(body);return {data:{order:{status:'pending'}}}}}}});
vm.runInContext(s.slice(s.indexOf('function storeStripeDev'),s.indexOf('async function storeStripeHistory'))+s.slice(s.indexOf('function storeStripeRedirect'),s.indexOf('async function storeStripeReturn')),c);
(async()=>{
 assert.equal(c.storeStripeDev(),true);await c.storeStripeCall('start',{product:'a',expected_amount:100});assert.equal(calls[0].expected_amount,100);
 c.storeStripeRedirect('https://checkout.stripe.com/c/pay/test');assert.match(url.redirect,/checkout.stripe.com/);assert.throws(()=>c.storeStripeRedirect('https://checkout.stripe.com.evil.test/'));
 url.hostname='giftale.games';assert.equal(c.storeStripeDev(),false);await assert.rejects(c.storeStripeCall('start'));
 assert.match(sql,/revoke all on function public.giftale_stripe_order.*from public,anon,authenticated/);assert.match(sql,/amount is distinct from \(arg->>'expected_amount'\)::int/);assert.match(sql,/where status='pending'/);assert.match(sql,/on conflict do nothing/);
 assert.match(edge,/constructEventAsync\(await req.text\(\)/);assert.match(edge,/s.payment_status==="paid"/);assert.match(edge,/idempotencyKey:"giftale-order-"\+o.id/);assert.match(edge,/ev.livemode/);assert.match(edge,/checkout.session.async_payment_succeeded/);
 for(const f of ['auto-learning/index.html','auto-learning/sw.js'])assert.ok(fs.readFileSync(f,'utf8').includes('core/store.js?v=204-dev'));
 console.log('Stripe sandbox UI gate, allowed redirect, request contract, server-only ledger, signature/paid/idempotency guards passed');
})().catch(e=>{console.error(e);process.exitCode=1});
