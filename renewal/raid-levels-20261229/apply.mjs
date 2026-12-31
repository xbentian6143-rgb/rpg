import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const patches=JSON.parse(readFileSync(new URL('./patches.json',import.meta.url),'utf8'));
export function applyRaidLevels(out){
 const htmlPath=join(out,'index.html');
 let html=readFileSync(htmlPath,'utf8');
 const files=[];
 for(const {old,new:next,hunks} of patches){
  let src=readFileSync(join(out,old),'utf8');
  for(const [before,after] of hunks){
   if(!before||src.split(before).length!==2)throw Error('Raid overlay anchor mismatch: '+old);
   src=src.replace(before,()=>after);
  }
  if(/giftaleRaidLocalQA|raid-qa-snapshot|database-disabled\.invalid|GiftaleDevSeed/.test(src))throw Error('Development-only code rejected: '+next);
  const version=createHash('sha256').update(src).digest('hex').slice(0,12);
  const re=new RegExp('src="'+old.replace(/[.*+?^$\{\}()|[\]\\]/g,'\\$&')+'\\?v=[^"]+"','g');
  if([...html.matchAll(re)].length!==1)throw Error('Raid script reference mismatch: '+old);
  html=html.replace(re,'src="'+next+'?v='+version+'"');
  files.push([join(out,next),src]);
 }
 const ray=readFileSync(new URL('./core/magic-emission-ray.js',import.meta.url),'utf8');
 const use='src="core/learning-battle-emission-20261229-v1.js?v=';
 if(html.split(use).length!==2)throw Error('Magic ray load order mismatch');
 html=html.replace('<script '+use,'<script src="core/magic-emission-ray.js?v='+createHash('sha256').update(ray).digest('hex').slice(0,12)+'"></script><script '+use);
 files.push([join(out,'core/magic-emission-ray.js'),ray]);
 for(const [name,src] of files)writeFileSync(name,src);
 writeFileSync(htmlPath,html);
}
