import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { SignedDataVerifier, Environment } from "npm:@apple/app-store-server-library@4.0.0";
import { Buffer } from "node:buffer";
import { createRequire } from "node:module";
import { X509, KEYUTIL } from "npm:jsrsasign@11.1.5";
import { installX509Compatibility } from "./x509-compat.mjs";
import { createSandboxHandler } from "./handler.mjs";
import { APPLE_ROOT_G3_DER_B64 } from "./apple-root.ts";

const DEV_URL = "https://nzwlwmeqlpbqkkadvuua.supabase.co";
const ORIGIN = "capacitor://localhost";
const url = Deno.env.get("SUPABASE_URL") ?? "";
const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
// Fail closed even if accidentally deployed to a different project.
const enabled = url === DEV_URL && Deno.env.get("GIFTALE_APPLE_SANDBOX_ENABLED") === "YES";
const headers = { "Content-Type": "application/json", "Cache-Control": "no-store",
  "Access-Control-Allow-Origin": ORIGIN, "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
let run: ReturnType<typeof createSandboxHandler> | null = null;
// Log only bounded diagnostic categories; never receipt, JWT, user, product,
// token, transaction ID, stack trace or arbitrary exception text.
const safeReasons = new Set(["invalid_request","invalid_signed_data","wrong_app_or_environment","invalid_transaction_id","missing_account_token","invalid_product","invalid_product_type","unsupported_ownership","invalid_quantity","invalid_dates","invalid_purchase_date","invalid_signed_date","invalid_expiry","invalid_revocation","wrong_notification_app","authentication_required","invalid_purchase","transaction_mismatch","invalid_intent","invalid_redemption","unsupported_operation","sandbox_request_rejected"]);
function diagnostic(error: unknown) {
  const e = error as { message?: string; status?: number; name?: string; cause?: { name?: string; code?: string } };
  const reason = typeof e?.message === "string" && safeReasons.has(e.message) ? e.message : "other";
  const status = typeof e?.status === "number" && Number.isInteger(e.status) && e.status >= 0 && e.status <= 99 ? e.status : null;
  const kind = e?.name === "TypeError" ? "type_error" : e?.name === "VerificationException" ? "verification_exception" : "other";
  const cause = e?.cause?.name === "TypeError" ? "type_error" : e?.cause?.name === "AbortError" ? "abort" : "other";
  console.warn(JSON.stringify({event:"giftale_apple_sandbox_rejected",reason,status,kind,cause}));
}
Deno.serve(async req => {
  if (!enabled || !key) return response({error:"sandbox_disabled"}, 503);
  const origin = req.headers.get("origin");
  if (origin && origin !== ORIGIN) return response({error:"origin_denied"},403);
  if (req.method === "OPTIONS") return new Response(null,{status:204,headers});
  if (req.method !== "POST") return response({error:"method_not_allowed"},405);
  try {
    if (!run) {
      // Pinned public Apple G3 root; never trust a root from incoming x5c.
      // An alternative chain requires deliberate, reviewed source update.
      const root = Buffer.from(APPLE_ROOT_G3_DER_B64,"base64");
      installX509Compatibility({crypto:createRequire(import.meta.url)("crypto"),X509,KEYUTIL,Buffer,rootDer:root});
      const verifier = new SignedDataVerifier([root],true,Environment.SANDBOX,"games.giftale.app",6852923416);
      const client = createClient(DEV_URL,key,{auth:{persistSession:false,autoRefreshToken:false}});
      run = createSandboxHandler({
        authenticate: async (authorization: string | null) => {
          if (!authorization?.startsWith("Bearer ")) throw new Error("authentication_required");
          const {data,error}=await client.auth.getUser(authorization.slice(7));
          if(error||!data.user)throw new Error("authentication_required");
          return {id:data.user.id};
        },
        verifyTransaction: (jws: string) => verifier.verifyAndDecodeTransaction(jws),
        verifyNotification: (jws: string) => verifier.verifyAndDecodeNotification(jws),
        db: async(op: string,who: string|null,arg: Record<string,unknown>)=>{
          const {data,error}=await client.rpc("giftale_ios_apple_sandbox",{op,who,arg});
          if(error)throw new Error("sandbox_request_rejected");
          return data;
        }
      });
    }
    const length=Number(req.headers.get("content-length")||0);
    if(length>65536)return response({error:"request_too_large"},413);
    const raw=await req.text();
    if(raw.length>65536)return response({error:"request_too_large"},413);
    const body = JSON.parse(raw);
    if (body && typeof body === "object" && !body.op && typeof body.signedPayload === "string") body.op = "notification";
    return response(await run(body,req.headers.get("authorization")));
  } catch (error) {
    diagnostic(error);
    // Do not log JWTs, account tokens, signed payloads or database details.
    // Apple retries notifications on non-2xx; transient failures must not be acknowledged.
    const auth=error instanceof Error&&error.message==="authentication_required";
    return response({error:auth?"authentication_required":"sandbox_request_rejected"},auth?401:400);
  }
});
