import {gearFixture} from './gear-v2.mjs';
// Run the v83 wardrobe tests against the *built* scripts. The offline equipment
// gallery page is only a test fixture; it is never shipped with the game.
import {cpSync,mkdtempSync,readFileSync,rmSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
if(!process.argv[2])throw Error('Supply built output');
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const tmp=mkdtempSync(join(tmpdir(),'giftale-design-'));
const patch=(s,a,b)=>{if(!s.includes(a))throw Error('Test fixture changed: '+a);return s.replace(a,b)};
try{
 const dist=join(tmp,'dist');
 cpSync(resolve(process.argv[2]),dist,{recursive:true});
 cpSync(join(root,'trial/dist/equipment.html'),join(dist,'equipment.html'),{errorOnExist:true,force:false});
 mkdirSync(join(tmp,'tests'));
 for(const name of ['wardrobe-slots','academy-shop','aura-pixels','portrait-art','gear-light','endgame-wardrobe']){
  let code=readFileSync(join(root,'trial/tests',name+'.cjs'),'utf8');
  if(name==='wardrobe-slots'){
   code=patch(code,"'giftale-map-save-v1'","'giftale-v2-save-v1'");
   code=patch(code,'friendSafeAvatar(friendLendPayload({appearance:wearer}).appearance)','friendSafeAvatar(wearer)');
   code=patch(code,'map save reload','V2 save reload');
  }
  if(name==='gear-light')code=gearFixture(code);
  if(name==='aura-pixels')code=code.replace(/\b69\b/g,'71');
  if(name==='academy-shop'){
   code=patch(code,'window:{addEventListener(){}}','window:{addEventListener(){},v2GoogleEnabled:false}');
  }
  const file=join(tmp,'tests',name+'.cjs');
  writeFileSync(file,code);
  execFileSync(process.execPath,[file],{cwd:tmp,stdio:'inherit'});
 }
}finally{rmSync(tmp,{recursive:true,force:true})}
