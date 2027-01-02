import {readFileSync,readdirSync} from 'node:fs';
// Produces an upload bundle, never deploys. Production only allows the existing canonical Web origin.
export function prepareProductionEdge(){
 const dir=new URL('edge/',import.meta.url),files=readdirSync(dir).filter(n=>/\.(?:js|mjs|ts)$/.test(n));
 return files.map(name=>{
  let content=readFileSync(new URL(name,dir),'utf8');
  if(name==='index.ts'){
   const old="const origins=new Set(root==='https://nzwlwmeqlpbqkkadvuua.supabase.co'?['https://beta.giftale.games','https://giftale-dev-sparring-20261228.poeticanvil18.chatgpt.site','capacitor://localhost','http://localhost','http://127.0.0.1']:[]);";
   const replacement="const origins=new Set(root==='https://hyofjttopgcaroabclpt.supabase.co'?['https://giftale.games']:[]);";
   if(!content.includes(old))throw Error('development environment guard changed; review before release');
   content=content.replace(old,replacement);
  }
  return {name,content};
 });
}
