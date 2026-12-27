import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

const before=` return result;
}`;
const after=` // Only new encounters at the 10–100F tower bosses are affected.
 if(stage?.type==='tower'&&stage.boss&&boss&&stage.last>=10&&stage.last<=100){
  // Use the actual ordinary encounters from the preceding nine floors,
  // including their mode-specific HP, ATK and attack patterns.
  const candidates=[...endgameStages.values()]
   .filter(s=>s.type==='tower'&&s.mode===stage.mode&&!s.boss&&s.first>=stage.last-9&&s.last<stage.last)
   .flatMap(s=>D[s.id][2].flat())
   .filter(e=>!renewalCommonEnemies.some(c=>c[0]===e[0]))
   .sort((a,b)=>b[1]-a[1]||b[2]-a[2]);
  const elites=[];
  if(stage.last>=40){
   const dragon=candidates.find(e=>e[0]==='虚空竜');
   if(dragon){const e=dragon.slice();e[1]=Math.max(1000,e[1]);elites.push(e)}
  }
  for(const e of candidates){
   if(elites.length===2)break;
   if(!elites.some(a=>a[0]===e[0]))elites.push(e.slice());
  }
  // Preserve the boss, existing authored enemies and total enemy count.
  const weakSlots=result.map((e,i)=>({e,i})).filter(x=>x.i>=base.length)
   .sort((a,b)=>a.e[1]-b.e[1]||a.e[2]-b.e[2]||a.i-b.i);
  for(let i=0;i<Math.min(elites.length,weakSlots.length);i++)result[weakSlots[i].i]=elites[i];
 }
 return result;
}`;
export function patchTowerBossBalance(js){
 const start=js.indexOf('function renewalStoryEncounters(');
 if(start<0)throw Error('Missing encounter function');
 const end=js.indexOf('\n}',start);
 if(end<0)throw Error('Missing encounter end');
 const fn=js.slice(start,end+2);
 if(!fn.includes('const result=base.slice()')||fn.split(before).length!==2)throw Error('Encounter baseline mismatch');
 return js.slice(0,start)+fn.replace(before,after)+js.slice(end+2);
}
export function applyTowerBossBalance(out){
 const read=f=>readFileSync(join(out,f),'utf8'),put=(f,s)=>writeFileSync(join(out,f),s);
 const src='core/renewal.js',dest='core/renewal-tower-balance-20261227-v1.js';
 const code=patchTowerBossBalance(read(src)),hash=s=>createHash('sha256').update(s).digest('hex');
 put(dest,code);
 let version;
 for(const file of ['index.html','notice-check-20261225-v3.html']){
  let html=read(file);
  const re=/src="core\/renewal\.js\?v=[a-f0-9]+"/g;
  if(html.match(re)?.length!==1)throw Error('Unexpected renewal script reference: '+file);
  html=html.replace(re,'src="'+dest+'?v='+hash(code).slice(0,12)+'"');
  if(!version)version=hash(html).slice(0,16);
  html=html.replace(/(<meta name="giftale-release-version" content=")[a-f0-9]+"/,'$1'+version+'"');
  put(file,html);
 }
 put('release-version.json',JSON.stringify({version})+'\n');
}
