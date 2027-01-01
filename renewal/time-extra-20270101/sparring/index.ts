// DEV candidate. Never accept identities, combat stats, XP or result claims from the browser.
import './magic-emission-ray.js';
import './engine.js';
import './replay.js';
import {snapshot,baseExperience,memberKeys,isUnlocked} from './model.mjs';
const replay=(globalThis as any).GiftaleSparReplay;
const root=Deno.env.get('SUPABASE_URL')||'';
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const origins=new Set(root==='https://nzwlwmeqlpbqkkadvuua.supabase.co'
 ? ['https://giftale-dev-sparring-20261228.poeticanvil18.chatgpt.site','http://127.0.0.1:4173']
 : root==='https://hyofjttopgcaroabclpt.supabase.co'?['https://giftale.games']:[]);
const uuid=(x:any)=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const key=(x:any)=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const revision=(x:any)=>Number.isSafeInteger(x)&&x>0;
async function rpc(name:string,body:any){
 const res=await fetch(root+'/rest/v1/rpc/giftale_spar_live_'+name,{method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},body:JSON.stringify(body)});
 if(!res.ok){const e=await res.json().catch(()=>({}));throw Object.assign(Error('database rejected request'),{status:e.code==='42501'?403:e.code==='40001'?409:400})}
 return await res.json().catch(()=>null);
}
async function identity(req:Request){
 const token=req.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_.-]+)$/)?.[1];
 if(!token||token.length>10000)throw Object.assign(Error('authentication required'),{status:401});
 // The Auth API validates the signed token. Claims are decoded only after this
 // verification, with an explicit match to the authenticated subject.
 const response=await fetch(root+'/auth/v1/user',{headers:{apikey:service,Authorization:'Bearer '+token}});
 if(!response.ok)throw Object.assign(Error('authentication required'),{status:401});
 const user=await response.json(),part=token.split('.')[1],claims=JSON.parse(atob(part.replace(/-/g,'+').replace(/_/g,'/')));
 if(user.id!==claims.sub||!uuid(user.id)||!uuid(claims.session_id)||claims.role!=='authenticated')throw Object.assign(Error('authentication required'),{status:401});
 return {login:user.id,sid:claims.session_id};
}
function receipt(m:any){
 return {id:m.id,result:m.result,xp:m.xp,gp:m.gp,uses:m.uses,memberKeys:m.actor_keys,acknowledged:!!m.acknowledged_at,
 deck:m.party_a.chars.map((c:any)=>c.spells.map((s:any)=>({id:s.id,core:s.core}))),count:m.actions.length};
}
function responseMatch(m:any){return m.result?{receipt:receipt(m),count:m.actions.length}:{id:m.id,seed:m.seed,party:m.party_a,opponent:m.party_b,count:m.actions.length}}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get('origin'),headers:Record<string,string>={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Headers':'content-type,apikey,authorization,x-client-info,prefer','Access-Control-Allow-Methods':'POST,OPTIONS'};
 if(origin&&origins.has(origin))headers['Access-Control-Allow-Origin']=origin;
 const json=(v:any,status=200)=>new Response(JSON.stringify(v),{status,headers});
 if(!origins.size||!service||origin&&!origins.has(origin))return json({error:'origin rejected'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return json({error:'method'},405);
 try{
  const who=await identity(req);const body=await req.text();if(body.length>700000)return json({error:'too large'},413);
  const {op,id,rival,expectedRevision,actions,timeRuleVersion}=JSON.parse(body);
  const ctx=await rpc('context',who);
  if(!ctx||!isUnlocked(ctx.payload))return json({error:'sparring locked or save unavailable'},403);
  if(op==='status')return json(await rpc('status',who));
  if(op==='ack'&&uuid(id))return json({acknowledged:await rpc('ack',{...who,match_id:id})});
  if((op==='begin'||op==='visit')&&key(rival)&&uuid(id)){
   if(op==='begin'){
    const previous=await rpc('match',{...who,match_id:id});
    if(previous){const m=await rpc('begin',{...who,target_key:rival,match_id:id,expected_revision:0,rival_revision:0,actor_snapshot:{},rival_snapshot:{},actor_keys:[],random_seed:0,base_xp:0});return json(responseMatch(m));}
    if(!revision(expectedRevision)||Number(ctx.revision)!==expectedRevision)return json({error:'save revision changed'},409);
   }
   const target=await rpc('target',{...who,target_key:rival});
   if(!target||!isUnlocked(target.payload))return json({error:'target does not have three members'},409);
   const opponent=snapshot(target.payload,{theme:target.theme});
   if(op==='visit'){
    await rpc('visit',{...who,target_key:rival,visit_id:id,rival_revision:target.revision});
    return json({...await rpc('status',who),opponent});
   }
   const party={...snapshot(ctx.payload),...(timeRuleVersion===1?{timeRuleVersion:1}:{})},seed=crypto.getRandomValues(new Uint32Array(1))[0];
   const m=await rpc('begin',{...who,target_key:rival,match_id:id,expected_revision:expectedRevision,rival_revision:target.revision,actor_snapshot:party,rival_snapshot:opponent,actor_keys:memberKeys(ctx.payload),random_seed:seed,base_xp:baseExperience(ctx.payload)});
   return json(responseMatch(m));
  }
  if(['checkpoint','receipt'].includes(op)&&uuid(id)){
   const match=await rpc('match',{...who,match_id:id});
   if(!match)return json({error:'match not found'},404);
   if(match.result||op==='receipt')return json({receipt:match.result?receipt(match):null,count:match.actions.length});
   if(Array.isArray(actions)&&actions.length<match.actions.length){
    if(!actions.every((x:any,i:number)=>replay.sameAction(x,match.actions[i])))return json({error:'replay mismatch'},409);
    return json({count:match.actions.length});
   }
   let verified;try{verified=replay.verify(match,actions)}catch{return json({error:'invalid battle replay'},422)}
   const m=await rpc('commit',{...who,match_id:id,expected_count:match.actions.length,new_actions:actions,new_checkpoint:verified.checkpoint,verified_result:verified.result,verified_uses:verified.uses});
   return json(m.result?{receipt:receipt(m),count:m.actions.length}:{count:m.actions.length});
  }
  return json({error:'invalid operation'},400);
 }catch(e){console.warn('sparring request rejected',e instanceof Error?e.message:'unknown');return json({error:'server rejected request'},(e as any)?.status||400)}
});
