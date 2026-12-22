import {gearFixture} from './gear-v2.mjs';
// Add the trial's comparison fixtures only in the disposable test copy.
import {cpSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
if(!process.argv[2])throw Error('Usage: node renewal/tests/regression.mjs <built-output>');
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const tmp=mkdtempSync(join(tmpdir(),'giftale-regression-'));
const checks=[
 'talent-draws','form-performance','art-draws','art-performance','art-editor','party-talents',
 'cards','crystal-barrier','defense-feedback','effect-labels','element-motion','ongoing-feedback',
 'first-light','first-cave-input','cave-dialog','combat','effect-turns','party-journey','road-flow',
 'road-honors','cast-gallery','glow61','reader','status-marks','awake-journey','gear-light','mage-card',
 'monsters','enemy-healing','enemy-feedback','talent-balance'
];
try {
 cpSync(resolve(process.argv[2]),join(tmp,'dist'),{recursive:true});
 for(const name of ['ui/awake-examples','ui/art-examples','ui/cast-gallery','ui/cast-examples','ui/cast-studies','core/analysis-spell-names','core/save-analysis']){
   cpSync(join(root,'trial/dist/'+name+'.js'),join(tmp,'dist/'+name+'.js'),{errorOnExist:true,force:false});
 }
 // The merged client uses one v2 slot even when a trial query parameter is present.
 // Keep all party, spell and replay assertions and protect every trial slot.
 const party='trial/tests/party-talents.cjs',adapted=join(tmp,'party-v2.cjs');
 const trialKey="assert.equal(ACCOUNT_SAVE_KEY,'giftale-'+slot+'-save-v1');";
 const partySource=readFileSync(join(root,party),'utf8');
 if(partySource.split(trialKey).length!==2)throw Error('Unexpected trial slot assertion');
 writeFileSync(adapted,partySource.replace(trialKey,
   "assert.equal(ACCOUNT_SAVE_KEY,'giftale-v2-save-v1');otherKeys.push('giftale-'+slot+'-save-v1');bank.set(otherKeys.at(-1),'untouched');"));
 const gear='trial/tests/gear-light.cjs',gearTest=join(tmp,'tests','gear-light.cjs');
 cpSync(join(root,'trial/dist/equipment.html'),join(tmp,'dist/equipment.html'),{errorOnExist:true,force:false});
 cpSync(join(root,gear),gearTest);
 writeFileSync(gearTest,gearFixture(readFileSync(gearTest,'utf8')));
 // The chapter glow test extracts isolated functions and supplies its own
 // reward providers. Its simulated account has no campaign entitlements.
 const glow='trial/tests/glow61.cjs',glowTest=join(tmp,'tests','glow61.cjs');
 const glowText=readFileSync(join(root,glow),'utf8');
 if(!glowText.includes('pioneerID=2026,'))throw Error('Unexpected glow fixture');
 writeFileSync(glowTest,glowText.replace('pioneerID=2026,','pioneerID=2026,starID=9201,starOwned=()=>false,starVerified=()=>true,'));
 for(const file of ['renewal/tests/workshop-v2.cjs', ...checks.map(n=>'trial/tests/'+n+'.cjs')]){
   console.log('Checking '+file);
   execFileSync(process.execPath,[file===party?adapted:file===gear?gearTest:file===glow?glowTest:join(root,file)],{cwd:tmp,stdio:'inherit'});
 }
 console.log('Passed '+(checks.length+1)+' regression scripts');
} finally {rmSync(tmp,{recursive:true,force:true})}
