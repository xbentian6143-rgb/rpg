import {createClient} from "npm:@supabase/supabase-js@2.121.0";
import {createProofVerifier} from "./proof.mjs";
import {createGameCenterHandler} from "./handler.mjs";

const DEV="https://nzwlwmeqlpbqkkadvuua.supabase.co";
const ORIGIN="capacitor://localhost";
const headers={"Content-Type":"application/json","Cache-Control":"no-store",
 "Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info",
 "Access-Control-Allow-Methods":"GET, POST, OPTIONS","Vary":"Origin"};
const respond=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
const serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"";
const subjectSecret=Deno.env.get("GIFTALE_GAMECENTER_SUBJECT_SECRET")??"";
let fingerprints:string[]=[];
try{const pins=JSON.parse(Deno.env.get("GIFTALE_GAMECENTER_CERT_SHA256")??"[]");if(Array.isArray(pins)&&pins.every(x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x)))fingerprints=pins;}catch{/* Misconfigured pilot stays disabled. */}
// Diagnostic deployment only. A reviewed subsequent revision must explicitly
// enable the proof/broker path after real device and database QA.
const PROOF_AUTH_RELEASED=false;
const enabled=PROOF_AUTH_RELEASED&&Deno.env.get("SUPABASE_URL")===DEV&&Deno.env.get("GIFTALE_GAMECENTER_DEV_ENABLED")==="YES"&&!!serviceKey&&subjectSecret.length>=32&&fingerprints.length>0;
let run:ReturnType<typeof createGameCenterHandler>|undefined;
Deno.serve(async req=>{
 if(req.headers.get("origin")&&req.headers.get("origin")!==ORIGIN)return respond({error:"origin_denied"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 // Readiness is intentionally public, contains no user or credential data.
 if(req.method==="GET")return respond({available:enabled});
 if(!enabled)return respond({error:"gamecenter_disabled"},503);
 if(req.method!=="POST")return respond({error:"method_not_allowed"},405);
 try{
  if(!run){
   const admin=createClient(DEV,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
   const check=(error:unknown)=>{if(error)throw Error("gamecenter_request_rejected")};
   const verifyProof=createProofVerifier({
    trustedFingerprints:fingerprints,
    subjectSecret,
    loadCertificate:async (url:string)=>{
     const r=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(4000)});
     if(!r.ok||!r.body)throw Error("invalid_certificate");
     const reader=r.body.getReader(),chunks:Uint8Array[]=[];let size=0;
     try{while(true){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>16384)throw Error("invalid_certificate");chunks.push(part.value)}}finally{await reader.cancel().catch(()=>{})}
     const data=new Uint8Array(size);let offset=0;for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.length}return data;
    },
   });
   run=createGameCenterHandler({verifyProof,
    consumeProof:async(proofHash:string)=>{
     const {error}=await admin.from("giftale_ios_gc_proofs").insert({proof_hash:proofHash});
     if(error?.code==="23505")return false;check(error);return true;
    },
    lookup:async(subject:string)=>{
     const {data,error}=await admin.from("giftale_ios_gc_bindings").select("user_id").eq("subject",subject).maybeSingle();
     check(error);return data;
    },
    insertBinding:async(subject:string,userID:string)=>{
     const {error}=await admin.from("giftale_ios_gc_bindings").insert({subject,user_id:userID});
     if(error?.code==="23505")return false;check(error);return true;
    },
    authenticate:async(bearer:string|null)=>{
     if(!bearer?.startsWith("Bearer "))return null;
     const {data,error}=await admin.auth.getUser(bearer.slice(7));check(error);return data.user;
    },
    createBrokerUser:async()=>{
     const {data,error}=await admin.auth.admin.createUser({email:"gc-"+crypto.randomUUID()+"@gamecenter.giftale.invalid",email_confirm:true,app_metadata:{giftale_gamecenter_v1:true}});
     check(error);return data.user;
    },
    getUser:async(userID:string)=>{
     const {data,error}=await admin.auth.admin.getUserById(userID);check(error);return data.user;
    },
    resolveOwner:async(login:string)=>{
     const {data,error}=await admin.rpc("giftale_ios_gc_owner",{login});check(error);return data;
    },
    issueToken:async(user:{id:string,email:string})=>{
     const {data,error}=await admin.auth.admin.generateLink({type:"magiclink",email:user.email});check(error);
     return {hash:data.properties.hashed_token,userId:data.user.id};
    }
   });
  }
  // Native proofs are small; never log them, tokens, emails, or account IDs.
  if(Number(req.headers.get("content-length")??0)>8192||!req.body)return respond({error:"request_too_large"},413);
  const reader=req.body.getReader(),chunks:Uint8Array[]=[];let size=0;
  try{while(true){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>8192)return respond({error:"request_too_large"},413);chunks.push(part.value)}}finally{await reader.cancel().catch(()=>{})}
  const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}
  const result=await run(JSON.parse(new TextDecoder().decode(bytes)),req.headers.get("authorization"));
  return respond(result);
 }catch{return respond({error:"gamecenter_request_rejected"},400)}
});
