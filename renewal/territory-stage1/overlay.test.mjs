import {cpSync,mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {applyTerritoryStage1} from './apply.mjs';
const baseline=process.argv[2];if(!baseline)throw Error('Pass the compiled production-candidate directory');
const tmp=mkdtempSync(join(tmpdir(),'giftale-stage1-'));
try{
 cpSync(baseline,tmp,{recursive:true});
 const hashes=new Map();
 function walk(dir,prefix=''){for(const f of readdirSync(dir,{withFileTypes:true})){
  const key=prefix+f.name;if(f.isDirectory())walk(join(dir,f.name),key+'/');else hashes.set(key,createHash('sha256').update(readFileSync(join(dir,f.name))).digest('hex'));
 }}
 walk(baseline);
 applyTerritoryStage1(tmp,{publishedAt:'2026-12-31'});
 // The only existing assets allowed to change are the entries/headers/version/history;
 // all game, payment, coop, and sparring scripts must remain byte-for-byte unchanged.
 for(const [key,hash] of hashes){
  if(['index.html','notice-check-20261225-v3.html','release-version.json','_headers','data/release-notes.js'].includes(key))continue;
  assert.equal(createHash('sha256').update(readFileSync(join(tmp,key))).digest('hex'),hash,key);
 }
 const html=readFileSync(join(tmp,'index.html'),'utf8');
 assert.match(html,/game-territory-stage1-v1\.js/);
 assert.match(html,/territory\/wiring\.js/);
 assert(!/dev-fixture|territory-qa|openCampaign/.test(html));
 assert.equal(html,readFileSync(join(tmp,'notice-check-20261225-v3.html'),'utf8'));
 execFileSync(process.execPath,[new URL('./training.test.cjs',import.meta.url).pathname,tmp],{stdio:'inherit'});
 console.log('PASS scoped overlay: original scripts intact, separate training frame, end-to-end controller');
}finally{rmSync(tmp,{recursive:true,force:true})}
