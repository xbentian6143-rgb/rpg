import {environments,verifyProof,sessionId,isUUID} from './proof.mjs';
const base=(Deno.env.get('SUPABASE_URL')||'').replace(/\/$/,'');
const env=environments[base];
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const anon=Deno.env.get('SUPABASE_ANON_KEY')||'';
Deno.serve(async req=>{
  const origin=req.headers.get('origin'),cors=env&&origin===env.origin?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'}:{};
  const response=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  if(!env||!service||!anon)return response({result:'temporary_error'},503);
  if(origin&&origin!==env.origin)return response({result:'forbidden'},403);
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(req.method!=='POST')return response({result:'invalid_request'},405);
  try{
   const auth=req.headers.get('authorization')||'';
   if(!/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(auth)||auth.length>8192)return response({result:'session_required'},401);
   if(Number(req.headers.get('content-length'))>4096)return response({result:'invalid_request'},400);
   const reader=req.body?.getReader();if(!reader)return response({result:'invalid_request'},400);
   let parts=[],size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4096){await reader.cancel();return response({result:'invalid_request'},400)}parts.push(value)}
   const body=new Uint8Array(size);let i=0;for(const p of parts){body.set(p,i);i+=p.length}
   let b;try{b=JSON.parse(new TextDecoder().decode(body))}catch{return response({result:'invalid_request'},400)}
   if(!b||!['status','redeem'].includes(b.op)||!isUUID(b.adventureId)||b.op==='status'&&b.token!==undefined)return response({result:'invalid_request'},400);
   // GoTrue authenticates the *actual login* (not the client's mapped owner ID).
   const userRes=await fetch(base+'/auth/v1/user',{headers:{apikey:anon,Authorization:auth},signal:AbortSignal.timeout(8000)});
   if(!userRes.ok)return response({result:userRes.status===401||userRes.status===403?'session_required':'temporary_error'},userRes.status===401||userRes.status===403?401:503);
   const user=await userRes.json();if(!isUUID(user.id))return response({result:'session_required'},401);
   let sid;try{sid=sessionId(auth.slice(7))}catch{return response({result:'session_required'},401)}
   let jti=null;
   if(b.op==='redeem'){try{jti=await verifyProof(b.token,env)}catch(e){return e?.message==='verification_unavailable'||e?.name==='TimeoutError'||e?.name==='TypeError'?response({result:'temporary_error'},503):response({result:'invalid_proof'},400)}}
   const rpc=await fetch(base+'/rest/v1/rpc/giftale_v2_arcane_reward_action',{method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},body:JSON.stringify({p_login:user.id,p_session:sid,p_owner:b.adventureId,p_jti:jti}),signal:AbortSignal.timeout(8000)});
   const data=await rpc.json();
   if(!rpc.ok){if(['session_required','owner_changed'].includes(data?.message))return response({result:'session_required'},409);return response({result:'temporary_error'},503)}
   if(!['status','redeemed','already_redeemed_here','already_redeemed_elsewhere','already_owned','adventure_not_ready'].includes(data?.result)||typeof data.owned!=='boolean')return response({result:'temporary_error'},503);
   return response({result:data.result,owned:data.owned});
  }catch{return response({result:'temporary_error'},503)}
});
