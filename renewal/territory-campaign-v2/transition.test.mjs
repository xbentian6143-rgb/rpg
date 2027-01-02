// Exercise the actual Edge entrypoint, including transition from the legacy result.
import assert from 'node:assert/strict';
import {mkdtempSync,cpSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const temp=mkdtempSync(join(tmpdir(),'giftale-edge-transition-'));
cpSync(new URL('./edge/',import.meta.url),temp,{recursive:true});writeFileSync(join(temp,'package.json'),'{"type":"module"}');
const opens='2027-01-03T03:00:00Z',start=Date.parse(opens);
const realNow=Date.now,realFetch=globalThis.fetch,actor='a'.repeat(64),login='12345678-1234-1234-1234-123456789012',sid='12345678-1234-1234-1234-123456789013';
let now=start-1,handler,legacyReads=0,finishedReads=0,eligible=true,archive=null;
Date.now=()=>now;globalThis.Deno={env:{get:k=>k==='SUPABASE_URL'?'https://nzwlwmeqlpbqkkadvuua.supabase.co':'fake-test-key'},serve:fn=>{handler=fn}};
const reply=v=>new Response(JSON.stringify(v),{headers:{'Content-Type':'application/json'}});
globalThis.fetch=async (url,init)=>{
 const u=new URL(url);
 if(u.pathname==='/auth/v1/user')return reply({id:login});
 if(u.pathname.endsWith('/giftale_territory_live_context'))return reply({eligible,actor,side:'A'});
 if(u.pathname.endsWith('/giftale_territory_campaign_v2')){
  if(u.searchParams.get('select')==='id,phase,opens_at')return reply([{id:2,phase:'active',opens_at:opens}]);
  if(u.searchParams.get('phase')==='eq.finished'){finishedReads++;return reply(archive?[archive]:[])}
  assert.equal(u.searchParams.get('id'),'eq.2');return reply([{}]);
 }
 if(u.pathname.endsWith('/giftale_territory_live_campaign')){legacyReads++;return reply([{winner:'A',players:{[actor]:{name:'Prior brigade',side:'A'}},stats:{[actor]:{merit:90}}}])}
 assert.fail('unexpected upstream request: '+u.pathname);
};
try{
 await import(pathToFileURL(join(temp,'index.ts')).href);
 const payload=Buffer.from(JSON.stringify({sub:login,session_id:sid,role:'authenticated'})).toString('base64url');
 const send=async op=>{const result=await handler(new Request('https://example.test',{method:'POST',headers:{Authorization:'Bearer mock.'+payload+'.mock',Origin:'https://beta.giftale.games'},body:JSON.stringify({protocol:4,op,campaign_id:2})}));return {status:result.status,data:await result.json()}};
 let r=await send('campaign-status');assert.equal(r.data.winner,'A');assert.equal(r.data.previousCampaign,true);assert.equal(r.data.opens_at,opens);assert.equal(r.data.rankings.A[0].merit,90);assert(!JSON.stringify(r.data).includes(actor));
 assert.equal((await send('state')).data.opened,false);assert.equal((await send('attack')).status,403);
 archive={winner:'B',players:{[actor]:{name:'Archived brigade',side:'B'}},stats:{[actor]:{merit:20}},my_history:[{opponent:'test'}]};
 r=await send('campaign-status');assert.equal(r.data.winner,'B');assert.equal(r.data.myHistory[0].opponent,'test');
 assert.equal(legacyReads,2);assert(finishedReads>=4);
 now=start;r=await send('campaign-status');assert.equal(r.data.opened,true);assert.equal(r.data.winner,null);assert.equal(legacyReads,2);
 eligible=false;r=await send('campaign-status');assert.equal(r.data.eligible,false);
 console.log('PASS actual Edge entrypoint: legacy result before opening, archived result precedence, UTC gate, no old result at opening, no unqualified access');
}finally{Date.now=realNow;globalThis.fetch=realFetch;delete globalThis.Deno;rmSync(temp,{recursive:true,force:true})}
