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
const isRelease=readFileSync(join(resolve(process.argv[2]),'game.js'),'utf8').includes('const giftaleReading=false;');
const checks=[
 'talent-draws','form-performance','art-draws','art-performance','art-editor','party-talents',
 'cards','crystal-barrier','defense-feedback','effect-labels','element-motion','ongoing-feedback',
 'first-light','first-cave-input','cave-dialog','combat','effect-turns','party-journey','road-flow',
 'road-honors','cast-gallery','glow61','reader','status-marks','awake-journey','gear-light','mage-card',
 'monsters','enemy-healing','enemy-feedback','talent-balance'
].filter(n=>!isRelease||n!=='reader');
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
 // The V2 journey routes the two first tower clears through a mandatory
 // notice and opens the chapter archive only after all three victories.
 const road='trial/tests/road-flow.cjs',roadTest=join(tmp,'tests','road-flow.cjs');
 const roadSource=readFileSync(join(root,road),'utf8');
 const adaptRoad=(code,from,to)=>{
  if(code.split(from).length!==2)throw Error('Unexpected road-flow fixture '+from);
  return code.replace(from,()=>to);
 };
 let flow=adaptRoad(roadSource,"  }else if(result.forward)d.click('result-forward','');",
  `  }else if(id===2||id===4){
   assert.equal(d.html.match(/<button/g).length,1);assert.match(d.html,/data-result-forward>次へ/);
   d.click('result-forward','');assert.match(d.html,/新コンテンツ解放/);d.click('result-close','');
  }else if(result.forward)d.click('result-forward','');`);
 flow=adaptRoad(flow,"assert.match(ui.chapter(2),/灯台.*魔物/);",
  "assert(!ui.albumPages(2).length);assert.doesNotMatch(ui.chapter(2),/灯台.*魔物/);");
 writeFileSync(roadTest,flow);
 // The standalone editor extracts only selected game functions. Include the
 // same V2 book helpers as the deployed page, keeping every trial assertion.
 const art='trial/tests/art-editor.cjs',artTest=join(tmp,'tests','art-editor.cjs');
 const artSource=readFileSync(join(root,art),'utf8');
 const bookRows="part('function learnBookRows(','function learnBookDeck('),";
 if(artSource.split(bookRows).length!==2)throw Error('Unexpected art-editor fixture');
 writeFileSync(artTest,artSource.replace(bookRows,"part('function v2BookStep(','function giftaleBookContext('),\n "+bookRows));
 const fixtures=new Map([[road,roadTest],[party,adapted],[gear,gearTest],[glow,glowTest],[art,artTest]]);
 // The live recruitment dialogue and album now share the same lines.
 // Expand the selected chunk to include the extracted dialogue builder.
 for(const name of ['party-journey.cjs','awake-journey.cjs']){
  const file='trial/tests/'+name,test=join(tmp,'tests',name);
  const source=readFileSync(join(root,file),'utf8'),start="'function giftaleRecruitScene('";
  if(source.split(start).length!==2)throw Error('Unexpected recruitment fixture '+file);
  writeFileSync(test,source.replace(start,"'function giftaleRecruitLines('"));
  fixtures.set(file,test);
 }
 for(const file of ['renewal/tests/workshop-v2.cjs', ...checks.map(n=>'trial/tests/'+n+'.cjs')]){
   console.log('Checking '+file);
   execFileSync(process.execPath,[fixtures.get(file)??join(root,file)],{cwd:tmp,stdio:'inherit'});
 }
 console.log('Passed '+(checks.length+1)+' regression scripts');
} finally {rmSync(tmp,{recursive:true,force:true})}
