import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const src=f=>readFileSync(new URL('./'+f,import.meta.url),'utf8');
const patches=JSON.parse(src('patches.json'));
export function applyHotfixNotes(out){
 const read=f=>readFileSync(join(out,f),'utf8'),write=(f,s)=>{mkdirSync(dirname(join(out,f)),{recursive:true});writeFileSync(join(out,f),s)};
 const artifacts=patches.map(p=>{
  let code=read(p.old);if(sha(code)!==p.hash)throw Error('Hotfix baseline mismatch '+p.old);
  for(const [a,b] of p.hunks){if(code.split(a).length!==2)throw Error('Hotfix anchor mismatch');code=code.replace(a,()=>b)}
  new Function(code);return {p,code,digest:sha(code)};
 });
 const notes=src('release-notes.js'),css=src('release-notes.css');new Function(notes);
 const pages=['index.html','notice-check-20261225-v3.html'].map(file=>{
  let h=read(file);
  for(const {p,digest} of artifacts){const old='src="'+p.old+'?v='+p.hash.slice(0,12)+'"';if(h.split(old).length!==2)throw Error('Hotfix asset ref mismatch '+file);h=h.replace(old,'src="'+p.new+'?v='+digest.slice(0,12)+'"')}
  const tag='<script src="core/store-hotfix-20261230.js?v=';
  if(h.split(tag).length!==2)throw Error('Hotfix store tag missing');
  h=h.replace(tag,'<script src="data/release-notes-hotfix-20261230.js?v='+sha(notes).slice(0,12)+'"></script><link rel="stylesheet" href="ui/release-notes-hotfix-20261230.css?v='+sha(css).slice(0,12)+'">'+tag);
  return {file,h};
 });
 const version=sha(pages[0].h).slice(0,16);
 for(const {p,code} of artifacts)write(p.new,code);
 write('data/release-notes-hotfix-20261230.js',notes);write('ui/release-notes-hotfix-20261230.css',css);
 for(const {file,h} of pages){if(!/<meta name="giftale-release-version" content="[a-f0-9]+">/.test(h))throw Error('Missing version');write(file,h.replace(/(<meta name="giftale-release-version" content=")[a-f0-9]+"/,'$1'+version+'"'))}
 write('release-version.json',JSON.stringify({version})+'\n');
}
