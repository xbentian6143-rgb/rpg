import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const kit=dirname(fileURLToPath(import.meta.url));
const manifest=JSON.parse(readFileSync(join(kit,'manifest.json'),'utf8'));
const hash=s=>createHash('sha256').update(s).digest('hex');
export function applyHomeLayout(out){
 const read=p=>readFileSync(join(out,p),'utf8');
 const put=(p,s)=>{mkdirSync(dirname(join(out,p)),{recursive:true});writeFileSync(join(out,p),s)};
 if(JSON.parse(read('release-version.json')).version!==manifest.baselineVersion)throw Error('Unexpected home layout baseline');
 const versions={};
 for(const p of manifest.patches){
  const old=read(p.src);
  if(hash(old)!==p.before)throw Error('Baseline file mismatch '+p.src);
  const lines=old.match(/[^\n]*\n|[^\n]+$/g)||[];
  for(const [i,j,value] of [...p.changes].reverse())lines.splice(i,j-i,value);
  const s=lines.join('');
  if(hash(s)!==p.after)throw Error('Patched file mismatch '+p.dest);
  put(p.dest,s);versions[p.dest]=p.after.slice(0,12);
 }
 for(const p of manifest.newfiles){
  mkdirSync(dirname(join(out,p)),{recursive:true});
  copyFileSync(join(kit,p),join(out,p));
  versions[p]=hash(readFileSync(join(kit,p))).slice(0,12);
 }
 let version;
 for(const file of ['index.html','notice-check-20261225-v3.html']){
  let h=read(file);
  for(const p of manifest.patches){
   const re=new RegExp('(["])'+p.src.replace(/[.*+?^$\x24{}()|[\]\\]/g,'\\$&')+'\\?v=[a-f0-9]+"','g');
   if(h.match(re)?.length!==1)throw Error('Reference mismatch '+p.src+' '+file);
   h=h.replace(re,'$1'+p.dest+'?v='+versions[p.dest]+'"');
  }
  const game='<script id="giftale-game-script" src="game-home-20261228-v1.js?v='+versions['game-home-20261228-v1.js']+'"></script>';
  if(!h.includes(game))throw Error('Missing new game script '+file);
  h=h.replace(game,'<script src="ui/home-layout.js?v='+versions['ui/home-layout.js']+'"></script>'+game+'<script src="core/daily-refresh.js?v='+versions['core/daily-refresh.js']+'"></script>');
  h=h.replace('</head>','<link rel="stylesheet" href="ui/home-layout.css?v='+versions['ui/home-layout.css']+'"></head>');
  h=h.replace(/id="giftale-version"(?! hidden)/,'id="giftale-version" hidden');
  if(!h.includes('id="giftale-version" hidden'))throw Error('Missing version element '+file);
  if(!version)version=hash(h).slice(0,16);
  h=h.replace(/(<meta name="giftale-release-version" content=")[a-f0-9]+"/,'$1'+version+'"');
  put(file,h);
 }
 put('release-version.json',JSON.stringify({version})+'\n');
}
