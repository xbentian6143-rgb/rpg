// Production campaign endpoint; separate from existing QA and all paid systems.
import './rules.js';
import './npc.js';
import './magic-emission-ray.js';
import './engine.js';
import './replay.js';
import {snapshot} from './model.mjs';
import {createLive} from './handler.mjs';
const root=Deno.env.get('SUPABASE_URL')||'',service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const origins=new Set(root==='https://nzwlwmeqlpbqkkadvuua.supabase.co'?['https://beta.giftale.games','https://giftale-dev-sparring-20261228.poeticanvil18.chatgpt.site','capacitor://localhost','http://localhost','http://127.0.0.1']:[]);
const h={apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'};
const uuid=(x:any)=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
// Authorization checks must still complete successfully. Never infer membership from an upstream failure.
const temporaryStatus=(status:number)=>[502,503,504,520,521,522,523,524].includes(status);
const temporaryError=()=>Object.assign(Error('territory upstream temporarily unavailable'),{status:503});
// Only read-only requests may be aborted/retried automatically. Commit uses its original CAS.
async function fetchJson(url:string,init:RequestInit,label:string,readOnly:boolean,rejectedStatus:number){
  const attempts=readOnly?3:1;
  for(let i=0;i<attempts;i++){
    let r:Response|undefined;
    try{
      r=await fetch(url,readOnly?{...init,signal:AbortSignal.timeout(2500)}:init);
      if(r.ok)return await r.json();
    }catch(e){
      if(i+1===attempts)throw temporaryError();
      console.warn('territory upstream retry',label,'network',i+1);
      await new Promise(resolve=>setTimeout(resolve,150*2**i+Math.random()*100));
      continue;
    }
    if(!temporaryStatus(r.status)&&r.status<500&&r.status!==429)throw Object.assign(Error('request rejected'),{status:rejectedStatus});
    const code=r.headers.get('sb_error_code');
    if(r.body)await r.body.cancel().catch(()=>{});
    if(!temporaryStatus(r.status)||i+1===attempts)throw temporaryError();
    console.warn('territory upstream retry',label,r.status,code==='PROJECT_RESOLUTION_ERROR'?'project-resolution':'upstream',i+1);
    await new Promise(resolve=>setTimeout(resolve,150*2**i+Math.random()*100));
  }
  throw temporaryError();
}
async function rpc(name:string,body:any){return fetchJson(root+'/rest/v1/rpc/giftale_territory_live_'+name,{method:'POST',headers:h,body:JSON.stringify(body)},name,name==='context',403)}
async function identity(req:Request){const token=req.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_.-]+)$/)?.[1];if(!token||token.length>10000)throw Object.assign(Error('authentication required'),{status:401});const u=await fetchJson(root+'/auth/v1/user',{headers:{apikey:service,Authorization:'Bearer '+token}},'identity',true,401),claims=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));if(u.id!==claims.sub||!uuid(u.id)||!uuid(claims.session_id)||claims.role!=='authenticated')throw Object.assign(Error('authentication required'),{status:401});return {login:u.id,sid:claims.session_id}}
const table=root+'/rest/v1/giftale_territory_campaign_v2';
async function lookup(query:string){return (await fetchJson(table+'?'+query,{headers:h},'campaign-v2-read',true,400))[0]??null}
const active=()=>lookup('select=id,phase,opens_at&phase=eq.active');
// While a future campaign is waiting, keep the latest completed result visible.
// Once the time gate opens, only the new campaign is consulted.
async function resultRow(c:any,outcome=false){
 const fields=outcome?'winner:state->>winner,players:state->players,stats:state->stats,my_history:state->history->'+c.actor:'winner:state->>winner';
 if(c.opened){return c.campaign_id==null?null:lookup('select='+fields+'&id=eq.'+c.campaign_id)}
 const prior=await lookup('select='+fields+'&phase=eq.finished&order=id.desc&limit=1'+(c.campaign_id==null?'':'&id=lt.'+c.campaign_id));
 if(prior)return prior;
 const oldFields=outcome?'winner:state->>winner,players:state->players,stats:state->stats':'winner:state->>winner';
 return (await fetchJson(root+'/rest/v1/giftale_territory_live_campaign?select='+oldFields+'&id=eq.1',{headers:h},'legacy-campaign-result-read',true,400))[0]??null;
}

async function campaignContext(who:any){
 const c=await rpc('context',who);if(!c?.eligible)return c;
 const row=await active();return {...c,opened:!!row&&Date.parse(row.opens_at)<=Date.now(),opens_at:row?.opens_at??null,campaign_id:row?.id??null};
}
async function commit(who:any,c:any,revision:number,next:any){
 return fetchJson(root+'/rest/v1/rpc/giftale_territory_campaign_v2_commit',{method:'POST',headers:h,body:JSON.stringify({...who,actor:c.actor,side:c.side,membership_revision:c.membership_revision,campaign_id:c.campaign_id,expected_revision:revision,next_state:next})},'campaign-v2-commit',false,403)
}
const run=createLive({W:(globalThis as any).GiftaleTerritoryRules,NPC:(globalThis as any).GiftaleTerritoryNPC,E:(globalThis as any).GiftaleSpar,P:(globalThis as any).GiftaleSparReplay,identity,context:campaignContext,snapshot:p=>snapshot(p,{theme:p?.settings?.world}),async roster(){return fetchJson(root+'/rest/v1/rpc/giftale_territory_campaign_v2_roster',{method:'POST',headers:h,body:'{}'},'campaign-roster',true,403)},async readWinner(c:any){return (await resultRow(c))?.winner},async readOutcome(c:any){if(!(/^[a-f0-9]{64}$/).test(c.actor))return null;const row=await resultRow(c,true);return row?{...row,my_history:row.my_history??[]}:null},async read(){return lookup('select=id,revision,state,definition&phase=eq.active')},commit});
Deno.serve(async(req:Request)=>{const origin=req.headers.get('origin')||'',headers:Record<string,string>={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Headers':'content-type,apikey,authorization,x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS'};if(origins.has(origin))headers['Access-Control-Allow-Origin']=origin;const json=(data:any,status=200)=>new Response(JSON.stringify(data),{status,headers});if(!origins.size||!service||origin&&!origins.has(origin))return json({error:'origin rejected'},403);if(req.method==='OPTIONS')return new Response(null,{status:204,headers});if(req.method!=='POST')return json({error:'method'},405);try{const raw=await req.text();if(raw.length>100000)return json({error:'too large'},413);const result=await run(req,JSON.parse(raw));return json(result.data,result.status)}catch(e){const status=(e as any)?.status||400;if(status===503)return json({error:'通信が一時的に不安定です。少し待って再試行してください。',retryable:true},503);return json({error:'操作できません。再接続してください。'},status)}});
