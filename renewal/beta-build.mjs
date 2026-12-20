// Dedicated beta Pages build. No network, deployment, account operations or API keys required.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {lstatSync,mkdtempSync,readdirSync,readFileSync,renameSync,rmSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildBeta} from './beta.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const source=join(root,'beta-origin'),output='giftale-beta-dist';
const {CF_PAGES,CF_PAGES_BRANCH,CF_PAGES_COMMIT_SHA,CF_PAGES_URL,GIFTALE_BETA_RELEASE_SHA}=process.env;
// The normal build must not advertise pages that do not yet exist at the apex.
const phase=process.env.GIFTALE_BETA_PHASE??'prelaunch';
if(!['prelaunch','live'].includes(phase)||CF_PAGES!=='1'||CF_PAGES_BRANCH!=='giftale-v2-dev'||
 !/^https:\/\/(?:(?:[a-f0-9]{8,40}|giftale-v2-dev)\.)?giftale-beta\.pages\.dev\/?$/.test(CF_PAGES_URL||'')||
 !/^[a-f0-9]{40}$/.test(GIFTALE_BETA_RELEASE_SHA||'')||CF_PAGES_COMMIT_SHA!==GIFTALE_BETA_RELEASE_SHA)
 throw Error('Unapproved beta Pages project, branch or revision.');
if(readdirSync(root).includes(output))throw Error('Beta output already exists. Use a clean checkout.');

// Match the Git tree of auto-learning/ at main 85dc7634, including all original
// files, independently of the Pages revision. Never follow source symlinks.
const tree='2959beb932596b1d918263b9596ba67e95acb5f9';
function objectId(kind,bytes){
 return createHash('sha1').update(kind+' '+bytes.length+'\0').update(bytes).digest();
}
function treeId(dir){
 if(!lstatSync(dir).isDirectory())throw Error('Expected a real source directory.');
 const entries=readdirSync(dir,{withFileTypes:true});
 const order=e=>Buffer.from(e.name+(e.isDirectory()?'/':''));
 entries.sort((a,b)=>Buffer.compare(order(a),order(b)));
 return objectId('tree',Buffer.concat(entries.map(e=>{
  const file=join(dir,e.name);
  if(!e.isDirectory()&&!e.isFile())throw Error('Unexpected beta source entry.');
  const mode=e.isDirectory()?'40000':(lstatSync(file).mode&0o100)?'100755':'100644';
  const id=e.isDirectory()?treeId(file):objectId('blob',readFileSync(file));
  return Buffer.concat([Buffer.from(mode+' '+e.name+'\0'),id]);
 })));
}
if(treeId(source).toString('hex')!==tree)throw Error('Unexpected beta source snapshot.');

// No publishable directory exists until the actual output passes both checks.
const tmp=mkdtempSync(join(root,'.giftale-beta-')),stage=join(tmp,'dist');
try{
 buildBeta(source,stage,{prelaunch:phase==='prelaunch'});
 for(const [test,arg] of [['beta.cjs',source],['beta-build.mjs',stage]]){
  execFileSync(process.execPath,[join(root,'renewal/tests',test),arg,...(test==='beta-build.mjs'?[phase]:[])],{cwd:root,stdio:'inherit'});
 }
 renameSync(stage,join(root,output));
 console.log('Checked beta.giftale.games bundle in '+output);
}finally{rmSync(tmp,{recursive:true,force:true})}
