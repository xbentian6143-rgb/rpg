import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {patchTowerBossBalance} from './tower-boss-balance.mjs';
const dir=process.argv[2];
if(!dir)throw Error('Usage: node tower-boss-balance.test.mjs /path/to/existing/unpatched/dist');
const read=f=>readFileSync(resolve(dir,f),'utf8');
const original=read('core/renewal.js');
const patched=patchTowerBossBalance(original);
function snapshot(src){
 const a=src.indexOf('const renewalStoryScale='),b=src.indexOf('\n}',src.indexOf('function renewalStoryEncounters('));
 const ctx=vm.createContext({});
 const code=read('data/definitions.js')+'\n'+read(existsSync(resolve(dir,'core/endgame-tower-drop-20261227-v1.js'))?'core/endgame-tower-drop-20261227-v1.js':'core/endgame.js')+'\n'+src.slice(a,b+2);
 vm.runInContext(code,ctx);
 return JSON.parse(vm.runInContext('JSON.stringify({stages:[...endgameStages.values()],dungeons:D,keys:dungeonIds,rewards,encounters:D.map((d,id)=>d[2].map((f,i)=>renewalStoryEncounters(id,i,f)))})',ctx));
}
let old=snapshot(original),now=snapshot(patched);
assert.deepEqual(old.dungeons,now.dungeons);assert.deepEqual(old.keys,now.keys);assert.deepEqual(old.rewards,now.rewards);assert.deepEqual(old.stages,now.stages);
let changes=0;
for(let id=0;id<old.encounters.length;id++){
 const s=old.stages.find(s=>s.id===id),a=old.encounters[id],b=now.encounters[id];
 if(!(s?.type==='tower'&&s.boss&&s.last<=100)){assert.deepEqual(a,b);continue}
 changes++;
 assert.equal(a.length,1);assert.equal(b.length,1);assert.equal(a[0].length,b[0].length);
 assert.deepEqual(a[0][0],b[0][0]);
 const replaced=b[0].filter((e,i)=>JSON.stringify(e)!==JSON.stringify(a[0][i]));
 assert.equal(replaced.length,2);assert.notEqual(replaced[0][0],replaced[1][0]);
 const pool=old.stages.filter(x=>x.type==='tower'&&!x.boss&&x.mode===s.mode&&x.first>=s.last-9&&x.last<s.last).flatMap(x=>old.dungeons[x.id][2].flat());
 for(const e of replaced)assert(pool.some(p=>p[0]===e[0]&&p[2]===e[2]&&p[3]===e[3]&&(p[1]===e[1]||s.last>=40&&e[0]==='虚空竜'&&e[1]===1000&&p[1]<1000)));
 if(s.last>=40)assert(replaced.some(e=>e[0]==='虚空竜'&&e[1]>=1000));
 console.log(s.mode,s.last+'F',replaced.map(e=>e[0]+' HP'+e[1]).join(' / '),'count '+b[0].length);
}
assert.equal(changes,20);
console.log('PASS: 20 target encounters; identical all other encounters, stage IDs and rewards.');
