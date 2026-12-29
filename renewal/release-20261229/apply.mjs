import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const asset=f=>readFileSync(new URL('./'+f,import.meta.url),'utf8');
const patches=JSON.parse(asset('patches.json'));
// Not registered with the production build. The release manager may only
// call this once the matching server and checkout compatibility tests pass.
export function applyReleaseComponents(out,{publishedAt=null}={}){
 if(publishedAt!==null&&!/^\d{4}-\d{2}-\d{2}$/.test(publishedAt))throw Error('Invalid actual release date');
 const index=join(out,'index.html');
 let html=readFileSync(index,'utf8');
 const files=[];
 for(const p of patches){
  let src=readFileSync(join(out,p.old),'utf8');
  if(sha(src)!==p.hash)throw Error('Current live baseline differs: '+p.old);
  if(p.appendCatalogProduct){
   const begin=src.indexOf('const renewalStoreCatalog=['),lineEnd=src.indexOf('\n',begin);
   const end=src.lastIndexOf(']',lineEnd);if(begin<0||lineEnd<0||end<begin)throw Error('Catalog shape changed');
   const original=JSON.parse(src.slice(src.indexOf('[',begin),end+1));
   if(original.some(x=>x.id===p.appendCatalogProduct.id))throw Error('Product already exists');
   src=src.slice(0,end)+','+JSON.stringify(p.appendCatalogProduct)+src.slice(end);
  }else for(const [before,after] of p.hunks){
   if(!before||src.split(before).length!==2)throw Error('Patch anchor mismatch '+p.old);
   src=src.replace(before,()=>after);
  }
  if(/GiftaleDevSeed|storeRewardQA|giftale-production-disabled|giftale-sparring-qa/.test(src))throw Error('QA code rejected in release output');
  const old='src="'+p.old+'?v='+p.hash.slice(0,12)+'"';
  if(html.split(old).length!==2)throw Error('Active script mismatch: '+p.old);
  html=html.replace(old,'src="'+p.new+'?v='+sha(src).slice(0,12)+'"');
  files.push([join(out,p.new),src]);
 }
 const notes=asset('release-notes.js').replace('publishedAt:null','publishedAt:'+(publishedAt?JSON.stringify(publishedAt):'null'));
 const css=asset('release-notes.css');
 const storeTag='<script src="core/store-rewards-release-20261229-v1.js?v=';
 if(html.split(storeTag).length!==2)throw Error('Store script reference mismatch');
 html=html.replace(storeTag,'<script src="data/release-notes.js?v='+sha(notes).slice(0,12)+'"></script><link rel="stylesheet" href="ui/release-notes.css?v='+sha(css).slice(0,12)+'">'+storeTag);
 files.push([join(out,'data/release-notes.js'),notes],[join(out,'ui/release-notes.css'),css]);
 for(const [name,src] of files)writeFileSync(name,src);
 writeFileSync(index,html);
}
