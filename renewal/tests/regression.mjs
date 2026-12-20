// Add the trial's comparison fixtures only in the disposable test copy.
import {cpSync,mkdtempSync,rmSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
if(!process.argv[2])throw Error('Usage: node renewal/tests/regression.mjs <built-output>');
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const tmp=mkdtempSync(join(tmpdir(),'giftale-regression-'));
const checks=['first-light','first-cave-input','cave-dialog','combat','effect-turns','party-journey','road-flow','road-honors','cast-gallery','glow61','reader','status-marks','awake-journey','gear-light','mage-card','monsters','enemy-healing','enemy-feedback','talent-balance'];
try {
 cpSync(resolve(process.argv[2]),join(tmp,'dist'),{recursive:true});
 for(const name of ['ui/awake-examples','ui/art-examples','ui/cast-gallery','ui/cast-examples','ui/cast-studies','core/analysis-spell-names','core/save-analysis']){
   cpSync(join(root,'trial/dist/'+name+'.js'),join(tmp,'dist/'+name+'.js'),{errorOnExist:true,force:false});
 }
 for(const file of ['renewal/tests/workshop-v2.cjs', ...checks.map(n=>'trial/tests/'+n+'.cjs')]){
   console.log('Checking '+file);
   execFileSync(process.execPath,[join(root,file)],{cwd:tmp,stdio:'inherit'});
 }
 console.log('Passed '+(checks.length+1)+' regression scripts');
} finally {rmSync(tmp,{recursive:true,force:true})}
