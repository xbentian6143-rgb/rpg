import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
// Offline-only build overlay. Does not deploy, write databases or modify paid systems.
export function applyCampaignRelease(out){
 const entryNames=['index.html','notice-check-20261225-v3.html','chapter6-battle/index.html'];
 const entries=new Map(entryNames.map(n=>[n,readFileSync(join(out,n),'utf8')]));
 const root=entries.get('index.html');
 if(!root.includes('hyofjttopgcaroabclpt')||root.includes('nzwlwmeqlpbqkkadvuua'))throw Error('verified production build required');
 const changes=[];
 function pin(html,rel,asset){const re=new RegExp(rel.replaceAll('.','\\.')+'(?:\\?v=[^"\\s]+)?(?=")','g');return html.replace(re,rel+'?v='+sha(asset));}
 for(const [dir,files] of [['web',['rules.js','npc.js','live.js','live-chat.css','rule-guide.js','story-integration.js','story-integration.css']],['frame',['engine.js','replay.js']]]){
  for(const file of files){
   const path=(dir==='web'?'territory/':'chapter6-battle/')+file,target=join(out,path);
   if(!existsSync(target))throw Error('missing '+path);
   let asset=readFileSync(new URL(dir+'/'+file,import.meta.url),'utf8');
   if(file==='live.js'){asset=asset.replaceAll('giftale-territory-campaign-dev-v2','giftale-territory-campaign-v2');if(!asset.includes('giftale-territory-campaign-v2')||asset.includes('giftale-territory-campaign-dev-v2'))throw Error('endpoint mismatch');}
   if(file.endsWith('.js'))new Function(asset);
   changes.push([target,asset]);
   for(const [name,html] of entries){if((dir==='frame')!==(name==='chapter6-battle/index.html'))continue;entries.set(name,pin(html,dir==='frame'?file:path,asset));}
  }
 }
 for(const [target,asset] of changes)writeFileSync(target,asset);
 for(const [name,html] of entries)writeFileSync(join(out,name),html);
 const v=join(out,'release-version.json');
 if(existsSync(v))writeFileSync(v,JSON.stringify({version:sha(entries.get('index.html')+entries.get('notice-check-20261225-v3.html'))})+'\n');
}
