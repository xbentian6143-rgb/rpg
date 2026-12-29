// Ensure the only legacy client in the new site's build is the reviewed one.
import {strict as assert} from 'node:assert';
import {readFileSync, mkdtempSync, readdirSync, rmSync, lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {buildGuide} from '../rescue.mjs';
const root=resolve(process.argv[2]),tmp=mkdtempSync(join(tmpdir(),'giftale-beta-isolation-'));
function compare(dir){
 const found=readdirSync(join(root,dir)).sort(),expected=readdirSync(join(tmp,dir)).sort();
 assert.deepEqual(found,expected,'Unexpected files under '+dir);
 for(const f of found){
  const p=join(dir,f),st=lstatSync(join(root,p));
  assert(!st.isSymbolicLink());
  if(st.isDirectory())compare(p);
  else assert(st.isFile()&&readFileSync(join(root,p)).equals(readFileSync(join(tmp,p))),'Unverified asset '+p);
 }
}
try{buildGuide(tmp,true);compare('beta-rescue')}finally{rmSync(tmp,{recursive:true,force:true})}
console.log('Isolated recovery page and gated beta files verified.');
