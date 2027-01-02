import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
export function applyCampaignDevelopment(out){
 let html=readFileSync(join(out,'index.html'),'utf8'),frame=readFileSync(join(out,'chapter6-battle/index.html'),'utf8');
 if(!html.includes('nzwlwmeqlpbqkkadvuua')||html.includes('hyofjttopgcaroabclpt'))throw Error('dev build required');
 const noticePath=join(out,'notice-check-20261225-v3.html');let notice=existsSync(noticePath)?readFileSync(noticePath,'utf8'):null;
 const changes=[];
 for(const [dir,files] of [['web',['rules.js','npc.js','live.js','live-chat.css','rule-guide.js','story-integration.js','story-integration.css']],['frame',['engine.js','replay.js']]]){
 for(const file of files){
  const rel=(dir==='web'?'territory/':'chapter6-battle/')+file,target=join(out,rel),asset=readFileSync(new URL(dir+'/'+file,import.meta.url),'utf8');
  if(!existsSync(target))throw Error('missing '+rel);if(file.endsWith('.js'))new Function(asset);
  const replace=(text,name)=>text.replace(new RegExp(name.replaceAll('.','\\.')+'(?:\\?v=[^"\\s]+)?(?=")','g'),name+'?v='+sha(asset));
  html=replace(html,rel);if(dir==='web'&&notice!==null)notice=replace(notice,rel);if(dir==='frame')frame=replace(frame,file);
  changes.push([target,asset]);
 }}
 for(const [target,asset] of changes)writeFileSync(target,asset);
 writeFileSync(join(out,'index.html'),html);writeFileSync(join(out,'chapter6-battle/index.html'),frame);if(notice!==null)writeFileSync(noticePath,notice);
 const version=join(out,'release-version.json');if(existsSync(version))writeFileSync(version,JSON.stringify({version:sha(html+(notice??''))})+'\n');
}
