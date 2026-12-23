import Stripe from "npm:stripe@23.2.0";
import {createClient} from "npm:@supabase/supabase-js@2.49.4";

const DEV="https://develop.rpg-7gh.pages.dev";
const PROJECT="https://nzwlwmeqlpbqkkadvuua.supabase.co";
const url=Deno.env.get("SUPABASE_URL");
const key=Deno.env.get("STRIPE_TEST_RESTRICTED_KEY")||"";
const signing=Deno.env.get("STRIPE_TEST_WEBHOOK_SECRET")||"";
const ready=url===PROJECT && /^(rk|sk)_test_/.test(key) && signing.startsWith("whsec_");
const stripe=ready?new Stripe(key,{apiVersion:"2026-11-18.endive",httpClient:Stripe.createFetchHttpClient(),maxNetworkRetries:2}):null;
const db=createClient(url!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
const cors={"Access-Control-Allow-Origin":DEV,"Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
const json=(x:unknown,status=200)=>new Response(JSON.stringify(x),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
async function rpc(op:string,who:string|null,arg:Record<string,unknown>={}) {
 const {data,error}=await db.rpc("giftale_stripe_order",{op,who,arg});
 if(error)throw new Error("DB request failed");
 return data;
}
function publicOrder(o:any){return o?{id:o.id,product_name:o.product_name,product_id:o.product_id,amount:o.amount,status:o.status,created_at:o.created_at}:null}
const intent=(s:Stripe.Checkout.Session)=>typeof s.payment_intent==="string"?s.payment_intent:s.payment_intent?.id??null;
async function apply(s:Stripe.Checkout.Session,event?:string,failed=false,review=false){
 if(s.livemode || s.mode!=="payment" || !s.metadata?.giftale_order || !s.metadata?.giftale_uid || s.client_reference_id!==s.metadata.giftale_order)throw new Error("foreign session");
 const status=s.payment_status==="paid"?"paid":s.status==="expired"?"expired":failed?"failed":"pending";
 return rpc(review?"review":"apply",null,{order:s.metadata.giftale_order,uid:s.metadata.giftale_uid,session:s.id,amount:s.amount_total,currency:s.currency,intent:intent(s),status,event});
}
async function retrieve(id:string){return stripe!.checkout.sessions.retrieve(id)}
async function getSession(o:any){
 if(o.session_id)return retrieve(o.session_id);
 // Never reuse an unknown idempotency key past Stripe's retention window.
 if(Date.now()-Date.parse(o.created_at)>23*3600_000)throw new Error("order requires review");
 return stripe!.checkout.sessions.create({
  mode:"payment",ui_mode:"hosted_page",integration_identifier:"giftale_checkout_wmzbkqpt",
  line_items:[{price_data:{currency:"jpy",unit_amount:o.amount,product_data:{name:o.product_name}},quantity:1}],
  // Giftale uses direct Stripe Payments and a fixed JPY price, not Managed Payments (MoR).
  managed_payments:{enabled:false},adaptive_pricing:{enabled:false},client_reference_id:o.id,
  metadata:{giftale_order:o.id,giftale_uid:o.uid},
  payment_intent_data:{metadata:{giftale_order:o.id,giftale_uid:o.uid}},
  success_url:DEV+"/?giftale_checkout=return",cancel_url:DEV+"/?giftale_checkout=cancel"
 },{idempotencyKey:"giftale-order-"+o.id});
}
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response(null,{headers:cors});
 if(req.method!=="POST")return json({error:"method"},405);
 const sig=req.headers.get("stripe-signature");
 if(sig){
  if(!ready)return json({error:"not configured"},503);
  let ev:Stripe.Event;
  try{ev=await stripe!.webhooks.constructEventAsync(await req.text(),sig,signing,undefined,Stripe.createSubtleCryptoProvider())}catch{return json({error:"signature"},400)}
  if(ev.livemode)return json({error:"live forbidden"},400);
  try{
   if(["checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.async_payment_failed","checkout.session.expired"].includes(ev.type)){
    const obj=ev.data.object as Stripe.Checkout.Session;
    if(!obj.metadata?.giftale_order)return json({received:true});
    await apply(await retrieve(obj.id),ev.id,ev.type==="checkout.session.async_payment_failed");
   }else if(["charge.refunded","charge.dispute.created","charge.dispute.closed","radar.early_fraud_warning.created"].includes(ev.type)){
    const obj=ev.data.object as any;
    let pi=typeof obj.payment_intent==="string"?obj.payment_intent:obj.payment_intent?.id;
    // Early fraud warnings and disputes can point to a Charge rather than directly to a PaymentIntent.
    if(!pi && obj.charge){
     const chargeId=typeof obj.charge==="string"?obj.charge:obj.charge.id;
     if(!chargeId)throw new Error("invalid risk event charge");
     const charge=await stripe!.charges.retrieve(chargeId);
     pi=typeof charge.payment_intent==="string"?charge.payment_intent:charge.payment_intent?.id;
    }
    if(pi){
     const o=await rpc("by_intent",null,{intent:pi});
     if(o?.session_id)await apply(await retrieve(o.session_id),ev.id,false,true);
     else {
      const payment=await stripe!.paymentIntents.retrieve(pi);
      if(payment.metadata?.giftale_order)throw new Error("retry until checkout recorded");
     }
    }
   }
   return json({received:true});
  }catch{return json({error:"retry"},500)}
 }
 if(req.headers.get("origin")!==DEV)return json({error:"origin"},403);
 const token=req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return json({error:"login required"},401);
 const {data:{user},error}=await db.auth.getUser(token);
 if(error||!user||user.is_anonymous||!user.identities?.some(i=>i.provider==="google"))return json({error:"Google連携が必要です"},403);
 let body:any;try{body=await req.json()}catch{return json({error:"body"},400)}
 if(!body || typeof body!=="object" || Array.isArray(body))return json({error:"body"},400);
 if(body.op==="ready")return json({ready});
 if(!ready)return json({error:"Stripeのテスト設定が未完了です"},503);
 try{
  if(body.op==="history")return json({orders:await rpc("history",user.id)});
  if(body.op==="start"){
   if(typeof body.product!=="string"||!Number.isInteger(body.expected_amount)||body.expected_amount<50)return json({error:"invalid product"},400);
   let o=await rpc("start",user.id,{product:body.product,expected_amount:body.expected_amount});
   if(o.product_id!==body.product||o.amount!==body.expected_amount)return json({order:publicOrder(o),error:"別の未完了注文があります。購入履歴で確認してください"},409);
   const s=await getSession(o);o=await apply(s);
   return json({order:publicOrder(o),url:o.status==="pending"&&s.status==="open"?s.url:null});
  }
  if(body.op==="status"||body.op==="cancel"){
   let o=body.order?await rpc("get",user.id,{order:body.order}):await rpc("latest",user.id);
   if(!o)return json({order:null});
   if(o.status==="pending"){
    let s=await getSession(o);
    if(body.op==="cancel"&&s.status==="open")try{s=await stripe!.checkout.sessions.expire(s.id)}catch{s=await retrieve(s.id)}
    o=await apply(s);
    return json({order:publicOrder(o),url:o.status==="pending"&&s.status==="open"?s.url:null});
   }
   return json({order:publicOrder(o)});
  }
  return json({error:"invalid operation"},400);
 }catch{return json({error:"注文を処理できませんでした。購入履歴から再確認してください。"},409)}
});
