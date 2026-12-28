import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { SignedDataVerifier, Environment } from "npm:@apple/app-store-server-library@4.0.0";
import { Buffer } from "node:buffer";
import { createSandboxHandler } from "./handler.mjs";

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
Deno.serve(async req => {
  if (!enabled || !key) return response({error:"sandbox_disabled"}, 503);
  const origin = req.headers.get("origin");
  if (origin && origin !== ORIGIN) return response({error:"origin_denied"},403);
  if (req.method === "OPTIONS") return new Response(null,{status:204,headers});
  if (req.method !== "POST") return response({error:"method_not_allowed"},405);
  try {
    if (!run) {
      // Provision official Apple PKI root certificates as base64 DER via
      // environment configuration, NOT from the incoming JWS's x5c header.
      const roots = JSON.parse(Deno.env.get("GIFTALE_APPLE_ROOT_CERTS_B64") ?? "[]");
      if (!Array.isArray(roots) || !roots.length || roots.length>5 || roots.some(x=>typeof x!=="string"||x.length>10000))
        return response({error:"sandbox_not_configured"},503);
      const verifier = new SignedDataVerifier(roots.map(x=>Buffer.from(x,"base64")),true,Environment.SANDBOX,"games.giftale.app",6852923416);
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
    // Do not log JWTs, account tokens, signed payloads or database details.
    // Apple retries notifications on non-2xx; transient failures must not be acknowledged.
    const auth=error instanceof Error&&error.message==="authentication_required";
    return response({error:auth?"authentication_required":"sandbox_request_rejected"},auth?401:400);
  }
});
