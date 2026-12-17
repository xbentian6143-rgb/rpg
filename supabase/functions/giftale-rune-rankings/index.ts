import {createClient} from 'npm:@supabase/supabase-js@2.49.4';
import {validatedSpell} from './model.js';
// Deliberately independent of game accounts: the laboratory works before character creation.
const publicKeys=["eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im56d2x3bWVxbHBicWtrYWR2dXVhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcwNjc3NTYsImV4cCI6MjExMjY0Mzc1Nn0.jq3jhuanlW_R4QuTNJw_Nmm3vFuD2JtyoQpYLYrqhT0","sb_publishable_SoVrnAzDOCaCL_iIEjYg8g_WmAE-j_c","eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh5b2ZqdHRvcGdjYXJvYWJjbHB0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcwODg1MzMsImV4cCI6MjExMjY2NDUzM30.nxJ2gT0kwhB7x4iMqkwMTXyx296FvtZfc6smGRj94RQ","sb_publishable_T95oYroS5M_CJO7nXVRX0Q_1AXpNjMj"];
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
function allowed(origin:string|null){if(!origin)return true;try{const u=new URL(origin);return (u.protocol==='https:'&&(u.hostname==='giftale.games'||u.hostname==='develop.giftale.games'||u.hostname==='rpg-7gh.pages.dev'||u.hostname.endsWith('.rpg-7gh.pages.dev')))||(u.protocol==='http:'&&['localhost','127.0.0.1'].includes(u.hostname));}catch{return false}}
async function limitedJson(req:Request){if(Number(req.headers.get('content-length')||0)>65536)throw Error('size');const reader=req.body?.getReader();if(!reader)throw Error('body');const dec=new TextDecoder();let body='',size=0;while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536){await reader.cancel();throw Error('size')}body+=dec.decode(value,{stream:true})}return JSON.parse(body+dec.decode())}
async function visitorHash(visitor:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('giftale-runes-v1:'+visitor)))).map(x=>x.toString(16).padStart(2,'0')).join('')}
Deno.serve(async(req)=>{
 const origin=req.headers.get('origin');const headers={'Access-Control-Allow-Origin':origin&&allowed(origin)?origin:'https://giftale.games','Vary':'Origin','Access-Control-Allow-Headers':'apikey, content-type, authorization','Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json','Cache-Control':'no-store'};
 const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(!allowed(origin))return reply({error:'origin'},403);
 if(req.method==='OPTIONS')return new Response(null,{headers,status:204});
 if(req.method!=='POST')return reply({error:'method'},405);
 if(!publicKeys.includes(req.headers.get('apikey')||'')&&!publicKeys.includes((req.headers.get('Authorization')||'').replace(/^Bearer /i,'')))return reply({error:'key'},401);
 let body;try{body=await limitedJson(req)}catch{return reply({error:'invalid request'},400)}
 if(!body||typeof body.visitor!=='string'||!/^[0-9a-f]{64}$/.test(body.visitor)||!['submit','leaderboard'].includes(body.action))return reply({error:'invalid request'},400);
 const id=await visitorHash(body.visitor);
 try{
  if(body.action==='leaderboard'){const {data,error}=await db.rpc('giftale_rune_leaderboard',{p_id:id});if(error)throw error;return reply(data)}
  let spell;try{spell=validatedSpell(body.rune)}catch{return reply({error:'invalid rune'},400)}
  const {data,error}=await db.rpc('giftale_rune_submit',{p_id:id,p_spell:spell});if(error)throw error;
  if(data?.error==='rate_limit')return reply(data,429);
  return reply({...data,spell});
 }catch(e){console.error('rune rankings',String(e));return reply({error:'rankings unavailable'},503)}
});
