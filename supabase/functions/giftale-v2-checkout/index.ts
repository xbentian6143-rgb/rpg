import Stripe from "npm:stripe@23.2.0";
import {createClient} from "npm:@supabase/supabase-js@2.49.4";
import {createCheckoutHandler} from "./handler.mjs";

const url=Deno.env.get("SUPABASE_URL")||"";
const key=Deno.env.get("GIFTALE_V2_STRIPE_TEST_RESTRICTED_KEY")||"";
const signing=Deno.env.get("GIFTALE_V2_STRIPE_TEST_WEBHOOK_SECRET")||"";
const ready=url==="https://nzwlwmeqlpbqkkadvuua.supabase.co"&&/^rk_test_/.test(key)&&signing.startsWith("whsec_");
const stripe=ready?new Stripe(key,{apiVersion:"2026-11-18.endive",httpClient:Stripe.createFetchHttpClient(),maxNetworkRetries:2}):null;
const db=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
Deno.serve(createCheckoutHandler({
 url,key,signing,stripe,
 async getUser(token:string){const {data,error}=await db.auth.getUser(token);if(error)throw Error("auth");return data.user},
 async rpc(op:string,who:string|null,arg:Record<string,unknown>={}){
   const {data,error}=await db.rpc("giftale_v2_checkout",{op,who,arg});if(error)throw Error("DB request failed");return data;
 },
 async verifyEvent(raw:string,sig:string,secret:string){
   return stripe!.webhooks.constructEventAsync(raw,sig,secret,undefined,Stripe.createSubtleCryptoProvider());
 }
}));
