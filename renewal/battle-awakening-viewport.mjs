// Only battle/awakening presentation changes; leave the live game and store intact.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
export function applyBattleAwakeningViewport(out){
 const css=readFileSync(new URL('./battle-awakening-viewport.css',import.meta.url),'utf8');
 const hash=s=>createHash('sha256').update(s).digest('hex');
 const name='ui/battle-awakening-viewport-20261227-v1.css';
 const link='<link rel="stylesheet" href="'+name+'?v='+hash(css).slice(0,12)+'">';
 writeFileSync(join(out,name),css);
 let version;
 for(const file of ['index.html','notice-check-20261225-v3.html']){
  const path=join(out,file);
  let html=readFileSync(path,'utf8');
  const existing=/<link rel="stylesheet" href="ui\/battle-compact-20261227-v1\.css\?v=[a-f0-9]+">/g;
  if([...html.matchAll(existing)].length!==1)throw Error('Unexpected battle CSS baseline');
  html=html.replace(existing,m=>m+link);
  if(!version)version=hash(html).slice(0,16);
  html=html.replace(/(<meta name="giftale-release-version" content=")[a-f0-9]+"/,'$1'+version+'"');
  writeFileSync(path,html);
 }
 writeFileSync(join(out,'release-version.json'),JSON.stringify({version})+'\n');
}
